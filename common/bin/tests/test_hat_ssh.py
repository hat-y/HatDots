"""Tests for common/bin/hat-ssh.

Real age, git and ssh-keygen. Two "machines" (fresh HOME, own throwaway key)
share a local bare git repo as remote. The real ~/.ssh and ~/.config/hatdots
are never touched: every path comes from env overrides under a temp dir.
"""
import os
import stat
import subprocess
import tempfile
import unittest
from pathlib import Path

SSH = Path(__file__).resolve().parents[1] / "hat-ssh"
SECRET = "Host secret-box\n  HostName 10.9.8.7\n  User topsecretuser\n"


def run(args, env=None, cwd=None):
    return subprocess.run(args, env=env, cwd=cwd, text=True, capture_output=True, timeout=30)


class HatSsh(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.remote = self.tmp / "remote.git"
        run(["git", "init", "-q", "--bare", "-b", "main", str(self.remote)])
        self.a = self.machine("a")
        self.b = self.machine("b")
        # machine A registers both public keys and publishes them
        recipients = self.a["repo"] / "recipients"
        recipients.mkdir()
        for m in (self.a, self.b):
            pub = run(["ssh-keygen", "-y", "-f", str(m["key"])]).stdout
            (recipients / f"{m['name']}.pub").write_text(pub)
        for c in (["add", "recipients"], ["commit", "-qm", "keys"], ["push", "-q", "-u", "origin", "HEAD"]):
            r = run(["git", "-C", str(self.a["repo"]), *c], env=self.a["env"])
            self.assertEqual(r.returncode, 0, r.stderr)
        run(["git", "clone", "-q", str(self.remote), str(self.b["repo"])], env=self.b["env"])

    def tearDown(self):
        import shutil
        shutil.rmtree(self.tmp, ignore_errors=True)

    def machine(self, name):
        home = self.tmp / f"home-{name}"
        home.mkdir()
        key = home / "identity"
        run(["ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-f", str(key)])
        repo = home / "repo"
        env = {
            **os.environ,
            "HOME": str(home),
            "GIT_CONFIG_GLOBAL": "/dev/null",
            "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@example.test",
            "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@example.test",
            "HATDOTS_SF_HOME": str(repo),
            "HATDOTS_SF_IDENTITY": str(key),
            "HATDOTS_SSH_CONFIG": str(home / "dot-ssh" / "config"),
        }
        if name == "a":
            run(["git", "clone", "-q", str(self.remote), str(repo)], env=env)
        return {"name": name, "home": home, "key": key, "repo": repo, "env": env,
                "cfg": home / "dot-ssh" / "config"}

    def hat(self, m, *args):
        return run([str(SSH), *args], env=m["env"])

    def put(self, m, text):
        m["cfg"].parent.mkdir(exist_ok=True)
        m["cfg"].write_text(text)

    def no_leak(self, r):
        self.assertNotIn("secret-box", r.stdout + r.stderr)
        self.assertNotIn("10.9.8.7", r.stdout + r.stderr)
        self.assertNotIn("topsecretuser", r.stdout + r.stderr)

    def test_roundtrip_second_machine(self):
        self.put(self.a, SECRET)
        r = self.hat(self.a, "save")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.no_leak(r)
        stored = (self.a["repo"] / "ssh-config.age").read_bytes()
        self.assertNotIn(b"secret-box", stored)
        r = self.hat(self.b, "sync")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.no_leak(r)
        self.assertEqual(self.b["cfg"].read_text(), SECRET)
        self.assertEqual(stat.S_IMODE(self.b["cfg"].stat().st_mode), 0o600)
        self.assertEqual(stat.S_IMODE(self.b["cfg"].parent.stat().st_mode), 0o700)

    def test_sync_backs_up_differing_config(self):
        self.put(self.a, SECRET)
        self.assertEqual(self.hat(self.a, "save").returncode, 0)
        self.put(self.b, "Host old\n")
        r = self.hat(self.b, "sync")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.no_leak(r)
        self.assertEqual(self.b["cfg"].read_text(), SECRET)
        baks = list(self.b["cfg"].parent.glob("config.bak-*"))
        self.assertEqual(len(baks), 1)
        self.assertEqual(baks[0].read_text(), "Host old\n")
        self.assertEqual(stat.S_IMODE(baks[0].stat().st_mode), 0o600)

    def test_sync_same_config_makes_no_backup(self):
        self.put(self.a, SECRET)
        self.hat(self.a, "save")
        self.hat(self.b, "sync")
        self.assertEqual(self.hat(self.b, "sync").returncode, 0)
        self.assertEqual(list(self.b["cfg"].parent.glob("config.bak-*")), [])

    def test_status_same_and_differ(self):
        self.put(self.a, SECRET)
        self.hat(self.a, "save")
        r = self.hat(self.a, "status")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("igual", r.stdout)
        self.no_leak(r)
        self.put(self.a, SECRET + "Host more\n")
        r = self.hat(self.a, "status")
        self.assertEqual(r.returncode, 1)
        self.assertIn("difiere", r.stdout + r.stderr)
        self.no_leak(r)

    def test_save_without_config_fails_and_commits_nothing(self):
        r = self.hat(self.a, "save")
        self.assertNotEqual(r.returncode, 0)
        self.assertFalse((self.a["repo"] / "ssh-config.age").exists())

    def test_rekey_allows_new_recipient(self):
        self.put(self.a, SECRET)
        self.assertEqual(self.hat(self.a, "save").returncode, 0)
        # Register a third machine after the first save (like hat-sf init elsewhere).
        c = self.machine("c")
        pub = run(["ssh-keygen", "-y", "-f", str(c["key"])]).stdout
        (self.a["repo"] / "recipients" / "c.pub").write_text(pub)
        for cmd in (["add", "recipients/c.pub"], ["commit", "-qm", "c"], ["push", "-q"]):
            self.assertEqual(run(["git", "-C", str(self.a["repo"]), *cmd], env=self.a["env"]).returncode, 0)
        r = self.hat(self.a, "rekey")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.no_leak(r)
        run(["git", "clone", "-q", str(self.remote), str(c["repo"])], env=c["env"])
        # Point c's env at the clone (machine() left repo empty for non-a).
        c["env"] = {**c["env"], "HATDOTS_SF_HOME": str(c["repo"])}
        r = self.hat(c, "sync")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(c["cfg"].read_text(), SECRET)

    def test_unknown_command(self):
        self.assertEqual(self.hat(self.a, "nope").returncode, 2)
        self.assertEqual(self.hat(self.a).returncode, 2)


if __name__ == "__main__":
    unittest.main()

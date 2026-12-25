"""Tests for common/bin/hat-env.

Real age, git and ssh-keygen. Two "machines" (fresh HOME, own throwaway key)
share a local bare git repo as remote. Real files are never touched.
"""
import os
import shutil
import stat
import subprocess
import tempfile
import unittest
from pathlib import Path

HAT_ENV = Path(__file__).resolve().parents[1] / "hat-env"
SECRET = "TOKEN=topsecretvalue\n"


def run(args, env=None):
    return subprocess.run(args, env=env, text=True, capture_output=True, timeout=30)


class HatEnv(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.remote = self.tmp / "remote.git"
        run(["git", "init", "-q", "--bare", "-b", "main", str(self.remote)])
        self.a = self.machine("a")
        run(["git", "clone", "-q", str(self.remote), str(self.a["repo"])], self.a["env"])
        self.b = self.machine("b")
        (self.a["repo"] / "recipients").mkdir()
        self.register(self.a)
        self.register(self.b)
        run(["git", "clone", "-q", str(self.remote), str(self.b["repo"])], self.b["env"])

    def machine(self, name):
        home = self.tmp / f"home-{name}"
        (home / ".config").mkdir(parents=True)
        key = home / "identity"
        run(["ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-f", str(key)])
        env = {
            **os.environ,
            "HOME": str(home),
            "GIT_CONFIG_GLOBAL": "/dev/null",
            "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@example.test",
            "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@example.test",
            "HATDOTS_SF_HOME": str(home / "repo"),
            "HATDOTS_SF_IDENTITY": str(key),
        }
        return {"name": name, "key": key, "repo": home / "repo", "env": env, "dir": home / ".config"}

    def register(self, m):
        pub = run(["ssh-keygen", "-y", "-f", str(m["key"])]).stdout
        (self.a["repo"] / "recipients" / f"{m['name']}.pub").write_text(pub)
        for c in (["add", "recipients"], ["commit", "-qm", "key"], ["push", "-q", "-u", "origin", "HEAD"]):
            r = run(["git", "-C", str(self.a["repo"]), *c], self.a["env"])
            self.assertEqual(r.returncode, 0, r.stderr)

    def hat(self, m, *args, code=0):
        r = run([str(HAT_ENV), *args], m["env"])
        out = r.stdout + r.stderr
        self.assertEqual(r.returncode, code, out)
        self.assertNotIn("topsecret", out)
        return out

    def head(self):
        return run(["git", "-C", str(self.remote), "rev-parse", "main"]).stdout

    def share(self):
        (self.a["dir"] / "one.env").write_text(SECRET)
        self.hat(self.a, "save")
        self.hat(self.b, "sync")

    def test_roundtrip_only_env_files_encrypted(self):
        (self.a["dir"] / "one.env").write_text(SECRET)
        (self.a["dir"] / "two words.env").write_text("X=2\n")
        (self.a["dir"] / "other.txt").write_text("no\n")
        self.hat(self.a, "save")
        stored = sorted(p.name for p in (self.a["repo"] / "env").iterdir())
        self.assertEqual(stored, ["one.env.age", "two words.env.age"])
        self.assertNotIn(b"topsecret", (self.a["repo"] / "env/one.env.age").read_bytes())
        self.hat(self.b, "sync")
        got = self.b["dir"] / "one.env"
        self.assertEqual(got.read_text(), SECRET)
        self.assertEqual(stat.S_IMODE(got.stat().st_mode), 0o600)
        self.assertEqual((self.b["dir"] / "two words.env").read_text(), "X=2\n")
        self.hat(self.b, "status")

    def test_save_without_changes_commits_nothing(self):
        self.share()
        head = self.head()
        self.assertIn("Sin cambios", self.hat(self.a, "save"))
        self.assertEqual(self.head(), head)

    def test_edits_travel_both_ways_with_backup(self):
        self.share()
        (self.b["dir"] / "one.env").write_text("TOKEN=topsecret-b\n")
        self.hat(self.b, "save")
        self.hat(self.a, "sync")
        self.assertEqual((self.a["dir"] / "one.env").read_text(), "TOKEN=topsecret-b\n")
        baks = list(self.a["dir"].glob("one.env.bak-*"))
        self.assertEqual([b.read_text() for b in baks], [SECRET])
        self.assertEqual(stat.S_IMODE(baks[0].stat().st_mode), 0o600)

    def test_save_refuses_to_overwrite_a_newer_stored_file(self):
        self.share()
        (self.b["dir"] / "one.env").write_text("TOKEN=topsecret-b\n")
        self.hat(self.b, "save")
        head = self.head()
        (self.a["dir"] / "one.env").write_text("TOKEN=topsecret-a\n")
        self.assertIn("one.env", self.hat(self.a, "save", code=1))
        self.assertEqual(self.head(), head)
        self.assertEqual((self.a["dir"] / "one.env").read_text(), "TOKEN=topsecret-a\n")

    def test_sync_keeps_unsaved_local_edits(self):
        self.share()
        (self.b["dir"] / "one.env").write_text("TOKEN=topsecret-b\n")
        self.assertIn("hat-env save", self.hat(self.b, "sync"))
        self.assertEqual((self.b["dir"] / "one.env").read_text(), "TOKEN=topsecret-b\n")

    def test_missing_local_file_is_not_deleted_from_the_repo(self):
        self.share()
        (self.b["dir"] / "one.env").unlink()
        self.hat(self.b, "save")
        self.assertIn("one.env", self.hat(self.b, "status", code=1))
        self.hat(self.b, "sync")
        self.assertEqual((self.b["dir"] / "one.env").read_text(), SECRET)

    def test_failed_push_recovers_after_the_remote_advances(self):
        self.share()
        (self.a["dir"] / "one.env").write_text("TOKEN=topsecret-2\n")
        (self.a["repo"] / "unrelated").write_text("staged\n")
        run(["git", "-C", str(self.a["repo"]), "add", "unrelated"])
        hook = self.remote / "hooks/pre-receive"
        hook.parent.mkdir(exist_ok=True)
        hook.write_text("#!/bin/sh\nexit 1\n")
        hook.chmod(0o755)
        for command in ("save", "rekey"):
            self.hat(self.a, command, code=1)
            status = run(["git", "-C", str(self.a["repo"]), "status", "-sb"]).stdout
            self.assertEqual(status, "## main...origin/main\nA  unrelated\n")
        hook.unlink()
        (self.b["dir"] / "two.env").write_text("X=2\n")
        self.hat(self.b, "save")
        self.hat(self.a, "save")
        self.hat(self.b, "sync")
        self.assertEqual((self.b["dir"] / "one.env").read_text(), "TOKEN=topsecret-2\n")

    def test_unpushed_commits_from_other_tools_are_kept(self):
        self.share()
        run(["git", "-C", str(self.a["repo"]), "commit", "-q", "--allow-empty", "-m", "other"], self.a["env"])
        self.hat(self.a, "sync")
        log = run(["git", "-C", str(self.a["repo"]), "log", "-1", "--format=%s"]).stdout
        self.assertEqual(log, "other\n")

    def test_interrupted_push_is_retried(self):
        self.interrupted_push("one.env")

    def test_interrupted_push_with_accents_is_retried(self):
        self.interrupted_push("año.env")

    def test_interrupted_push_under_another_commit_is_retried(self):
        self.interrupted_push("one.env", other_commit=True)

    def interrupted_push(self, name, other_commit=False):
        self.share()
        (self.a["dir"] / name).write_text("TOKEN=topsecret-2\n")
        hook = self.a["repo"] / ".git/hooks/pre-push"
        hook.parent.mkdir(exist_ok=True)
        hook.write_text("#!/bin/sh\nkill -9 0\n")
        hook.chmod(0o755)
        r = subprocess.run([str(HAT_ENV), "save"], env=self.a["env"], capture_output=True,
                           start_new_session=True, timeout=30)
        self.assertNotEqual(r.returncode, 0)
        hook.unlink()
        if other_commit:
            run(["git", "-C", str(self.a["repo"]), "commit", "-q", "--allow-empty", "-m", "other"], self.a["env"])
        else:
            (self.b["dir"] / "two.env").write_text("X=2\n")
            self.hat(self.b, "save")
        self.hat(self.a, "save")
        self.hat(self.b, "sync")
        self.assertEqual((self.b["dir"] / name).read_text(), "TOKEN=topsecret-2\n")

    def test_push_that_lands_but_reports_failure_counts_as_saved(self):
        self.share()
        (self.a["dir"] / "one.env").write_text("TOKEN=topsecret-2\n")
        fake = self.tmp / "bin"
        fake.mkdir()
        (fake / "git").write_text(
            f'#!/bin/sh\n"{shutil.which("git")}" "$@" || exit\ncase "$*" in *" push "*) exit 1 ;; esac\n')
        (fake / "git").chmod(0o755)
        a = {**self.a, "env": {**self.a["env"], "PATH": f"{fake}:{os.environ['PATH']}"}}
        self.hat(a, "save")
        (self.a["dir"] / "one.env").write_text("TOKEN=topsecret-3\n")
        self.hat(self.a, "save")

    def test_dangling_link_does_not_stop_the_other_files(self):
        (self.a["dir"] / "one.env").write_text(SECRET)
        (self.a["dir"] / "two.env").write_text("X=2\n")
        self.hat(self.a, "save")
        (self.b["dir"] / "one.env").symlink_to(self.tmp / "gone/one.env")
        self.assertIn("one.env", self.hat(self.b, "sync", code=1))
        self.assertEqual((self.b["dir"] / "two.env").read_text(), "X=2\n")

    def test_save_that_fails_midway_recovers(self):
        self.share()
        (self.a["dir"] / "one.env").write_text("TOKEN=topsecret-2\n")
        (self.a["dir"] / "two.env").write_text("X=2\n")
        fake = self.tmp / "bin"
        fake.mkdir()
        (fake / "age").write_text(
            '#!/bin/sh\ncase "$*" in *-R*two.env) exit 1 ;; esac\n'
            f'exec "{shutil.which("age")}" "$@"\n')
        (fake / "age").chmod(0o755)
        broken = {**self.a, "env": {**self.a["env"], "PATH": f"{fake}:{os.environ['PATH']}"}}
        self.hat(broken, "save", code=1)
        (self.b["dir"] / "one.env").write_text("TOKEN=topsecret-b\n")
        self.hat(self.b, "save")
        self.assertIn("one.env", self.hat(self.a, "save", code=1))
        self.hat(self.a, "sync")
        self.assertEqual((self.a["dir"] / "one.env").read_text(), "TOKEN=topsecret-b\n")

    def test_sync_writes_through_a_symlink(self):
        self.share()
        real = self.tmp / "real.env"
        real.write_text(SECRET)
        link = self.b["dir"] / "one.env"
        link.unlink()
        link.symlink_to(real)
        (self.a["dir"] / "one.env").write_text("TOKEN=topsecret-2\n")
        self.hat(self.a, "save")
        self.hat(self.b, "sync")
        self.assertTrue(link.is_symlink())
        self.assertEqual(real.read_text(), "TOKEN=topsecret-2\n")

    def test_backups_in_the_same_second_are_all_kept(self):
        self.share()
        fake = self.tmp / "bin"
        fake.mkdir()
        (fake / "date").write_text("#!/bin/sh\necho 20260101-000000\n")
        (fake / "date").chmod(0o755)
        b = {**self.b, "env": {**self.b["env"], "PATH": f"{fake}:{os.environ['PATH']}"}}
        for n in ("2", "3"):
            (self.a["dir"] / "one.env").write_text(f"TOKEN=topsecret-{n}\n")
            self.hat(self.a, "save")
            self.hat(b, "sync")
        baks = sorted(p.read_text() for p in self.b["dir"].glob("one.env.bak-*"))
        self.assertEqual(baks, ["TOKEN=topsecret-2\n", SECRET])

    def test_rekey_lets_a_new_machine_in(self):
        self.share()
        c = self.machine("c")
        self.register(c)
        run(["git", "clone", "-q", str(self.remote), str(c["repo"])], c["env"])
        self.hat(c, "sync", code=1)
        self.assertFalse((c["dir"] / "one.env").exists())
        self.hat(self.a, "rekey")
        self.hat(c, "sync")
        self.assertEqual((c["dir"] / "one.env").read_text(), SECRET)

    def test_bad_usage(self):
        self.hat(self.a, "nope", code=2)
        self.hat(self.a, code=2)
        self.hat(self.a, "save", "extra", code=2)


if __name__ == "__main__":
    unittest.main()

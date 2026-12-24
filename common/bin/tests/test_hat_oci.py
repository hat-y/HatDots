"""Tests for common/bin/hat-oci.

Real age, git, tar. Two throwaway "machines" share a local bare git remote.
Never touches the real ~/.oci or ~/.config/hatdots: every path is under a temp HOME.
Secrets in fixtures must not appear in command stdout/stderr or age ciphertext.
"""
import os
import re
import stat
import subprocess
import tempfile
import unittest
from pathlib import Path

OCI = Path(__file__).resolve().parents[1] / "hat-oci"

TENANCY = "ocid1.tenancy.oc1..SECRET_TENANCY_BLOB_TEST_ONLY"
USER = "ocid1.user.oc1..SECRET_USER_BLOB_TEST_ONLY"
FINGERPRINT = "aa:bb:cc:dd:ee:ff:00:11:22:33:44:55:66:77:88:99"
API_PEM = "-----BEGIN PRIVATE KEY-----\nSECRET_API_KEY_MATERIAL_TEST_ONLY\n-----END PRIVATE KEY-----\n"
ENV_SECRET = "OCIR_AUTH_TOKEN=SECRET_OCIR_TOKEN_TEST_ONLY\nVM_HOST=10.9.8.7\n"


def run(args, env=None, cwd=None):
    return subprocess.run(args, env=env, cwd=cwd, text=True, capture_output=True, timeout=30)


class HatOci(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.remote = self.tmp / "remote.git"
        run(["git", "init", "-q", "--bare", "-b", "main", str(self.remote)])
        self.a = self.machine("a")
        self.b = self.machine("b")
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
        oci_dir = home / ".oci"
        env_dir = home / ".config" / "oci"
        oci_dir.mkdir()
        env = {
            **os.environ,
            "HOME": str(home),
            "GIT_CONFIG_GLOBAL": "/dev/null",
            "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@example.test",
            "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@example.test",
            "HATDOTS_SF_HOME": str(repo),
            "HATDOTS_SF_IDENTITY": str(key),
            "HATDOTS_OCI_CONFIG": str(oci_dir / "config"),
            "HATDOTS_OCI_DIR": str(oci_dir),
            "HATDOTS_OCI_ENV_DIR": str(env_dir),
        }
        if name == "a":
            run(["git", "clone", "-q", str(self.remote), str(repo)], env=env)
        return {
            "name": name, "home": home, "key": key, "repo": repo, "env": env,
            "oci_dir": oci_dir, "cfg": oci_dir / "config", "env_dir": env_dir,
            "api_key": oci_dir / "facundo_gayoso_private.pem",
        }

    def hat(self, m, *args):
        return run([str(OCI), *args], env=m["env"])

    def seed(self, m, with_env=True):
        m["api_key"].write_text(API_PEM)
        m["api_key"].chmod(0o600)
        # Absolute key_file like a real machine; save must normalize to ~/.oci/...
        m["cfg"].write_text(
            "[DEFAULT]\n"
            f"user={USER}\n"
            f"fingerprint={FINGERPRINT}\n"
            f"key_file={m['api_key']}\n"
            f"tenancy={TENANCY}\n"
            "region=sa-saopaulo-1\n"
        )
        m["cfg"].chmod(0o600)
        if with_env:
            m["env_dir"].mkdir(parents=True, exist_ok=True)
            (m["env_dir"] / "env").write_text(ENV_SECRET)
            (m["env_dir"] / "env").chmod(0o600)
            (m["env_dir"] / "env.demo-vantegrate").write_text(ENV_SECRET + "API_HOST=demo.test\n")
            (m["env_dir"] / "env.demo-vantegrate").chmod(0o600)

    def no_leak(self, r):
        blob = r.stdout + r.stderr
        for secret in (
            "SECRET_TENANCY", "SECRET_USER", "SECRET_API_KEY", "SECRET_OCIR",
            TENANCY, USER, "10.9.8.7", FINGERPRINT,
        ):
            self.assertNotIn(secret, blob)

    def test_roundtrip_second_machine(self):
        self.seed(self.a)
        r = self.hat(self.a, "save")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.no_leak(r)
        for name in ("oci-config.age", "oci-api-key.age", "oci-env.age"):
            stored = (self.a["repo"] / name).read_bytes()
            self.assertNotIn(b"SECRET_", stored)
            self.assertNotIn(TENANCY.encode(), stored)

        r = self.hat(self.b, "sync")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.no_leak(r)

        cfg = self.b["cfg"].read_text()
        self.assertIn("key_file=~/.oci/facundo_gayoso_private.pem", cfg)
        self.assertIn(TENANCY, cfg)
        self.assertEqual(stat.S_IMODE(self.b["cfg"].stat().st_mode), 0o600)
        self.assertEqual(self.b["api_key"].read_text(), API_PEM)
        self.assertEqual(stat.S_IMODE(self.b["api_key"].stat().st_mode), 0o600)
        self.assertEqual((self.b["env_dir"] / "env").read_text(), ENV_SECRET)
        self.assertTrue((self.b["env_dir"] / "env.demo-vantegrate").exists())

    def test_sync_backs_up_differing_config(self):
        self.seed(self.a)
        self.assertEqual(self.hat(self.a, "save").returncode, 0)
        self.seed(self.b, with_env=False)
        self.b["cfg"].write_text("[DEFAULT]\nuser=old\nkey_file=~/.oci/facundo_gayoso_private.pem\n")
        self.b["api_key"].write_text("OLD KEY\n")
        r = self.hat(self.b, "sync")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.no_leak(r)
        self.assertIn(TENANCY, self.b["cfg"].read_text())
        baks = list(self.b["oci_dir"].glob("config.bak-*"))
        self.assertEqual(len(baks), 1)
        self.assertIn("user=old", baks[0].read_text())

    def test_status_same_and_differ(self):
        self.seed(self.a)
        self.hat(self.a, "save")
        r = self.hat(self.a, "status")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertTrue(re.search(r"igual", r.stdout))
        self.no_leak(r)
        self.a["cfg"].write_text(self.a["cfg"].read_text() + "pass_phrase=nope\n")
        r = self.hat(self.a, "status")
        self.assertEqual(r.returncode, 1)
        self.assertIn("difiere", r.stdout + r.stderr)
        self.no_leak(r)

    def test_env_compares_contents_not_archive_metadata(self):
        self.seed(self.a)
        self.assertEqual(self.hat(self.a, "save").returncode, 0)
        env = self.a["env_dir"] / "env"
        os.utime(env, (1_000_000_000, 1_000_000_000))
        head = run(["git", "-C", str(self.a["repo"]), "rev-parse", "HEAD"]).stdout

        r = self.hat(self.a, "status")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        r = self.hat(self.a, "save")
        self.assertIn("Sin cambios", r.stdout)
        self.assertEqual(run(["git", "-C", str(self.a["repo"]), "rev-parse", "HEAD"]).stdout, head)

        env.write_text(ENV_SECRET + "NEW=1\n")
        r = self.hat(self.a, "status")
        self.assertEqual(r.returncode, 1)
        self.assertIn("env: local y guardado difieren", r.stderr)
        self.no_leak(r)
        env.write_text(ENV_SECRET)
        env.rename(self.a["env_dir"] / "env.other")
        self.assertEqual(self.hat(self.a, "status").returncode, 1)

    def test_config_with_tilde_key_file(self):
        self.seed(self.a)
        cfg = self.a["cfg"].read_text().replace(str(self.a["api_key"]), "~/.oci/facundo_gayoso_private.pem")
        self.a["cfg"].write_text(cfg)
        for command in ("save", "status"):
            r = self.hat(self.a, command)
            self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            self.no_leak(r)
        self.assertEqual(self.a["cfg"].read_text(), cfg)

    def test_save_without_config_fails(self):
        r = self.hat(self.a, "save")
        self.assertNotEqual(r.returncode, 0)
        self.assertFalse((self.a["repo"] / "oci-config.age").exists())

    def test_unknown_command(self):
        self.assertEqual(self.hat(self.a, "nope").returncode, 2)
        self.assertEqual(self.hat(self.a).returncode, 2)


if __name__ == "__main__":
    unittest.main()

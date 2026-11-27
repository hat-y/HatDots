"""Tests for common/bin/hat-sf-export and hat-sf-import.

Both scripts run against fake `sf` and `age` executables put first on PATH,
so no real org, token or passphrase is ever involved. The fake `age` stores
its input behind a marker instead of encrypting, which lets the tests check
exactly what would be encrypted without a passphrase prompt.
"""
import json
import os
import stat
import subprocess
import tempfile
import unittest
from pathlib import Path

BIN = Path(__file__).resolve().parents[1]
EXPORT = BIN / "hat-sf-export"
IMPORT = BIN / "hat-sf-import"

FAKE_SF = r"""#!/usr/bin/env bash
# Fake sf: answers from $FAKE_SF_DIR fixtures and logs every call.
printf '%s\n' "$*" >> "$FAKE_SF_DIR/calls.log"
case "$1 $2" in
"alias list") cat "$FAKE_SF_DIR/aliases.json" ;;
"config get") cat "$FAKE_SF_DIR/default.json" ;;
"config set") [ -f "$FAKE_SF_DIR/config-set-fails" ] && exit 1; exit 0 ;;
"org auth")
	alias="$5"
	[ "$4" = "-o" ] || exit 9
	if [ -f "$FAKE_SF_DIR/url.$alias" ]; then
		printf '{"status":0,"result":{"sfdxAuthUrl":"%s"}}' "$(cat "$FAKE_SF_DIR/url.$alias")"
	else
		printf '{"status":1,"name":"NoAuthUrl"}'; exit 1
	fi ;;
"org login")
	stdin="$(cat)"
	printf 'STDIN %s\n' "$stdin" >> "$FAKE_SF_DIR/calls.log"
	case " $* " in *" fail-me "*) exit 1 ;; esac ;;
*) exit 3 ;;
esac
"""

FAKE_AGE = r"""#!/usr/bin/env bash
# Fake age: -p -o FILE stores stdin behind a marker; -d FILE strips it.
if [ "$1" = "-p" ] && [ "$2" = "-o" ]; then
	{ printf 'FAKE-AGE\n'; cat; } > "$3"
elif [ "$1" = "-d" ]; then
	head -1 "$2" | grep -qx 'FAKE-AGE' || { echo "age: bad file" >&2; exit 1; }
	tail -n +2 "$2"
else
	exit 7
fi
"""


def _exe(path: Path, body: str) -> None:
    path.write_text(body)
    path.chmod(path.stat().st_mode | stat.S_IXUSR)


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.fake = self.tmp / "fake"
        self.fake.mkdir()
        self.bin = self.tmp / "bin"
        self.bin.mkdir()
        _exe(self.bin / "sf", FAKE_SF)
        _exe(self.bin / "age", FAKE_AGE)
        self.home = self.tmp / "home"
        self.home.mkdir()
        self.env = {
            **os.environ,
            "PATH": f"{self.bin}:{os.environ['PATH']}",
            "FAKE_SF_DIR": str(self.fake),
            "HOME": str(self.home),
        }
        self.set_default(None)

    def set_aliases(self, pairs):
        data = {"status": 0, "result": [{"alias": a, "value": u} for a, u in pairs]}
        (self.fake / "aliases.json").write_text(json.dumps(data))

    def set_url(self, alias, url):
        (self.fake / f"url.{alias}").write_text(url)

    def set_default(self, alias):
        result = [{"name": "target-org", "value": alias, "success": True}] if alias else []
        (self.fake / "default.json").write_text(json.dumps({"status": 0, "result": result}))

    def run_cmd(self, script, *args):
        return subprocess.run([str(script), *args], env=self.env, text=True,
                              capture_output=True, timeout=20)

    def calls(self):
        log = self.fake / "calls.log"
        return log.read_text().splitlines() if log.exists() else []


class Export(Base):
    def test_exports_every_alias_and_default_encrypted(self):
        self.set_aliases([("dapsa-prod", "a@x.com"), ("vantegrate", "v@x.com"),
                          ("sellium-console", "v@x.com")])
        self.set_url("dapsa-prod", "force://id:sec:tok1@dapsa.my.salesforce.com")
        self.set_url("vantegrate", "force://id:sec:tok2@v.my.salesforce.com")
        self.set_url("sellium-console", "force://id:sec:tok2@v.my.salesforce.com")
        self.set_default("vantegrate")
        out = self.tmp / "orgs.age"

        r = self.run_cmd(EXPORT, str(out))

        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(out.read_text().splitlines(), [
            "FAKE-AGE",
            "# hat-sf-orgs v1",
            "default vantegrate",
            "org dapsa-prod force://id:sec:tok1@dapsa.my.salesforce.com",
            "org vantegrate force://id:sec:tok2@v.my.salesforce.com",
            "org sellium-console force://id:sec:tok2@v.my.salesforce.com",
        ])
        self.assertEqual(stat.S_IMODE(out.stat().st_mode), 0o600)
        self.assertNotIn("force://", r.stdout + r.stderr)
        self.assertIn("3 orgs exportadas", r.stdout)

    def test_default_path_is_home_sf_orgs_age(self):
        self.set_aliases([("a", "a@x.com")])
        self.set_url("a", "force://id:sec:tok@a.my.salesforce.com")
        r = self.run_cmd(EXPORT)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertTrue((self.home / "sf-orgs.age").exists())

    def test_alias_without_url_is_skipped_and_reported(self):
        self.set_aliases([("good", "g@x.com"), ("broken", "b@x.com")])
        self.set_url("good", "force://id:sec:tok@g.my.salesforce.com")
        out = self.tmp / "orgs.age"

        r = self.run_cmd(EXPORT, str(out))

        self.assertEqual(r.returncode, 1)
        self.assertIn("broken", r.stderr)
        self.assertIn("1 orgs exportadas, 1 sin exportar", r.stdout + r.stderr)
        self.assertEqual(out.read_text().splitlines()[-1],
                         "org good force://id:sec:tok@g.my.salesforce.com")

    def test_alias_with_space_is_skipped_and_file_still_imports(self):
        self.set_aliases([("my alias", "m@x.com"), ("good", "g@x.com")])
        self.set_url("good", "force://id:sec:tok@g.my.salesforce.com")
        out = self.tmp / "orgs.age"

        r = self.run_cmd(EXPORT, str(out))

        self.assertEqual(r.returncode, 1)
        self.assertIn("'my alias'", r.stderr)
        self.assertIn("1 orgs exportadas, 1 sin exportar", r.stdout)
        self.assertNotIn("-o my alias", "\n".join(self.calls()))
        r2 = self.run_cmd(IMPORT, str(out))
        self.assertEqual(r2.returncode, 0, r2.stderr)
        self.assertIn("org login sfdx-url --sfdx-url-stdin - --alias good", self.calls())

    def test_refuses_to_overwrite_existing_file(self):
        self.set_aliases([("a", "a@x.com")])
        self.set_url("a", "force://id:sec:tok@a.my.salesforce.com")
        out = self.tmp / "orgs.age"
        out.write_text("keep me")

        r = self.run_cmd(EXPORT, str(out))

        self.assertEqual(r.returncode, 1)
        self.assertIn("ya existe", r.stderr)
        self.assertEqual(out.read_text(), "keep me")
        self.assertEqual(self.calls(), [])

    def test_no_orgs_writes_nothing(self):
        self.set_aliases([])
        out = self.tmp / "orgs.age"
        r = self.run_cmd(EXPORT, str(out))
        self.assertEqual(r.returncode, 1)
        self.assertFalse(out.exists())

    def test_help(self):
        r = self.run_cmd(EXPORT, "--help")
        self.assertEqual(r.returncode, 0)
        self.assertIn("Uso: hat-sf-export", r.stdout)
        self.assertEqual(self.calls(), [])


class Import(Base):
    def write_bundle(self, lines, name="orgs.age"):
        path = self.tmp / name
        path.write_text("FAKE-AGE\n" + "\n".join(lines) + "\n")
        return path

    def test_logs_in_every_alias_via_stdin_and_sets_default(self):
        f = self.write_bundle([
            "# hat-sf-orgs v1",
            "default vantegrate",
            "org dapsa-prod force://id:sec:tok1@dapsa.my.salesforce.com",
            "org vantegrate force://id:sec:tok2@v.my.salesforce.com",
        ])

        r = self.run_cmd(IMPORT, str(f))

        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.calls(), [
            "org login sfdx-url --sfdx-url-stdin - --alias dapsa-prod",
            "STDIN force://id:sec:tok1@dapsa.my.salesforce.com",
            "org login sfdx-url --sfdx-url-stdin - --alias vantegrate",
            "STDIN force://id:sec:tok2@v.my.salesforce.com",
            "config set target-org vantegrate --global",
        ])
        self.assertNotIn("force://", r.stdout + r.stderr)
        self.assertIn("2 orgs importadas", r.stdout)
        self.assertTrue(f.exists())

    def test_default_path_is_home_sf_orgs_age(self):
        (self.home / "sf-orgs.age").write_text(
            "FAKE-AGE\norg a force://id:sec:tok@a.my.salesforce.com\n")
        r = self.run_cmd(IMPORT)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("org login sfdx-url --sfdx-url-stdin - --alias a", self.calls())

    def test_failed_login_is_reported_and_others_continue(self):
        f = self.write_bundle([
            "org fail-me force://id:sec:tok@f.my.salesforce.com",
            "org ok force://id:sec:tok@o.my.salesforce.com",
        ])
        r = self.run_cmd(IMPORT, str(f))
        self.assertEqual(r.returncode, 1)
        self.assertIn("fail-me", r.stderr)
        self.assertIn("sf org login web --alias fail-me", r.stderr)
        self.assertIn("1 orgs importadas, 1 con error", r.stdout + r.stderr)
        self.assertIn("org login sfdx-url --sfdx-url-stdin - --alias ok", self.calls())

    def test_default_not_set_when_its_login_failed(self):
        f = self.write_bundle([
            "default fail-me",
            "org fail-me force://id:sec:tok@f.my.salesforce.com",
        ])
        r = self.run_cmd(IMPORT, str(f))
        self.assertEqual(r.returncode, 1)
        self.assertFalse(any(c.startswith("config set") for c in self.calls()))

    def test_failed_default_set_is_reported(self):
        (self.fake / "config-set-fails").write_text("")
        f = self.write_bundle([
            "default a",
            "org a force://id:sec:tok@a.my.salesforce.com",
        ])
        r = self.run_cmd(IMPORT, str(f))
        self.assertEqual(r.returncode, 1)
        self.assertIn("No se pudo fijar la org por defecto", r.stderr)
        self.assertIn("1 con error", r.stdout)

    def test_glob_characters_are_not_expanded(self):
        (self.tmp / "zzz").write_text("")
        f = self.write_bundle(["org * force://id:sec:tok@a.my.salesforce.com"])
        r = self.run_cmd(IMPORT, str(f))
        self.assertEqual(r.returncode, 1)
        self.assertIn("línea 1", r.stderr)
        self.assertEqual(self.calls(), [])

    def test_malformed_lines_are_rejected_without_login(self):
        f = self.write_bundle([
            "org bad;alias force://id:sec:tok@a.my.salesforce.com",
            "org nourl https://not-an-auth-url",
            "something else",
        ])
        r = self.run_cmd(IMPORT, str(f))
        self.assertEqual(r.returncode, 1)
        self.assertIn("línea 1", r.stderr)
        self.assertIn("línea 2", r.stderr)
        self.assertIn("línea 3", r.stderr)
        self.assertEqual(self.calls(), [])
        self.assertNotIn("force://", r.stdout + r.stderr)

    def test_missing_file(self):
        r = self.run_cmd(IMPORT, str(self.tmp / "nope.age"))
        self.assertEqual(r.returncode, 1)
        self.assertIn("no existe", r.stderr)
        self.assertEqual(self.calls(), [])

    def test_bad_decrypt_logs_in_nothing(self):
        bad = self.tmp / "bad.age"
        bad.write_text("garbage\n")
        r = self.run_cmd(IMPORT, str(bad))
        self.assertEqual(r.returncode, 1)
        self.assertEqual(self.calls(), [])

    def test_help(self):
        r = self.run_cmd(IMPORT, "--help")
        self.assertEqual(r.returncode, 0)
        self.assertIn("Uso: hat-sf-import", r.stdout)
        self.assertEqual(self.calls(), [])


if __name__ == "__main__":
    unittest.main()

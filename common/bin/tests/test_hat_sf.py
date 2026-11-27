"""Tests for common/bin/hat-sf.

sf, age, git and hostname are fakes at the front of PATH. ssh-keygen and jq
are the real ones. The fake age stores plaintext behind a marker so tests can
check the bundle without a real key exchange. No real org or token is used.
"""
import json
import os
import stat
import subprocess
import tempfile
import unittest
from pathlib import Path

BIN = Path(__file__).resolve().parents[1]
SF = BIN / "hat-sf"

FAKE_SF = r"""#!/usr/bin/env bash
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
	case " $* " in
	*" web "*)
		prev=""
		al=""
		for arg in "$@"; do
			if [ "$prev" = "--alias" ]; then al="$arg"; fi
			prev="$arg"
		done
		[ -n "$al" ] || exit 4
		tmp="$(mktemp)"
		jq --arg a "$al" '.result += [{"alias":$a,"value":"added"}]' \
			"$FAKE_SF_DIR/aliases.json" > "$tmp"
		mv "$tmp" "$FAKE_SF_DIR/aliases.json"
		printf '%s' "force://id:sec:tok@$al.example" > "$FAKE_SF_DIR/url.$al"
		exit 0
		;;
	esac
	stdin="$(cat)"
	printf 'STDIN %s\n' "$stdin" >> "$FAKE_SF_DIR/calls.log"
	case " $* " in *" fail-me "*) exit 1 ;; esac
	;;
*) exit 3 ;;
esac
"""

FAKE_AGE = r"""#!/usr/bin/env bash
printf '%s\n' "$*" >> "$FAKE_AGE_LOG"
mode=""
out=""
identity=""
file=""
recs=()
while [ $# -gt 0 ]; do
	case "$1" in
	-R) recs+=("$2"); shift 2 ;;
	-o) out="$2"; shift 2 ;;
	-d) mode=decrypt; shift ;;
	-i) identity="$2"; shift 2 ;;
	-*) echo "age: bad flag $1" >&2; exit 7 ;;
	*) file="$1"; shift ;;
	esac
done

if [ "$mode" = "decrypt" ]; then
	[ -n "$identity" ] && [ -f "$file" ] || { echo "age: bad decrypt" >&2; exit 1; }
	pub="$(ssh-keygen -y -f "$identity" 2>/dev/null)" || { echo "age: bad key" >&2; exit 1; }
	blob="$(printf '%s\n' "$pub" | awk '{print $1,$2}')"
	match=0
	past=0
	body=""
	while IFS= read -r line || [ -n "$line" ]; do
		if [ "$past" -eq 1 ]; then
			body="$body$line"$'\n'
			continue
		fi
		case "$line" in
		FAKE-AGE) ;;
		---) past=1 ;;
		RECIPIENT\ *)
			r="$(printf '%s\n' "${line#RECIPIENT }" | awk '{print $1,$2}')"
			[ "$r" = "$blob" ] && match=1
			;;
		*) echo "age: bad file" >&2; exit 1 ;;
		esac
	done < "$file"
	[ "$match" -eq 1 ] || { echo "age: no matching recipient" >&2; exit 1; }
	printf '%s' "$body"
	exit 0
fi

[ -n "$out" ] && [ "${#recs[@]}" -gt 0 ] || { echo "age: bad encrypt" >&2; exit 1; }
{
	printf '%s\n' "FAKE-AGE"
	for r in "${recs[@]}"; do
		[ -f "$r" ] || { echo "age: missing recipient $r" >&2; exit 1; }
		printf 'RECIPIENT %s\n' "$(awk 'NF { print; exit }' "$r")"
	done
	printf '%s\n' "---"
	cat
} > "$out"
"""

FAKE_GIT = r"""#!/usr/bin/env bash
printf '%s\n' "$*" >> "$FAKE_GIT_STATE/calls.log"
if [ "${1:-}" = "-C" ]; then
	shift 2
fi
cmd="${1:-}"
shift || true
case "$cmd" in
clone) mkdir -p "$2/.git" ;;
checkout) touch "$FAKE_GIT_STATE/has-head" ;;
rev-parse)
	[ "${1:-}" = "--verify" ] || { echo "unexpected rev-parse" >&2; exit 3; }
	[ -f "$FAKE_GIT_STATE/has-head" ]
	;;
add) printf '%s\n' "$*" >> "$FAKE_GIT_STATE/staged" ;;
diff) [ ! -s "$FAKE_GIT_STATE/staged" ] ;;
commit)
	: > "$FAKE_GIT_STATE/staged"
	touch "$FAKE_GIT_STATE/has-head"
	;;
push) ;;
pull)
	if [ -f "$FAKE_GIT_STATE/pull-fails" ]; then
		echo "pull failed" >&2
		exit 1
	fi
	;;
*) echo "unexpected git: $cmd $*" >&2; exit 9 ;;
esac
"""

FAKE_HOSTNAME = "#!/bin/sh\necho testhost\n"


def _exe(path: Path, body: str) -> None:
    path.write_text(body)
    path.chmod(path.stat().st_mode | stat.S_IXUSR)


class HatSf(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.bin = self.tmp / "bin"
        self.bin.mkdir()
        self.fake = self.tmp / "sf"
        self.fake.mkdir()
        self.git_state = self.tmp / "git"
        self.git_state.mkdir()
        self.age_log = self.tmp / "age.log"
        self.age_log.write_text("")
        _exe(self.bin / "sf", FAKE_SF)
        _exe(self.bin / "age", FAKE_AGE)
        _exe(self.bin / "git", FAKE_GIT)
        _exe(self.bin / "hostname", FAKE_HOSTNAME)
        self.home = self.tmp / "home"
        self.home.mkdir()
        self.repo = self.tmp / "repo"
        self.env = {
            **os.environ,
            "PATH": f"{self.bin}:{os.environ['PATH']}",
            "HOME": str(self.home),
            "FAKE_SF_DIR": str(self.fake),
            "FAKE_GIT_STATE": str(self.git_state),
            "FAKE_AGE_LOG": str(self.age_log),
            "HATDOTS_SF_HOME": str(self.repo),
            "HATDOTS_SF_IDENTITY": str(self.home / "sf-identity"),
            "HATDOTS_SF_REMOTE": "https://example.test/hatdots-sf.git",
        }
        self.set_aliases([])
        self.set_default(None)

    def set_aliases(self, pairs):
        data = {"status": 0, "result": [{"alias": a, "value": u} for a, u in pairs]}
        (self.fake / "aliases.json").write_text(json.dumps(data))

    def set_url(self, alias, url):
        (self.fake / f"url.{alias}").write_text(url)

    def set_default(self, alias):
        result = [{"name": "target-org", "value": alias, "success": True}] if alias else []
        (self.fake / "default.json").write_text(json.dumps({"status": 0, "result": result}))

    def cmd(self, *args):
        return subprocess.run([str(SF), *args], env=self.env, text=True,
                              capture_output=True, timeout=20)

    def sf_calls(self):
        log = self.fake / "calls.log"
        return log.read_text() if log.exists() else ""

    def git_calls(self):
        log = self.git_state / "calls.log"
        return log.read_text() if log.exists() else ""

    def clear_logs(self):
        for path in (self.fake / "calls.log", self.git_state / "calls.log", self.age_log):
            if path.exists():
                path.write_text("")
        staged = self.git_state / "staged"
        if staged.exists():
            staged.write_text("")

    def assert_no_secret(self, result):
        blob = result.stdout + result.stderr
        self.assertNotIn("force://", blob)
        self.assertNotIn("PRIVATE KEY", blob)

    def bootstrap(self):
        result = self.cmd("init")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.clear_logs()
        return result

    def write_bundle(self, lines):
        pub = (self.repo / "recipients" / "testhost.pub").read_text().strip()
        text = "FAKE-AGE\n" + f"RECIPIENT {pub}\n---\n" + "\n".join(lines) + "\n"
        (self.repo / "orgs.age").write_text(text)

    def plaintext(self):
        text = (self.repo / "orgs.age").read_text()
        self.assertIn("\n---\n", text)
        return text.split("\n---\n", 1)[1]

    def test_help_and_unknown(self):
        missing = self.cmd()
        self.assertEqual(missing.returncode, 2)
        self.assertIn("hat-sf <comando>", missing.stderr)
        self.assertIn("init", missing.stderr)
        help_ = self.cmd("help")
        self.assertEqual(help_.returncode, 0)
        self.assertIn("sync", help_.stdout)
        unknown = self.cmd("nope")
        self.assertEqual(unknown.returncode, 2)
        self.assertEqual(self.sf_calls(), "")

    def test_init_registers_key_without_committing_it(self):
        result = self.cmd("init")
        self.assertEqual(result.returncode, 0, result.stderr)
        key = Path(self.env["HATDOTS_SF_IDENTITY"])
        self.assertEqual(stat.S_IMODE(key.stat().st_mode), 0o600)
        pub = (self.repo / "recipients" / "testhost.pub").read_text()
        self.assertTrue(pub.startswith("ssh-ed25519 "))
        self.assertNotIn("PRIVATE", pub)
        self.assertTrue((self.repo / "README.md").is_file())
        self.assertIn("commit", self.git_calls())
        self.assertIn("push", self.git_calls())
        self.assertNotIn("sf-identity", self.git_calls())
        for path in self.repo.rglob("*"):
            if path.is_file():
                self.assertNotIn("PRIVATE", path.read_text(errors="ignore"))
        self.clear_logs()

        again = self.cmd("init")
        self.assertEqual(again.returncode, 0, again.stderr)
        self.assertNotIn("commit", self.git_calls())
        self.assert_no_secret(result)

    def test_init_refuses_key_inside_repo(self):
        self.env["HATDOTS_SF_IDENTITY"] = str(self.repo / "nested" / "key")
        result = self.cmd("init")
        self.assertEqual(result.returncode, 1)
        self.assertIn("dentro del repo", result.stderr)
        self.assertFalse((self.repo / "nested" / "key").exists())

    def test_init_refuses_to_replace_another_machines_pubkey(self):
        self.bootstrap()
        other = self.tmp / "other-key"
        subprocess.check_call(
            ["ssh-keygen", "-q", "-t", "ed25519", "-f", str(other), "-N", ""],
            env=self.env,
        )
        pub = self.repo / "recipients" / "testhost.pub"
        replacement = Path(str(other) + ".pub").read_text()
        pub.write_text(replacement)
        result = self.cmd("init")
        self.assertEqual(result.returncode, 1)
        self.assertIn("otra clave", result.stderr)
        self.assertEqual(pub.read_text(), replacement)

    def test_save_encrypts_local_orgs_and_default(self):
        self.bootstrap()
        self.set_aliases([("vantegrate", "v@x.com"), ("dapsa-prod", "d@x.com")])
        self.set_url("vantegrate", "force://id:sec:tok1@v.example")
        self.set_url("dapsa-prod", "force://id:sec:tok2@d.example")
        self.set_default("vantegrate")

        result = self.cmd("save")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assert_no_secret(result)
        self.assertIn("2 orgs guardadas", result.stdout)
        self.assertEqual(self.plaintext().splitlines(), [
            "# hat-sf-orgs v1",
            "default vantegrate",
            "org vantegrate force://id:sec:tok1@v.example",
            "org dapsa-prod force://id:sec:tok2@d.example",
        ])
        self.assertEqual(stat.S_IMODE((self.repo / "orgs.age").stat().st_mode), 0o600)
        self.assertIn("commit", self.git_calls())
        self.assertIn("orgs.age", self.git_calls())
        self.assertNotIn("sf-identity", self.git_calls())

    def test_save_keeps_orgs_that_are_only_in_the_file(self):
        self.bootstrap()
        self.write_bundle([
            "# hat-sf-orgs v1",
            "default remote-only",
            "org remote-only force://id:sec:old@r.example",
            "org shared force://id:sec:old@s.example",
        ])
        self.set_aliases([("shared", "s@x.com"), ("fresh", "f@x.com")])
        self.set_url("shared", "force://id:sec:new@s.example")
        self.set_url("fresh", "force://id:sec:new@f.example")
        self.set_default(None)

        result = self.cmd("save")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assert_no_secret(result)
        self.assertEqual(self.plaintext().splitlines(), [
            "# hat-sf-orgs v1",
            "default remote-only",
            "org remote-only force://id:sec:old@r.example",
            "org shared force://id:sec:new@s.example",
            "org fresh force://id:sec:new@f.example",
        ])

    def test_save_without_url_keeps_the_stored_one_and_reports_it(self):
        self.bootstrap()
        self.write_bundle([
            "# hat-sf-orgs v1",
            "org kept force://id:sec:old@k.example",
        ])
        self.set_aliases([("kept", "k@x.com")])
        self.set_default(None)

        result = self.cmd("save")

        self.assertEqual(result.returncode, 1)
        self.assertIn("sin auth URL", result.stderr)
        self.assertIn("Sin cambios", result.stdout)
        self.assertIn("force://id:sec:old@k.example", self.plaintext())
        self.assert_no_secret(result)
        self.assertNotIn("commit", self.git_calls())

    def test_save_unchanged_does_not_reencrypt_or_commit(self):
        self.bootstrap()
        self.set_aliases([("a", "a@x.com")])
        self.set_url("a", "force://id:sec:tok@a.example")
        self.set_default("a")
        first = self.cmd("save")
        self.assertEqual(first.returncode, 0, first.stderr)
        self.clear_logs()

        result = self.cmd("save")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("Sin cambios", result.stdout)
        self.assertNotIn("-o ", self.age_log.read_text())
        self.assertIn("-d ", self.age_log.read_text())
        self.assertNotIn("commit", self.git_calls())
        self.assert_no_secret(result)

    def test_save_refuses_when_this_key_is_not_a_recipient(self):
        self.bootstrap()
        (self.repo / "recipients" / "testhost.pub").unlink()
        self.set_aliases([("a", "a@x.com")])
        self.set_url("a", "force://id:sec:tok@a.example")
        result = self.cmd("save")
        self.assertEqual(result.returncode, 1)
        self.assertIn("recipients", result.stderr)
        self.assertFalse((self.repo / "orgs.age").exists())
        self.assertEqual(self.sf_calls(), "")

    def test_save_refuses_malformed_bundle_without_rewriting_it(self):
        self.bootstrap()
        self.write_bundle(["org bad;alias force://id:sec:tok@a.example"])
        before = (self.repo / "orgs.age").read_text()
        self.set_aliases([("a", "a@x.com")])
        self.set_url("a", "force://id:sec:tok@a.example")

        result = self.cmd("save")

        self.assertEqual(result.returncode, 1)
        self.assertIn("Línea 1 inválida", result.stderr)
        self.assertEqual((self.repo / "orgs.age").read_text(), before)
        self.assert_no_secret(result)
        self.assertNotIn("commit", self.git_calls())

    def test_save_refuses_garbage_without_rewriting_it(self):
        self.bootstrap()
        path = self.repo / "orgs.age"
        path.write_text("garbage\n")
        self.set_aliases([("a", "a@x.com")])
        self.set_url("a", "force://id:sec:tok@a.example")
        result = self.cmd("save")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(path.read_text(), "garbage\n")
        self.assert_no_secret(result)

    def test_status_reports_missing_and_unsaved_without_urls(self):
        self.bootstrap()
        self.write_bundle([
            "default a",
            "org a force://id:sec:tok@a.example",
            "org missing force://id:sec:tok@m.example",
        ])
        self.set_aliases([("a", "a@x.com"), ("extra", "e@x.com")])

        result = self.cmd("status")

        self.assertEqual(result.returncode, 1)
        self.assertIn("1 de 2", result.stdout)
        self.assertIn("Faltan acá: missing", result.stderr)
        self.assertIn("Sin guardar: extra", result.stderr)
        self.assert_no_secret(result)

    def test_status_exit_zero_when_in_sync(self):
        self.bootstrap()
        self.write_bundle([
            "default a",
            "org a force://id:sec:tok@a.example",
        ])
        self.set_aliases([("a", "a@x.com")])
        result = self.cmd("status")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assert_no_secret(result)

    def test_sync_imports_only_missing_and_sets_default(self):
        self.bootstrap()
        self.write_bundle([
            "default b",
            "org a force://id:sec:tok@a.example",
            "org b force://id:sec:tok@b.example",
        ])
        self.set_aliases([("a", "a@x.com")])
        self.set_default("a")

        result = self.cmd("sync")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assert_no_secret(result)
        logins = [line for line in self.sf_calls().splitlines() if line.startswith("org login")]
        self.assertEqual(logins, ["org login sfdx-url --sfdx-url-stdin - --alias b"])
        self.assertIn("STDIN force://id:sec:tok@b.example", self.sf_calls())
        self.assertIn("config set target-org b --global", self.sf_calls())
        self.assertIn("pull", self.git_calls())

    def test_sync_skips_orgs_already_present(self):
        self.bootstrap()
        self.write_bundle([
            "default a",
            "org a force://id:sec:tok@a.example",
            "org b force://id:sec:tok@b.example",
        ])
        self.set_aliases([("a", "a@x.com"), ("b", "b@x.com")])
        self.set_default("a")

        result = self.cmd("sync")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("Nada para importar", result.stdout)
        self.assertNotIn("org login", self.sf_calls())
        self.assertNotIn("config set", self.sf_calls())
        self.assert_no_secret(result)

    def test_sync_does_not_login_when_pull_fails(self):
        self.bootstrap()
        self.write_bundle(["org a force://id:sec:tok@a.example"])
        (self.git_state / "pull-fails").write_text("1")
        result = self.cmd("sync")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(self.sf_calls(), "")
        self.assert_no_secret(result)

    def test_sync_failed_login_continues_and_skips_default(self):
        self.bootstrap()
        self.write_bundle([
            "default fail-me",
            "org fail-me force://id:sec:tok@f.example",
            "org ok force://id:sec:tok@o.example",
        ])
        self.set_aliases([])

        result = self.cmd("sync")

        self.assertEqual(result.returncode, 1)
        self.assertIn("sf org login web --alias fail-me", result.stderr)
        self.assertIn("--alias ok", self.sf_calls())
        self.assertNotIn("config set", self.sf_calls())
        self.assert_no_secret(result)

    def test_glob_alias_in_bundle_is_rejected_without_login(self):
        self.bootstrap()
        self.write_bundle(["org * force://id:sec:tok@a.example"])
        result = self.cmd("sync")
        self.assertEqual(result.returncode, 1)
        self.assertIn("Línea 1 inválida", result.stderr)
        self.assertNotIn("org login", self.sf_calls())
        self.assert_no_secret(result)

    def test_add_logs_in_and_saves(self):
        self.bootstrap()
        self.set_aliases([])
        result = self.cmd("add", "nueva")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("org login web --alias nueva", self.sf_calls())
        self.assertIn("org nueva force://id:sec:tok@nueva.example", self.plaintext())
        self.assert_no_secret(result)

    def test_add_rejects_alias_with_space(self):
        result = self.cmd("add", "my alias")
        self.assertEqual(result.returncode, 2)
        self.assertEqual(self.sf_calls(), "")

    def test_remove_drops_alias_and_its_default(self):
        self.bootstrap()
        self.set_aliases([("keep", "k@x.com"), ("drop", "d@x.com")])
        self.set_url("keep", "force://id:sec:tok@k.example")
        self.set_url("drop", "force://id:sec:tok@d.example")
        self.set_default("drop")
        saved = self.cmd("save")
        self.assertEqual(saved.returncode, 0, saved.stderr)
        self.clear_logs()

        result = self.cmd("remove", "drop")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assert_no_secret(result)
        body = self.plaintext()
        self.assertIn("org keep force://id:sec:tok@k.example", body)
        self.assertNotIn("drop", body)
        self.assertNotIn("default ", body)
        self.assertIn("commit", self.git_calls())

    def test_remove_unknown_alias(self):
        self.bootstrap()
        self.set_aliases([("a", "a@x.com")])
        self.set_url("a", "force://id:sec:tok@a.example")
        self.assertEqual(self.cmd("save").returncode, 0)
        before = (self.repo / "orgs.age").read_text()
        result = self.cmd("remove", "nope")
        self.assertEqual(result.returncode, 1)
        self.assertEqual((self.repo / "orgs.age").read_text(), before)

    def test_rekey_adds_a_new_recipient_and_old_key_still_decrypts(self):
        self.bootstrap()
        self.set_aliases([("a", "a@x.com")])
        self.set_url("a", "force://id:sec:tok@a.example")
        self.assertEqual(self.cmd("save").returncode, 0)
        mac = self.tmp / "mac-key"
        subprocess.check_call(
            ["ssh-keygen", "-q", "-t", "ed25519", "-f", str(mac), "-N", "", "-C", "mac"],
            env=self.env,
        )
        (self.repo / "recipients" / "mac.pub").write_text(Path(str(mac) + ".pub").read_text())

        result = self.cmd("rekey")

        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual((self.repo / "orgs.age").read_text().count("\nRECIPIENT "), 2)
        self.assertIn("org a force://id:sec:tok@a.example", self.plaintext())
        self.assert_no_secret(result)
        status = self.cmd("status")
        self.assertEqual(status.returncode, 0, status.stderr)


if __name__ == "__main__":
    unittest.main()

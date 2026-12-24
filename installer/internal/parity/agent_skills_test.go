package parity

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

type skillsHome struct {
	t                    *testing.T
	home, bin, checkouts string
}

func newSkillsHome(t *testing.T) skillsHome {
	t.Helper()
	if runtime.GOOS == "windows" {
		t.Skip("the agent-skills module is Linux and macOS only")
	}
	root := t.TempDir()
	h := skillsHome{t: t, home: filepath.Join(root, "home"), bin: filepath.Join(root, "bin")}
	h.checkouts = filepath.Join(h.home, ".local/share/hatdots/agent-skills")
	h.write(filepath.Join(h.bin, "git"), "#!/bin/sh\ncase \"$*\" in *' pull '*) exit 0 ;; esac\nexit 97\n")
	for _, repo := range []string{"sf-skills", "n8n-skills", "impeccable", "archify", "angular-skills", "humanizer", "cc-devops-skills", "pi-ui-workflow", "gemini-demolab"} {
		if err := os.MkdirAll(filepath.Join(h.checkouts, repo, ".git"), 0o755); err != nil {
			t.Fatal(err)
		}
	}
	for _, skill := range []string{"sf-skills/skills/agentforce-observe", "n8n-skills/skills/n8n-agents", "impeccable/.agents/skills/impeccable", "archify/archify", "humanizer"} {
		h.write(filepath.Join(h.checkouts, skill, "SKILL.md"), "upstream\n")
	}
	return h
}

func (h skillsHome) write(path, content string) {
	h.t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		h.t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o755); err != nil {
		h.t.Fatal(err)
	}
}

func (h skillsHome) link(target, path string) {
	h.t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		h.t.Fatal(err)
	}
	if err := os.Symlink(target, path); err != nil {
		h.t.Fatal(err)
	}
}

func (h skillsHome) claude(name string) string {
	return filepath.Join(h.home, ".claude/skills", name)
}

func (h skillsHome) run(wantCode int, args ...string) string {
	h.t.Helper()
	script, err := filepath.Abs("../../../common/bin/hatdots-install-agent-skills")
	if err != nil {
		h.t.Fatal(err)
	}
	cmd := exec.Command("sh", append([]string{script}, args...)...)
	cmd.Env = []string{"HOME=" + h.home, "PATH=" + h.bin + ":/usr/bin:/bin"}
	out, _ := cmd.CombinedOutput()
	if code := cmd.ProcessState.ExitCode(); code != wantCode {
		h.t.Fatalf("args %q: exit %d, want %d\n%s", args, code, wantCode, out)
	}
	return string(out)
}

func (h skillsHome) wantLink(path, target string) {
	h.t.Helper()
	if got, err := os.Readlink(path); err != nil || got != target {
		h.t.Fatalf("link %s = %q (%v), want %q", path, got, err, target)
	}
}

func (h skillsHome) wantContent(path, want string) {
	h.t.Helper()
	if got, err := os.ReadFile(path); err != nil || string(got) != want {
		h.t.Fatalf("%s = %q (%v), want %q", path, got, err, want)
	}
}

func TestAgentSkillsLinksEverySkill(t *testing.T) {
	h := newSkillsHome(t)
	h.run(0)
	h.run(0)
	h.wantLink(h.claude("n8n-agents"), filepath.Join(h.checkouts, "n8n-skills/skills/n8n-agents"))
	h.wantLink(h.claude("impeccable"), filepath.Join(h.checkouts, "impeccable/.agents/skills/impeccable"))
	h.wantLink(h.claude("archify"), filepath.Join(h.checkouts, "archify/archify"))
	h.wantLink(h.claude("humanizer"), filepath.Join(h.checkouts, "humanizer"))
}

func TestAgentSkillsLinksRepoSkills(t *testing.T) {
	h := newSkillsHome(t)
	skills, err := filepath.Abs("../../../common/skills")
	if err != nil {
		t.Fatal(err)
	}
	want := filepath.Join(skills, "first-principles")
	h.link(filepath.Join(h.checkouts, "first-principles"), h.claude("first-principles"))
	h.write(filepath.Join(h.home, ".cursor/skills/first-principles/SKILL.md"), "mine\n")

	h.run(0)

	h.wantLink(h.claude("first-principles"), want)
	for _, name := range []string{"first-principles", "higiene-comentarios-codigo", "humanize"} {
		h.wantLink(filepath.Join(h.home, ".pi/agent/skills", name), filepath.Join(skills, name))
	}
	h.wantContent(filepath.Join(h.home, ".cursor/skills/first-principles/SKILL.md"), "mine\n")
}

func TestAgentSkillsRemovesOnlyItsOwnDisabledLinks(t *testing.T) {
	h := newSkillsHome(t)
	const name = "agentforce-observe"
	foreign := t.TempDir()
	h.link(filepath.Join(h.checkouts, "sf-skills/skills", name), h.claude(name))
	h.link("/old/data/hatdots/agent-skills/sf-skills/skills/"+name, filepath.Join(h.home, ".agents/skills", name))
	h.link(foreign, filepath.Join(h.home, ".codex/skills", name))
	h.write(filepath.Join(h.home, ".cursor/skills", name, "SKILL.md"), "mine\n")

	h.run(0)

	for _, path := range []string{h.claude(name), filepath.Join(h.home, ".agents/skills", name)} {
		if _, err := os.Lstat(path); !os.IsNotExist(err) {
			t.Errorf("%s still exists", path)
		}
	}
	h.wantLink(filepath.Join(h.home, ".codex/skills", name), foreign)
	h.wantContent(filepath.Join(h.home, ".cursor/skills", name, "SKILL.md"), "mine\n")
}

func TestAgentSkillsRemovesDisabledLinksWhenACloneFails(t *testing.T) {
	h := newSkillsHome(t)
	const name = "agentforce-observe"
	h.link(filepath.Join(h.checkouts, "sf-skills/skills", name), h.claude(name))
	if err := os.RemoveAll(filepath.Join(h.checkouts, "gemini-demolab")); err != nil {
		t.Fatal(err)
	}

	h.run(97)

	if _, err := os.Lstat(h.claude(name)); !os.IsNotExist(err) {
		t.Errorf("%s still exists", h.claude(name))
	}
}

func TestAgentSkillsReplacesStaleCopiesOnlyOnRequest(t *testing.T) {
	h := newSkillsHome(t)
	h.write(filepath.Join(h.claude("n8n-agents"), "SKILL.md"), "stale\n")
	h.write(filepath.Join(h.claude("humanizer"), "SKILL.md"), "mine\n")

	if out := h.run(0); !strings.Contains(out, "run with --replace n8n-agents") {
		t.Fatalf("stale copy not reported:\n%s", out)
	}
	h.wantContent(filepath.Join(h.claude("n8n-agents"), "SKILL.md"), "stale\n")

	h.run(0, "--replace", "n8n-agents")
	h.wantLink(h.claude("n8n-agents"), filepath.Join(h.checkouts, "n8n-skills/skills/n8n-agents"))
	h.wantContent(filepath.Join(h.claude("humanizer"), "SKILL.md"), "mine\n")
	backups, _ := filepath.Glob(filepath.Join(h.home, ".local/share/hatdots/agent-skills-backup/*/.claude/skills/n8n-agents/SKILL.md"))
	if len(backups) != 1 {
		t.Fatalf("backups = %v, want one", backups)
	}
	h.wantContent(backups[0], "stale\n")
}

func TestAgentSkillsReportsUnknownReplaceNames(t *testing.T) {
	h := newSkillsHome(t)
	for _, name := range []string{"typo-name", "agentforce-observe", "n8n-.*"} {
		if out := h.run(1, "--replace", name); !strings.Contains(out, "--replace "+name+" ignored") {
			t.Errorf("%s not reported:\n%s", name, out)
		}
	}
}

func TestAgentSkillsRejectsBadArguments(t *testing.T) {
	for _, args := range [][]string{{"--replace"}, {"--replace", ""}, {"bogus"}} {
		h := newSkillsHome(t)
		h.run(2, args...)
		if _, err := os.Lstat(filepath.Join(h.home, ".claude")); !os.IsNotExist(err) {
			t.Errorf("args %q changed HOME", args)
		}
	}
}

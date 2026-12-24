package parity

import (
	"strings"
	"testing"

	"github.com/hat-y/HatDots/installer/internal/domain"
)

func TestRealManifest_ShoinOnLinuxAndMac(t *testing.T) {
	m := loadRealManifest(t)
	var mod *domain.Module
	for i := range m.Modules {
		if m.Modules[i].ID == "shoin" {
			mod = &m.Modules[i]
		}
	}
	if mod == nil {
		t.Fatal("shoin module missing")
	}
	if mod.Required || mod.Default {
		t.Errorf("shoin required=%v default=%v, want both false", mod.Required, mod.Default)
	}
	if len(mod.OS) != 2 || mod.OS[0] != domain.Linux || mod.OS[1] != domain.Mac {
		t.Errorf("shoin os = %v, want [linux mac]", mod.OS)
	}

	linux := domain.Platform{OS: domain.Linux, PkgManager: domain.Pacman, Env: linuxEnv()}
	mac := domain.Platform{OS: domain.Mac, PkgManager: domain.Brew, Env: macEnv()}
	for _, plat := range []domain.Platform{linux, mac} {
		plan, err := domain.BuildPlan(m, plat, []string{"shoin"}, alwaysMissingFS{})
		if err != nil {
			t.Fatalf("%s: %v", plat.OS, err)
		}
		var links, posts, packages []string
		for _, a := range plan.Actions {
			if a.ModuleID != "shoin" {
				continue
			}
			switch a.Kind {
			case domain.ActionPostInstall:
				posts = append(posts, a.Command)
			case domain.ActionPackageInstall:
				packages = append(packages, string(a.Manager)+": "+strings.Join(a.Packages, ","))
			default:
				if a.Src != "" {
					links = append(links, a.Src+" -> "+a.Dst)
				}
			}
		}
		if len(posts) != 1 || !strings.Contains(posts[0], "cargo install --locked --root") {
			t.Errorf("%s post-install = %v, want the cargo install", plat.OS, posts)
		}
		joined := strings.Join(links, "\n")
		for _, src := range []string{
			"common/fish/functions/md.fish",
			"common/fish/functions/notes.fish",
			"common/bin/shoin-preview",
		} {
			if !strings.Contains(joined, src) {
				t.Errorf("%s links missing %s: %v", plat.OS, src, links)
			}
		}
		switch plat.OS {
		case domain.Linux:
			if strings.Contains(joined, "shoin.zsh") {
				t.Errorf("linux should not link the zsh wrapper: %v", links)
			}
			if len(packages) != 1 || packages[0] != "pacman: fzf,ripgrep,util-linux" {
				t.Errorf("linux packages = %v", packages)
			}
		case domain.Mac:
			if !strings.Contains(joined, "os/mac/zsh/shoin.zsh -> /Users/u/.config/hatdots/shoin.zsh") {
				t.Errorf("mac links = %v, want the zsh wrapper", links)
			}
			if len(packages) != 1 || packages[0] != "brew: fish,fzf,ripgrep" {
				t.Errorf("mac packages = %v", packages)
			}
		}
	}

	win := domain.Platform{OS: domain.Windows, PkgManager: domain.Winget, Env: windowsEnv()}
	if _, err := domain.BuildPlan(m, win, []string{"shoin"}, alwaysMissingFS{}); err == nil {
		t.Fatal("shoin should be rejected on windows")
	}
}

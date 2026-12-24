package parity

import (
	"testing"

	"github.com/hat-y/HatDots/installer/internal/domain"
)

func TestRealManifest_OmniWMOptionalOnMac(t *testing.T) {
	m := loadRealManifest(t)
	found := false
	for _, mod := range m.Modules {
		if mod.ID != "omniwm" {
			continue
		}
		found = true
		if mod.Required || mod.Default {
			t.Errorf("omniwm required=%v default=%v, want both false", mod.Required, mod.Default)
		}
		if len(mod.OS) != 1 || mod.OS[0] != domain.Mac {
			t.Errorf("omniwm os = %v, want [mac]", mod.OS)
		}
	}
	if !found {
		t.Fatal("omniwm module missing")
	}

	mac := domain.Platform{OS: domain.Mac, PkgManager: domain.Brew, Env: macEnv()}
	plan, err := domain.BuildPlan(m, mac, []string{"omniwm"}, alwaysMissingFS{})
	if err != nil {
		t.Fatal(err)
	}
	links := 0
	for _, a := range plan.Actions {
		if a.ModuleID == "omniwm" && a.Src != "" {
			links++
		}
	}
	if links != 3 {
		t.Errorf("omniwm links = %d, want 3", links)
	}
}

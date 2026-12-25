package ai

import (
	"time"

	"github.com/tacybanana/imajilearn/apps/api/internal/config"
)

// FromConfig returns nil while AI is off.
func FromConfig(c config.AI) *Kit {
	switch c.Mode {
	case "fixture":
		return Fixture()
	case "live":
	default:
		return nil
	}
	kit := &Kit{Writer: Writers{For: func(feature string) []Endpoint {
		services := c.Text[feature]
		if services == nil {
			services = c.Text[""]
		}
		out := make([]Endpoint, len(services))
		for i, s := range services {
			out[i] = Endpoint{BaseURL: s.BaseURL, Key: s.Key, Model: s.Model, Responses: s.Responses, TokenField: s.TokenField, Effort: s.Effort, MaxTokens: 8192, Timeout: 2 * time.Minute}
		}
		return out
	}}}
	if c.KieKey != "" {
		kie := Kie{BaseURL: "https://api.kie.ai/api/v1", Key: c.KieKey, FileHost: "tempfile.aiquickdraw.com", Poll: 2 * time.Second,
			SongHosts: []string{"tempfile.aiquickdraw.com", "tempfile.redpandaai.co", "cdn1.suno.ai", "cdn2.suno.ai"}}
		kit.Painters, kit.Musician, kit.Balance = append(kit.Painters, kie), kie, kie.Balance
	}
	if c.CloudflareToken != "" {
		kit.Painters = append(kit.Painters, Cloudflare{BaseURL: "https://api.cloudflare.com/client/v4", Account: c.CloudflareAccount, Token: c.CloudflareToken})
	}
	if c.ReviewKey != "" {
		kit.Reviewer = Gemini{BaseURL: "https://generativelanguage.googleapis.com/v1beta", Key: c.ReviewKey, Model: c.ReviewModel}
	}
	return kit
}

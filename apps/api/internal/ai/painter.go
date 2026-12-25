package ai

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"time"
)

const pictureLimit = 2 << 20

// Kie draws through the background tasks of kie.ai. Every accepted task costs credits.
// KieName is how usage of the service is recorded.
const KieName = "kie.ai"

type Kie struct {
	BaseURL string
	Key     string
	// FileHost is the only host a finished picture may come from.
	FileHost string
	// SongHosts are the only hosts a finished song may come from.
	SongHosts []string
	Poll      time.Duration
}

var kieTask = regexp.MustCompile(`^[A-Za-z0-9_-]{8,128}$`)

func (k Kie) call(ctx context.Context, method, path string, body, data any) error {
	ctx, cancel := context.WithTimeout(ctx, 20*time.Second)
	defer cancel()
	status, raw, err := exchange(ctx, method, k.BaseURL+path, map[string]string{"Authorization": "Bearer " + k.Key}, body, answerLimit)
	if err != nil {
		return err
	}
	if err := refusal(status); err != nil {
		return err
	}
	envelope := struct {
		Code int
		Data any
	}{Data: data}
	if json.Unmarshal(raw, &envelope) != nil {
		if body != nil {
			// The order may well have been accepted.
			return &Error{Code: Unknown}
		}
		return &Error{Code: Invalid}
	}
	if envelope.Code != http.StatusOK {
		if err := refusal(envelope.Code); err != nil {
			return err
		}
		return &Error{Code: Invalid}
	}
	return nil
}

// Balance returns the credits left on the account.
func (k Kie) Balance(ctx context.Context) (float64, error) {
	var credits *float64
	if err := k.call(ctx, http.MethodGet, "/chat/credit", nil, &credits); err != nil {
		return 0, err
	}
	if credits == nil || *credits < 0 {
		return 0, &Error{Code: Invalid}
	}
	return *credits, nil
}

// file fetches a result, but only from the hosts the service is known to use.
func (k Kie) file(ctx context.Context, address string, limit int64, hosts ...string) ([]byte, error) {
	file, err := url.Parse(address)
	if err != nil || !slices.Contains(hosts, file.Host) || file.User != nil || !strings.HasPrefix(k.BaseURL, file.Scheme+"://") {
		return nil, &Error{Code: Invalid}
	}
	status, body, err := exchange(ctx, http.MethodGet, file.String(), nil, nil, limit)
	if err == nil {
		err = refusal(status)
	}
	return body, err
}

func (k Kie) Paint(ctx context.Context, prompt, task string, save func(string) error) ([]byte, Usage, error) {
	usage := Usage{Provider: KieName, Model: "z-image", Task: task}
	ctx, cancel := context.WithTimeout(ctx, 90*time.Second)
	defer cancel()
	if task == Sending {
		return nil, usage, &Error{Code: Unknown}
	}
	if task == "" {
		if err := save(Sending); err != nil {
			return nil, usage, err
		}
		var created struct{ TaskID string }
		err := k.call(ctx, http.MethodPost, "/jobs/createTask", map[string]any{"model": "z-image", "input": map[string]any{"prompt": prompt, "aspect_ratio": "16:9"}}, &created)
		if code := CodeOf(err); code == Denied || code == Busy || code == Invalid {
			// The service said no, so nothing was charged.
			if err := save(""); err != nil {
				return nil, usage, err
			}
			return nil, usage, err
		}
		if err != nil || !kieTask.MatchString(created.TaskID) {
			return nil, usage, &Error{Code: Unknown}
		}
		task, usage.Task = created.TaskID, created.TaskID
		if err := save(task); err != nil {
			return nil, usage, err
		}
	}
	for {
		var info struct {
			State           string
			ResultJSON      string `json:"resultJson"`
			CreditsConsumed *float64
		}
		if err := k.call(ctx, http.MethodGet, "/jobs/recordInfo?taskId="+url.QueryEscape(task), nil, &info); err != nil {
			return nil, usage, err
		}
		usage.Credits = info.CreditsConsumed
		switch info.State {
		case "waiting", "queuing", "generating":
			select {
			case <-ctx.Done():
				// The task goes on. The next try finds it by its saved number.
				return nil, usage, &Error{Code: Unavailable, Wait: 5 * time.Second}
			case <-time.After(k.Poll):
			}
			continue
		case "success":
		default:
			if err := save(""); err != nil {
				return nil, usage, err
			}
			return nil, usage, &Error{Code: Unavailable, Wait: 5 * time.Second}
		}
		var result struct{ ResultURLs []string }
		if json.Unmarshal([]byte(info.ResultJSON), &result) != nil || len(result.ResultURLs) == 0 {
			return nil, usage, &Error{Code: Invalid}
		}
		picture, err := k.file(ctx, result.ResultURLs[0], pictureLimit, k.FileHost)
		if err == nil && PictureType(picture) == "" {
			err = &Error{Code: Invalid}
		}
		return picture, usage, err
	}
}

// Cloudflare draws in one request on Workers AI.
type Cloudflare struct {
	BaseURL string
	Account string
	Token   string
}

func (c Cloudflare) Paint(ctx context.Context, prompt, _ string, _ func(string) error) ([]byte, Usage, error) {
	usage := Usage{Provider: "cloudflare", Model: "flux-1-schnell"}
	ctx, cancel := context.WithTimeout(ctx, time.Minute)
	defer cancel()
	status, raw, err := exchange(ctx, http.MethodPost, c.BaseURL+"/accounts/"+c.Account+"/ai/run/@cf/black-forest-labs/flux-1-schnell",
		map[string]string{"Authorization": "Bearer " + c.Token}, map[string]any{"prompt": prompt, "steps": 4}, 2*pictureLimit)
	if err != nil {
		return nil, usage, err
	}
	var v struct {
		Success bool
		Errors  []struct{ Code int }
		Result  struct{ Image string }
	}
	_ = json.Unmarshal(raw, &v)
	for _, e := range v.Errors {
		// 3042 and 4006 report that the free daily allowance is gone.
		if e.Code == 3042 || e.Code == 4006 {
			return nil, usage, &Error{Code: Denied}
		}
	}
	if err := refusal(status); err != nil {
		return nil, usage, err
	}
	picture, err := base64.StdEncoding.DecodeString(v.Result.Image)
	if err != nil || !v.Success || len(picture) > pictureLimit || PictureType(picture) == "" {
		return nil, usage, &Error{Code: Invalid}
	}
	return picture, usage, nil
}

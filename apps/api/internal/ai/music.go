package ai

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"time"
)

const songLimit = 20 << 20

// Track is one recording of an ordered song.
type Track struct {
	ID  string
	URL string
}

// Word says when a word of the lyrics is sung, in seconds.
type Word struct {
	Text  string
	Start float64
	End   float64
}

// Musician records a song. Order and Align cost credits, so callers note both before they ask.
type Musician interface {
	// Order fails with Denied, Busy or Invalid when the service said no. Any other failure is Unknown.
	Order(ctx context.Context, title, lyrics string) (task string, used Usage, err error)
	// Tracks fails with Pending while the recording goes on, and with Refused when it will never finish.
	Tracks(ctx context.Context, task string) ([]Track, Usage, error)
	Align(ctx context.Context, task, track string) ([]Word, Usage, error)
	Download(ctx context.Context, address string) ([]byte, error)
}

const songStyle = "Joyful energetic children's pop, sung entirely in natural Bahasa Indonesia, around 120 BPM. Warm clear female lead, smiling delivery, connected phrases and comfortable breaths. Pronounce scientific terms clearly without chopping syllables or rushing words. " +
	"Bouncing bass, crisp kick, snare, hi-hat and handclaps, rhythmic acoustic guitar, bouncy piano and bright bell melodies between phrases. Vocals stay clearly audible. " +
	"Catchy repeating chorus with a fuller arrangement and light unison doubles. If the bridge asks a question, leave two instrumental bars before the answer. " +
	"Short bright instrumental intro and a joyful resolved outro. Sing only the supplied lyrics, in order. Do not sing section labels or instructions, and add no other words or languages."

var kieTrack = regexp.MustCompile(`^[A-Za-z0-9_-]{1,128}$`)

func (k Kie) song(task string) Usage { return Usage{Provider: "kie.ai", Model: "suno-v6", Task: task} }

func (k Kie) Order(ctx context.Context, title, lyrics string) (string, Usage, error) {
	var created struct{ TaskID string }
	short := []rune(title)
	err := k.call(ctx, http.MethodPost, "/jobs/createTask", map[string]any{"model": "ai-music-api/generate", "input": map[string]any{
		"custom_mode": true, "instrumental": false, "model": "V6", "title": string(short[:min(len(short), 80)]), "lyrics": lyrics,
		"style": songStyle, "vocal_gender": "f", "duration": 120,
	}}, &created)
	if code := CodeOf(err); code == Denied || code == Busy || code == Invalid {
		return "", k.song(""), err
	}
	if err != nil || !kieTask.MatchString(created.TaskID) {
		return "", k.song(""), &Error{Code: Unknown}
	}
	return created.TaskID, k.song(created.TaskID), nil
}

func (k Kie) Tracks(ctx context.Context, task string) ([]Track, Usage, error) {
	used := k.song(task)
	var info struct {
		State           string
		ResultJSON      string `json:"resultJson"`
		Response        json.RawMessage
		CreditsConsumed *float64
	}
	if err := k.call(ctx, http.MethodGet, "/jobs/recordInfo?taskId="+url.QueryEscape(task), nil, &info); err != nil {
		return nil, used, err
	}
	used.Credits = info.CreditsConsumed
	switch info.State {
	case "waiting", "queuing", "generating":
		return nil, used, &Error{Code: Pending, Wait: 5 * time.Second}
	case "fail":
		return nil, used, &Error{Code: Refused}
	case "success":
	default:
		return nil, used, &Error{Code: Invalid}
	}
	raw := []byte(info.ResultJSON)
	if len(raw) == 0 {
		raw = info.Response
	}
	var result struct {
		Data []struct {
			ID    string
			Audio string `json:"audio_url"`
		}
	}
	if json.Unmarshal(raw, &result) != nil || len(result.Data) == 0 || len(result.Data) > 8 {
		return nil, used, &Error{Code: Invalid}
	}
	var tracks []Track
	for _, d := range result.Data {
		if !kieTrack.MatchString(d.ID) || slices.ContainsFunc(tracks, func(t Track) bool { return t.ID == d.ID }) {
			return nil, used, &Error{Code: Invalid}
		}
		tracks = append(tracks, Track{ID: d.ID, URL: d.Audio})
	}
	return tracks, used, nil
}

func (k Kie) Align(ctx context.Context, task, track string) ([]Word, Usage, error) {
	used := Usage{Provider: "kie.ai", Model: "suno-lyrics"}
	var result struct {
		Code int
		Data struct {
			AlignedWords []struct {
				Word         string
				StartS, EndS float64
			}
		}
	}
	err := k.call(ctx, http.MethodPost, "/jobs/createTask", map[string]any{"model": "ai-music-api/timeStamped-lyrics", "input": map[string]any{"task_id": task, "audio_id": track}}, &result)
	if err != nil {
		return nil, used, err
	}
	if result.Code != http.StatusOK || len(result.Data.AlignedWords) > 1000 {
		return nil, used, &Error{Code: Invalid}
	}
	words := make([]Word, len(result.Data.AlignedWords))
	for i, w := range result.Data.AlignedWords {
		words[i] = Word{Text: w.Word, Start: w.StartS, End: w.EndS}
	}
	return words, used, nil
}

func (k Kie) Download(ctx context.Context, address string) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, time.Minute)
	defer cancel()
	song, err := k.file(ctx, address, songLimit, k.SongHosts...)
	if err == nil && !isMP3(song) {
		err = &Error{Code: Invalid}
	}
	return song, err
}

func isMP3(b []byte) bool {
	return len(b) >= 128 && (bytes.HasPrefix(b, []byte("ID3")) || b[0] == 0xff && b[1]&0xe0 == 0xe0)
}

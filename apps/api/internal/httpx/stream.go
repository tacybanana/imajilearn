package httpx

import (
	"bytes"
	"net/http"
	"time"

	"github.com/danielgtaylor/huma/v2"
	"github.com/danielgtaylor/huma/v2/adapters/humago"
)

// Playable sends a recording that never changes, and answers the partial requests a player makes when someone skips ahead.
func Playable(contentType string, body []byte) *huma.StreamResponse {
	return &huma.StreamResponse{Body: func(ctx huma.Context) {
		r, w := humago.Unwrap(ctx)
		w.Header().Set("Content-Type", contentType)
		w.Header().Set("Cache-Control", "private, max-age=86400, immutable")
		http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(body))
	}}
}

package httpx

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"runtime/debug"
	"strings"
	"time"
)

type ctxKey int

const (
	requestIDKey ctxKey = iota
	clientKey
)

type Client struct {
	IP        string
	Origin    string
	UserAgent string
}

func RequestID(ctx context.Context) string {
	id, _ := ctx.Value(requestIDKey).(string)
	return id
}

// ClientFrom returns connection facts captured before Huma decodes the request.
func ClientFrom(ctx context.Context) Client {
	c, _ := ctx.Value(clientKey).(Client)
	return c
}

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (w *statusWriter) WriteHeader(code int) {
	if w.status == 0 {
		w.status = code
	}
	w.ResponseWriter.WriteHeader(code)
}

func (w *statusWriter) Write(b []byte) (int, error) {
	if w.status == 0 {
		w.status = http.StatusOK
	}
	return w.ResponseWriter.Write(b)
}

func (w *statusWriter) Unwrap() http.ResponseWriter { return w.ResponseWriter }

// Wrap adds request IDs, logging, panic recovery, security headers and cross-origin protection.
// trustProxy must stay off unless a reverse proxy writes X-Forwarded-For.
func Wrap(next http.Handler, origins []string, trustProxy bool) (http.Handler, error) {
	csrf := http.NewCrossOriginProtection()
	for _, o := range origins {
		if err := csrf.AddTrustedOrigin(o); err != nil {
			return nil, fmt.Errorf("trusted origin: %w", err)
		}
	}
	csrf.SetDenyHandler(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		writeRaw(w, http.StatusForbidden, "CROSS_ORIGIN", "Permintaan dari situs lain ditolak.")
	}))
	inner := csrf.Handler(next)

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		b := make([]byte, 8)
		_, _ = rand.Read(b)
		id := hex.EncodeToString(b)
		ctx := context.WithValue(r.Context(), requestIDKey, id)
		ctx = context.WithValue(ctx, clientKey, Client{IP: clientIP(r, trustProxy), Origin: r.Header.Get("Origin"), UserAgent: r.UserAgent()})
		r = r.WithContext(ctx)

		h := w.Header()
		h.Set("X-Request-Id", id)
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Cache-Control", "no-store")
		sw := &statusWriter{ResponseWriter: w}
		defer func() {
			if p := recover(); p != nil {
				slog.Error("panic", "requestId", id, "value", fmt.Sprint(p), "stack", string(debug.Stack()))
				if sw.status == 0 {
					writeRaw(sw, http.StatusInternalServerError, "INTERNAL", "Terjadi kendala di server. Coba lagi.")
				}
			}
			// r.Pattern keeps identifiers and tokens in the URL out of the log.
			slog.Info("request", "requestId", id, "route", r.Pattern, "status", sw.status, "ms", time.Since(start).Milliseconds())
		}()
		inner.ServeHTTP(sw, r)
	}), nil
}

func clientIP(r *http.Request, trustProxy bool) string {
	if trustProxy {
		// The nearest proxy appends the address it saw, sometimes as a header line of its own, so only the very last entry is trustworthy.
		parts := strings.Split(strings.Join(r.Header.Values("X-Forwarded-For"), ","), ",")
		if ip := net.ParseIP(strings.TrimSpace(parts[len(parts)-1])); ip != nil {
			return network(ip)
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	if ip := net.ParseIP(host); ip != nil {
		return network(ip)
	}
	return host
}

// network names what one connection controls. An IPv6 customer can pick any address in a /64, so limits count the whole block.
func network(ip net.IP) string {
	if v4 := ip.To4(); v4 != nil {
		return v4.String()
	}
	return ip.Mask(net.CIDRMask(64, 128)).String()
}

func writeRaw(w http.ResponseWriter, status int, code, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_, _ = fmt.Fprintf(w, `{"error":{"code":%q,"message":%q}}`, code, message)
}

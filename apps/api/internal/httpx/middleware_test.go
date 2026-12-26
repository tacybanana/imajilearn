package httpx

import (
	"net/http/httptest"
	"testing"
)

func TestClientIP(t *testing.T) {
	for _, c := range []struct {
		name, remote string
		forwarded    []string
		proxy        bool
		want         string
	}{
		{"direct", "198.51.100.7:1234", nil, false, "198.51.100.7"},
		{"header without a proxy", "198.51.100.7:1234", []string{"203.0.113.9"}, false, "198.51.100.7"},
		{"one line", "10.0.0.1:1", []string{"203.0.113.9, 198.51.100.7"}, true, "198.51.100.7"},
		{"the proxy adds a line", "10.0.0.1:1", []string{"203.0.113.9", "198.51.100.7"}, true, "198.51.100.7"},
		{"not an address", "10.0.0.1:1", []string{"unknown"}, true, "10.0.0.1"},
		{"IPv6 block", "10.0.0.1:1", []string{"2001:db8:1:2:aaaa::1"}, true, "2001:db8:1:2::"},
		{"IPv6 direct", "[2001:db8:1:2:bbbb::2]:1", nil, false, "2001:db8:1:2::"},
		{"mapped IPv4", "[::ffff:198.51.100.7]:1", nil, false, "198.51.100.7"},
	} {
		r := httptest.NewRequest("GET", "/", nil)
		r.RemoteAddr = c.remote
		for _, v := range c.forwarded {
			r.Header.Add("X-Forwarded-For", v)
		}
		if got := clientIP(r, c.proxy); got != c.want {
			t.Errorf("%s: %q, want %q", c.name, got, c.want)
		}
	}
}

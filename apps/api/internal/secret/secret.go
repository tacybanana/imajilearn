// Package secret creates random tokens and the hashes stored in their place.
package secret

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
)

// New returns a 256-bit URL-safe token.
func New() string {
	b := make([]byte, 32)
	_, _ = rand.Read(b)
	return base64.RawURLEncoding.EncodeToString(b)
}

// Hash is enough for random tokens. Passwords and PINs need a slow or keyed hash instead.
func Hash(token string) []byte {
	sum := sha256.Sum256([]byte(token))
	return sum[:]
}

// Fingerprint is a short public name for a secret, for keys that change whenever the secret does.
func Fingerprint(token string) string { return hex.EncodeToString(Hash(token)[:6]) }

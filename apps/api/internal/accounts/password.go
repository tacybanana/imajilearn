package accounts

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"fmt"
	"runtime"
	"strconv"
	"strings"

	"golang.org/x/crypto/scrypt"
)

const (
	scryptN      = 32768
	scryptR      = 8
	scryptP      = 1
	scryptKeyLen = 64
)

// Each hash needs 32 MB, so concurrent work is bounded to keep a login burst from exhausting memory.
var hashSlots = make(chan struct{}, max(2, runtime.NumCPU()))

func derive(ctx context.Context, password, salt string, n, r, p int) ([]byte, error) {
	select {
	case hashSlots <- struct{}{}:
	case <-ctx.Done():
		return nil, ctx.Err()
	}
	defer func() { <-hashSlots }()
	// The salt is the hexadecimal text itself. Hashes imported from the previous product rely on this.
	return scrypt.Key([]byte(password), []byte(salt), n, r, p, scryptKeyLen)
}

func hashPassword(ctx context.Context, password string) (string, error) {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	salt := hex.EncodeToString(b)
	key, err := derive(ctx, password, salt, scryptN, scryptR, scryptP)
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("scrypt$%d$%d$%d$%s$%x", scryptN, scryptR, scryptP, salt, key), nil
}

// dummyHash makes a login for an unknown email take as long as a wrong password.
var dummyHash = "scrypt$32768$8$1$" + strings.Repeat("0", 32) + "$" + strings.Repeat("0", 128)

func verifyPassword(ctx context.Context, password, encoded string) bool {
	parts := strings.Split(encoded, "$")
	if len(parts) != 6 || parts[0] != "scrypt" {
		return false
	}
	n, err1 := strconv.Atoi(parts[1])
	r, err2 := strconv.Atoi(parts[2])
	p, err3 := strconv.Atoi(parts[3])
	want, err4 := hex.DecodeString(parts[5])
	if err1 != nil || err2 != nil || err3 != nil || err4 != nil || n > scryptN || len(want) != scryptKeyLen {
		return false
	}
	got, err := derive(ctx, password, parts[4], n, r, p)
	return err == nil && subtle.ConstantTimeCompare(got, want) == 1
}

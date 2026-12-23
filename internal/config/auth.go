package config

import (
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"

	"pjt/internal/config/authhash"
)

// auth.json 은 관리자 계정이다. 커밋하지 않으며, 만들려면 프로젝트 루트에서
//
//	go run ./cmd/authgen
//
// 을 실행한다. 형식은 auth.example.json 을 본다. 바꾸면 다시 빌드해야 한다.
//
//go:embed auth.json
var authJSON []byte

// AdminAccount 는 관리자 계정이다. 평문 ID·비밀번호는 갖지 않는다.
type AdminAccount struct {
	Name    string
	IDHash  string
	PwdHash string
}

// AuthConfig 는 임베딩한 auth.json 의 내용이다.
type AuthConfig struct {
	// IDHashKey 는 ID 해시(HMAC) 키다. 운영 시작 후 바꾸면 user.json 의 모든 ID 를 찾을 수 없게 된다.
	IDHashKey []byte
	Admin     AdminAccount
}

type authFile struct {
	IDHashKey string `json:"idHashKey"`
	Admin     struct {
		Name    string `json:"name"`
		IDHash  string `json:"idHash"`
		PwdHash string `json:"pwdHash"`
	} `json:"admin"`
}

var idHashPattern = regexp.MustCompile(`^[0-9a-f]{64}$`)

// loadAuth 는 auth.json 을 읽고 검증한다. 비었거나 예시 값 그대로면 오류를 돌려준다.
func loadAuth(data []byte) (*AuthConfig, error) {
	const hint = "run `go run ./cmd/authgen` to create internal/config/auth.json and rebuild"
	if len(strings.TrimSpace(string(data))) == 0 {
		return nil, fmt.Errorf("[AUTH] auth.json is empty: %s", hint)
	}
	var f authFile
	if err := json.Unmarshal(data, &f); err != nil {
		return nil, fmt.Errorf("[AUTH] auth.json is not valid JSON (%v): %s", err, hint)
	}

	key, err := hex.DecodeString(f.IDHashKey)
	if err != nil || len(key) < authhash.MinIDHashKeyBytes {
		return nil, fmt.Errorf("[AUTH] idHashKey must be hex of at least %d random bytes (example value?): %s", authhash.MinIDHashKeyBytes, hint)
	}
	if err := authhash.ValidateName(f.Admin.Name); err != nil {
		return nil, fmt.Errorf("[AUTH] admin.name: %w: %s", err, hint)
	}
	if !idHashPattern.MatchString(f.Admin.IDHash) {
		return nil, fmt.Errorf("[AUTH] admin.idHash must be 64 lowercase hex characters (example value?): %s", hint)
	}
	if !authhash.IsPasswordHash(f.Admin.PwdHash) {
		return nil, fmt.Errorf("[AUTH] admin.pwdHash is not a bcrypt hash (example value?): %s", hint)
	}
	if strings.Contains(string(data), "<") {
		return nil, errors.New("[AUTH] auth.json still contains example placeholders: " + hint)
	}

	return &AuthConfig{
		IDHashKey: key,
		Admin: AdminAccount{
			Name:    strings.TrimSpace(f.Admin.Name),
			IDHash:  f.Admin.IDHash,
			PwdHash: f.Admin.PwdHash,
		},
	}, nil
}

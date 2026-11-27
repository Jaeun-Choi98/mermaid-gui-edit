package service

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"time"

	"pjt/internal/config"
	"pjt/internal/infra/cache"
	"pjt/internal/service"
)

type AuthService struct {
	users    map[string]string // id -> 비밀번호 SHA-256 (hex)
	ids      []string          // 설정 순서
	sessions *cache.SessionStore
}

func NewAuthService(users []config.User, sessions *cache.SessionStore) service.AuthServiceInterface {
	m := make(map[string]string, len(users))
	ids := make([]string, 0, len(users))
	for _, u := range users {
		m[u.ID] = u.PasswordHash
		ids = append(ids, u.ID)
	}
	return &AuthService{users: m, ids: ids, sessions: sessions}
}

func (a *AuthService) Login(id, password string) (string, time.Time, error) {
	sum := sha256.Sum256([]byte(password))
	got := []byte(hex.EncodeToString(sum[:]))

	want, ok := a.users[id]
	if !ok {
		// 없는 아이디도 같은 비교를 거쳐 응답 시간으로 아이디 존재 여부를 알기 어렵게 한다.
		want = "0000000000000000000000000000000000000000000000000000000000000000"
	}
	if subtle.ConstantTimeCompare(got, []byte(want)) != 1 || !ok {
		return "", time.Time{}, service.ErrInvalidLogin
	}
	return a.sessions.Create(id)
}

func (a *AuthService) Logout(token string) {
	a.sessions.Delete(token)
}

func (a *AuthService) Authenticate(token string) (string, error) {
	if token == "" {
		return "", service.ErrUnauthorized
	}
	id, ok := a.sessions.Get(token)
	if !ok {
		return "", service.ErrUnauthorized
	}
	// 실행 중 계정이 바뀌지는 않지만, 설정에 없는 아이디의 세션은 받지 않는다.
	if _, exists := a.users[id]; !exists {
		return "", service.ErrUnauthorized
	}
	return id, nil
}

func (a *AuthService) ListUsers() []string {
	return append([]string(nil), a.ids...)
}

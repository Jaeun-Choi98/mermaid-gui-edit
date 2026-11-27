package cache

import (
	"crypto/rand"
	"encoding/hex"
	"sync"
	"time"
)

type session struct {
	userID    string
	expiresAt time.Time
}

// SessionStore 는 로그인 세션을 서버 메모리에 보관한다. 서버를 재시작하면 모두 사라진다.
type SessionStore struct {
	mu       sync.Mutex
	sessions map[string]session // token -> session
	ttl      time.Duration
}

func NewSessionStore(ttl time.Duration) *SessionStore {
	return &SessionStore{sessions: make(map[string]session), ttl: ttl}
}

// Create 는 새 세션 토큰과 만료 시각을 돌려준다. 만료된 세션은 이때 함께 정리한다.
func (s *SessionStore) Create(userID string) (string, time.Time, error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", time.Time{}, err
	}
	token := hex.EncodeToString(buf)
	now := time.Now()
	expiresAt := now.Add(s.ttl)

	s.mu.Lock()
	defer s.mu.Unlock()
	for t, se := range s.sessions {
		if now.After(se.expiresAt) {
			delete(s.sessions, t)
		}
	}
	s.sessions[token] = session{userID: userID, expiresAt: expiresAt}
	return token, expiresAt, nil
}

// Get 은 유효한 세션의 사용자 아이디를 돌려준다.
func (s *SessionStore) Get(token string) (string, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	se, ok := s.sessions[token]
	if !ok {
		return "", false
	}
	if time.Now().After(se.expiresAt) {
		delete(s.sessions, token)
		return "", false
	}
	return se.userID, true
}

func (s *SessionStore) Delete(token string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.sessions, token)
}

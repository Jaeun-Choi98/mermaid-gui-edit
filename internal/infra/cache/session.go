package cache

import (
	"crypto/rand"
	"encoding/hex"
	"sync"
	"time"
)

// Session 은 로그인한 계정 정보다. 평문 ID 는 갖지 않는다.
type Session struct {
	IDHash string
	Name   string
	Admin  bool
}

type sessionEntry struct {
	Session
	expiresAt time.Time
}

// SessionStore 는 로그인 세션을 서버 메모리에 보관한다. 서버를 재시작하면 모두 사라진다.
type SessionStore struct {
	mu       sync.Mutex
	sessions map[string]sessionEntry // token -> session
	ttl      time.Duration
}

func NewSessionStore(ttl time.Duration) *SessionStore {
	return &SessionStore{sessions: make(map[string]sessionEntry), ttl: ttl}
}

// Create 는 새 세션 토큰(crypto/rand 32바이트)과 만료 시각을 돌려준다. 만료된 세션은 이때 함께 정리한다.
func (s *SessionStore) Create(se Session) (string, time.Time, error) {
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", time.Time{}, err
	}
	token := hex.EncodeToString(buf)
	now := time.Now()
	expiresAt := now.Add(s.ttl)

	s.mu.Lock()
	defer s.mu.Unlock()
	for t, e := range s.sessions {
		if now.After(e.expiresAt) {
			delete(s.sessions, t)
		}
	}
	s.sessions[token] = sessionEntry{Session: se, expiresAt: expiresAt}
	return token, expiresAt, nil
}

// Get 은 유효한 세션을 돌려준다.
func (s *SessionStore) Get(token string) (Session, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	e, ok := s.sessions[token]
	if !ok {
		return Session{}, false
	}
	if time.Now().After(e.expiresAt) {
		delete(s.sessions, token)
		return Session{}, false
	}
	return e.Session, true
}

func (s *SessionStore) Delete(token string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	delete(s.sessions, token)
}

// DeleteByUser 는 그 계정의 모든 세션을 끊는다 (사용자 삭제, 비밀번호 재설정).
func (s *SessionStore) DeleteByUser(idHash string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	for t, e := range s.sessions {
		if e.IDHash == idHash {
			delete(s.sessions, t)
		}
	}
}

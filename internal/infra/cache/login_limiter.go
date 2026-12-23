package cache

import (
	"sync"
	"time"
)

const (
	loginMaxFailures = 5
	loginBlockTime   = time.Minute
	loginForgetAfter = 10 * time.Minute // 마지막 실패 후 이만큼 지나면 기록을 지운다
)

type loginRecord struct {
	failures     int
	lastFailure  time.Time
	blockedUntil time.Time
}

// LoginLimiter 는 같은 IP 에서 로그인에 연속 5회 실패하면 1분 동안 막는다 (AUTH.md 5장).
type LoginLimiter struct {
	mu      sync.Mutex
	records map[string]*loginRecord // ip -> record
}

func NewLoginLimiter() *LoginLimiter {
	return &LoginLimiter{records: make(map[string]*loginRecord)}
}

// Blocked 는 지금 그 IP 의 로그인을 막아야 하는지 돌려준다.
func (l *LoginLimiter) Blocked(ip string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	r, ok := l.records[ip]
	return ok && time.Now().Before(r.blockedUntil)
}

// Fail 은 실패를 기록한다. 연속 5회째면 1분 동안 막고 횟수를 처음부터 센다.
func (l *LoginLimiter) Fail(ip string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	l.prune(now)
	r, ok := l.records[ip]
	if !ok {
		r = &loginRecord{}
		l.records[ip] = r
	}
	r.failures++
	r.lastFailure = now
	if r.failures >= loginMaxFailures {
		r.failures = 0
		r.blockedUntil = now.Add(loginBlockTime)
	}
}

// Success 는 그 IP 의 실패 기록을 지운다.
func (l *LoginLimiter) Success(ip string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.records, ip)
}

// prune 은 오래된 기록을 지운다. 잠금 안에서 부른다.
func (l *LoginLimiter) prune(now time.Time) {
	for ip, r := range l.records {
		if now.After(r.blockedUntil) && now.Sub(r.lastFailure) > loginForgetAfter {
			delete(l.records, ip)
		}
	}
}

package service

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
	"time"

	"pjt/internal/config"
	"pjt/internal/config/authhash"
	"pjt/internal/infra/cache"
	"pjt/internal/repository/entity"
	"pjt/internal/repository/repo"
	"pjt/internal/service"
)

type AuthService struct {
	auth     *config.AuthConfig
	users    repo.UserStore
	sessions *cache.SessionStore
	// dummyHash 는 없는 계정으로 로그인할 때 비교할 bcrypt 해시다 (응답 시간으로 계정 존재 여부를 알기 어렵게).
	dummyHash string
}

func NewAuthService(auth *config.AuthConfig, users repo.UserStore, sessions *cache.SessionStore) (service.AuthServiceInterface, error) {
	buf := make([]byte, 16)
	if _, err := rand.Read(buf); err != nil {
		return nil, err
	}
	dummy, err := authhash.HashPassword(hex.EncodeToString(buf))
	if err != nil {
		return nil, err
	}
	return &AuthService{auth: auth, users: users, sessions: sessions, dummyHash: dummy}, nil
}

func (a *AuthService) idHash(id string) string {
	return authhash.IDHash(a.auth.IDHashKey, id)
}

func (a *AuthService) Login(id, password string) (service.Principal, string, time.Time, error) {
	h := a.idHash(id)

	var p service.Principal
	pwdHash := ""
	if h == a.auth.Admin.IDHash {
		p = service.Principal{IDHash: h, Name: a.auth.Admin.Name, Admin: true}
		pwdHash = a.auth.Admin.PwdHash
	} else if u, err := a.users.FindByIDHash(h); err == nil {
		p = service.Principal{IDHash: h, Name: u.Name}
		pwdHash = u.PwdHash
	} else if !repo.IsNotFound(err) {
		return service.Principal{}, "", time.Time{}, err
	}

	if pwdHash == "" {
		authhash.CheckPassword(a.dummyHash, password)
		return service.Principal{}, "", time.Time{}, service.ErrInvalidLogin
	}
	if !authhash.CheckPassword(pwdHash, password) {
		return service.Principal{}, "", time.Time{}, service.ErrInvalidLogin
	}

	token, expiresAt, err := a.sessions.Create(cache.Session{IDHash: p.IDHash, Name: p.Name, Admin: p.Admin})
	if err != nil {
		return service.Principal{}, "", time.Time{}, err
	}
	return p, token, expiresAt, nil
}

func (a *AuthService) Logout(token string) {
	a.sessions.Delete(token)
}

func (a *AuthService) Authenticate(token string) (service.Principal, error) {
	if token == "" {
		return service.Principal{}, service.ErrUnauthorized
	}
	se, ok := a.sessions.Get(token)
	if !ok {
		return service.Principal{}, service.ErrUnauthorized
	}
	// 삭제·재설정 때 세션을 끊지만, 저장소에 없는 사용자의 세션은 한 번 더 막는다.
	if !se.Admin {
		if _, err := a.users.FindByIDHash(se.IDHash); err != nil {
			a.sessions.Delete(token)
			return service.Principal{}, service.ErrUnauthorized
		}
	}
	return service.Principal{IDHash: se.IDHash, Name: se.Name, Admin: se.Admin}, nil
}

func (a *AuthService) ListUsers() ([]entity.User, error) {
	return a.users.List()
}

func (a *AuthService) AddUser(name, id, password string) (entity.User, error) {
	name = strings.TrimSpace(name)
	if err := authhash.ValidateName(name); err != nil {
		return entity.User{}, fmt.Errorf("%w: name: %v", service.ErrInvalidData, err)
	}
	if err := authhash.ValidateID(id); err != nil {
		return entity.User{}, fmt.Errorf("%w: id: %v", service.ErrInvalidData, err)
	}
	h := a.idHash(id)
	if h == a.auth.Admin.IDHash {
		return entity.User{}, service.ErrDuplicateUser
	}
	pwdHash, err := authhash.HashPassword(password)
	if err != nil {
		return entity.User{}, fmt.Errorf("%w: password: %v", service.ErrInvalidData, err)
	}
	u := entity.User{Name: name, IDHash: h, PwdHash: pwdHash}
	if err := a.users.Add(u); err != nil {
		if repo.IsDuplicate(err) {
			return entity.User{}, service.ErrDuplicateUser
		}
		return entity.User{}, err
	}
	return u, nil
}

func (a *AuthService) target(idHash string) (entity.User, error) {
	if idHash == a.auth.Admin.IDHash {
		return entity.User{}, service.ErrForbidden
	}
	u, err := a.users.FindByIDHash(idHash)
	if repo.IsNotFound(err) {
		return entity.User{}, service.ErrUserNotExists
	}
	return u, err
}

func (a *AuthService) DeleteUser(idHash string) (entity.User, error) {
	u, err := a.target(idHash)
	if err != nil {
		return entity.User{}, err
	}
	if err := a.users.Delete(idHash); err != nil {
		if repo.IsNotFound(err) {
			return entity.User{}, service.ErrUserNotExists
		}
		return entity.User{}, err
	}
	a.sessions.DeleteByUser(idHash)
	return u, nil
}

func (a *AuthService) ResetPassword(idHash, password string) (entity.User, error) {
	u, err := a.target(idHash)
	if err != nil {
		return entity.User{}, err
	}
	pwdHash, err := authhash.HashPassword(password)
	if err != nil {
		return entity.User{}, fmt.Errorf("%w: password: %v", service.ErrInvalidData, err)
	}
	if err := a.users.UpdatePassword(idHash, pwdHash); err != nil {
		if errors.Is(err, repo.ErrNotFound) {
			return entity.User{}, service.ErrUserNotExists
		}
		return entity.User{}, err
	}
	a.sessions.DeleteByUser(idHash)
	return u, nil
}

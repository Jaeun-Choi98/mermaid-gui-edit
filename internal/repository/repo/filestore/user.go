package filestore

import (
	"fmt"
	"slices"
	"strings"
	"sync"

	"pjt/internal/repository/entity"
)

// userJSON 은 AUTH.md 4장의 user.json 형식이다. 필수 필드 이름을 바꾸지 않는다.
type userJSON struct {
	Name    string `json:"name"`
	IDHash  string `json:"idHash"`
	PwdHash string `json:"pwdHash"`
}

// UserStore 는 일반 사용자를 <DATADIR>/user.json 에 저장한다.
type UserStore struct {
	mu    sync.RWMutex
	path  string
	items []entity.User
}

func NewUserStore(path string) (*UserStore, error) {
	raw, err := loadJSON[userJSON](path)
	if err != nil {
		return nil, err
	}
	items := make([]entity.User, 0, len(raw))
	seen := map[string]bool{}
	for i, r := range raw {
		if r.IDHash == "" || r.PwdHash == "" || seen[r.IDHash] {
			return nil, fmt.Errorf("%s is corrupted at item %d (missing or duplicated idHash/pwdHash)", path, i)
		}
		seen[r.IDHash] = true
		items = append(items, entity.User{Name: r.Name, IDHash: r.IDHash, PwdHash: r.PwdHash})
	}
	return &UserStore{path: path, items: items}, nil
}

func (s *UserStore) index(idHash string) int {
	return slices.IndexFunc(s.items, func(u entity.User) bool { return u.IDHash == idHash })
}

// commit 은 next 를 파일에 저장하고, 성공했을 때만 메모리 상태를 바꾼다. 쓰기 잠금 안에서 부른다.
func (s *UserStore) commit(next []entity.User) error {
	raw := make([]userJSON, 0, len(next))
	for _, u := range next {
		raw = append(raw, userJSON{Name: u.Name, IDHash: u.IDHash, PwdHash: u.PwdHash})
	}
	if err := saveJSON(s.path, raw); err != nil {
		return err
	}
	s.items = next
	return nil
}

func (s *UserStore) List() ([]entity.User, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	ret := slices.Clone(s.items)
	slices.SortFunc(ret, func(a, b entity.User) int {
		if c := strings.Compare(a.Name, b.Name); c != 0 {
			return c
		}
		return strings.Compare(a.IDHash, b.IDHash)
	})
	return ret, nil
}

func (s *UserStore) FindByIDHash(idHash string) (entity.User, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	i := s.index(idHash)
	if i < 0 {
		return entity.User{}, ErrNotFound
	}
	return s.items[i], nil
}

func (s *UserStore) Add(user entity.User) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.index(user.IDHash) >= 0 {
		return ErrDuplicate
	}
	return s.commit(append(slices.Clone(s.items), user))
}

func (s *UserStore) Delete(idHash string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	i := s.index(idHash)
	if i < 0 {
		return ErrNotFound
	}
	return s.commit(slices.Delete(slices.Clone(s.items), i, i+1))
}

func (s *UserStore) UpdatePassword(idHash, pwdHash string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	i := s.index(idHash)
	if i < 0 {
		return ErrNotFound
	}
	next := slices.Clone(s.items)
	next[i].PwdHash = pwdHash
	return s.commit(next)
}

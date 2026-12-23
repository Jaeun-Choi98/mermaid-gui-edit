package filestore

import (
	"fmt"
	"slices"
	"strings"
	"sync"
	"time"

	"pjt/internal/repository/entity"
)

type diagramJSON struct {
	ID          string `json:"id"`
	OwnerIDHash string `json:"ownerIdHash"`
	Title       string `json:"title"`
	Type        string `json:"type"`
	Code        string `json:"code"`
	CreatedAt   string `json:"createdAt"`
	UpdatedAt   string `json:"updatedAt"`
}

// DiagramStore 는 다이어그램을 <DATADIR>/diagrams.json 하나에 저장한다.
type DiagramStore struct {
	mu    sync.RWMutex
	path  string
	loc   *time.Location
	items []entity.Diagram
}

func NewDiagramStore(path string, loc *time.Location) (*DiagramStore, error) {
	raw, err := loadJSON[diagramJSON](path)
	if err != nil {
		return nil, err
	}
	items := make([]entity.Diagram, 0, len(raw))
	for i, r := range raw {
		created, err1 := time.Parse(time.RFC3339Nano, r.CreatedAt)
		updated, err2 := time.Parse(time.RFC3339Nano, r.UpdatedAt)
		if err1 != nil || err2 != nil || r.ID == "" {
			return nil, fmt.Errorf("%s is corrupted at item %d (id %q, bad id or time)", path, i, r.ID)
		}
		items = append(items, entity.Diagram{
			ID: r.ID, OwnerIDHash: r.OwnerIDHash, Title: r.Title, Type: r.Type, Code: r.Code,
			CreatedAt: created.In(loc), UpdatedAt: updated.In(loc),
		})
	}
	return &DiagramStore{path: path, loc: loc, items: items}, nil
}

// normalize 는 시각을 설정한 시간대, 밀리초 단위로 맞춘다.
func (s *DiagramStore) normalize(d entity.Diagram) entity.Diagram {
	d.CreatedAt = d.CreatedAt.In(s.loc).Truncate(time.Millisecond)
	d.UpdatedAt = d.UpdatedAt.In(s.loc).Truncate(time.Millisecond)
	return d
}

func (s *DiagramStore) index(id string) int {
	return slices.IndexFunc(s.items, func(d entity.Diagram) bool { return d.ID == id })
}

// commit 은 next 를 파일에 저장하고, 성공했을 때만 메모리 상태를 바꾼다. 쓰기 잠금 안에서 부른다.
func (s *DiagramStore) commit(next []entity.Diagram) error {
	raw := make([]diagramJSON, 0, len(next))
	for _, d := range next {
		raw = append(raw, diagramJSON{
			ID: d.ID, OwnerIDHash: d.OwnerIDHash, Title: d.Title, Type: d.Type, Code: d.Code,
			CreatedAt: d.CreatedAt.Format(timeLayout), UpdatedAt: d.UpdatedAt.Format(timeLayout),
		})
	}
	if err := saveJSON(s.path, raw); err != nil {
		return err
	}
	s.items = next
	return nil
}

func (s *DiagramStore) ListByOwner(ownerIDHash string) ([]entity.Diagram, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	ret := make([]entity.Diagram, 0)
	for _, d := range s.items {
		if d.OwnerIDHash == ownerIDHash {
			ret = append(ret, d)
		}
	}
	slices.SortFunc(ret, func(a, b entity.Diagram) int {
		if c := b.UpdatedAt.Compare(a.UpdatedAt); c != 0 {
			return c
		}
		return strings.Compare(a.ID, b.ID)
	})
	return ret, nil
}

func (s *DiagramStore) Get(id string) (entity.Diagram, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	i := s.index(id)
	if i < 0 {
		return entity.Diagram{}, ErrNotFound
	}
	return s.items[i], nil
}

func (s *DiagramStore) Add(ds ...entity.Diagram) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	next := slices.Clone(s.items)
	seen := map[string]bool{}
	for _, d := range ds {
		if seen[d.ID] || s.index(d.ID) >= 0 {
			return ErrDuplicate
		}
		seen[d.ID] = true
		next = append(next, s.normalize(d))
	}
	return s.commit(next)
}

func (s *DiagramStore) Update(d entity.Diagram) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	i := s.index(d.ID)
	if i < 0 {
		return ErrNotFound
	}
	next := slices.Clone(s.items)
	next[i] = s.normalize(d)
	return s.commit(next)
}

func (s *DiagramStore) Delete(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	i := s.index(id)
	if i < 0 {
		return ErrNotFound
	}
	next := slices.Delete(slices.Clone(s.items), i, i+1)
	return s.commit(next)
}

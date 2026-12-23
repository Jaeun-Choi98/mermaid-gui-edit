// Package repo 는 저장소 인터페이스와, 설정(STORAGE.MODE)에 따라 구현체를 고르는 곳이다.
// 모드 분기는 이 파일에만 둔다. 핸들러와 서비스는 현재 모드를 모른다.
package repo

import (
	"errors"
	"fmt"
	"path/filepath"

	"pjt/internal/config"
	"pjt/internal/repository/entity"
	"pjt/internal/repository/repo/filestore"
)

var (
	ErrNotFound  = filestore.ErrNotFound
	ErrDuplicate = filestore.ErrDuplicate
)

// DiagramStore 는 다이어그램 저장소다.
type DiagramStore interface {
	// ownerIDHash 의 다이어그램을 수정 시각 내림차순(같으면 ID 오름차순)으로 돌려준다.
	ListByOwner(ownerIDHash string) ([]entity.Diagram, error)
	// 없으면 ErrNotFound.
	Get(id string) (entity.Diagram, error)
	// 모두 저장하거나 하나도 저장하지 않는다. 같은 ID 가 있으면 ErrDuplicate.
	Add(ds ...entity.Diagram) error
	// 없으면 ErrNotFound.
	Update(d entity.Diagram) error
	// 없으면 ErrNotFound.
	Delete(id string) error
}

// UserStore 는 일반 사용자 저장소다 (AUTH.md 4장).
type UserStore interface {
	// 이름 오름차순(같으면 idHash 오름차순)으로 돌려준다.
	List() ([]entity.User, error)
	// 없으면 ErrNotFound.
	FindByIDHash(idHash string) (entity.User, error)
	// 같은 idHash 가 있으면 ErrDuplicate.
	Add(user entity.User) error
	// 없으면 ErrNotFound.
	Delete(idHash string) error
	// 없으면 ErrNotFound.
	UpdatePassword(idHash, pwdHash string) error
}

func NewDiagramStore(cfg *config.Configuration) (DiagramStore, error) {
	switch cfg.StorageMode {
	case config.StorageModeFile:
		return filestore.NewDiagramStore(filepath.Join(cfg.DataDir, "diagrams.json"), cfg.Location)
	default:
		return nil, fmt.Errorf("unsupported STORAGE.MODE: %q", cfg.StorageMode)
	}
}

func NewUserStore(cfg *config.Configuration) (UserStore, error) {
	switch cfg.StorageMode {
	case config.StorageModeFile:
		return filestore.NewUserStore(filepath.Join(cfg.DataDir, "user.json"))
	default:
		return nil, fmt.Errorf("unsupported STORAGE.MODE: %q", cfg.StorageMode)
	}
}

// IsNotFound / IsDuplicate 는 서비스 계층에서 오류를 구분할 때 쓴다.
func IsNotFound(err error) bool  { return errors.Is(err, ErrNotFound) }
func IsDuplicate(err error) bool { return errors.Is(err, ErrDuplicate) }

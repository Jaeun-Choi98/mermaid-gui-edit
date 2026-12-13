package service

import (
	"errors"
	"fmt"
	"sort"
	"strings"
	"time"
	"unicode/utf8"

	"pjt/internal/db/db-handler/jsonfile"
	"pjt/internal/db/entity"
	"pjt/internal/service"

	dbhandler "pjt/internal/db/db-handler"

	"github.com/google/uuid"
)

const (
	maxTitleLen    = 100
	maxCodeLen     = 200 * 1024 // bytes
	maxImportItems = 1000
)

var diagramTypes = map[string]bool{
	"flowchart": true,
	"sequence":  true,
	"erd":       true,
	"state":     true,
	"timeline":  true,
	"packet":    true,
	"gitgraph":  true,
	"gantt":     true,
}

type APIService struct {
	Dao dbhandler.DBHandlerInterface
	// 소유자 정보가 없는 다이어그램의 소유자 (설정의 첫 번째 계정)
	defaultOwner string
}

func NewAPIService(dao dbhandler.DBHandlerInterface, defaultOwner string) service.APIServcieInterface {
	return &APIService{Dao: dao, defaultOwner: defaultOwner}
}

func (a *APIService) ownerOf(d *entity.Diagram) string {
	if d.Owner == "" {
		return a.defaultOwner
	}
	return d.Owner
}

// getOwned 는 userID 소유의 다이어그램만 돌려준다. 다른 사용자 것이면 ErrNotExists.
func (a *APIService) getOwned(userID, id string) (*entity.Diagram, error) {
	if err := validateID(id); err != nil {
		return nil, err
	}
	d, err := a.Dao.GetDiagram(id)
	if err != nil {
		return nil, mapDaoErr(err)
	}
	if a.ownerOf(d) != userID {
		return nil, fmt.Errorf("%w: %s", service.ErrNotExists, id)
	}
	return d, nil
}

func (a *APIService) ListDiagrams(userID string) ([]entity.Diagram, error) {
	all, err := a.Dao.ListDiagrams()
	if err != nil {
		return nil, err
	}
	diagrams := make([]entity.Diagram, 0, len(all))
	for i := range all {
		if a.ownerOf(&all[i]) == userID {
			diagrams = append(diagrams, all[i])
		}
	}
	sort.Slice(diagrams, func(i, j int) bool {
		return diagrams[i].UpdatedAt.After(diagrams[j].UpdatedAt)
	})
	return diagrams, nil
}

func (a *APIService) GetDiagram(userID, id string) (*entity.Diagram, error) {
	return a.getOwned(userID, id)
}

func (a *APIService) CreateDiagram(userID, title, diagramType, code string) (*entity.Diagram, error) {
	title = strings.TrimSpace(title)
	if err := validateFields(title, diagramType, code); err != nil {
		return nil, err
	}

	now := time.Now()
	d := &entity.Diagram{
		ID:        uuid.NewString(),
		Owner:     userID,
		Title:     title,
		Type:      diagramType,
		Code:      code,
		CreatedAt: now,
		UpdatedAt: now,
	}
	if err := a.Dao.SaveDiagram(d); err != nil {
		return nil, err
	}
	return d, nil
}

func (a *APIService) UpdateDiagram(userID, id, title, diagramType, code string) (*entity.Diagram, error) {
	if err := validateID(id); err != nil {
		return nil, err
	}
	title = strings.TrimSpace(title)
	if err := validateFields(title, diagramType, code); err != nil {
		return nil, err
	}

	d, err := a.getOwned(userID, id)
	if err != nil {
		return nil, err
	}
	d.Owner = userID // 소유자 없던 기존 파일은 저장할 때 소유자를 기록한다.
	d.Title = title
	d.Type = diagramType
	d.Code = code
	d.UpdatedAt = time.Now()
	if err := a.Dao.SaveDiagram(d); err != nil {
		return nil, err
	}
	return d, nil
}

func (a *APIService) DeleteDiagram(userID, id string) error {
	if _, err := a.getOwned(userID, id); err != nil {
		return err
	}
	return mapDaoErr(a.Dao.DeleteDiagram(id))
}

func (a *APIService) ExportDiagrams(userID string) ([]entity.Diagram, error) {
	return a.ListDiagrams(userID)
}

func (a *APIService) ImportDiagrams(userID string, items []service.DiagramInput) ([]entity.Diagram, error) {
	if len(items) == 0 {
		return nil, fmt.Errorf("%w: no items", service.ErrInvalidData)
	}
	if len(items) > maxImportItems {
		return nil, fmt.Errorf("%w: more than %d items", service.ErrInvalidData, maxImportItems)
	}
	for i := range items {
		items[i].Title = strings.TrimSpace(items[i].Title)
		if err := validateFields(items[i].Title, items[i].Type, items[i].Code); err != nil {
			return nil, fmt.Errorf("item %d: %w", i, err)
		}
	}

	created := make([]entity.Diagram, 0, len(items))
	now := time.Now()
	for _, it := range items {
		d := entity.Diagram{
			ID:        uuid.NewString(),
			Owner:     userID,
			Title:     it.Title,
			Type:      it.Type,
			Code:      it.Code,
			CreatedAt: now,
			UpdatedAt: now,
		}
		if err := a.Dao.SaveDiagram(&d); err != nil {
			return created, err
		}
		created = append(created, d)
	}
	return created, nil
}

func (a *APIService) Close() error {
	return a.Dao.Close()
}

// validateID 는 id 가 uuid 형식인지 확인한다. 파일 경로로 쓰이므로 경로 탐색도 함께 막는다.
func validateID(id string) error {
	if _, err := uuid.Parse(id); err != nil {
		return fmt.Errorf("%w: id %q", service.ErrInvalidData, id)
	}
	return nil
}

func validateFields(title, diagramType, code string) error {
	if title == "" {
		return fmt.Errorf("%w: title is empty", service.ErrInvalidData)
	}
	if utf8.RuneCountInString(title) > maxTitleLen {
		return fmt.Errorf("%w: title is longer than %d", service.ErrInvalidData, maxTitleLen)
	}
	if !diagramTypes[diagramType] {
		return fmt.Errorf("%w: type %q", service.ErrInvalidData, diagramType)
	}
	if len(code) > maxCodeLen {
		return fmt.Errorf("%w: code is larger than %d bytes", service.ErrInvalidData, maxCodeLen)
	}
	return nil
}

func mapDaoErr(err error) error {
	if errors.Is(err, jsonfile.ErrNotExists) {
		return service.ErrNotExists
	}
	return err
}

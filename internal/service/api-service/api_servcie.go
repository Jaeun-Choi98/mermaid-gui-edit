package service

import (
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"pjt/internal/repository/entity"
	"pjt/internal/repository/repo"
	"pjt/internal/service"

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
	diagrams repo.DiagramStore
}

func NewAPIService(diagrams repo.DiagramStore) service.APIServcieInterface {
	return &APIService{diagrams: diagrams}
}

// getOwned 는 userID 소유의 다이어그램만 돌려준다. 다른 사용자 것이면 ErrNotExists.
func (a *APIService) getOwned(userID, id string) (*entity.Diagram, error) {
	if err := validateID(id); err != nil {
		return nil, err
	}
	d, err := a.diagrams.Get(id)
	if err != nil {
		return nil, mapRepoErr(err)
	}
	if d.OwnerIDHash != userID {
		return nil, fmt.Errorf("%w: %s", service.ErrNotExists, id)
	}
	return &d, nil
}

func (a *APIService) ListDiagrams(userID string) ([]entity.Diagram, error) {
	return a.diagrams.ListByOwner(userID)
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
		ID:          uuid.NewString(),
		OwnerIDHash: userID,
		Title:       title,
		Type:        diagramType,
		Code:        code,
		CreatedAt:   now,
		UpdatedAt:   now,
	}
	if err := a.diagrams.Add(*d); err != nil {
		return nil, err
	}
	return a.getOwned(userID, d.ID)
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
	d.Title = title
	d.Type = diagramType
	d.Code = code
	d.UpdatedAt = time.Now()
	if err := a.diagrams.Update(*d); err != nil {
		return nil, mapRepoErr(err)
	}
	return a.getOwned(userID, id)
}

func (a *APIService) DeleteDiagram(userID, id string) error {
	if _, err := a.getOwned(userID, id); err != nil {
		return err
	}
	return mapRepoErr(a.diagrams.Delete(id))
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
		created = append(created, entity.Diagram{
			ID:          uuid.NewString(),
			OwnerIDHash: userID,
			Title:       it.Title,
			Type:        it.Type,
			Code:        it.Code,
			CreatedAt:   now,
			UpdatedAt:   now,
		})
	}
	// 모두 저장하거나 하나도 저장하지 않는다.
	if err := a.diagrams.Add(created...); err != nil {
		return nil, err
	}
	return created, nil
}

// validateID 는 id 가 uuid 형식인지 확인한다.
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

func mapRepoErr(err error) error {
	if errors.Is(err, repo.ErrNotFound) {
		return service.ErrNotExists
	}
	return err
}

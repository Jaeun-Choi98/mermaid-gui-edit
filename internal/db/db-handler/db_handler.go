package dbhandler

import (
	"pjt/internal/config"
	"pjt/internal/db/db-handler/jsonfile"
	"pjt/internal/db/entity"
)

type DBHandlerInterface interface {
	ListDiagrams() ([]entity.Diagram, error)
	// 없으면 jsonfile.ErrNotExists 를 반환한다.
	GetDiagram(id string) (*entity.Diagram, error)
	SaveDiagram(d *entity.Diagram) error
	// 없으면 jsonfile.ErrNotExists 를 반환한다.
	DeleteDiagram(id string) error
	Close() error
}

func NewDBHandler(config *config.Configuration) (DBHandlerInterface, error) {
	return jsonfile.NewJSONFile(config.StorageDir)
}

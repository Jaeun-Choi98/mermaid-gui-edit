package response

import (
	"pjt/internal/repository/entity"
	"time"
)

// DiagramSummary 는 목록 조회용이다. 코드 본문은 빼서 응답 크기를 줄인다.
type DiagramSummary struct {
	ID        string    `json:"id"`
	Title     string    `json:"title"`
	Type      string    `json:"type"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type DiagramDetail struct {
	ID        string    `json:"id"`
	Title     string    `json:"title"`
	Type      string    `json:"type"`
	Code      string    `json:"code"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

func ToDiagramSummaries(ds []entity.Diagram) []DiagramSummary {
	ret := make([]DiagramSummary, 0, len(ds))
	for _, d := range ds {
		ret = append(ret, DiagramSummary{
			ID:        d.ID,
			Title:     d.Title,
			Type:      d.Type,
			UpdatedAt: d.UpdatedAt,
		})
	}
	return ret
}

func ToDiagramDetail(d *entity.Diagram) DiagramDetail {
	return DiagramDetail{
		ID:        d.ID,
		Title:     d.Title,
		Type:      d.Type,
		Code:      d.Code,
		CreatedAt: d.CreatedAt,
		UpdatedAt: d.UpdatedAt,
	}
}

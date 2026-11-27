package service

import (
	"errors"
	"pjt/internal/db/entity"
	"time"
)

var (
	// ErrNotExists 는 요청한 다이어그램이 없을 때 반환한다.
	ErrNotExists = errors.New("diagram not exists")
	// ErrInvalidData 는 입력값 검증에 실패했을 때 반환한다. (errors.Is 로 확인)
	ErrInvalidData = errors.New("invalid data")
	// ErrInvalidLogin 은 아이디 또는 비밀번호가 틀렸을 때 반환한다.
	ErrInvalidLogin = errors.New("invalid login")
	// ErrUnauthorized 는 세션이 없거나 만료됐을 때 반환한다.
	ErrUnauthorized = errors.New("unauthorized")
)

// DiagramInput 은 가져오기(import) 항목이다.
type DiagramInput struct {
	Title string
	Type  string
	Code  string
}

// APIServcieInterface 의 모든 메서드는 userID 소유의 다이어그램만 다룬다.
// 다른 사용자의 다이어그램은 없는 것(ErrNotExists)으로 취급한다.
type APIServcieInterface interface {
	// 수정 시각 내림차순으로 반환한다.
	ListDiagrams(userID string) ([]entity.Diagram, error)
	GetDiagram(userID, id string) (*entity.Diagram, error)
	CreateDiagram(userID, title, diagramType, code string) (*entity.Diagram, error)
	UpdateDiagram(userID, id, title, diagramType, code string) (*entity.Diagram, error)
	DeleteDiagram(userID, id string) error
	// 전체 다이어그램(코드 포함)을 수정 시각 내림차순으로 반환한다.
	ExportDiagrams(userID string) ([]entity.Diagram, error)
	// 모든 항목을 먼저 검증하고, 하나라도 잘못되면 아무것도 저장하지 않는다. 항상 새 ID 로 만든다.
	ImportDiagrams(userID string, items []DiagramInput) ([]entity.Diagram, error)
	Close() error
}

type AuthServiceInterface interface {
	// 성공하면 세션 토큰과 만료 시각을 돌려준다. 실패하면 ErrInvalidLogin.
	Login(id, password string) (token string, expiresAt time.Time, err error)
	Logout(token string)
	// 세션 토큰의 사용자 아이디를 돌려준다. 없거나 만료됐으면 ErrUnauthorized.
	Authenticate(token string) (userID string, err error)
	// 로그인 계정 아이디 목록 (users.go 순서)
	ListUsers() []string
}

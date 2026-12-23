package service

import (
	"errors"
	"pjt/internal/repository/entity"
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
	// ErrUserNotExists 는 사용자 관리에서 대상 사용자가 없을 때 반환한다.
	ErrUserNotExists = errors.New("user not exists")
	// ErrDuplicateUser 는 추가하려는 ID 가 기존 사용자나 관리자와 겹칠 때 반환한다.
	ErrDuplicateUser = errors.New("duplicate user")
	// ErrForbidden 은 관리자 계정을 삭제·재설정하려 할 때 반환한다.
	ErrForbidden = errors.New("forbidden")
)

// Principal 은 로그인한 계정이다. IDHash 는 사용자 식별 키로, 다이어그램 소유자에도 쓴다.
type Principal struct {
	IDHash string
	Name   string
	Admin  bool
}

// DiagramInput 은 가져오기(import) 항목이다.
type DiagramInput struct {
	Title string
	Type  string
	Code  string
}

// APIServcieInterface 의 모든 메서드는 userID(로그인 계정의 idHash) 소유의 다이어그램만 다룬다.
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
}

type AuthServiceInterface interface {
	// 성공하면 계정과 세션 토큰, 만료 시각을 돌려준다. 실패하면 원인과 관계없이 ErrInvalidLogin.
	Login(id, password string) (p Principal, token string, expiresAt time.Time, err error)
	Logout(token string)
	// 세션 토큰의 계정을 돌려준다. 없거나 만료됐으면 ErrUnauthorized.
	Authenticate(token string) (Principal, error)

	// 아래는 사용자 관리 (관리자 권한 확인은 미들웨어에서 한다). 관리자 계정은 다루지 않는다.
	ListUsers() ([]entity.User, error)
	// ID 가 기존 사용자나 관리자와 겹치면 ErrDuplicateUser, 입력이 잘못되면 ErrInvalidData.
	AddUser(name, id, password string) (entity.User, error)
	// 관리자면 ErrForbidden, 없으면 ErrUserNotExists. 그 사용자의 세션을 모두 끊는다.
	DeleteUser(idHash string) (entity.User, error)
	// 관리자면 ErrForbidden, 없으면 ErrUserNotExists. 저장 후 그 사용자의 세션을 모두 끊는다.
	ResetPassword(idHash, password string) (entity.User, error)
}

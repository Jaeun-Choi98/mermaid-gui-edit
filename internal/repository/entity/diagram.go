package entity

import "time"

// Diagram 은 다이어그램 하나다.
type Diagram struct {
	ID string
	// 소유자 계정의 idHash. 평문 ID 는 저장하지 않는다.
	OwnerIDHash string
	Title       string
	Type        string
	Code        string
	CreatedAt   time.Time
	UpdatedAt   time.Time
}

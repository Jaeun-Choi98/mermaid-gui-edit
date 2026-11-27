package entity

import "time"

// Diagram 은 JSON 파일 하나에 저장되는 다이어그램이다.
type Diagram struct {
	ID string `json:"id"`
	// 로그인 사용자 아이디. 로그인 기능 이전에 만든 파일은 비어 있다 (첫 번째 계정 소유로 본다).
	Owner     string    `json:"owner,omitempty"`
	Title     string    `json:"title"`
	Type      string    `json:"type"`
	Code      string    `json:"code"`
	CreatedAt time.Time `json:"createdAt"`
	UpdatedAt time.Time `json:"updatedAt"`
}

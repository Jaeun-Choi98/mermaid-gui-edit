package entity

// User 는 일반 사용자 계정이다 (AUTH.md 4장). 관리자는 auth.json 에 있고 여기 들어가지 않는다.
type User struct {
	Name    string // 표시용, 중복될 수 있다
	IDHash  string // 고유, 사용자 식별 키
	PwdHash string // bcrypt
}

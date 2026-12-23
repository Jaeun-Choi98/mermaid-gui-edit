package request

type LoginRequest struct {
	ID       string `json:"id" binding:"required"`
	Password string `json:"password" binding:"required"`
}

// AddUserRequest 는 사용자 추가 요청이다. 비밀번호 확인(두 번 입력)은 화면에서 한다.
type AddUserRequest struct {
	Name     string `json:"name" binding:"required"`
	ID       string `json:"id" binding:"required"`
	Password string `json:"password" binding:"required"`
}

type ResetPasswordRequest struct {
	Password string `json:"password" binding:"required"`
}

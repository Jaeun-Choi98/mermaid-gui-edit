package response

type BaseResponse struct {
	Result int `json:"result"`
	Data   any `json:"data"`
}

var (
	// user define stats
	SUCCESS          = NewBaseResponse(0)
	FAIL             = NewBaseResponse(1)
	INVAILD_DATA     = NewBaseResponse(5)
	INVALID_TOKEN    = NewBaseResponse(6) // 로그인 필요 (세션 없음/만료)
	NOT_EXISTS       = NewBaseResponse(7)
	INVALID_LOGIN_ID = NewBaseResponse(100) // 아이디 또는 비밀번호 불일치
)

func NewBaseResponse(result int) *BaseResponse {
	return &BaseResponse{
		Result: result,
	}
}

func (r *BaseResponse) Add(data any) *BaseResponse {
	n := NewBaseResponse(r.Result)
	n.Data = data
	return n
}

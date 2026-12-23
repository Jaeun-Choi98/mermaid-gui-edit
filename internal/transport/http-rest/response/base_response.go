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
	DUPLICATE_USER   = NewBaseResponse(8)   // 사용자 추가: ID 가 기존 사용자나 관리자와 겹침
	FORBIDDEN        = NewBaseResponse(9)   // 권한 없음 (관리자 전용, 관리자 계정 변경 시도)
	USER_NOT_EXISTS  = NewBaseResponse(10)  // 사용자 관리: 대상 사용자가 없음
	TOO_MANY_LOGIN   = NewBaseResponse(11)  // 로그인 연속 실패로 잠시 막힘
	INVALID_LOGIN_ID = NewBaseResponse(100) // ID 또는 비밀번호 불일치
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

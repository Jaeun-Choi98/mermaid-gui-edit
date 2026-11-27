package request

// DiagramRequest 는 생성(POST)과 수정(PUT)에 함께 쓴다. PUT 은 전체 교체이므로 모든 필드가 필요하다.
// 값 검증은 서비스 계층에서 한다.
type DiagramRequest struct {
	Title string `json:"title" binding:"required"`
	Type  string `json:"type" binding:"required"`
	Code  string `json:"code"`
}

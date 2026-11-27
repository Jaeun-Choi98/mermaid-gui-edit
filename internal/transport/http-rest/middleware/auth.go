package middleware

import (
	"pjt/internal/service"
	"pjt/internal/transport/http-rest/http-utils/httperr"
	"pjt/internal/transport/http-rest/response"

	"github.com/gin-gonic/gin"
)

const (
	// SessionCookie 는 로그인 세션 토큰을 담는 쿠키 이름이다.
	SessionCookie = "session"
	// UserIDKey 는 인증된 사용자 아이디를 gin.Context 에 넣을 때 쓰는 키다.
	UserIDKey = "userId"
)

// AuthMiddleware 는 세션 쿠키를 확인하고 사용자 아이디를 컨텍스트에 넣는다. 없으면 401.
func AuthMiddleware(auth service.AuthServiceInterface) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		token, _ := ctx.Cookie(SessionCookie)
		userID, err := auth.Authenticate(token)
		if err != nil {
			ctx.Error(httperr.UNAUTHORIZED.Add(err, response.INVALID_TOKEN))
			ctx.Abort()
			return
		}
		ctx.Set(UserIDKey, userID)
		ctx.Next()
	}
}

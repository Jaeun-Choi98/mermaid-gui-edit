package middleware

import (
	"errors"

	"pjt/internal/service"
	"pjt/internal/transport/http-rest/http-utils/httperr"
	"pjt/internal/transport/http-rest/response"

	"github.com/gin-gonic/gin"
)

const (
	// SessionCookie 는 로그인 세션 토큰을 담는 쿠키 이름이다.
	SessionCookie = "session"
	// PrincipalKey 는 인증된 계정(service.Principal)을 gin.Context 에 넣을 때 쓰는 키다.
	PrincipalKey = "principal"
)

// AuthMiddleware 는 세션 쿠키를 확인하고 계정을 컨텍스트에 넣는다. 없으면 401.
func AuthMiddleware(auth service.AuthServiceInterface) gin.HandlerFunc {
	return func(ctx *gin.Context) {
		token, _ := ctx.Cookie(SessionCookie)
		p, err := auth.Authenticate(token)
		if err != nil {
			ctx.Error(httperr.UNAUTHORIZED.Add(err, response.INVALID_TOKEN))
			ctx.Abort()
			return
		}
		ctx.Set(PrincipalKey, p)
		ctx.Next()
	}
}

// AdminMiddleware 는 관리자가 아니면 403 을 반환한다. AuthMiddleware 뒤에 둔다.
func AdminMiddleware() gin.HandlerFunc {
	return func(ctx *gin.Context) {
		if !GetPrincipal(ctx).Admin {
			ctx.Error(httperr.FORBIDDEN.Add(errors.New("admin only"), response.FORBIDDEN))
			ctx.Abort()
			return
		}
		ctx.Next()
	}
}

// GetPrincipal 은 AuthMiddleware 가 넣은 계정을 돌려준다.
func GetPrincipal(ctx *gin.Context) service.Principal {
	p, _ := ctx.Get(PrincipalKey)
	principal, _ := p.(service.Principal)
	return principal
}

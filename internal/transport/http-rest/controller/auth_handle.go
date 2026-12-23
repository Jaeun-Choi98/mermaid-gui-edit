package controller

import (
	"errors"
	"net/http"
	"time"

	"pjt/internal/service"
	"pjt/internal/transport/http-rest/http-utils/httperr"
	"pjt/internal/transport/http-rest/middleware"
	"pjt/internal/transport/http-rest/request"
	"pjt/internal/transport/http-rest/response"

	"github.com/Jaeun-Choi98/modules/logger"
	"github.com/gin-gonic/gin"
)

// POST /api/auth/login
// 실패는 원인과 관계없이 401 + 같은 결과 코드. 같은 IP 에서 연속 5회 실패하면 1분간 429.
// 평문 ID 는 로그에 남기지 않는다.
func (c *Controller) HandleLogin(ctx *gin.Context) {
	ip := ctx.ClientIP()
	if c.LoginLimiter.Blocked(ip) {
		logger.Warnf("[REST] login blocked (too many failures), remote: %s", ip)
		ctx.Error(httperr.TOO_MANY.Add(errors.New("too many login failures"), response.TOO_MANY_LOGIN))
		return
	}

	var req request.LoginRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.Error(httperr.BADREQUEST.Add(err, response.INVAILD_DATA))
		return
	}
	p, token, expiresAt, err := c.AuthService.Login(req.ID, req.Password)
	if err != nil {
		if errors.Is(err, service.ErrInvalidLogin) {
			c.LoginLimiter.Fail(ip)
			logger.Warnf("[REST] login failed, remote: %s", ip)
			ctx.Error(httperr.UNAUTHORIZED.Add(err, response.INVALID_LOGIN_ID))
			return
		}
		ctx.Error(httperr.INNER_ERROR.Add(err, response.FAIL))
		return
	}
	c.LoginLimiter.Success(ip)
	logger.Infof("[REST] login: name=%q, admin=%v, remote: %s", p.Name, p.Admin, ip)
	// 다른 사용자로 전환한 경우 이전 세션은 끝낸다.
	if old, err := ctx.Cookie(middleware.SessionCookie); err == nil && old != "" {
		c.AuthService.Logout(old)
	}
	c.setSessionCookie(ctx, token, expiresAt)
	ctx.JSON(http.StatusOK, response.SUCCESS.Add(response.UserInfo{Name: p.Name, Admin: p.Admin}))
}

// POST /api/auth/logout (로그인 필요)
func (c *Controller) HandleLogout(ctx *gin.Context) {
	if token, err := ctx.Cookie(middleware.SessionCookie); err == nil {
		c.AuthService.Logout(token)
	}
	c.setSessionCookie(ctx, "", time.Time{})
	ctx.JSON(http.StatusOK, response.SUCCESS)
}

// GET /api/auth/me (로그인 필요) - 로그인하지 않았으면 401.
func (c *Controller) HandleMe(ctx *gin.Context) {
	p := middleware.GetPrincipal(ctx)
	ctx.JSON(http.StatusOK, response.SUCCESS.Add(response.UserInfo{Name: p.Name, Admin: p.Admin}))
}

// setSessionCookie 는 token 이 비어 있으면 쿠키를 지운다.
func (c *Controller) setSessionCookie(ctx *gin.Context, token string, expiresAt time.Time) {
	maxAge := -1
	if token != "" {
		maxAge = int(time.Until(expiresAt).Seconds())
	}
	http.SetCookie(ctx.Writer, &http.Cookie{
		Name:     middleware.SessionCookie,
		Value:    token,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,
		Secure:   c.Config.TLS > 0,
		SameSite: http.SameSiteStrictMode,
	})
}

// userID 는 다이어그램 소유자로 쓰는 로그인 계정의 idHash 다.
func userID(ctx *gin.Context) string {
	return middleware.GetPrincipal(ctx).IDHash
}

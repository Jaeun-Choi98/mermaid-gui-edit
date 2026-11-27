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
func (c *Controller) HandleLogin(ctx *gin.Context) {
	var req request.LoginRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.Error(httperr.BADREQUEST.Add(err, response.INVAILD_DATA))
		return
	}
	token, expiresAt, err := c.AuthService.Login(req.ID, req.Password)
	if err != nil {
		if errors.Is(err, service.ErrInvalidLogin) {
			logger.Warnf("[REST] login failed: id=%q, remote: %s", req.ID, ctx.ClientIP())
			ctx.Error(httperr.UNAUTHORIZED.Add(err, response.INVALID_LOGIN_ID))
			return
		}
		ctx.Error(httperr.INNER_ERROR.Add(err, response.FAIL))
		return
	}
	logger.Infof("[REST] login: id=%q, remote: %s", req.ID, ctx.ClientIP())
	// 다른 사용자로 전환한 경우 이전 세션은 끝낸다.
	if old, err := ctx.Cookie(middleware.SessionCookie); err == nil && old != "" {
		c.AuthService.Logout(old)
	}
	c.setSessionCookie(ctx, token, expiresAt)
	ctx.JSON(http.StatusOK, response.SUCCESS.Add(response.UserInfo{ID: req.ID}))
}

// POST /api/auth/logout - 세션이 없어도 성공으로 응답한다.
func (c *Controller) HandleLogout(ctx *gin.Context) {
	if token, err := ctx.Cookie(middleware.SessionCookie); err == nil {
		c.AuthService.Logout(token)
	}
	c.setSessionCookie(ctx, "", time.Time{})
	ctx.JSON(http.StatusOK, response.SUCCESS)
}

// GET /api/auth/me - 로그인한 사용자. 로그인하지 않았으면 data 가 null 이다.
// 첫 화면에서 매번 부르므로 401 대신 200 으로 응답해 브라우저 콘솔에 오류가 남지 않게 한다.
func (c *Controller) HandleMe(ctx *gin.Context) {
	token, _ := ctx.Cookie(middleware.SessionCookie)
	id, err := c.AuthService.Authenticate(token)
	if err != nil {
		ctx.JSON(http.StatusOK, response.SUCCESS)
		return
	}
	ctx.JSON(http.StatusOK, response.SUCCESS.Add(response.UserInfo{ID: id}))
}

// GET /api/auth/users - 로그인/사용자 전환 화면용 계정 아이디 목록. 로그인 없이 조회한다.
func (c *Controller) HandleListUsers(ctx *gin.Context) {
	ids := c.AuthService.ListUsers()
	users := make([]response.UserInfo, 0, len(ids))
	for _, id := range ids {
		users = append(users, response.UserInfo{ID: id})
	}
	ctx.JSON(http.StatusOK, response.SUCCESS.Add(users))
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
		SameSite: http.SameSiteLaxMode,
	})
}

func userID(ctx *gin.Context) string {
	return ctx.GetString(middleware.UserIDKey)
}

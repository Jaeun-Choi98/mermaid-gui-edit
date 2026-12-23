package controller

import (
	"errors"
	"net/http"

	"pjt/internal/service"
	"pjt/internal/transport/http-rest/http-utils/httperr"
	"pjt/internal/transport/http-rest/middleware"
	"pjt/internal/transport/http-rest/request"
	"pjt/internal/transport/http-rest/response"

	"github.com/Jaeun-Choi98/modules/logger"
	"github.com/gin-gonic/gin"
)

// 아래는 모두 관리자 전용이다 (AdminMiddleware). 요청 본문은 로그에 남기지 않는다.

// GET /api/users
func (c *Controller) HandleListUsers(ctx *gin.Context) {
	users, err := c.AuthService.ListUsers()
	if err != nil {
		ctx.Error(httperr.INNER_ERROR.Add(err, response.FAIL))
		return
	}
	ctx.JSON(http.StatusOK, response.SUCCESS.Add(response.ToUserItems(users)))
}

// POST /api/users
func (c *Controller) HandleAddUser(ctx *gin.Context) {
	actor := middleware.GetPrincipal(ctx).Name
	var req request.AddUserRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.Error(httperr.BADREQUEST.Add(err, response.INVAILD_DATA))
		return
	}
	u, err := c.AuthService.AddUser(req.Name, req.ID, req.Password)
	if err != nil {
		logger.Infof("[REST] user add: actor=%q, target=%q, result=fail (%v)", actor, req.Name, err)
		c.userError(ctx, err)
		return
	}
	logger.Infof("[REST] user add: actor=%q, target=%q, result=ok", actor, u.Name)
	ctx.JSON(http.StatusOK, response.SUCCESS.Add(response.ToUserItem(u)))
}

// DELETE /api/users/:idHash
func (c *Controller) HandleDeleteUser(ctx *gin.Context) {
	actor := middleware.GetPrincipal(ctx).Name
	u, err := c.AuthService.DeleteUser(ctx.Param("idHash"))
	if err != nil {
		logger.Infof("[REST] user delete: actor=%q, target=%q, result=fail (%v)", actor, u.Name, err)
		c.userError(ctx, err)
		return
	}
	logger.Infof("[REST] user delete: actor=%q, target=%q, result=ok", actor, u.Name)
	ctx.JSON(http.StatusOK, response.SUCCESS)
}

// PUT /api/users/:idHash/password
func (c *Controller) HandleResetPassword(ctx *gin.Context) {
	actor := middleware.GetPrincipal(ctx).Name
	var req request.ResetPasswordRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.Error(httperr.BADREQUEST.Add(err, response.INVAILD_DATA))
		return
	}
	u, err := c.AuthService.ResetPassword(ctx.Param("idHash"), req.Password)
	if err != nil {
		logger.Infof("[REST] user password reset: actor=%q, target=%q, result=fail (%v)", actor, u.Name, err)
		c.userError(ctx, err)
		return
	}
	logger.Infof("[REST] user password reset: actor=%q, target=%q, result=ok", actor, u.Name)
	ctx.JSON(http.StatusOK, response.SUCCESS)
}

func (c *Controller) userError(ctx *gin.Context, err error) {
	switch {
	case errors.Is(err, service.ErrInvalidData):
		ctx.Error(httperr.BADREQUEST.Add(err, response.INVAILD_DATA))
	case errors.Is(err, service.ErrDuplicateUser):
		ctx.Error(httperr.CONFLICT.Add(err, response.DUPLICATE_USER))
	case errors.Is(err, service.ErrForbidden):
		ctx.Error(httperr.FORBIDDEN.Add(err, response.FORBIDDEN))
	case errors.Is(err, service.ErrUserNotExists):
		ctx.Error(httperr.NOT_FOUND.Add(err, response.USER_NOT_EXISTS))
	default:
		ctx.Error(httperr.INNER_ERROR.Add(err, response.FAIL))
	}
}

package controller

import (
	"errors"
	"net/http"
	"pjt/internal/config"
	"pjt/internal/infra/cache"
	"pjt/internal/service"
	"strconv"

	"pjt/internal/transport/http-rest/http-utils/httperr"
	"pjt/internal/transport/http-rest/middleware"
	"pjt/internal/transport/http-rest/response"

	"github.com/Jaeun-Choi98/modules/logger"
	"github.com/gin-gonic/gin"
)

type Controller struct {
	Router      *gin.Engine
	ApiService  service.APIServcieInterface
	AuthService service.AuthServiceInterface
	// LoginLimiter 는 IP 별 로그인 실패 횟수를 센다.
	LoginLimiter *cache.LoginLimiter
	Config       *config.Configuration
}

func NewController(router *gin.Engine, apiService service.APIServcieInterface, authService service.AuthServiceInterface, limiter *cache.LoginLimiter, config *config.Configuration) *Controller {

	controller := &Controller{
		Router:       router,
		ApiService:   apiService,
		AuthService:  authService,
		LoginLimiter: limiter,
		Config:       config,
	}
	controller.RoutePath()
	return controller
}

func (c *Controller) RoutePath() {
	c.Router.Use(middleware.LogMiddleware())
	c.Router.Use(middleware.ErrorMiddleware())
	c.Router.Use(middleware.NewCORSMiddleware(c.Config.Cors, true))

	// 로그 레벨 / 덤프 여부 조회 및 실행 중 변경 ( 재기동 시 env.ini 값으로 복귀 )
	// ex) curl 'host/log-config?level=debug&dump=false'
	c.Router.GET("/log-config", c.HandleGetLogConfig)

	api := c.Router.Group("/api")
	api.POST("/auth/login", c.HandleLogin)

	// 아래는 로그인 필요
	api.Use(middleware.AuthMiddleware(c.AuthService, c.Config.SessionCookie))
	api.POST("/auth/logout", c.HandleLogout)
	api.GET("/auth/me", c.HandleMe)
	api.GET("/diagrams", c.HandleListDiagrams)
	api.GET("/diagrams/export", c.HandleExportDiagrams)
	api.POST("/diagrams/import", c.HandleImportDiagrams)
	api.GET("/diagrams/:id", c.HandleGetDiagram)
	api.POST("/diagrams", c.HandleCreateDiagram)
	api.PUT("/diagrams/:id", c.HandleUpdateDiagram)
	api.DELETE("/diagrams/:id", c.HandleDeleteDiagram)

	// 사용자 관리: 관리자만
	users := api.Group("/users", middleware.AdminMiddleware())
	users.GET("", c.HandleListUsers)
	users.POST("", c.HandleAddUser)
	users.DELETE("/:idHash", c.HandleDeleteUser)
	users.PUT("/:idHash/password", c.HandleResetPassword)

	// 웹서버
	c.Router.Use(middleware.SpaHandlerRoot("build", "index.html"))
}

// HandleGetLogConfig 는 현재 로그 레벨/덤프 여부를 돌려준다.
// 쿼리를 주면 그 값만 바꾼 뒤 돌려준다 (curl 로 쓰기 쉽게 GET 으로 둔다).
//
//	GET /log-config                      조회
//	GET /log-config?level=debug          레벨 변경 (debug/info/warn/error)
//	GET /log-config?dump=false           덤프 끄기
//
// 잘못된 값이 하나라도 있으면 아무것도 바꾸지 않는다.
func (t *Controller) HandleGetLogConfig(c *gin.Context) {
	levelStr, hasLevel := c.GetQuery("level")
	dumpStr, hasDump := c.GetQuery("dump")

	var level logger.Level
	var dump bool
	var err error
	if hasLevel {
		if level, err = logger.ParseLevel(levelStr); err != nil {
			c.Error(httperr.BADREQUEST.Add(err, response.INVAILD_DATA))
			return
		}
	}
	if hasDump {
		if dump, err = strconv.ParseBool(dumpStr); err != nil {
			c.Error(httperr.BADREQUEST.Add(errors.New("invalid dump value: "+dumpStr), response.INVAILD_DATA))
			return
		}
	}

	if hasLevel {
		logger.SetLevel(level)
	}
	if hasDump {
		logger.SetDump(dump)
	}

	cur := gin.H{"level": logger.GetLevel().String(), "dump": logger.IsDumpEnabled()}
	if hasLevel || hasDump {
		logger.Warnf("[REST] log config changed: level=%v, dump=%v, remote: %s", cur["level"], cur["dump"], c.ClientIP())
	}
	c.JSON(http.StatusOK, response.SUCCESS.Add(cur))
}

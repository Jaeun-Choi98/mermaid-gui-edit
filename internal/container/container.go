package container

import (
	"time"

	"pjt/internal/config"
	"pjt/internal/infra/cache"

	dbhandler "pjt/internal/db/db-handler"
	"pjt/internal/service"
	apiservice "pjt/internal/service/api-service"
	authservice "pjt/internal/service/auth-service"

	rest "pjt/internal/transport/http-rest"
	"pjt/internal/transport/http-rest/controller"

	"github.com/gin-gonic/gin"
)

var container *Container

type Container struct {
	Config      *config.Configuration
	Dao         dbhandler.DBHandlerInterface
	ApiService  service.APIServcieInterface
	AuthService service.AuthServiceInterface
	Controller  *controller.Controller
	RESTServer  *rest.RESTServer
}

func NewContainer(config *config.Configuration) error {

	if container != nil {
		return nil
	}

	dao, err := dbhandler.NewDBHandler(config)
	if err != nil {
		return err
	}

	apiService := apiservice.NewAPIService(dao, config.Users[0].ID)
	sessions := cache.NewSessionStore(time.Duration(config.SessionHours) * time.Hour)
	authService := authservice.NewAuthService(config.Users, sessions)
	controller := controller.NewController(gin.New(), apiService, authService, config)
	rest := rest.NewRESTServer(*controller, config)

	container = &Container{
		Config:      config,
		Dao:         dao,
		ApiService:  apiService,
		AuthService: authService,
		Controller:  controller,
		RESTServer:  rest,
	}

	return nil
}

func GetApiService() service.APIServcieInterface {
	return container.ApiService
}

func GetConfig() *config.Configuration {
	return container.Config
}

func GetDao() dbhandler.DBHandlerInterface {
	return container.Dao
}

func GetRESTServer() *rest.RESTServer {
	return container.RESTServer
}

func DelContainer() {
	container = nil
}

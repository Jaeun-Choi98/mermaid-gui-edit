package container

import (
	"time"

	"pjt/internal/config"
	"pjt/internal/infra/cache"
	"pjt/internal/repository/repo"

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
	Diagrams    repo.DiagramStore
	Users       repo.UserStore
	ApiService  service.APIServcieInterface
	AuthService service.AuthServiceInterface
	Controller  *controller.Controller
	RESTServer  *rest.RESTServer
}

func NewContainer(config *config.Configuration) error {

	if container != nil {
		return nil
	}

	diagrams, err := repo.NewDiagramStore(config)
	if err != nil {
		return err
	}
	users, err := repo.NewUserStore(config)
	if err != nil {
		return err
	}

	apiService := apiservice.NewAPIService(diagrams)
	sessions := cache.NewSessionStore(time.Duration(config.SessionHours) * time.Hour)
	authService, err := authservice.NewAuthService(config.Auth, users, sessions)
	if err != nil {
		return err
	}
	controller := controller.NewController(gin.New(), apiService, authService, cache.NewLoginLimiter(), config)
	rest := rest.NewRESTServer(*controller, config)

	container = &Container{
		Config:      config,
		Diagrams:    diagrams,
		Users:       users,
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

func GetRESTServer() *rest.RESTServer {
	return container.RESTServer
}

func DelContainer() {
	container = nil
}

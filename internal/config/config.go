package config

import (
	"errors"
	"fmt"
	"regexp"
	"strings"

	"github.com/Jaeun-Choi98/modules/logger"
	"github.com/go-ini/ini"
)

const (
	TEST    = 0
	PRODUCT = 1
)

type Configuration struct {
	// http-rest
	RestIp   string
	RestPort string
	Cors     []string
	TLS      int
	SSLCERT  string
	SSLKEY   string
	CACERT   string

	// log - 기동 시 초기값. 실행 중 변경은 logger.SetLevel/SetDump 가 담당한다.
	LogLevel string
	LogDump  bool

	// deploy env
	DeployMode int

	// storage - 다이어그램 JSON 파일을 저장할 디렉터리
	StorageDir string

	// auth - 로그인 계정 (users.go 순서 유지). 첫 번째 계정이 소유자 없는 기존 다이어그램을 갖는다.
	Users        []User
	SessionHours int
}

// User 는 로그인 계정이다. PasswordHash 는 비밀번호 SHA-256 의 16진수 소문자 문자열이다.
type User struct {
	ID           string
	PasswordHash string
}

var (
	userIDPattern = regexp.MustCompile(`^\S{1,50}$`)
	sha256Pattern = regexp.MustCompile(`^[0-9a-f]{64}$`)
)

func NewConfiguration() (*Configuration, error) {
	cfgFile, err := ini.Load("env.ini")
	if err != nil {
		logger.Infoln(err)
		return nil, err
	}
	return initConfig(cfgFile)
}

func initConfig(cfgFile *ini.File) (*Configuration, error) {
	config := &Configuration{}

	config.RestIp = cfgFile.Section("REST").Key("IP").MustString("")
	config.RestPort = cfgFile.Section("REST").Key("PORT").MustString("")
	config.TLS = cfgFile.Section("REST").Key("TLS").MustInt(0)
	config.SSLCERT = cfgFile.Section("REST").Key("SSLCERT").MustString("")
	config.SSLKEY = cfgFile.Section("REST").Key("SSLKEY").MustString("")
	config.CACERT = cfgFile.Section("REST").Key("CACERT").MustString("")
	corsStr := cfgFile.Section("REST").Key("CORS").MustString("*")
	var cors []string
	for _, orgin := range strings.Split(corsStr, ",") {
		cors = append(cors, fmt.Sprintf("http://%s", strings.TrimSpace(orgin)))
		if config.TLS > 0 {
			cors = append(cors, fmt.Sprintf("https://%s", strings.TrimSpace(orgin)))
		}
	}
	config.Cors = cors

	config.DeployMode = cfgFile.Section("DEPLOY_STAGE").Key("MODE").MustInt(TEST)

	config.LogLevel = cfgFile.Section("LOG").Key("LEVEL").MustString("INFO")
	config.LogDump = cfgFile.Section("LOG").Key("DUMP").MustBool(true)

	config.StorageDir = cfgFile.Section("STORAGE").Key("DIR").MustString("./data")

	validated, err := validateUsers(users)
	if err != nil {
		return nil, err
	}
	config.Users = validated
	config.SessionHours = cfgFile.Section("AUTH").Key("SESSION_HOURS").MustInt(12)
	if config.SessionHours <= 0 {
		return nil, fmt.Errorf("[AUTH] SESSION_HOURS must be positive: %d", config.SessionHours)
	}

	return config, nil
}

// validateUsers 는 users.go 의 계정 목록을 검증하고, 해시를 소문자로 맞춘 복사본을 돌려준다.
func validateUsers(list []User) ([]User, error) {
	if len(list) == 0 {
		return nil, errors.New("[AUTH] no login user: add at least one user to internal/config/users.go")
	}
	ret := make([]User, 0, len(list))
	seen := map[string]bool{}
	for _, u := range list {
		hash := strings.ToLower(u.PasswordHash)
		if !userIDPattern.MatchString(u.ID) {
			return nil, fmt.Errorf("[AUTH] invalid user id %q", u.ID)
		}
		if !sha256Pattern.MatchString(hash) {
			return nil, fmt.Errorf("[AUTH] password of %q is not a SHA-256 hex string", u.ID)
		}
		if seen[u.ID] {
			return nil, fmt.Errorf("[AUTH] duplicated user id %q", u.ID)
		}
		seen[u.ID] = true
		ret = append(ret, User{ID: u.ID, PasswordHash: hash})
	}
	return ret, nil
}

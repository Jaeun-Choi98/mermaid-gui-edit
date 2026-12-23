package config

import (
	"fmt"
	"net/url"
	"strings"
	"time"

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

	// storage - STORAGE.md. 지금은 file 모드만 구현되어 있다.
	StorageMode string         // file
	DataDir     string         // file 모드 데이터 폴더 (기준 폴더 기준 상대 경로)
	Location    *time.Location // 저장하는 시각의 시간대 ([DB] TIMEZONE)

	// auth - 관리자 계정(auth.json 임베딩)과 세션 유지 시간
	Auth         *AuthConfig
	SessionHours int
}

const (
	StorageModeFile = "file"
	StorageModeDB   = "db"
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

	config.StorageMode = strings.ToLower(strings.TrimSpace(cfgFile.Section("STORAGE").Key("MODE").MustString(StorageModeFile)))
	switch config.StorageMode {
	case StorageModeFile:
	case StorageModeDB:
		return nil, fmt.Errorf("[STORAGE] MODE=db is not implemented yet: use MODE=file")
	default:
		return nil, fmt.Errorf("[STORAGE] unknown MODE %q: use file or db", config.StorageMode)
	}
	config.DataDir = cfgFile.Section("STORAGE").Key("DATADIR").MustString("./data")
	if strings.TrimSpace(config.DataDir) == "" {
		return nil, fmt.Errorf("[STORAGE] DATADIR is empty")
	}

	// TIMEZONE 은 URL 인코딩된 값이다 (예: Asia%2FSeoul).
	tzRaw := cfgFile.Section("DB").Key("TIMEZONE").MustString("Asia%2FSeoul")
	tz, err := url.QueryUnescape(tzRaw)
	if err != nil {
		return nil, fmt.Errorf("[DB] invalid TIMEZONE %q: %w", tzRaw, err)
	}
	if config.Location, err = time.LoadLocation(tz); err != nil {
		return nil, fmt.Errorf("[DB] invalid TIMEZONE %q: %w", tzRaw, err)
	}

	if config.Auth, err = loadAuth(authJSON); err != nil {
		return nil, err
	}
	config.SessionHours = cfgFile.Section("AUTH").Key("SESSION_HOURS").MustInt(8)
	if config.SessionHours <= 0 {
		return nil, fmt.Errorf("[AUTH] SESSION_HOURS must be positive: %d", config.SessionHours)
	}

	return config, nil
}

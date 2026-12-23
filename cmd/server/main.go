package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log"
	"os"
	"os/signal"
	"path/filepath"
	"pjt/internal/app"
	"pjt/internal/config"
	"pjt/internal/container"
	"syscall"
	"time"
	_ "time/tzdata" // 시간대 정보가 없는 환경(Windows, 최소 구성 컨테이너)에서도 TIMEZONE 을 쓸 수 있게 한다.

	"github.com/Jaeun-Choi98/modules/logger"
)

const restartDelay = 3 * time.Second

func main() {
	baseDir := flag.String("base-dir", "", "env.ini, data/, log/, build/ 의 기준 폴더 (기본값: 실행 파일이 있는 폴더). go run 으로 실행할 때는 -base-dir . 을 준다")
	flag.Parse()

	// 서비스나 작업 스케줄러로 실행하면 작업 디렉터리가 달라지므로, 기준 폴더로 옮긴 뒤 상대 경로를 쓴다.
	dir, err := resolveBaseDir(*baseDir)
	if err == nil {
		err = os.Chdir(dir)
	}
	if err != nil {
		log.Printf("[Main] failed to move to base dir, err: %v", err)
		os.Exit(1)
	}

	cfg, err := config.NewConfiguration()
	if err != nil {
		log.Printf("[Main] failed to create new configuration, err: %v", err)
		os.Exit(1)
	}

	level, levelErr := logger.ParseLevel(cfg.LogLevel)

	if _, err := logger.Init(logger.Options{
		Dir:        logger.DefaultDir,
		Level:      level,
		Dump:       cfg.LogDump,
		MaxAgeDays: logger.DefaultMaxAgeDays,
		Console:    os.Stderr,
	}); err != nil {
		log.Printf("[Main] failed to init logger, err: %v", err)
		os.Exit(1)
	}

	if levelErr != nil {
		logger.Warnf("[Main] %v, fallback to %s", levelErr, level)
	}
	logger.Infof("[Main] log level: %s, dump: %v", level, cfg.LogDump)
	logger.Infof("[Main] base dir: %s", dir)
	if abs, err := filepath.Abs(cfg.DataDir); err == nil {
		logger.Infof("[Main] storage mode: %s, data dir: %s, timezone: %s", cfg.StorageMode, abs, cfg.Location)
	}

	var code int
	switch cfg.DeployMode {
	case config.TEST:
		code = Test(cfg)
	case config.PRODUCT:
		code = Product(cfg)
	default:
		log.Printf("[Main] undefined deploy stage, deploy mode: %v", cfg.DeployMode)
		code = 1
	}

	if err := logger.Close(); err != nil {
		log.Printf("[Main] failed to close logger: %v", err)
	}

	os.Exit(code)
}

// resolveBaseDir 는 지정한 폴더, 없으면 실행 파일이 있는 폴더를 돌려준다.
func resolveBaseDir(flagValue string) (string, error) {
	if flagValue != "" {
		return filepath.Abs(flagValue)
	}
	exe, err := os.Executable()
	if err != nil {
		return "", fmt.Errorf("cannot find executable path: %w", err)
	}
	if resolved, err := filepath.EvalSymlinks(exe); err == nil {
		exe = resolved
	}
	return filepath.Dir(exe), nil
}

func run(cfg *config.Configuration) (cause error, err error) {
	if err := container.NewContainer(cfg); err != nil {
		return nil, err
	}
	defer container.DelContainer()

	ctx, cancel := context.WithCancelCause(context.Background())
	defer cancel(nil)

	a := app.NewApplication(cancel)
	a.Start()
	<-ctx.Done()

	return context.Cause(ctx), nil
}

func Product(cfg *config.Configuration) int {
	for {
		cause, err := run(cfg)
		if err != nil {
			log.Printf("[Main] failed to create container, err: %v", err)
			return 1
		}

		if errors.Is(cause, app.ErrSignal) {
			log.Printf("[Main] main process terminated by user (%v)", cause)
			return 0
		}

		log.Printf("[Main] main process terminated abnormally (%v). restarting in %v.", cause, restartDelay)
		if !waitRestart(restartDelay) {
			log.Printf("[Main] received signal while waiting to restart. exit.")
			return 0
		}
	}
}

func Test(cfg *config.Configuration) int {
	cause, err := run(cfg)
	if err != nil {
		log.Printf("[Main] failed to create container, err: %v", err)
		return 1
	}

	if errors.Is(cause, app.ErrSignal) {
		log.Printf("[Main] main process terminated by user (%v)", cause)
		return 0
	}
	log.Printf("[Main] main process terminated abnormally (%v)", cause)
	return 1
}

func waitRestart(d time.Duration) bool {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	select {
	case <-time.After(d):
		return true
	case <-ctx.Done():
		return false
	}
}

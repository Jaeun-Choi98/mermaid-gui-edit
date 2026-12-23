// authgen 은 관리자 계정 파일(internal/config/auth.json)을 만든다.
//
//	go run ./cmd/authgen [-out internal/config/auth.json]
//
// 이름, ID, 비밀번호(두 번)를 표준 입력으로 받는다. 명령행 인자로 받지 않는다 (셸 기록에 남지 않게).
// 출력 파일이 이미 있으면 그 idHashKey 를 그대로 쓴다. 키가 바뀌면 user.json 의 모든 사용자를 찾을 수 없게 된다.
// 파일을 만든 뒤 서버를 다시 빌드해야 적용된다.
package main

import (
	"bufio"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"

	"pjt/internal/config/authhash"
)

type adminJSON struct {
	Name    string `json:"name"`
	IDHash  string `json:"idHash"`
	PwdHash string `json:"pwdHash"`
}

type authJSON struct {
	IDHashKey string    `json:"idHashKey"`
	Admin     adminJSON `json:"admin"`
}

func main() {
	out := flag.String("out", filepath.Join("internal", "config", "auth.json"), "만들 auth.json 경로")
	flag.Parse()
	if err := run(*out); err != nil {
		fmt.Fprintln(os.Stderr, "오류:", err)
		os.Exit(1)
	}
}

func run(out string) error {
	key, reused, err := loadOrCreateKey(out)
	if err != nil {
		return err
	}
	if reused {
		fmt.Fprintln(os.Stderr, "기존 auth.json 의 idHashKey 를 그대로 씁니다.")
	}
	fmt.Fprintln(os.Stderr, "입력한 내용은 화면에 보일 수 있습니다. 주변을 확인한 뒤 입력하세요.")

	in := bufio.NewReader(os.Stdin)
	name, err := ask(in, "관리자 이름: ")
	if err != nil {
		return err
	}
	if err := authhash.ValidateName(name); err != nil {
		return fmt.Errorf("이름: %w", err)
	}
	id, err := ask(in, "관리자 ID: ")
	if err != nil {
		return err
	}
	if err := authhash.ValidateID(id); err != nil {
		return fmt.Errorf("ID: %w", err)
	}
	pw, err := askRaw(in, "비밀번호 (8자 이상, 72바이트 이하): ")
	if err != nil {
		return err
	}
	pw2, err := askRaw(in, "비밀번호 확인: ")
	if err != nil {
		return err
	}
	if pw != pw2 {
		return errors.New("비밀번호가 일치하지 않습니다")
	}
	pwdHash, err := authhash.HashPassword(pw)
	if err != nil {
		return fmt.Errorf("비밀번호: %w", err)
	}

	data, err := json.MarshalIndent(authJSON{
		IDHashKey: hex.EncodeToString(key),
		Admin: adminJSON{
			Name:    strings.TrimSpace(name),
			IDHash:  authhash.IDHash(key, id),
			PwdHash: pwdHash,
		},
	}, "", "  ")
	if err != nil {
		return err
	}
	if err := os.WriteFile(out, append(data, '\n'), 0o600); err != nil {
		return err
	}
	fmt.Fprintf(os.Stderr, "%s 를 만들었습니다. 서버를 다시 빌드해야 적용됩니다.\n", out)
	return nil
}

// loadOrCreateKey 는 기존 파일의 키를 읽고, 없으면 새로 만든다.
func loadOrCreateKey(path string) (key []byte, reused bool, err error) {
	data, err := os.ReadFile(path)
	if errors.Is(err, fs.ErrNotExist) {
		key = make([]byte, authhash.MinIDHashKeyBytes)
		if _, err := rand.Read(key); err != nil {
			return nil, false, err
		}
		return key, false, nil
	}
	if err != nil {
		return nil, false, err
	}
	var f authJSON
	if err := json.Unmarshal(data, &f); err != nil {
		return nil, false, fmt.Errorf("기존 %s 를 읽을 수 없습니다: %w", path, err)
	}
	key, err = hex.DecodeString(f.IDHashKey)
	if err != nil || len(key) < authhash.MinIDHashKeyBytes {
		return nil, false, fmt.Errorf("기존 %s 의 idHashKey 가 올바르지 않습니다. 파일을 지우고 다시 실행하세요 (사용자가 있다면 모두 찾을 수 없게 됩니다)", path)
	}
	return key, true, nil
}

func ask(in *bufio.Reader, prompt string) (string, error) {
	s, err := askRaw(in, prompt)
	return strings.TrimSpace(s), err
}

// askRaw 는 줄바꿈만 떼고 그대로 돌려준다 (비밀번호는 정규화하지 않는다).
func askRaw(in *bufio.Reader, prompt string) (string, error) {
	fmt.Fprint(os.Stderr, prompt)
	line, err := in.ReadString('\n')
	if err != nil && line == "" {
		return "", errors.New("입력이 끝났습니다")
	}
	return strings.TrimRight(line, "\r\n"), nil
}

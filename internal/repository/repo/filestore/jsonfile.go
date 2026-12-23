// Package filestore 는 file 모드 저장소다 (STORAGE.md 5장).
// 데이터 종류마다 JSON 파일 하나를 쓰고, 전체를 메모리에 두며, 바꿀 때마다 파일 전체를 다시 쓴다.
package filestore

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
)

var (
	ErrNotFound  = errors.New("not found")
	ErrDuplicate = errors.New("duplicate")
)

// timeLayout 은 시간대가 포함된 RFC 3339, 밀리초 단위다. 예: 2026-01-02T15:04:05.000+09:00
const timeLayout = "2006-01-02T15:04:05.000Z07:00"

// loadJSON 은 파일을 읽는다. 없으면 빈 목록, 파싱할 수 없으면 오류다 (빈 목록으로 덮어쓰지 않는다).
func loadJSON[T any](path string) ([]T, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		return nil, fmt.Errorf("failed to create data dir for %s: %w", path, err)
	}
	data, err := os.ReadFile(path)
	if errors.Is(err, fs.ErrNotExist) {
		return []T{}, nil
	}
	if err != nil {
		return nil, err
	}
	var items []T
	if err := json.Unmarshal(data, &items); err != nil {
		return nil, fmt.Errorf("%s is corrupted and cannot be parsed (fix or move it, it will not be overwritten): %w", path, err)
	}
	if items == nil {
		items = []T{}
	}
	return items, nil
}

// saveJSON 은 같은 폴더의 임시 파일에 쓴 뒤 rename 으로 바꾼다. 권한은 0600.
func saveJSON[T any](path string, items []T) error {
	data, err := json.MarshalIndent(items, "", "  ")
	if err != nil {
		return err
	}
	dir := filepath.Dir(path)
	tmp, err := os.CreateTemp(dir, filepath.Base(path)+".*.tmp")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()
	defer os.Remove(tmpName) // rename 에 성공하면 이미 없다.

	if err := tmp.Chmod(0o600); err != nil {
		tmp.Close()
		return err
	}
	if _, err := tmp.Write(append(data, '\n')); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Sync(); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmpName, path)
}

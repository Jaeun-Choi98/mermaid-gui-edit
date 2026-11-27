package jsonfile

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"sync"

	"pjt/internal/db/entity"

	"github.com/Jaeun-Choi98/modules/logger"
)

var ErrNotExists = errors.New("diagram not exists")

const ext = ".json"

// JSONFile 은 다이어그램 하나를 <dir>/<id>.json 파일 하나로 저장한다.
// id 검증(경로 탐색 방지)은 서비스 계층에서 한다.
type JSONFile struct {
	mu  sync.RWMutex
	dir string
}

func NewJSONFile(dir string) (*JSONFile, error) {
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, fmt.Errorf("[JSONFile] failed to create storage dir %q: %w", dir, err)
	}
	return &JSONFile{dir: dir}, nil
}

func (j *JSONFile) path(id string) string {
	return filepath.Join(j.dir, id+ext)
}

func (j *JSONFile) ListDiagrams() ([]entity.Diagram, error) {
	j.mu.RLock()
	defer j.mu.RUnlock()

	entries, err := os.ReadDir(j.dir)
	if err != nil {
		return nil, err
	}

	diagrams := make([]entity.Diagram, 0, len(entries))
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(e.Name(), ext) {
			continue
		}
		d, err := readFile(filepath.Join(j.dir, e.Name()))
		if err != nil {
			// 깨진 파일 하나 때문에 목록 전체가 실패하지 않게 건너뛴다.
			logger.Warnf("[JSONFile] skip unreadable file %s: %v", e.Name(), err)
			continue
		}
		diagrams = append(diagrams, *d)
	}
	return diagrams, nil
}

func (j *JSONFile) GetDiagram(id string) (*entity.Diagram, error) {
	j.mu.RLock()
	defer j.mu.RUnlock()

	d, err := readFile(j.path(id))
	if errors.Is(err, fs.ErrNotExist) {
		return nil, ErrNotExists
	}
	return d, err
}

// SaveDiagram 은 임시 파일에 쓴 뒤 rename 해서, 쓰는 도중 종료돼도 기존 파일이 깨지지 않게 한다.
func (j *JSONFile) SaveDiagram(d *entity.Diagram) error {
	j.mu.Lock()
	defer j.mu.Unlock()

	data, err := json.MarshalIndent(d, "", "  ")
	if err != nil {
		return err
	}

	tmp, err := os.CreateTemp(j.dir, d.ID+".*.tmp")
	if err != nil {
		return err
	}
	tmpName := tmp.Name()
	defer os.Remove(tmpName) // rename 성공 시에는 이미 없으므로 무시된다.

	if _, err := tmp.Write(data); err != nil {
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
	return os.Rename(tmpName, j.path(d.ID))
}

func (j *JSONFile) DeleteDiagram(id string) error {
	j.mu.Lock()
	defer j.mu.Unlock()

	err := os.Remove(j.path(id))
	if errors.Is(err, fs.ErrNotExist) {
		return ErrNotExists
	}
	return err
}

func (j *JSONFile) Close() error {
	return nil
}

func readFile(path string) (*entity.Diagram, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	var d entity.Diagram
	if err := json.Unmarshal(data, &d); err != nil {
		return nil, err
	}
	return &d, nil
}

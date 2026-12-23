// Package authhash 는 계정 ID·비밀번호 해시 규칙(AUTH.md 3장)을 한곳에 모은다.
// 로그인, 사용자 추가, 관리자 auth.json 생성(cmd/authgen)이 모두 이 함수를 쓴다.
// config 패키지(auth.json 임베딩)를 가져오지 않아야 auth.json 이 없을 때도 cmd/authgen 을 빌드할 수 있다.
package authhash

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strings"
	"unicode/utf8"

	"golang.org/x/crypto/bcrypt"
)

const (
	// BcryptCost 는 비밀번호 해시 비용이다.
	BcryptCost = 12
	// MinIDHashKeyBytes 는 idHashKey 의 최소 길이(바이트)다.
	MinIDHashKeyBytes = 32

	minPasswordRunes = 8
	maxPasswordBytes = 72 // bcrypt 가 처리하는 최대 길이. 한글은 한 글자가 3바이트다.
	maxIDRunes       = 50
	maxNameRunes     = 50
)

var (
	ErrIDEmpty          = errors.New("id is empty")
	ErrIDTooLong        = errors.New("id is too long")
	ErrNameEmpty        = errors.New("name is empty")
	ErrNameTooLong      = errors.New("name is too long")
	ErrPasswordTooShort = errors.New("password is shorter than 8 characters")
	ErrPasswordTooLong  = errors.New("password is longer than 72 bytes")
)

// NormalizeID 는 앞뒤 공백을 지우고 소문자로 바꾼다.
func NormalizeID(id string) string {
	return strings.ToLower(strings.TrimSpace(id))
}

// ValidateID 는 정규화한 ID 가 비어 있지 않고 너무 길지 않은지 확인한다.
func ValidateID(id string) error {
	n := NormalizeID(id)
	if n == "" {
		return ErrIDEmpty
	}
	if utf8.RuneCountInString(n) > maxIDRunes {
		return ErrIDTooLong
	}
	return nil
}

// ValidateName 은 표시 이름(앞뒤 공백 제외)을 확인한다.
func ValidateName(name string) error {
	n := strings.TrimSpace(name)
	if n == "" {
		return ErrNameEmpty
	}
	if utf8.RuneCountInString(n) > maxNameRunes {
		return ErrNameTooLong
	}
	return nil
}

// ValidatePassword 는 비밀번호 길이를 확인한다. 비밀번호는 정규화하지 않는다.
func ValidatePassword(password string) error {
	if utf8.RuneCountInString(password) < minPasswordRunes {
		return ErrPasswordTooShort
	}
	if len(password) > maxPasswordBytes {
		return ErrPasswordTooLong
	}
	return nil
}

// IDHash 는 HMAC-SHA256(key, 정규화한 ID) 를 16진수 소문자로 돌려준다.
func IDHash(key []byte, id string) string {
	mac := hmac.New(sha256.New, key)
	mac.Write([]byte(NormalizeID(id)))
	return hex.EncodeToString(mac.Sum(nil))
}

// HashPassword 는 길이를 확인한 뒤 bcrypt 해시를 만든다.
func HashPassword(password string) (string, error) {
	if err := ValidatePassword(password); err != nil {
		return "", err
	}
	h, err := bcrypt.GenerateFromPassword([]byte(password), BcryptCost)
	if err != nil {
		return "", err
	}
	return string(h), nil
}

// CheckPassword 는 비밀번호가 bcrypt 해시와 맞는지 확인한다.
func CheckPassword(pwdHash, password string) bool {
	return bcrypt.CompareHashAndPassword([]byte(pwdHash), []byte(password)) == nil
}

// IsPasswordHash 는 값이 bcrypt 해시 형식인지 확인한다.
func IsPasswordHash(pwdHash string) bool {
	_, err := bcrypt.Cost([]byte(pwdHash))
	return err == nil
}

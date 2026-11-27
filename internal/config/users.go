package config

// users 는 로그인 계정 목록이다. 계정을 추가·삭제·변경하려면 이 목록을 고치고 다시 빌드한다.
//
//   - PasswordHash: 비밀번호의 SHA-256 (16진수 64자리). 만들기: printf '%s' '비밀번호' | shasum -a 256
//   - 첫 번째 계정이 소유자 정보가 없는 기존 다이어그램을 갖는다. 순서를 바꾸면 그 소유자도 바뀐다.
//   - 아이디를 지우거나 바꾸면 그 아이디로 저장된 다이어그램은 아무에게도 보이지 않는다 (파일은 남는다).
//
// 서버 시작 시 검증하고, 잘못되면 시작하지 않는다 (빈 목록, 형식 오류, 중복 아이디).
var users = []User{
	// ⚠ 테스트 계정 (admin / admin1234, user2 / user2pass). 실제 계정으로 바꿔야 한다.
	{ID: "admin", PasswordHash: "ac9689e2272427085e35b9d3e3e8bed88cb3434828b43b86fc0596cad4c6e270"},
	{ID: "user2", PasswordHash: "8fbe8e13a025185501f49e0fbefc071711b2b78dfc3f2e31dd75747e19fa0f42"},
}

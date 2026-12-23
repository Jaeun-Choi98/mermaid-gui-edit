package response

import "pjt/internal/repository/entity"

// UserInfo 는 로그인한 계정 정보다. 평문 ID 와 idHash 는 주지 않는다.
type UserInfo struct {
	Name  string `json:"name"`
	Admin bool   `json:"admin"`
}

// UserItem 은 관리자용 사용자 목록 항목이다. pwdHash 는 주지 않는다.
type UserItem struct {
	Name   string `json:"name"`
	IDHash string `json:"idHash"`
}

func ToUserItem(u entity.User) UserItem {
	return UserItem{Name: u.Name, IDHash: u.IDHash}
}

func ToUserItems(us []entity.User) []UserItem {
	ret := make([]UserItem, 0, len(us))
	for _, u := range us {
		ret = append(ret, ToUserItem(u))
	}
	return ret
}

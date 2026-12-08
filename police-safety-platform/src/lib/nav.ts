/**
 * 로그인·로그아웃·계정 전환 뒤에는 페이지를 통째로 다시 불러온다.
 * 클라이언트 저장소(작업 공간·장 입력 캐시 등)에 이전 사용자의 데이터가 남지 않게 하려는 것이라
 * router.push 대신 전체 이동을 쓴다.
 */
export function hardNavigate(url: string) {
  window.location.assign(url);
}

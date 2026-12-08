# 하루들 PR 톤앤매너 기준 예시

아래 예시는 구조, 문장 호흡, 판단 근거를 설명하는 방식의 기준이다. 새 PR에는 실제 변경사항과 사용자가 제공한 고민만 반영하고 예시의 내용을 복사하지 않는다.

예시는 서로 다른 PR에서 절별로 가져왔다. `작업 내용`의 앞부분과 `꼼꼼히 볼 곳`은 프로필 캐시 PR, `고민한 점`은 공유 페이지 PR, 리뷰 질문은 인증 PR의 내용이므로 절 사이의 내용은 이어지지 않는다. 실제 PR에서는 모든 절이 같은 변경을 설명해야 한다.

이 예시는 화면 모양이 달라지지 않은 변경이라 `화면` 절이 없다. `<!-- 다이어그램 이미지 -->` 자리에 들어갈 그림은 [diagram-example.png](diagram-example.png)이고, 그 그림을 만든 도형 목록은 [diagram-example.json](diagram-example.json)이다.

`````markdown
# ✅ 체크리스트

- [x] merge 타겟 브랜치가 올바르게 설정되었는지 확인하기

# 🚀 작업 내용

## 왜 필요했나

이전 PR(#673)에서 프로필 피드 목록을 캐시했지만, 마이페이지에 다시 들어올 때마다 여전히 스피너가 보였습니다.

마이페이지는 주소(`/mypage`)에 회원 id가 없어 `/me`로 내 id를 먼저 조회한 뒤 `/users/{id}/profile`을 순서대로 호출합니다. 피드 목록이 캐시돼 있어도 앞의 두 요청이 끝날 때까지 화면을 그릴 수 없었습니다.

<!-- 다이어그램 이미지 -->

## 변경 사항

- 마이페이지 계정 조회(`/me`) 결과를 캐시했습니다.
- 회원 프로필 조회 결과를 `userId` 기준으로 캐시했습니다.
- 로그아웃, 회원 탈퇴, 약관 거부, 새 로그인 성공 시 계정 캐시를 비우도록 변경했습니다.
- 캐시가 있을 때 스크롤 위치가 복원되지 않던 문제를 수정했습니다.

### 함께 들어간 변경

- MSW 목 데이터의 내 공개 만화를 60개로 늘렸습니다. 개발 서버에서 프로필 더 보기와 스크롤 복원을 확인하기 위한 변경입니다.

## 검증

- `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`: 통과
- 새로 추가한 E2E 없음: E2E는 실행하지 않았습니다.
- 수동 확인: MSW 개발 서버에서 마이페이지를 600까지 스크롤한 뒤 만화를 열었다가 뒤로가기 했습니다. 추가 API 요청 없이 600 위치로 복원됐습니다.

## 고민한 점

### 1. 공유 페이지 내부 UI를 별도 컴포넌트로 분리하지 않았습니다

공유 페이지는 다음 요소로 구성됩니다.

- 하루들 로고
- 일기 제목
- 생성된 일기 이미지
- 일기 작성일

각 요소는 전달받은 값을 단순히 표시하며, 별도의 상태나 사용자 행동, 반복되는 렌더링 정책을 가지고 있지 않습니다.

`SharedDiaryContent`, `DiaryTitle`, `DiaryImage`, `DiaryDate`처럼 각각을 컴포넌트로 분리할 수도 있지만, 현재 구조에서는 파일과 컴포넌트 계층만 늘어나고 제거되는 복잡성은 크지 않다고 판단했습니다.

따라서 공개 일기의 조회 상태와 화면 구성을 `DiarySharePage`에서 함께 관리했습니다.

### 2. 공유 링크 생성과 시스템 공유 흐름을 `DiaryShareButton`에서 관리합니다

`DiaryShareButton`은 공유 링크 생성 API를 호출한 뒤, 응답으로 받은 URL을 Web Share API에 전달합니다.

```tsx
const response = await fetch(
  `${API_BASE_URL}/diaries/${diaryId}/share-link`,
  {
    method: 'PUT',
  },
);

const data = await response.json();

await navigator.share({
  title: diaryTitle,
  url: data.shareUrl,
});
```

공유 링크 생성과 시스템 공유 화면 호출은 모두 공유 버튼을 누른 뒤 이어지는 하나의 사용자 흐름이라고 판단해 `DiaryShareButton`에서 함께 관리했습니다.

시스템 공유 화면에서 사용자가 공유를 취소하면 `AbortError`가 발생하지만, 이는 요청 실패가 아닌 사용자의 정상적인 취소 행동이므로 에러 메시지를 표시하지 않습니다.

```tsx
if (
  error instanceof DOMException &&
  error.name === 'AbortError'
) {
  return;
}
```

# 💬 리뷰 중점사항

## 꼼꼼히 볼 곳

- `domain/user/viewerCache.ts`: 키 없이 현재 로그인한 계정 하나만 보관하는 캐시입니다. 비우는 시점이 빠지면 이전 계정의 마이페이지가 보입니다.
- `AuthCallbackPage`, `useLogout`: 인증 흐름에서 계정 캐시를 비웁니다.
- `ProfilePage`: `<main>`을 callback ref로 받도록 바꿔 스크롤 복원 시점이 달라졌습니다.

## 훑어봐도 되는 곳

- `mocks/`의 내 공개 만화 목 데이터: 개수만 늘렸습니다.
- `useUserFeedsScrollRestore`와 하위 컴포넌트: prop 이름을 `scrollContainerRef`에서 `scrollContainer`로 바꿨습니다.

## 1. Single-flight 적용 방식이 적절한지 궁금합니다.

처음에는 boolean Lock flag를 이용해 Refresh 요청 자체가 중복되지 않도록 하는 방법을 고려했습니다.

하지만 이 방식은 다른 요청이 현재 진행 중인 Refresh 작업의 완료를 기다릴 수 없다는 문제가 있다고 판단했습니다.

따라서 현재는 진행 중인 Promise 자체를 module scope에 저장하여 모든 호출자가 같은 Promise를 기다리도록 구현했습니다.

```ts
let refreshRequest: Promise<void> | null = null;
```

현재와 같이 하나의 Promise를 공유하는 방식이 Refresh Token Rotation 환경에서 적절한 해결 방법인지 의견을 받고 싶습니다.
`````

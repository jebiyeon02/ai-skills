# 하루들 PR 톤앤매너 기준 예시

아래 예시는 구조, 문장 호흡, 판단 근거를 설명하는 방식의 기준이다. 새 PR에는 실제 변경사항과 사용자가 제공한 고민만 반영하고 예시의 내용을 복사하지 않는다.

````markdown
# ✅ 체크리스트

- [x] merge 타겟 브랜치가 올바르게 설정되었는지 확인하기

# 🚀 작업 내용

- 공유 페이지 UI를 구현했습니다.
- 공유 링크 생성 API를 연동했습니다.
- 공유 일기 조회 API를 연동했습니다.
- Web Share API를 연동해 공유하기 기능을 구현했습니다.

## 컴포넌트별 책임

| 컴포넌트 | 책임 |
|---|---|
| `DiarySharePage` | URL의 공유 ID를 이용해 공개 일기 조회 상태를 가져오고, 상태에 따라 로딩, 에러, 공유 일기 UI를 표시한다 |

## Custom Hook별 책임

| Custom Hook | 상태 구분 | 책임 |
|---|---|---|
| `useDiaryShare` | 서버 상태 | 공유 ID에 해당하는 공개 일기를 조회하고, 응답 검증과 `idle`, `loading`, `success`, `error` 상태 전환을 관리한다 |

공개 일기 조회는 네트워크 요청과 응답 검증이 필요한 서버 상태이므로 `DiarySharePage`에서 Custom Hook으로 분리했습니다.

```tsx
const { shareId } = useParams();
const { sharedDiaryRequest } = useDiaryShare({ shareId });
```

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

## 1. Single-flight 적용 방식이 적절한지 궁금합니다.

처음에는 boolean Lock flag를 이용해 Refresh 요청 자체가 중복되지 않도록 하는 방법을 고려했습니다.

하지만 이 방식은 다른 요청이 현재 진행 중인 Refresh 작업의 완료를 기다릴 수 없다는 문제가 있다고 판단했습니다.

따라서 현재는 진행 중인 Promise 자체를 module scope에 저장하여 모든 호출자가 같은 Promise를 기다리도록 구현했습니다.

```ts
let refreshRequest: Promise<void> | null = null;
```

현재와 같이 하나의 Promise를 공유하는 방식이 Refresh Token Rotation 환경에서 적절한 해결 방법인지 의견을 받고 싶습니다.
````

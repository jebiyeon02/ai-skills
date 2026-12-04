# ai-skills

내가 쓰는 AI 에이전트 스킬 모음.

| 스킬 | 하는 일 |
|---|---|
| [root-clean-code-review](root-clean-code-review/SKILL.md) | 루트 페르소나로 클린코드, 책임 분리, UX, 테스트 우선순위를 리뷰한다 |
| [quick-merge-review](quick-merge-review/SKILL.md) | 머지를 막는 버그와 회귀만 읽기 전용으로 빠르게 점검한다 |
| [harudle-pr-writer](harudle-pr-writer/SKILL.md) | 하루들 프론트엔드 PR을 팀 톤으로 쓴다. 제목과 소제목을 먼저 확인받는다 |

## 연결

원본은 이 레포에 두고 에이전트 스킬 폴더에서 심볼릭 링크로 연결한다.

```bash
for s in root-clean-code-review quick-merge-review harudle-pr-writer; do
  ln -s "$PWD/$s" ~/.codex/skills/$s
  ln -s "$PWD/$s" ~/.claude/skills/$s
done
```

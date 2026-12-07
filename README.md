# ai-skills

내가 쓰는 AI 에이전트 스킬 모음.

| 스킬 | 하는 일 |
|---|---|
| [root-clean-code-review](root-clean-code-review/SKILL.md) | 루트 페르소나로 클린코드, 책임 분리, UX, 테스트 우선순위를 리뷰한다 |
| [quick-merge-review](quick-merge-review/SKILL.md) | 머지를 막는 버그와 회귀만 읽기 전용으로 빠르게 점검한다 |
| [harudle-pr-writer](harudle-pr-writer/SKILL.md) | 하루들 프론트엔드 PR을 팀 톤으로 쓴다. 제목과 소제목을 먼저 확인받는다 |
| [eli5](eli5/SKILL.md) | 어려운 개념과 절차를 쉬운 한국어로 설명한다. 사용자 수준에 맞춰 깊이를 조절한다 |
| [korean-ste](korean-ste/SKILL.md) | 한국어 글을 ASD-STE100 방식 문장 규칙으로 쓰거나 고친다. 한 문장 한 생각, 피동과 지시어 금지 |
| [into](into/SKILL.md) | PR, 저장소, 논문, 개념 같은 자료를 종류에 맞는 순서로 설명한다. 퀴즈와 커리큘럼도 만든다 |
| [visualize](visualize/SKILL.md) | 내용을 인터랙티브 HTML 한 장으로 만든다. 슬라이드, 흐름도, 타임라인, 비교표 등 |
| [trade-off-make](trade-off-make/SKILL.md) | 설계 결정과 내가 쓴 이유를 트레이드오프 포트폴리오 HTML 한 장에 쌓는다 |

## 연결

원본은 이 레포에 두고 에이전트 스킬 폴더에서 심볼릭 링크로 연결한다.

```bash
for s in root-clean-code-review quick-merge-review harudle-pr-writer eli5 korean-ste into trade-off-make; do
  ln -s "$PWD/$s" ~/.codex/skills/$s
  ln -s "$PWD/$s" ~/.claude/skills/$s
done
ln -s "$PWD/visualize" ~/.claude/skills/visualize  # 공부용 시각화는 Claude Code에서만 쓴다
```

## 가져온 스킬

| 스킬 | 원본 | 라이선스 |
|---|---|---|
| into | [jha0313/skills_repo](https://github.com/jha0313/skills_repo/tree/main/into) `7bc2f56`(2026-11-25) | MIT, [into/LICENSE](into/LICENSE) |
| korean-ste | [into 1.0의 ste 린터](https://github.com/jha0313/skills_repo/blob/71e7baa/into/scripts/intolib/lint.py)를 글로 옮김 | MIT, [korean-ste/LICENSE](korean-ste/LICENSE) |
| visualize | [careerhackeralex/visualize](https://github.com/careerhackeralex/visualize) `skills/visualize`, `3010770`(2026-03-06) | MIT, [visualize/LICENSE](visualize/LICENSE) |

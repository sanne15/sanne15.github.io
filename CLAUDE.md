# Project Compactness — Claude 작업 안내

sanne15.github.io. 수학 · 정보과학 블로그(3F) > 위키(2F) > 게임(1F)으로 이어지는 3층 사이트. 테마 없이 직접 만든 Jekyll 사이트이고 GitHub Pages가 `main`을 그대로 빌드한다. 화면 문구는 **합쇼체**(-습니다).

## 시작할 때
1. **`PROGRESS.md`를 먼저 읽는다.** 지금 상태, 남은 일, 정해진 것.
2. 글 쓰는 법 · 폴더 구조는 `README.md`.

## 고치는 곳
- `_layouts/` `_includes/` 화면 틀. `assets/css/site.css` 색 · 글꼴 · 배치(색은 맨 위 변수, 밝은/어두운 값 두 벌). `assets/js/site.js` 검색 · 분류 · 목차 · 위키 링크 · 드래그 수정 제안 · 댓글.
- `write/index.html` + `assets/js/editor.js` 편집기. `tools/suggest-worker/` 제안 받는 Cloudflare Worker(D1).
- `_data/floors.yml` 세 층, `_data/categories.yml` 분류 이름, `_data/apps.yml` 게임 · 앱 목록.
- `_wiki/` 위키 항목, `_posts/분류/` 글. 글 주소(`/:categories/:title/`)는 바꾸지 않는다.
- **손으로 고치지 말 것**: `_includes/floors-figure.html` — `python tools/iso_figure.py`가 만든다.

## 디자인 원칙 (사용자가 정함)
- 미니멀 + 아이소메트릭. 모눈종이 위 도면 느낌: 차가운 흰 종이 / 어두운 화면은 청사진 남색.
- 글꼴은 명조체(Noto Serif KR). 코드만 고정폭.
- 층마다 색 하나(블로그 파랑 · 위키 초록 · 게임 호박색). **빨강은 수정 제안에만** 쓴다.
- 설명 문구는 짧게. 앱 카드에 강의 · 퍼즐 개수처럼 계속 바뀌는 숫자는 넣지 않는다.

## 확인하고 올리기
```bash
bundle exec jekyll build        # github-pages 젬(Jekyll 3.10). LANG=C.UTF-8 필요
```
- 헤드리스 브라우저로 360px 가로 넘침 · 콘솔 오류를 본다. 편집기는 raw.githubusercontent.com · api.github.com을 흉내 내서 시험한다.
- 작업은 브랜치에서 하고, **`main`에 합쳐 배포하는 것은 사용자에게 물은 뒤에** 한다.
- 한 차례 작업을 마치면 `PROGRESS.md`를 고친다.

# sanne15.github.io

Project Compactness — 수학과 정보과학 블로그, 글에서 인용하는 위키, 직접 만든 웹게임을 한 사이트에 층으로 쌓았습니다.

- 3F 블로그: https://sanne15.github.io/blog/
- 2F 위키: https://sanne15.github.io/wiki/
- 1F 게임: https://sanne15.github.io/apps/

## 글 쓰기

- 글: `_posts/분류/날짜-제목.md`. 분류 이름은 `_data/categories.yml`에서 한글로 바꿉니다.
- 위키 항목: `_wiki/항목 이름.md`. 머리말에 `title`, `aliases`, `field`, `summary`를 적습니다.
- 글에서 위키 인용: `[[위상공간]]`. 항목의 다른 이름(`[[위상]]`)으로 적어도 연결됩니다. 상자로 인용하려면 `{% include wiki.html title="위상공간" %}`.
- O/X 퀴즈: `{% include quiz.html question="…" options="O,X" answer="1" %}`.
- 게임 · 앱 추가: `_data/apps.yml`에 항목 추가.

## 편집기

- `/write/` 에서 글과 위키를 쓰고 고칩니다. 아래쪽 「사이트 주인 설정」에 깃허브 토큰(이 저장소의 Contents 읽기·쓰기 권한만 준 fine-grained 토큰)을 넣으면 「발행」 단추가 생깁니다.
- 읽는 사람은 같은 편집기에서 고친 뒤 「제안 보내기」를 누릅니다. 받는 서버(`tools/suggest-worker`)를 배포해 `_config.yml`의 `suggest_api`에 주소를 넣으면 깃허브 계정 없이 받을 수 있고, 비워 두면 깃허브 이슈 창으로 넘어갑니다.

## 구조

- `_layouts/`, `_includes/` 화면 틀 (테마 없이 직접 만든 것)
- `assets/css/site.css` 색 · 글꼴 · 배치, `assets/js/site.js` 검색 · 위키 링크 · 수정 제안 등 화면 동작
- `_includes/floors-figure.html` 첫 화면의 3층 그림. `python tools/iso_figure.py`로 다시 만듭니다.
- `_pages/moved/` 예전 주소(분류 · 태그)를 새 주소로 넘기는 페이지

## 수정 제안이 들어오는 곳

읽는 사람이 보낸 수정 제안은 이 저장소의 이슈와 풀 리퀘스트로 들어옵니다. 댓글과 방명록은 `sanne15/blogcomments` 저장소의 이슈에 쌓입니다(utterances).

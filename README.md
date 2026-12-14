# sanne15.github.io

개발과 수학 공부를 기록하는 블로그와, 직접 만든 앱을 모아 둔 페이지입니다.

- 블로그: https://sanne15.github.io/
- 앱 모음: https://sanne15.github.io/apps/

## 구조

- `_posts/` 글
- `_pages/` 분류·태그·방명록 등 고정 페이지
- `apps/index.html`, `_data/apps.yml` 앱 모음 페이지와 앱 목록 (앱 추가는 `apps.yml`에 항목 추가)
- `_data/navigation.yml` 상단 메뉴와 사이드바
- `_layouts/`, `_includes/`, `_sass/` 테마에서 직접 고친 파일만 둠

테마는 [Minimal Mistakes](https://github.com/mmistakes/minimal-mistakes) 4.24.0을 `remote_theme`으로 불러옵니다.

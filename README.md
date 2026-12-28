# 곽재혁의 블로그

[Kiko-plus](https://github.com/AWEEKJ/Kiko-plus/tree/81095f3f2018e7023bcc29d67e993d51c0428584) 기반 Jekyll 블로그입니다.
원본 Sass는 `_sass/kiko/`, 라이선스는 `assets/licenses/Kiko-plus.txt`에 있습니다.
사이드바는 `_includes/sidebar.html`, `_sass/_sidebar.scss`, `assets/js/sidebar.js`에서 관리합니다.

- 글은 `_posts/`에 저장하며 기존 주소 규칙 `/:slug.html`을 유지합니다.
- 글 이미지는 `assets/images/posts/`에 저장합니다.
- Notion 동기화는 기존 워크플로를 사용합니다.
- 목록에 표시할 설명은 글의 `description`에 적습니다. 비워 두면 첫 문단을 사용합니다.
- 기존 카테고리와 태그 주소는 jekyll-archives가 생성합니다.

```sh
bundle install
bundle exec jekyll serve
```

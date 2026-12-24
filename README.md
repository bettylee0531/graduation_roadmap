# 유경의 졸업 로드맵

건국대학교 교육공학 전공, 영어교육 다전공, 교직 이수를 한 화면에서 보는 정적 웹사이트다. 로그인하지 않으면 수정한 내용은 브라우저에만 저장된다. 구글 계정으로 로그인하면 같은 기록을 다른 기기에서도 이어서 볼 수 있다.

사이트 주소는 https://bettylee0531.github.io/graduation_roadmap/ 이다.

화면은 `대시보드`, `수강 계획`, `교직·자격`, `과목`, `설정` 다섯 탭이다. 학기 칸에 과목을 끌어다 놓고, 성적을 붙여 넣거나 평점을 계산할 수 있다.

## 실행

```bash
npm install
npm run dev
```

## 빌드

```bash
npm run build
```

결과물은 `dist/`에 생긴다. 화면 이동은 주소의 `#`을 쓰므로 새로고침에도 별도 서버 설정이 필요 없다.

## GitHub Pages

1. 저장소에서 Settings, Pages로 간다.
2. Source를 GitHub Actions로 고른다.
3. `main`에 push하거나 파일을 올리면 `.github/workflows/deploy.yml`이 빌드하고 배포한다.
4. Actions 탭에서 초록색 완료를 확인한다. 위 주소로 열린다.

`.github`는 숨김 폴더다. 웹에서 업로드할 때 빠지기 쉽다.

- 폴더를 끌어다 놓으면 `.github`도 함께 올라간다. 압축을 푼 프로젝트 폴더를 통째로 넣으면 된다.
- 파일만 고를 때는 숨김 폴더가 빠질 수 있다. 그때는 Add file, Create new file을 누르고 경로에 `.github/workflows/deploy.yml`을 입력한 뒤 같은 내용의 워크플로를 붙여 넣는다.

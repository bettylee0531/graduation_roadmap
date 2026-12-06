# 유경의 졸업 로드맵

건국대학교 교육공학 전공, 영어교육 다전공, 교직 이수를 한 화면에서 보는 정적 웹사이트다. 서버는 없고, 수정한 내용은 브라우저에만 저장된다.

## 실행

```bash
npm install
npm run dev
```

## 빌드

```bash
npm run build
```

결과물은 `dist/`에 생긴다.

## Netlify

저장소를 Netlify에 연결하면 `netlify.toml`의 설정으로 배포된다. 빌드 명령은 `npm run build`, 공개 폴더는 `dist`다.

## GitHub Pages

선택 사항이다. 페이지 주소가 `https://bettylee0531.github.io/저장소이름/`이면 `vite.config.ts`의 `base`를 `/저장소이름/`으로 맞춘 뒤 `dist/`를 올리면 된다. 화면 이동은 주소의 `#`을 쓰므로 별도 리다이렉트는 필요 없다.

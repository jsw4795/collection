# Collection

보유한 위스키·와인과 구매 정보를 기록하고 조회하는 개인용 정적 웹사이트입니다. 별도의 서버나 데이터베이스가 없고, 화면에서 데이터를 수정하지 않습니다. GitHub Pages로 배포합니다.

## 데이터 관리

위스키 기록은 [`whisky/data/whiskies.json`](whisky/data/whiskies.json), 와인 기록은 [`wine/data/wines.json`](wine/data/wines.json)에 저장합니다. 각 JSON을 수정하면 해당 화면의 검색·필터·통계에 반영됩니다. 이미지는 각 컬렉션의 `images/`에 넣고 JSON에 경로를 기록합니다.

- 위스키는 병 하나가 기록 하나이고, 마실 때마다 그 안에 마신 기록을 추가합니다. 다 마신 병은 지우지 않고 상태를 바꿉니다.
- 와인은 한 종류가 기록 하나이고, 그 안에 구매와 소비 이력을 추가합니다. 보유 수량은 구매 수량에서 소비 수량을 뺀 값입니다.

이미지는 WebP로 저장합니다. 병 이미지는 세로 1000px, 위스키 라벨은 가로 400px 이하로 줄입니다.

데이터를 고친 뒤에는 아래 명령으로 형식을 정리하고 오류를 검사합니다. 자세한 작성 규칙은 [`AGENTS.md`](AGENTS.md)에 있습니다.

```sh
python3 tools/check_data.py --format
```

## 화면

두 컬렉션 모두 탭이 다섯 개입니다.

- **컬렉션**: 보유한 병과 지난 병을 찾아봅니다.
- **마신 기록**: 마신 날짜, 장소, 별점, 감상을 월별로 봅니다.
- **추천**: 오늘 마실 병을 뽑고, 먼저 마실 병을 보여줍니다.
- **취향**: 종류·지역·가격대별 평균 별점과 다시 살 만한 것을 봅니다.
- **통계**: 한 해 결산, 구매와 소비 흐름, 요일과 장소, 리뷰에 자주 쓴 말, 쓸데없는 통계를 봅니다.

## 로컬에서 보기

빌드나 패키지 설치는 필요하지 않습니다. 브라우저의 보안 정책상 JSON을 불러오려면 저장소 루트에서 간단한 정적 HTTP 서버만 실행하세요.

```sh
python3 -m http.server 8000
```

브라우저에서 `http://localhost:8000/`을 엽니다. Python이 없다면 편집기의 정적 서버 기능 등 원하는 HTTP 서버를 사용해도 됩니다.

## GitHub Pages 배포

GitHub Pages의 root URL에서 Whisky Collection 또는 Wine Collection으로 이동할 수 있습니다. 정적 파일은 각각 `whisky/`, `wine/` 하위에 있습니다. 검색 결과에 나오지 않도록 막아 두었지만, 주소를 아는 사람은 누구나 볼 수 있습니다.

CSS, JavaScript, JSON, 이미지 경로는 GitHub Pages의 `/<repository>/` 하위 경로에서도 동작하도록 상대 경로로 해석됩니다.

## 구조

```text
index.html              두 컬렉션으로 이동하는 root entry point
whisky/index.html       화면 구조
whisky/styles.css       기본 스타일과 반응형 스타일
whisky/app.js           데이터 로딩, 검색, 필터, 정렬, 카드와 목록
whisky/detail.js        상세 창
whisky/insights.js      공용 탭에 넘길 위스키 기준
whisky/data/whiskies.json 컬렉션 데이터의 단일 원본
whisky/images/          위스키 병 이미지
whisky/images/labels/   목록 보기용 라벨 이미지 (병 이미지와 같은 파일명)
wine/                   Wine Collection 정적 화면과 JSON 데이터
shared/                 두 컬렉션이 함께 쓰는 화면 부품, 한국어 이름, 마신 기록·추천·취향·통계 탭
tools/check_data.py     데이터 형식 정리와 검사 (사이트 동작과 무관)
AGENTS.md               AI 작업 규칙
```

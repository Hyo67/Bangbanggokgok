# 폰트 시스템

## 서체

| 글자 | 서체 | 불러오는 곳 |
| --- | --- | --- |
| 영문·숫자·문장부호 | SUIT | `src/app/fonts/BBGGLatin-Variable.woff2` (SUIT에서 라틴 문자만 남긴 파일, `src/app/layout.tsx`) |
| 한글 | Pretendard | jsDelivr dynamic subset (`src/app/layout.tsx`) |

한 문장 안에서도 글자별로 나뉜다. SUIT 파일에 한글이 없어 한글은 자동으로 Pretendard가 된다.
파일 이름이 SUIT가 아닌 것은 SUIT 라이선스(OFL)가 수정본에 원래 이름을 쓰지 못하게 하기 때문이다.

## 위계

`typography.css`의 토큰을 `font: var(--토큰)`으로 쓴다.

| 이름 | 토큰 | 크기 | 굵기 | 행간 | 쓰는 곳 |
| --- | --- | --- | --- | --- | --- |
| Display | `--display` | 20px | Bold 700 | 32px | 화면 제목, 총 지출·정산 총액, 금액 입력 |
| Header1 | `--header1` | 18px | SemiBold 600 | 26px | 모달 제목, 모달 안 합계 |
| Header2 | `--header2` | 18px | Medium 500 | 26px | 지출 항목 입력 |
| Subtitle1 | `--subtitle1` | 16px | SemiBold 600 | 24px | CTA 버튼, 여행방 이름(목록), 강조 입력값 |
| Subtitle2 | `--subtitle2` | 16px | Regular 400 | 24px | 입력값, 메뉴, 랜딩페이지 목록 |
| Body1 | `--body1` | 14px | SemiBold 600 | 20px | 지출 내역 이름·금액, 작은 버튼, 선택된 탭 |
| Body2 | `--body2` | 14px | Regular 400 | 20px | 본문 기본값, 탭, 칩, 표, 토스트 |
| Caption1 | `--caption1` | 12px | SemiBold 600 | 18px | 입력 라벨, 구역 제목, 날짜 머리글 |
| Caption2 | `--caption2` | 12px | Regular 400 | 18px | 보조 설명, 힌트, 환율, 범례 |
| Caption3 | `--caption3` | 11px | SemiBold 600 | 16px | 배지 |
| Hero | `--hero` | 28px (720px 이상 40px) | Bold 700 | 36px (50px) | 랜딩페이지 첫 문장 |

- 문장 안 강조는 `<b>`(600)만 쓴다.
- iOS는 16px보다 작은 입력에 포커스하면 화면을 확대하므로 작은 입력도 iOS에서는 16px로 보인다.

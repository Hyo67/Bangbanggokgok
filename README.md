# 방방곡곡

친구들과 함께 떠나는 여행에서 지출을 실시간으로 기록하고 분할 정산하는 여행 가계부 공유 서비스.
회원가입 없이 공유 링크만으로 접속한다.

## 기술 스택

| 구분 | 기술 | 호스팅 |
| --- | --- | --- |
| Frontend | Next.js (React, TypeScript) | Vercel |
| Backend | Next.js Route Handlers (TypeScript) | Vercel |
| Database | PostgreSQL | Supabase |
| 외부 API | 네이버 환율 검색 (비공식 엔드포인트) | — |

## 실행

Node.js 20.12 이상이 필요하다.

```bash
npm install
cp .env.example .env   # DATABASE_URL 입력
npm run dev            # http://localhost:3000
```

- `DATABASE_URL`을 비워 두면 로컬에서는 임베디드 Postgres(PGlite)가 `.pglite/` 폴더에 데이터를 저장한다. 스키마는 처음 실행할 때 `db/schema.sql`로 자동으로 만들어진다.
- 환율은 인증키 없이 네이버 환율 검색에서 가져온다. 화면을 빠르게 살펴보려면 랜딩페이지의 **See a sample trip**을 쓴다(여행방이 하나도 없을 때 보인다)(샘플 환율 ฿1 = 42원).

## 배포 (Vercel + Supabase)

1. Supabase **Connect → Transaction pooler** 연결 문자열(6543 포트)을 `.env`의 `DATABASE_URL`에 넣는다. 비밀번호의 `[ ]`는 빼고, 특수문자는 URL 인코딩한다.
2. `npm run db:migrate`로 `db/schema.sql`을 적용한다(SQL Editor에 붙여 넣어 실행해도 된다).
3. Vercel에 이 저장소를 연결하고 환경 변수 `DATABASE_URL`을 설정한다.

브라우저는 Supabase에 직접 접속하지 않는다. 모든 읽기·쓰기는 백엔드(Route Handlers)가 DB에 연결해 처리하며, 테이블에는 RLS를 켜 두어 공개 키로는 접근할 수 없다.

## 환율

인증키가 필요 없는 **네이버 환율 검색** 엔드포인트(`m.search.naver.com/p/csearch/content/qapirender.nhn`, 하나은행 고시 기준)를 쓴다.

- **고정 환율:** 여행방을 만드는 순간 한 번 조회해 `trips.fixed_exchange_rate`에 고정한다(FR-3.1). 지출의 원화 환산과 정산은 모두 이 값으로 계산한다. 조회에 실패하면 환율 없이 만들어지고, 지출 기록 화면의 **다시 시도**로 한 번 더 조회할 수 있다.
- **실시간 환율:** `GET /api/rates/:currencyCode`로 보여 주기만 한다. 서버가 1분 동안 캐시한다. 여행방 만들기 화면에는 고정될 환율을, 여행방 정보 시트에는 고정 환율과 지금 환율을 함께 보여 준다.
- **정밀도:** 1원 미만 통화(IDR 등)를 위해 100단위로 조회한 뒤 100으로 나눈다.
- **주의:** 공식 API가 아니라서 응답 형식이 바뀌거나 막힐 수 있다. 그럴 때는 `backend/currency/exchangeRateService.ts`의 `queryNaver`만 고치면 된다.

## 구조 (모듈뷰 → 폴더)

```
app/                         Next.js 라우팅 진입점 (화면 페이지 + /api Route Handlers)
frontend/                    화면 (React)
  user/                      User    — 이 브라우저의 참여자 식별, 최근 여행방 (UserService)
  trip/                      Trip    — 여행방 만들기, 화면 틀, 상태·동기화, 초대 링크, 멤버·카테고리 편집
  expense/                   Expense — 지출 기록, 지출 내역, 지출 수정
  settlement/                Settlement — 정산 요청 만들기·목록
  common/                    아이콘, 시트·토스트, 포맷, API 호출
  styles/                    globals.css, typography.css(폰트 토큰), typography.md(폰트 시스템 가이드)
backend/                     서버 로직 (Route Handlers가 호출)
  trip/tripService.ts        TripService    — createTrip, addMember, removeMember, addCategory
  trip/memberService.ts      MemberService  — updateName, leaveTrip
  trip/categoryService.ts    TripCategory   — 기본 카테고리 생성, deleteCategory
  trip/tripRepository.ts     여행방 조회·잠금 (다른 모듈 서비스가 공통으로 사용)
  expense/expenseService.ts  ExpenseService — createExpense(Trip.addExpense), updateExpense, deleteExpense, 순서 변경
  settlement/settlementService.ts  SettlementService — requestSettlement, cancelSettlement, SettlementTarget.updateStatus
  currency/exchangeRateService.ts  ExchangeRateService — fetchRate(nationName): Currency
  common/                    DB 연결, 입력 검증, 오류 응답
db/schema.sql                Supabase(PostgreSQL) 스키마
shared/domain.ts             클래스 다이어그램의 도메인 타입·enum, convertToKRW·calculateTotal·splitAmount
```

User 모듈은 회원가입이 없으므로 서버에 계정을 두지 않고 브라우저(localStorage)에 "이 여행방에서 나는 누구인지"만 기억한다.

## 화면과 API

| 경로 | 화면 |
| --- | --- |
| `/` | 접속 주소 — 최근에 연 여행방이 있으면 바로 열고, 없으면 랜딩페이지 |
| `/home` | 랜딩페이지 — 인사말, 여행방 만들기(+) 모달, 여행방 목록 버튼. 나가기 버튼으로 오는 곳 |
| `/trips` | 이 브라우저에서 연 여행방 목록 |
| `/t/:tripId` | 초대 링크의 첫 화면 — 위에서 지출 기록, 아래로 스크롤하면 요약과 지출 내역 (수정·삭제·순서 변경, 정산 항목 선택) |
| `/t/:tripId/list` | 예전 링크 호환용 — `/t/:tripId`로 이동 |
| `/t/:tripId/settle` | 정산 요청 목록 |

화면 폭 960px 이상에서는 지출 기록과 서브 화면이 나란히 보인다. 다른 멤버의 변경은 4초 간격으로 가져온다.

| 메서드 | 경로 | 클래스.메서드 |
| --- | --- | --- |
| POST | `/api/trips` | Trip.createTrip |
| POST | `/api/trips/demo` | 샘플 여행방 |
| GET | `/api/trips/:tripId[?v=버전]` (버전이 같으면 204) | 여행방 조회 |
| POST | `/api/trips/:tripId/rate` | ExchangeRateService.fetchRate (고정 환율 재시도) |
| GET | `/api/rates/:currencyCode` | ExchangeRateService.fetchRate (실시간 환율, 1분 캐시) |
| POST | `/api/trips/:tripId/members` | Trip.addMember |
| PATCH · DELETE | `/api/trips/:tripId/members/:memberId` | Member.updateName · Member.leaveTrip |
| POST | `/api/trips/:tripId/categories` | Trip.addCategory |
| DELETE | `/api/trips/:tripId/categories/:categoryId` | TripCategory.deleteCategory |
| POST | `/api/trips/:tripId/expenses` | Expense.createExpense |
| PATCH · DELETE | `/api/trips/:tripId/expenses/:expenseId` | Expense.updateExpense · deleteExpense |
| PUT | `/api/trips/:tripId/expenses/order` | 지출 순서 변경 |
| POST | `/api/trips/:tripId/settlements` | Settlement.requestSettlement |
| DELETE | `/api/trips/:tripId/settlements/:settlementId` | Settlement.cancelSettlement (CANCELLED로 남김) |
| PATCH | `/api/trips/:tripId/settlements/:settlementId/targets/:targetId` | SettlementTarget.updateStatus |

## 회귀 테스트와 커버리지

테스트 환경은 Node.js 24와 npm ci를 기준으로 한다. npm test로 전체 테스트를 실행하고
npm run test:coverage로 V8 커버리지를 측정한다. 결과는 coverage/index.html에서 확인한다.

- tests/domain.test.ts — 원화 환산, 나머지 배분, 환율 파싱과 캐시를 검증한다.
- tests/trip.test.ts — 여행방, 멤버, 지출, 정산의 상태 변경과 실패 시 데이터 보존을 검증한다.
- tests/api.test.ts — Next.js Route Handler를 직접 호출해 요청부터 DB 반영, 응답까지 검증한다.

Vitest는 DATABASE_URL을 비우고 메모리 PGlite에 db/schema.sql을 적용한다.
환율 조회에는 고정 응답을 사용한다. 브라우저 UI, 실제 외부 API와 운영 Supabase 연결은 검증 범위에서 제외한다.

GitHub Actions의 Regression은 push, main 대상 PR, 수동 실행에서 타입 검사, 테스트, 커버리지 검사,
Next.js 빌드를 수행한다. backend, shared, app/api 아래의 모든 .ts 파일을 집계하며
줄·구문·함수 각각 80%, 분기 70% 미만이면 실패한다. 실행 요약에 지표를 표시하고
regression-coverage 아티팩트에 HTML, LCOV, JSON 결과를 14일간 보관한다.
Vercel 배포는 이 워크플로와 독립적으로 실행된다.

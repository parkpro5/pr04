# 설문 응답자 기념품 지급 관리

설문 이벤트에서 미리 선정(추첨)된 응답자에게 기념품을 나눠 줄 때 쓰는 웹앱입니다. 대상자 확인, 중복 수령 방지, 서명을 통한 수령 증빙, 담당자 확인까지 처리하며 회차별로 계속 재사용할 수 있습니다.

## 업무 흐름

**응답자 (본인 스마트폰)**
1. 사무실에 붙은 회차별 QR코드를 스캔해 `/verify?round=회차`로 접속합니다.
2. 학번/사번과 성명을 입력하면 명부와 대조합니다.
   - 명부에 없으면 "대상자가 아닙니다"와 입력값을 보여줍니다.
   - 이미 수령했으면(담당자 확인까지 끝난 경우) "이미 기념품을 수령하셨습니다"와 서명일시를 보여줍니다.
3. 대상자면 화면에 서명하고 "서명완료"를 누릅니다.
4. 같은 화면에 나타나는 **"담당자 확인"** 버튼을 담당자가 직접 눌러야 수령이 확정됩니다.
   - 서명만 하고 담당자 확인 전에 화면이 닫히면 수령으로 보지 않으며, 다시 접속하면 서명부터 다시 진행합니다.

**담당자 (`/staff/login`)**
- 사번 + 성명 + 비밀키로 로그인합니다.
- **명부 업로드**: 엑셀(열 제목 `회차`, `학번/사번`, `성명`)을 올립니다. 같은 회차를 다시 올리면 그 회차 명단이 통째로 교체되며, 이미 발급된 수령 기록은 유지됩니다.
- **명부 조회**: 회차를 선택해 번호·사번/학번·성명·서명일시·담당자확인·서명을 봅니다. 정렬(담당자확인 최근순/번호/성명)을 고를 수 있고, 회차별 접속 QR코드도 여기서 확인·인쇄합니다.
- **출력**: 인쇄용 명부를 번호순으로 출력합니다. 사번/학번 일부, 성명 두 번째 글자, 서명 가운데 1/3을 가립니다.

## 기술 스택

| 구분 | 내용 |
|---|---|
| 프런트엔드 | React 18 + Vite, react-router-dom, zustand, axios, signature_pad(서명), qrcode(QR 생성) |
| 백엔드 | Node.js 20 + Express 4, zod 검증, read-excel-file(엑셀 파싱), multer(업로드) |
| DB | PostgreSQL (Supabase) + Prisma ORM |
| 배포 | Vercel: `api/index.js`가 Express 앱을 서버리스 함수 하나로 감싸고, 나머지는 정적 빌드(SPA)로 서빙 |

## 폴더 구조

```
api/index.js                 # Vercel 서버리스 함수 진입점 (backend/src/app.js)
backend/
  prisma/schema.prisma       # Staff / Roster / GiftReceipt
  prisma/migrations/         # 스키마 변경 이력 (SQL)
  prisma/seed.js             # 담당자 초기 등록 (staff.local.json 사용)
  src/modules/               # auth, roster, verify, receipt (routes/controller/service/schemas)
frontend/
  src/pages/                 # VerifyPage, StaffLoginPage, RosterUploadPage, RosterListPage
  src/components/            # SignaturePad, MaskedSignature, QrCodeBlock
vercel.json                  # 빌드/라우팅 설정
```

## 데이터 모델

| 테이블 | 용도 |
|---|---|
| `Staff` | 담당자(사번, 성명, 비밀키). 관리 화면 로그인에만 사용 |
| `Roster` | 회차별 대상자 명부. 같은 회차 재업로드 시 전체 교체 |
| `GiftReceipt` | 수령 기록(서명 이미지, 서명일시, 담당자확인일시). `(회차, 학번/사번)` 유니크로 중복 수령 방지 |

`Roster`와 `GiftReceipt`는 일부러 외래키로 묶지 않았습니다. 명부를 다시 올려도 수령 기록이 지워지지 않게 하기 위해서입니다. **수령 완료의 기준은 `GiftReceipt.confirmedAt`(담당자 확인 일시)** 입니다.

## API

| Method | Path | 인증 | 설명 |
|---|---|---|---|
| POST | `/api/auth/staff-login` | - | 담당자 로그인 (사번, 성명, 비밀키) → JWT |
| POST | `/api/verify` | - | 대상자/수령 여부 확인 |
| POST | `/api/receipt` | - | 서명 제출 (미확인 기록이 있으면 새 서명으로 교체) |
| POST | `/api/receipt/:id/confirm` | - | 담당자 확인 (응답자 화면의 버튼) |
| POST | `/api/roster/upload` | 담당자 | 명부 엑셀 업로드 |
| GET | `/api/roster/rounds` | 담당자 | 회차 목록 |
| GET | `/api/roster/:round` | 담당자 | 회차 명부 + 수령 현황 |

## 로컬 실행

준비물: Node.js 20 이상, PostgreSQL(로컬 설치·Docker 또는 개발용 Supabase 프로젝트)

```bash
npm install                          # 루트에서 frontend/backend 함께 설치
cp .env.example backend/.env         # DB 접속정보, JWT_SECRET 입력
cp frontend/.env.example frontend/.env

cd backend
npx prisma migrate deploy            # 테이블 생성
cp prisma/staff.example.json prisma/staff.local.json   # 실제 담당자 정보로 수정
npm run seed                         # 담당자 등록
npm run dev                          # http://localhost:4000

cd ../frontend
npm run dev                          # http://localhost:5173
```

`prisma/staff.local.json`은 `.gitignore` 대상이라 저장소에 올라가지 않습니다.

### 환경변수

| 변수 | 설명 |
|---|---|
| `DATABASE_URL` | 앱 실행용 DB 연결. Supabase는 pooler(포트 6543, `?pgbouncer=true`) 사용 |
| `DIRECT_URL` | 마이그레이션 전용 직접 연결(포트 5432) |
| `JWT_SECRET` | 담당자 로그인 토큰 서명키 (충분히 긴 무작위 문자열) |
| `JWT_EXPIRES_IN` | 로그인 유지 시간 (기본 `12h`) |
| `CORS_ORIGIN` | 로컬 개발 시 프런트 주소 (기본 `http://localhost:5173`) |
| `VITE_API_BASE_URL` | 프런트가 호출할 API 주소. 로컬은 `http://localhost:4000`, 배포 환경은 빈 값(같은 도메인) |

## 배포 (Vercel)

1. Vercel 프로젝트에 위 환경변수를 Production으로 등록합니다. `VITE_API_BASE_URL`은 빈 값으로 둡니다.
2. Vercel 프로젝트를 이 GitHub 저장소와 연결하면 `main`에 push할 때마다 자동 배포됩니다. 연결하지 않았다면 `vercel --prod`로 수동 배포합니다.
3. 서버리스 환경은 배포 시 마이그레이션을 자동 실행하지 않으므로, 스키마를 바꿨다면 아래 방법으로 DB에 직접 적용합니다.

### DB 스키마 변경

```bash
cd backend
npx prisma migrate deploy   # DIRECT_URL(5432)로 접속
```

네트워크에서 5432 포트가 막혀 있으면 위 명령이 `P1001`로 실패합니다. 이때는 해당 마이그레이션 폴더의 `migration.sql`을 Supabase 대시보드의 **SQL Editor**에서 직접 실행합니다.

## 운영 가이드 (Supabase SQL Editor)

테이블 이름은 대소문자를 구분하므로 큰따옴표로 감싸야 합니다.

**담당자 추가**
```sql
INSERT INTO "Staff" (id, "employeeId", name, "secretKey")
VALUES (gen_random_uuid()::text, '사번', '성명', '비밀키');
```

**서명 다시 받기** (서명이 잘못됐을 때). 해당 수령 기록을 지우면 다시 접속했을 때 서명부터 진행합니다. 담당자 확인 전 기록은 지우지 않아도 재서명 시 자동으로 교체됩니다.
```sql
SELECT * FROM "GiftReceipt" WHERE round = '회차' AND "respondentId" = '학번또는사번';
DELETE FROM "GiftReceipt" WHERE round = '회차' AND "respondentId" = '학번또는사번';
```

**회차 전체 초기화** (테스트 데이터 정리 등)
```sql
DELETE FROM "GiftReceipt" WHERE round = '회차';
DELETE FROM "Roster" WHERE round = '회차';
```

`WHERE` 조건 없이 실행하면 전체 데이터가 지워지니 주의하세요.

## 명부 엑셀 형식

| 회차 | 학번/사번 | 성명 |
|---|---|---|
| 202601 | 20231234 | 홍길동 |

- 첫 행은 열 제목이며 순서는 바뀌어도 됩니다.
- 학번/사번에 앞자리 0이 있으면 해당 열의 서식을 **텍스트**로 지정해야 0이 사라지지 않습니다.
- 같은 파일 안에서 같은 회차·학번/사번이 중복되면 마지막 행만 반영합니다.

## 보안상 전제와 알려진 제약

- 이 앱은 담당자가 현장에서 지켜보는 대면 지급을 전제로 설계했습니다.
  - "담당자 확인" 버튼에는 별도 인증이 없고, 응답자가 화면을 담당자에게 보여주는 절차로 통제합니다. 어느 담당자가 확인했는지는 기록하지 않습니다.
  - 담당자 비밀키는 DB에 평문으로 저장됩니다.
- 명부의 번호는 업로드 순서로 매깁니다. 한 번에 올린 행은 등록 시각이 같아서, 번호 순서가 DB 조회 순서에 따라 달라질 수 있습니다. 개별 대상자를 지정할 때는 번호보다 학번/사번을 쓰세요.

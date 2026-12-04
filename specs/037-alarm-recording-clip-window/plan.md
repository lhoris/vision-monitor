# 구현 계획: 알람 녹화 클립 구간 설정

**브랜치**: `037-alarm-recording-clip-window` | **일자**: 2026-12-04 | **명세**: [spec.md](spec.md)

**입력**: `/specs/037-alarm-recording-clip-window/spec.md`의 기능 명세

**변경 추적**: 문서 변경 이력은 Git 커밋 이력을 기준으로 한다.

> 이 문서는 한국어로 작성한다. 기술 용어, API 이름, 파일 경로, 코드 식별자, 명령어는 원문 또는 영문 표기를 유지할 수 있다.
> 구현 계획은 "어떻게 구현할 것인가"를 정의한다. 기능 경계는 spec.md를 기준으로 하며, plan.md에서 새 기능 요구사항을 추가하지 않는다.

## 1. 계획 요약

<!--
  목적:
  spec.md의 기능 요구사항과 제외 범위를 바탕으로 구현 접근을 짧게 요약한다.

  작성 원칙:
  - 3~7문장으로 작성한다.
  - 새 요구사항을 추가하지 않는다.
  - frontend/backend/external system 책임 경계를 명확히 한다.
-->

알람 기준에는 전후 녹화 시간을 정책값으로 추가하고, 알람 요청에는 이미 존재하는 발생 시각만 유지한다. 요청을 수신자별 알람 로그로 fan-out하는 시점에 정책값을 로그에 복사하여 과거 알람의 재생 범위를 보존한다. 알람 기준 관리 화면과 알람 이력 API/타입을 확장하고, 화면 확대 보기의 녹화 탭은 현재 하드코딩된 10초/20초 계산을 로그에 저장된 값 기반으로 변경한다. 알람 이력 행 선택은 해당 범위를 자동으로 재생 요청하되, 사용자의 직접 타임라인 조작은 그대로 유지한다.

## 2. 요구사항 추적

<!--
  목적:
  spec.md의 FR/UX/필요한 정보가 plan.md에서 어디에 반영되는지 추적한다.
  모든 FR은 최소 하나 이상의 계획 항목 또는 제외/후속 범위와 연결되어야 한다.
-->

| 명세 항목 | 계획 반영 위치 | 비고 |
|-----------|----------------|------|
| FR-001~FR-002 | 5. 설계 접근 / 6. 데이터 및 계약 계획 | 알람 기준 입력 및 검증 |
| FR-003~FR-005 | 5. 서비스 및 데이터 흐름 / 6. 데이터 모델 | 요청에는 미추가, 로그에 적용값 보존 |
| FR-006~FR-009 | 6. 계약 / 7. 테스트 및 검증 | 알람 이력 응답과 녹화 범위 계산 |
| FR-010~FR-011 | 5. 상태 및 상호작용 흐름 | 직접 조회 유지 및 일반 알람 호환 |
| UX-001~UX-006 | 5. 화면/컴포넌트 구조 | 기준 관리와 녹화 탭 UX |

## 3. 기술 컨텍스트

<!--
  작성 필요:
  프로젝트의 실제 기술 정보를 반영한다. 불필요한 항목은 N/A로 표시한다.
-->

**언어/버전**: Java 21, TypeScript 5.x

**주요 의존성**: Spring Boot, Spring Data JPA, Flyway, React, Vite, Vitest, React Testing Library

**저장소/상태 관리**: MariaDB/MySQL, JPA 엔터티, React 화면 상태 및 기존 alarm/event 서비스

**테스트**: Maven 테스트, Vitest, React Testing Library, 필요 시 Playwright 수동 E2E

**대상 플랫폼**: 웹 브라우저, Windows 로컬 개발 환경, Spring Boot 서버

**프로젝트 유형**: full-stack web app

**성능 목표**: 기존 알람 목록/녹화 조회 흐름의 응답성을 유지하고, 알람 행 선택 후 2초 이내에 자동 범위를 화면에 반영한다.

**제약사항**: 기존 AlarmRequest→AlarmLog fan-out 구조 유지, 요청 테이블에 클립 컬럼 추가 금지, 기존 녹화 서버와 playback URL 계약 유지, 신규 테이블 생성 금지

**규모/범위**: 알람 기준 관리 1개 화면, 알람 이력/화면 확대 보기 1개 흐름, 기존 알람 규칙·요청·로그 테이블 확장

## 4. 구현 범위와 제외 범위

<!--
  목적:
  이번 구현에서 실제로 변경할 범위와 명시적으로 하지 않을 범위를 구분한다.
-->

### 구현 범위

- Flyway migration으로 `TB_M26_ALARM_RULE`에 `CLIP_BEFORE_SECONDS`, `CLIP_AFTER_SECONDS`를 추가하고 `TB_M26_ALARM_LOG`에 동일한 적용값 컬럼을 추가한다. 두 값은 0 이상 정수이며 기본값은 0초다.
- `AlarmRule`, `AlarmLog`, 알람 기준 관리 DTO/서비스/컨트롤러를 확장하여 조회·생성·수정·검증·저장을 연결한다.
- `AlarmRequestFanoutWorker`가 규칙의 전후 값을 수신자별 로그에 복사하도록 하고, 발생 시각은 기존 `AlarmRequest.OCCURRED_TIMESTAMP`를 사용한다.
- `AlarmLogDto`와 녹화 알람 이력 계약에 전후 구간을 포함하고, 화면 확대 보기에서 현재 하드코딩된 10초/20초를 제거한다.
- 알람 이력 선택 시 발생 시각 ± 로그의 전후 초로 재생 범위를 계산하여 기존 playback 서비스와 타임라인 상태에 연결한다.
- 알람 기준 관리 화면에 한국어 라벨, 입력 검증, 저장 후 재조회 표시를 추가한다.

### 제외 범위

- `TB_M26_ALARM_REQ`에는 전후 클립 컬럼을 추가하지 않는다.
- 녹화 서버의 실제 파일 존재 여부, 녹화 보존 정책, 영상 포맷 처리는 기존 playback 계약과 외부 서버 책임으로 남긴다.
- 이메일/팀즈 템플릿, 수신자, 확인 범위는 변경하지 않는다.
- 알람 전체 목록 다운로드 범위 자동화와 모바일 전용 UI는 후속 범위로 남긴다.

## 5. 설계 접근

<!--
  목적:
  기능을 구현하기 위한 컴포넌트, 서비스, 상태, 데이터 흐름의 설계를 설명한다.
  코드 수준으로 과도하게 상세하게 쓰기보다 tasks.md로 분해 가능한 수준까지 작성한다.
-->

### 화면/컴포넌트 구조

- 알람 기준 관리의 마스터 그리드에 전 녹화 시간/후 녹화 시간 컬럼과 편집값을 추가한다. 기존 저장·조회·행 선택 패턴을 유지한다.
- `frontend/src/pages/CameraFocus.tsx`와 `frontend/src/components/CameraFocus/RecordingEventList.tsx`는 기존 알람 행 선택 흐름을 재사용한다.
- `frontend/src/services/eventService.ts`의 카메라 이벤트 변환에서 하드코드된 playback hint를 제거하고 알람 로그의 전후 값으로 만든다.
- `frontend/src/types/cameraFocus.ts`와 알람 타입에 클립 범위 정보를 추가하되, 기존 직접 녹화 조회 타입은 유지한다.

### 상태 및 상호작용 흐름

- 알람 이력 행 선택 → 선택 알람의 발생 시각과 전후 초 검증 → 날짜 경계를 포함한 재생 범위 계산 → `recordingService` 요청 → playback 세션과 타임라인 갱신 순서로 처리한다.
- 자동 범위가 적용된 뒤에도 사용자가 작업 구간을 움직이거나 날짜를 변경하면 직접 조회 상태로 계속 조작할 수 있다.
- 클립 값이 없거나 0이면 기존 기본 범위/직접 조회 흐름을 유지한다.
- 녹화 주소 없음, 녹화 미지원, 범위 오류, 녹화 없음은 기존 녹화 오류·빈 상태 메시지와 구분하여 표시한다.

### 서비스 및 데이터 흐름

- 모델 서버/화면은 기존 알람 요청 계약으로 알람 코드, 발생 시각, 문맥을 전달한다. 발생 시각이 없으면 ingress 서비스가 접수 시각을 대체값으로 사용한다.
- `AlarmRequestFanoutWorker`는 활성 규칙과 수신자 설정을 읽고 각 로그에 템플릿 결과와 함께 전후 초를 snapshot한다.
- 알람 이력 API는 사용자별 로그의 발생 시각과 적용 클립 값을 반환한다. 프론트엔드는 날짜/시간을 계산하고 기존 `getCameraPlayback` 계약에 범위를 전달한다.
- playback URL 조합과 녹화 서버 호출 형식은 기존 `recordingService`를 재사용한다.

## 6. 데이터 및 계약 계획

<!--
  목적:
  spec.md의 "필요한 정보"를 구현 가능한 데이터 구조와 계약으로 변환한다.
  상세 계약 파일이 필요하면 contracts/ 아래에 작성한다.
-->

### 필요한 데이터

- 알람 규칙: ID, 코드, 분류, 활성 상태, 전 녹화 초, 후 녹화 초
- 알람 요청: 규칙 ID, 발생 시각, 원천 이벤트 ID, 문맥
- 알람 로그: 수신자, 발생 시각, 적용 전/후 녹화 초, 모델/카메라 문맥, 확인 상태
- 화면 확대 보기: 선택 카메라의 녹화 주소/프로토콜, 계산된 시작/종료 시각, playback 상태

### 계약

- 관리자 알람 기준 `GET/POST/PUT /api/admin/alarm-management/types`: 기존 TypePolicy 계약에 `clipBeforeSeconds`, `clipAfterSeconds`를 추가한다.
- 알람 이력 `GET /api/alarms`, `GET /api/alarms/unacknowledged`: 기존 `AlarmLogDto`에 `clipBeforeSeconds`, `clipAfterSeconds`를 추가한다. 기존 필드는 유지한다.
- 모델 알람 요청 `POST /api/alarms/events`: 요청 형식은 변경하지 않고 `occurredAt`을 우선 사용한다.
- 프론트 카메라 이벤트 계약: `CameraEventDto` 또는 세부 playback hint에 클립 전/후 값을 포함한다. 누락된 값은 0초로 정규화한다.
- 검증 오류: 음수, 정수가 아닌 값, 허용 범위를 초과한 값은 저장하지 않고 기존 API 오류 형식으로 반환한다.

### Fixture/Mock 계획

- 전 10초/후 20초 모델 알람, 전후 0초 일반 알람, 자정 경계를 넘는 알람을 fixture로 구성한다.
- 기존 알람 이력 fixture에 클립 값이 없는 경우를 포함하여 하위 호환을 검증한다.
- 녹화 주소 없음, 녹화 범위 없음, 기준 비활성화, 음수 입력 오류 fixture를 추가한다.

## 7. 테스트 및 검증 계획

<!--
  목적:
  구현 완료 여부를 어떻게 검증할지 정의한다.
  테스트는 위험도와 사용자 영향도에 맞게 선택한다.
-->

- **단위/컴포넌트 테스트**: 클립 범위 검증, 발생 시각 ± 전후 초 계산, 자정 경계, 0초 및 누락값 정규화, 알람 행 선택 시 playback range 반영을 테스트한다.
- **통합 테스트**: 알람 요청 1건이 여러 수신자 로그로 생성될 때 모든 로그에 동일한 snapshot 값이 저장되는지, 기준 변경 후 과거 로그가 보존되는지 검증한다.
- **E2E/수동 검증**: 알람 기준에 10/20초 저장 → 모델 알람 발생 → 알람 로그 생성 → 화면 확대 보기 녹화 탭에서 행 선택 → 10초 전/20초 후 URL과 타임라인 확인 순으로 검증한다.
- **빌드/정적 검증**: backend Maven test, frontend 타입 검사/빌드 및 관련 Vitest 테스트를 실행한다.
- **회귀 확인**: 알람 기준 CRUD, 알람 SSE/벨, 알람 확인·확인 해제, 직접 날짜/타임라인 녹화 조회, 녹화 주소/프로토콜 분기를 확인한다.

## 8. 프로젝트 구조

### 문서 구조(이번 기능)

```text
specs/[###-feature]/
├── assets/         # 참고 이미지 및 원문 자료
├── spec.md         # 기능 명세
├── plan.md         # 구현 계획
├── research.md     # 필요 시 리서치 결과
├── data-model.md   # 필요 시 데이터 모델
├── quickstart.md   # 필요 시 검증 절차
├── contracts/      # 필요 시 API/mock contract
└── tasks.md        # 작업 목록 (/speckit-tasks 산출물)
```

### 소스 코드 구조

<!--
  작성 필요:
  실제 변경 대상 경로만 남긴다. 사용하지 않는 예시는 삭제한다.
-->

```text
frontend/
└── src/
    ├── components/CameraFocus/
    ├── pages/CameraFocus.tsx
    ├── services/eventService.ts
    ├── services/recordingService.ts
    └── types/

backend/
├── src/main/java/com/vision/entity/AlarmRule.java
├── src/main/java/com/vision/entity/AlarmLog.java
├── src/main/java/com/vision/dto/AlarmManagementDto.java
├── src/main/java/com/vision/dto/AlarmLogDto.java
├── src/main/java/com/vision/service/AlarmManagementService.java
├── src/main/java/com/vision/service/AlarmRequestFanoutWorker.java
└── src/main/resources/db/migration/
```

**구조 결정**: 현재 알람 규칙→요청→로그 및 화면 확대 보기 녹화 흐름을 유지하고 필요한 컬럼·계약만 확장한다. 별도 클립 테이블이나 별도 playback 서비스는 추가하지 않아 데이터 모델과 운영 복잡도를 늘리지 않는다.

## 9. 헌법 체크

<!--
  `.specify/memory/constitution.md` 기준으로 위반 여부를 점검한다.
-->

- **한국어 우선 산출물**: 통과 — 계획과 계약 설명을 한국어로 작성하고 코드 식별자는 원문을 유지한다.
- **기존 구조 존중**: 통과 — 기존 AlarmRule/AlarmRequest/AlarmLog, fan-out worker, CameraFocus playback 흐름을 확장한다.
- **Mock-First MVP**: 조건부 통과 — 외부 녹화 서버를 새로 구현하지 않고 기존 playback 계약을 재사용하며, backend DB 변경은 기존 운영 구조의 필수 확장으로 한정한다.
- **계약 우선**: 통과 — 관리 API, 알람 이력 API, 프론트 타입 및 모델 알람 요청 경계를 contracts 문서로 고정한다.
- **테스트 가능한 증분**: 통과 — 규칙 저장, fan-out snapshot, 알람 행 선택 재생을 독립 단계로 검증한다.
- **로컬 개발 환경 전체 실행**: 계획 반영 — 구현 후 `scripts\\develop.bat` 기준으로 backend/frontend를 함께 실행하고 관련 endpoint와 화면을 확인한다.

## 10. 위험 및 대응

| 위험 | 영향 | 대응 |
|------|------|------|
| 시간대 변환 불일치 | 알람 발생 시각과 playback URL의 시간이 어긋날 수 있음 | UTC/로컬 변환 규칙을 계약에 명시하고 자정 경계 테스트를 추가 |
| 기존 하드코드 playback hint 잔존 | 설정값을 저장해도 10/20초로 재생될 수 있음 | `eventService`와 `CameraFocus`의 고정값 검색 및 관련 테스트로 제거 확인 |
| 과거 로그의 클립값 누락 | 기존 알람 선택 재생이 실패할 수 있음 | nullable/0초 정규화와 기존 직접 조회 fallback을 유지 |
| 수신자별 로그 불일치 | 같은 알람을 사용자마다 다른 범위로 볼 수 있음 | fan-out 통합 테스트로 동일 snapshot을 검증 |

## 11. 복잡도 추적

> 헌법 체크 위반이 있거나 복잡도가 증가하는 설계 결정을 했을 때만 작성한다.

| 결정 | 필요한 이유 | 더 단순한 대안을 거부한 이유 |
|------|-------------|-------------------------------|
| 알람 로그에 규칙값 snapshot 추가 | 규칙 변경 후에도 과거 알람의 재생 맥락을 보존해야 함 | 요청 원장에 정책값을 넣으면 요청 payload와 정책 snapshot의 책임이 섞이고, 별도 이력 테이블은 현재 범위에 비해 복잡도가 큼 |
| 기존 playback 서비스 재사용 | 녹화 URL 조합과 프로토콜 처리를 한 곳에 유지 | 별도 알람 playback 경로를 만들면 직접 조회와 알람 조회의 동작이 달라질 위험이 있음 |

## 12. 최종 결정 및 구현 확인

- 시간 계산 기준은 `Asia/Seoul`이며, 종료 시각은 선택 범위에 포함한다. URL 조합 시 임의의 1초 보정은 하지 않는다.
- 전·후 녹화 시간은 각각 `0~10,800초(최대 3시간)`의 정수다. 일반 알람은 전·후 모두 `0초`로 고정하고 관리 화면에서 편집하지 않는다.
- `TB_M26_ALARM_REQ`에는 클립 컬럼을 추가하지 않는다. fan-out 시 활성 알람 기준의 값을 `TB_M26_ALARM_LOG`에 snapshot하여 과거 로그가 기준 변경의 영향을 받지 않게 한다.
- 모델 알람은 `modelProcessId`와 `cameraId`를 함께 보낸다. `modelProcessId`는 모델 문맥, `cameraId`는 실제 녹화 영상 식별에 사용한다. `cameraId`가 없는 모델 알람은 자동 재생 대상에서 제외한다.
- 녹화 기본 URL이 없는 영상은 예시 URL로 대체하지 않고 녹화 불가 상태를 반환한다.

구현 후 `backend` Maven 전체 테스트는 통과했고, 클립 범위·알람 행 선택·녹화 URL 관련 frontend 테스트와 Vite build도 통과했다. 전체 frontend Vitest는 기존의 UserManagement Redux Provider, Live 공통코드 fixture, ModelManagement 메뉴 fixture 부족으로 3건이 남아 있으며 이번 기능 변경과 무관하다. 실제 녹화 서버를 이용한 E2E는 quickstart의 수동 절차로 확인한다.

# 작업 목록: 알람 녹화 클립 구간 설정

**입력**: `/specs/037-alarm-recording-clip-window/`의 설계 문서

**사전 조건**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/alarm-recording-clip-contract.md`, `quickstart.md`

**목표**: 알람 기준에서 설정한 전후 녹화 시간이 알람 요청→수신자별 로그→알람 이력→화면 확대 보기 녹화 재생까지 동일하게 전달되도록 구현한다.

## Phase 1: 준비

- [x] T001 명세·계획·데이터 모델·계약·검증 가이드를 검토하고 구현 범위를 `specs/037-alarm-recording-clip-window/plan.md`와 대조한다.
- [x] T002 [P] 기존 알람 규칙 관리, 알람 이력, 화면 확대 보기 녹화 관련 테스트 명령과 대상 파일을 확인한다: `backend/pom.xml`, `frontend/package.json`
- [x] T003 [P] 클립 범위 계약과 기존 알람 요청/로그 계약의 호환 필드를 확인한다: `specs/037-alarm-recording-clip-window/contracts/alarm-recording-clip-contract.md`

## Phase 2: 기반 작업

- [x] T004 `TB_M26_ALARM_RULE`와 `TB_M26_ALARM_LOG`에 전후 녹화 초 컬럼을 추가하는 Flyway migration을 작성하고 기존 행의 기본값을 0초로 보정한다: `backend/src/main/resources/db/migration/V048__add_alarm_clip_window.sql`
- [x] T005 [P] 알람 규칙과 알람 로그 엔터티에 전후 녹화 초 필드를 매핑하고 null/기본값 처리 기준을 반영한다: `backend/src/main/java/com/vision/entity/AlarmRule.java`, `backend/src/main/java/com/vision/entity/AlarmLog.java`
- [x] T006 [P] 알람 기준 및 알람 이력 DTO 계약에 전후 녹화 초 필드를 추가한다: `backend/src/main/java/com/vision/dto/AlarmManagementDto.java`, `backend/src/main/java/com/vision/dto/AlarmLogDto.java`
- [x] T007 [P] 프론트 알람·이벤트·카메라 타입에 클립 범위와 playback hint 확장 타입을 추가한다: `frontend/src/types/alarm.ts`, `frontend/src/types/api.ts`, `frontend/src/types/cameraFocus.ts`
- [x] T008 migration과 기존 데이터의 null/0초 호환 동작을 기존 엔터티 기본값과 fan-out 테스트로 검증한다.

## Phase 3: 사용자 스토리 1 - 모델 알람 클립 구간 설정 (우선순위: P1)

**목표**: 관리자가 알람 기준별 전후 녹화 시간을 저장하고, 요청 fan-out 시 해당 값을 로그에 snapshot한다.

**관련 요구사항**: FR-001~FR-005, UX-001~UX-002, SC-001, SC-004, SC-005

**독립 테스트**: 전 10초/후 20초를 저장한 모델 알람을 발생시키고, 여러 수신자 로그에 10/20이 저장되는지 확인한다. 이후 기준을 변경해도 기존 로그가 유지되어야 한다.

### 사용자 스토리 1 테스트

- [x] T009 [P] [US1] 전후 시간이 음수·소수·누락·0초일 때의 규칙 검증 테스트를 작성한다: `backend/src/test/java/com/vision/service/AlarmManagementServiceTest.java`
- [x] T010 [P] [US1] 하나의 요청이 여러 수신자 로그로 생성될 때 동일한 클립 값이 snapshot되는 테스트를 작성한다: `backend/src/test/java/com/vision/service/AlarmRequestFanoutWorkerTest.java`
- [x] T011 [P] [US1] 알람 기준 서비스 응답의 클립 필드 매핑과 저장값 재조회를 검증한다: `backend/src/test/java/com/vision/service/AlarmManagementServiceTest.java`

### 사용자 스토리 1 구현

- [x] T012 [US1] 알람 기준 생성·수정 DTO와 서비스에 모델 알람 전후 녹화 시간 입력 검증(0~10,800초) 및 일반 알람 0초 고정을 연결한다: `backend/src/main/java/com/vision/dto/AlarmManagementDto.java`, `backend/src/main/java/com/vision/service/AlarmManagementService.java`
- [x] T013 [US1] 알람 기준 응답과 관리 API가 전후 녹화 시간을 반환하도록 매핑한다: `backend/src/main/java/com/vision/service/AlarmManagementService.java`, `backend/src/main/java/com/vision/controller/AlarmManagementController.java`
- [x] T014 [US1] 알람 요청 fan-out 시 활성 규칙의 전후 녹화 시간을 수신자별 로그에 복사한다: `backend/src/main/java/com/vision/service/AlarmRequestFanoutWorker.java`
- [x] T015 [US1] 알람 로그 생성 시 null/기본값과 기존 알람의 하위 호환을 처리한다: `backend/src/main/java/com/vision/entity/AlarmLog.java`, `backend/src/main/java/com/vision/service/AlarmRequestFanoutWorker.java`
- [x] T016 [US1] 알람 기준 관리 그리드에 모델 알람 전 녹화 시간·후 녹화 시간 컬럼, 일반 알람 0초 비활성 표시, 편집 검증, 저장 후 재조회 표시를 추가한다: `frontend/src/pages/AlarmManagement.tsx`
- [x] T017 [US1] 알람 기준 관리 서비스 타입과 요청 payload에 전후 녹화 시간을 연결한다: `frontend/src/services/alarmManagementService.ts`
- [x] T018 [US1] 사용자 스토리 1의 backend 테스트와 알람 기준 화면 검증을 실행하고 결과를 기록한다: `specs/037-alarm-recording-clip-window/quickstart.md`

## Phase 4: 사용자 스토리 2 - 알람 이력에서 관련 녹화 재생 (우선순위: P1)

**목표**: 알람 이력 선택 시 로그에 보존된 전후 시간으로 녹화 구간을 자동 계산하고 재생한다.

**관련 요구사항**: FR-006~FR-009, UX-003~UX-006, SC-002~SC-003

**독립 테스트**: 발생 시각 08:00:05, 전 10초, 후 20초인 행을 선택하면 07:59:55~08:00:25 범위가 playback 요청에 전달되는지 확인한다.

### 사용자 스토리 2 테스트

- [x] T019 [P] [US2] 발생 시각 ± 전후 초 계산, 자정 경계, 0초, 누락값 정규화 테스트를 작성한다: `frontend/src/components/CameraFocus/__tests__/alarmClipWindow.test.ts`
- [x] T020 [P] [US2] 알람 이력 응답이 카메라 이벤트와 playback hint로 변환될 때 클립 값이 유지되는지 검증한다: `frontend/src/services/__tests__/eventService.test.ts`
- [x] T021 [P] [US2] 알람 이력 행 선택 시 계산된 범위가 화면 상태와 playback 요청에 반영되는 컴포넌트 테스트를 작성한다: `frontend/src/components/CameraFocus/__tests__/RecordingEventList.test.tsx`

### 사용자 스토리 2 구현

- [x] T022 [US2] 알람 로그 DTO가 발생 시각·카메라/모델 문맥과 전후 녹화 시간을 반환하도록 매핑한다: `backend/src/main/java/com/vision/dto/AlarmLogDto.java`
- [x] T023 [US2] 알람 이력 API 응답을 기존 목록·미확인 목록 계약에 반영하고 기존 확인/확인 해제 동작을 유지한다: `backend/src/main/java/com/vision/controller/AlarmController.java`
- [x] T024 [US2] 알람 이력 이벤트 변환에서 하드코드된 10초/20초를 제거하고 로그의 클립 값과 `cameraId`로 playback hint를 생성한다: `frontend/src/services/eventService.ts`, `frontend/src/types/api.ts`
- [x] T025 [US2] `Asia/Seoul` 기준으로 클립 전후 초를 계산하고 종료 시각을 포함하여 선택 이벤트 변경 시 playback 범위를 갱신한다: `frontend/src/pages/CameraFocus.tsx`, `frontend/src/components/CameraFocus/recordingTimelineModel.ts`
- [x] T026 [US2] 알람 이력 행에 발생 시각과 재생 구간 상태를 표시하고, 녹화 없음·재생 불가·범위 누락 상태를 기존 오류 UX와 연결한다: `frontend/src/components/CameraFocus/RecordingEventList.tsx`, `frontend/src/components/CameraFocus/FocusVideoStage.tsx`
- [x] T027 [US2] 알람 이력 선택 후 기존 playback URL 조합과 타임라인 작업 구간이 같은 범위를 사용하는지 검증한다: `frontend/src/services/recordingService.ts`, `frontend/src/hooks/useCameraPlayback.ts`
- [x] T028 [US2] 사용자 스토리 2의 frontend 관련 테스트를 실행하고 수동 검증 절차를 `quickstart.md`에 기록한다: `specs/037-alarm-recording-clip-window/quickstart.md`

## Phase 5: 사용자 스토리 3 - 기존 직접 녹화 조회 유지 (우선순위: P2)

**목표**: 자동 알람 재생을 추가해도 사용자가 기존 날짜·타임라인 조작으로 녹화를 조회할 수 있게 한다.

**관련 요구사항**: FR-003, FR-010~FR-011, UX-004, SC-006

**독립 테스트**: 알람 행을 선택하지 않고 날짜와 작업 구간을 변경했을 때 사용자가 지정한 범위로 playback 요청이 발생하는지 확인한다.

### 사용자 스토리 3 테스트

- [x] T029 [P] [US3] 알람 자동 범위 적용 후 날짜 변경·타임라인 이동이 직접 지정 범위로 전환되는지 검증한다: `frontend/src/components/CameraFocus/__tests__/RecordingTimeline.test.tsx`
- [x] T030 [P] [US3] 기존 playback 범위 검증과 playback URL의 start/end 조합 회귀 테스트를 실행한다: `frontend/src/services/__tests__/recordingService.test.ts`

### 사용자 스토리 3 구현

- [x] T031 [US3] 알람 자동 재생과 직접 타임라인 조작의 상태 우선순위를 정리하여 사용자가 직접 변경한 범위를 보존한다: `frontend/src/pages/CameraFocus.tsx`
- [x] T032 [US3] 일반 알람·클립값 누락·녹화 미지원 카메라의 fallback 상태를 유지한다: `frontend/src/hooks/useCameraPlayback.ts`, `frontend/src/components/CameraFocus/FocusVideoStage.tsx`
- [x] T032a [US3] 녹화 기본 URL이 없는 카메라는 MVP 예시 URL로 잘못 재생하지 않고 녹화 불가 상태를 표시하도록 보호한다: `frontend/src/services/recordingService.ts`, `frontend/src/components/CameraFocus/FocusVideoStage.tsx`
- [ ] T033 [US3] 사용자 스토리 3의 녹화 직접 조회 회귀 검증을 수행한다: `specs/037-alarm-recording-clip-window/quickstart.md`

## Phase 6: 다듬기 및 공통 검증

- [x] T034 [P] 한국어/영어 라벨과 오류 메시지에 전 녹화 시간·후 녹화 시간·자동 클립 범위를 반영한다: `frontend/src/locales/ko.json`, `frontend/src/locales/en.json`
- [x] T035 [P] 알람 기준 그리드와 녹화 알람 이력의 접근성 라벨, 빈 상태, 오류 상태를 점검한다: `frontend/src/pages/AlarmManagement.tsx`, `frontend/src/components/CameraFocus/RecordingEventList.tsx`
- [x] T036 backend 전체 테스트와 migration 검증을 실행한다: `backend/mvnw.cmd`
- [x] T037 frontend 타입 검사, 빌드, 관련 Vitest 테스트를 실행한다: `frontend/package.json`
- [ ] T038 `scripts\\develop.bat`로 backend/frontend를 함께 실행한 뒤 quickstart의 E2E 흐름과 기존 알람 SSE·확인·확인 해제를 회귀 검증한다: `specs/037-alarm-recording-clip-window/quickstart.md`
- [x] T039 구현 결과와 실제 검증 결과를 계획 문서와 quickstart에 반영한다: `specs/037-alarm-recording-clip-window/plan.md`, `specs/037-alarm-recording-clip-window/quickstart.md`

## 의존성 및 실행 순서

### Phase 의존성

- Phase 1은 즉시 시작할 수 있다.
- Phase 2는 Phase 1 완료 후 시작하며, 모든 사용자 스토리의 차단 조건이다.
- Phase 3과 Phase 4는 Phase 2 완료 후 시작한다. 다만 Phase 4의 실제 API 연동은 Phase 3의 DTO/로그 snapshot이 완료되어야 한다.
- Phase 5는 Phase 4의 자동 재생 연결 이후 기존 직접 조회 회귀를 확인한다.
- Phase 6은 모든 사용자 스토리의 구현과 독립 검증 후 진행한다.

### 사용자 스토리 의존성

- **US1(P1)**: Phase 2 완료 후 시작 가능. 규칙값과 로그 snapshot을 제공한다.
- **US2(P1)**: Phase 2 완료 후 계약 테스트는 가능하지만, 실제 연동은 US1의 로그 snapshot과 API 확장 이후 완료된다.
- **US3(P2)**: US2의 알람 자동 재생 상태 연결 후 회귀 검증한다.

### 병렬화 가능 지점

- T005~T007은 서로 다른 계층 파일을 다루므로 병렬 진행할 수 있다.
- T009~T011은 서로 다른 backend 테스트 파일이므로 병렬 진행할 수 있다.
- T019~T021은 서로 다른 frontend 테스트 파일이므로 병렬 진행할 수 있다.
- T034~T035는 서로 다른 화면/리소스 파일이므로 병렬 진행할 수 있다.
- 같은 파일을 수정하는 작업은 병렬로 진행하지 않는다.

## 구현 전략

1. Phase 1~2에서 migration, 타입, 계약과 호환 규칙을 확정한다.
2. US1을 먼저 완료하여 관리자가 10/20초를 저장하고 로그에 snapshot하는 MVP를 검증한다.
3. US2를 연결하여 알람 이력 선택만으로 자동 녹화 재생이 되는지 검증한다.
4. US3에서 직접 녹화 조회가 유지되는지 확인한다.
5. 마지막으로 다국어, 접근성, 전체 빌드와 backend/frontend 동시 실행을 검증한다.

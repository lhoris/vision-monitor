# Source Security Review Remediation Tasks

기준 문서: `Detail_261127_1022.xlsx`, `VulAction_261127_1020.xlsx`, `ComponentPatch_261127_1021.xlsx`

## 범위와 제외

- 포함: 라이브러리 취약점 41건, 파일 매칭 컴포넌트, 라이선스 검토, CORS·Swagger·Actuator·보안 헤더·Nginx 설정, 검증 및 결과 기록
- 제외: DB 비밀번호 외부 Secret화, 모델 서버 키 외부 Secret화, 인증 토큰 저장 방식 변경, 인증 토큰 및 민감정보 로그 노출 점검

## Phase 1: 분석

- [x] T001 [P] 41개 라이브러리 취약점을 CVE·현재 버전·패치 버전으로 분류하고 우선순위를 확정한다.
- [x] T002 [P] `backend/pom.xml` Maven 의존성 트리와 점검 보고서의 검출 경로를 대조한다.
- [x] T003 [P] Windows/Linux Nginx와 파일 매칭 컴포넌트의 실제 배포 포함 여부를 확인한다.
- [x] T004 [P] 프로파일별 CORS, Swagger/OpenAPI, Actuator 정책과 허용 Origin을 정리한다.

## Phase 2: 의존성 취약점

- [x] T005 Spring Boot BOM을 보안 패치 호환 버전으로 올리고 Spring·Data·Security·Tomcat 계열을 함께 갱신한다.
- [x] T006 Logback Classic/Core와 Log4j API를 패치 버전 이상으로 갱신한다.
- [x] T007 Jackson Databind/Core를 패치 버전 이상으로 갱신하고 Boot 4 JSON 호환성을 적용한다.
- [x] T008 MariaDB JDBC 드라이버를 패치 버전 이상으로 갱신한다.
- [x] T009 Maven dependency tree로 전이 의존성과 직접 override 충돌을 확인한다.
- [x] T010 패치 버전 적용 결과를 재스캔 가능한 형태로 기록한다.

## Phase 3: API 및 운영 보안

- [x] T011 `WebConfig.java`의 CORS 와일드카드를 `APP_ALLOWED_ORIGINS` 허용 목록 방식으로 변경한다.
- [x] T012 CORS 메서드·헤더·자격증명 정책을 제한하고 로컬 설정을 분리한다.
- [x] T013 API 응답에 `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`를 적용한다.
- [x] T014 Swagger/OpenAPI를 기본 비활성화하고 `local` 프로파일에서만 활성화한다.
- [x] T015 Actuator를 health/info 중심으로 제한하고 endpoint discovery를 비활성화한다.
- [x] T016 Windows/Linux Nginx에 보안 헤더, SSE 버퍼링 해제, 장기 스트림 timeout, `server_tokens off`를 적용한다.

## Phase 4: 라이선스 및 배포

- [x] T017 Protective License Issues를 운영 의존성과 테스트 의존성으로 구분해 조치 결과에 기록한다. (법무·오픈소스 담당 최종 승인 필요)
- [x] T018 EPL·GPL with Classpath Exception·LGPL 계열 고지 및 소스 제공 의무를 배포 방식별 검토 대상으로 기록한다. (법무 검토 필요)
- [x] T019 Nginx/Pixiv-Nginx의 버전·라이선스·배포 포함 여부를 결과 문서에 기록한다. (배포 담당 확인 필요)

## Phase 5: 검증 및 보고

- [x] T020 backend 전체 테스트와 패키징을 수행한다.
- [x] T021 frontend 프로덕션 빌드와 기존 테스트를 수행하고 기존 테스트 실패를 별도 기록한다.
- [x] T022 CORS, Swagger, Actuator, 보안 헤더, Nginx 설정 적용 지점을 검증한다.
- [x] T023 `docs/security/remediation-report.md`에 적용 내용·검증 결과·미해결 외부 검토 사항을 기록한다.
- [x] T024 제외 항목은 이번 조치에서 변경하지 않았음을 결과 문서에 명시한다.

## 순회 순서

`T001~T004` 분석 → `T005~T010` 의존성 → `T011~T016` API·운영 설정 → `T017~T019` 라이선스·배포 검토 → `T020~T024` 검증·보고 순서로 순회했다.

병렬 가능 작업은 T001~T004, T006~T008, T017~T019이다.

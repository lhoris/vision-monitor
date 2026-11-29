# 소스보안점검 조치 결과

## 조치 기준

2026년 11월 27일 생성된 `Detail_261127_1022.xlsx`, `VulAction_261127_1020.xlsx`, `ComponentPatch_261127_1021.xlsx`를 기준으로 작성했다.

## 적용 완료

- Spring Boot parent를 `4.2.0`으로 올려 Spring Framework, Spring Data, Spring Security Crypto, Tomcat, Logback, Log4j의 BOM 버전을 함께 갱신했다.
- Tomcat은 보고서 패치 기준을 반영하기 위해 `11.0.29`로 고정했다.
- MariaDB JDBC 드라이버를 `3.5.11`로 올렸다.
- Jackson 2 기반의 기존 DTO 계약을 유지하기 위해 `spring-boot-jackson2`를 추가했고, 레이아웃 DTO 및 관련 테스트를 Boot 4의 Jackson 3 HTTP 변환기와 호환되도록 조정했다.
- CORS 와일드카드 허용을 제거하고 `APP_ALLOWED_ORIGINS`로 허용 Origin을 제한했다.
- Swagger/OpenAPI 문서는 기본 비활성화하고 `local` 프로파일에서만 활성화했다.
- Actuator 외부 노출을 `health,info`로 제한하고 endpoint discovery를 비활성화했다.
- 애플리케이션 응답에 기본 브라우저 보안 헤더를 추가했다.
- Windows/Linux Nginx 프록시에 보안 헤더, SSE 버퍼링 해제, 장기 스트림 타임아웃, `server_tokens off`를 반영했다.

## 라이선스 검토 필요 사항

점검 결과에는 EPL, GPL with Classpath Exception, LGPL, Apache, BSD, MIT 계열 라이선스가 함께 검출됐다. 라이선스 적합성은 코드 수정만으로 확정할 수 없으므로 다음을 배포 전에 확인한다.

1. 운영 산출물에 포함되는 의존성과 테스트 전용 의존성을 분리한다.
2. EPL/GPL with Classpath Exception/LGPL 계열의 고지·소스 제공 의무를 법무 또는 오픈소스 담당자와 확인한다.
3. 운영 배포물에 오픈소스 고지 목록과 라이선스 원문을 포함한다.
4. `nginx/windows/runtime`의 Nginx/Pixiv-Nginx 파일이 실제 배포물에 포함되는지 확인하고, 미사용 파일은 산출물에서 제외한다.

## 제외한 항목

사용자 요청에 따라 다음 항목은 이번 조치에서 변경하지 않았다.

- DB 비밀번호 외부 Secret화
- 모델 서버 키 외부 Secret화
- 인증 토큰 저장 방식 변경
- 인증 토큰 및 민감정보 로그 노출 점검

## 검증 결과

- `mvn -q -f backend/pom.xml test`: 통과
- Maven 의존성 트리에서 Spring 7.1, Tomcat 11.0.29, Logback 1.6.6, Log4j 2.26.1, Jackson 2.21.8, MariaDB 3.5.11 적용 확인
- `npm run build`: 통과
- `npm run test -- --run`: 75개 테스트 파일 중 5개 기존 테스트 실패. 실패 항목은 사용자 관리 렌더링 테스트 1건, 레이아웃/재생 훅 테스트 2건, 이벤트 매핑 테스트 2건이며 이번 보안 변경에서 수정하지 않았다.

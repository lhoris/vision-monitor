# 검증 가이드: 알람 녹화 클립 구간 설정

## 사전 조건

- MariaDB/MySQL이 실행 중이고 최신 Flyway migration이 적용되어 있어야 한다.
- backend와 frontend를 함께 실행한다. Windows 기본 실행은 `scripts\\develop.bat`를 사용한다.
- 관리자 계정과 녹화 주소가 설정된 영상 소스가 필요하다.
- 모델 서버 알람 요청을 보낼 수 있는 `X-Model-Server-Key`가 필요하다.

## 1. 알람 기준 설정 확인

1. 알람 기준 관리 화면에서 모델 알람을 선택한다.
2. 전 녹화 시간을 `10`, 후 녹화 시간을 `20`으로 입력하고 저장한다.
3. 다시 조회하여 두 값이 유지되는지 확인한다.
4. 음수나 소수를 입력하고 저장할 때 저장되지 않고 검증 메시지가 표시되는지 확인한다.

## 2. 알람 발생과 로그 snapshot 확인

1. `POST /api/alarms/events`로 `occurredAt`을 포함한 모델 알람을 전송한다. 모델 알람은 `modelProcessId`와 `metadata.cameraId`를 함께 보내야 한다.

```json
{
  "type": "MODEL_WARNING",
  "source": "MODEL",
  "modelProcessId": 12,
  "severity": "warning",
  "description": "모델 경고",
  "occurredAt": "2026-11-25T08:00:05+09:00",
  "metadata": { "cameraId": 1 },
  "sourceEventId": "model-event-1"
}
```
2. 알람 요청이 fan-out되어 수신자별 알람 로그가 생성되는지 확인한다.
3. 알람 이력 응답에서 발생 시각과 `clipBeforeSeconds=10`, `clipAfterSeconds=20`이 반환되는지 확인한다.
4. 알람 기준을 `30`, `60`으로 변경한다.
5. 기존 로그를 다시 조회했을 때 기존 값이 `10`, `20`으로 유지되는지 확인한다.

## 3. 화면 확대 보기에서 자동 재생 확인

1. 화면 확대 보기에서 해당 카메라의 녹화 탭을 연다.
2. 알람 이력 행을 선택한다.
3. 알람 발생 시각이 `08:00:05`라면 재생 요청 범위가 `07:59:55`부터 `08:00:25`인지 확인한다.
4. 타임라인 선택 구간과 playback URL의 `start`, `end` 값이 같은 범위를 가리키는지 확인한다.
5. 알람 이력 선택 후 사용자가 타임라인을 조작하면 직접 지정한 범위로 다시 조회되는지 확인한다.

## 4. 경계 및 회귀 확인

- `00:00:05`에 전 10초를 설정하여 전날 날짜로 넘어가는지 확인한다.
- 전후 0초인 일반 알람은 기존 녹화 화면 흐름을 유지하는지 확인한다.
- 녹화 주소가 없는 영상에서 알람 이력을 선택하면 녹화 불가 상태가 표시되는지 확인한다.
- 알람 SSE/벨 표시, 알람 확인·확인 해제, 직접 날짜 조회가 계속 동작하는지 확인한다.

## 자동 검증

```powershell
Set-Location backend
.\mvnw.cmd test
Set-Location ..\frontend
npm run build
npm run test -- --run
```

실제 녹화 서버가 필요한 시나리오는 자동 테스트에서 URL 조합과 상태만 검증하고, 3단계 수동 확인으로 실제 영상 재생을 검증한다.

## 구현 확인 결과

- `backend`: `./mvnw.cmd -q test` 통과.
- `frontend`: `npm run build` 통과.
- 관련 Vitest: 알람 클립 계산, 이벤트 변환, playback URL, 화면 확대 보기, 타임라인, playback hook 테스트 통과.
- 전체 frontend Vitest는 기존 테스트 fixture 문제 3건(UserManagement Redux Provider, Live 공통코드 fixture, ModelManagement 메뉴 fixture)으로 실패한다. 해당 실패는 이번 클립 범위 변경과 무관하다.

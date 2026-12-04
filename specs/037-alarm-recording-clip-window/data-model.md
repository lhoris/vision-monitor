# 데이터 모델: 알람 녹화 클립 구간 설정

## 1. `TB_M26_ALARM_RULE` / `AlarmRule`

알람 기준의 운영 정책을 저장한다.

| 필드 | 타입/제약 | 설명 |
|------|-----------|------|
| `CLIP_BEFORE_SECONDS` | 정수, `NOT NULL`, 기본 0, 0~10,800 | 알람 발생 전 녹화 범위(초) |
| `CLIP_AFTER_SECONDS` | 정수, `NOT NULL`, 기본 0, 0~10,800 | 알람 발생 후 녹화 범위(초) |

기존 `ALARM_CATEGORY`가 `MODEL`인 경우 모델 알람 자동 재생에 사용한다. `GENERAL`은 0초로 고정하고 관리 화면에서 편집하지 않는다. 두 값은 별도 테이블을 만들지 않고 기존 규칙 원장에 추가한다.

## 2. `TB_M26_ALARM_REQ` / `AlarmRequest`

변경하지 않는다.

- 기존 `OCCURRED_TIMESTAMP`를 알람 발생 중심 시각으로 사용한다.
- 모델 서버가 전달한 `occurredAt`을 우선 기록한다.
- 발생 시각이 없는 요청은 ingress 접수 시각을 기록한다.
- 클립 전후 초를 추가하지 않는다.
- 모델 알람의 `cameraId`는 `ALARM_CONTEXT`에 보존하여 playback 영상 식별에 사용한다.

## 3. `TB_M26_ALARM_LOG` / `AlarmLog`

수신자별 알람 이력과 알람 발생 당시 적용 정책을 함께 보존한다.

| 필드 | 타입/제약 | 설명 |
|------|-----------|------|
| `CLIP_BEFORE_SECONDS` | 정수, `NOT NULL`, 기본 0, 0 이상 | 해당 로그에 적용된 발생 전 범위 |
| `CLIP_AFTER_SECONDS` | 정수, `NOT NULL`, 기본 0, 0 이상 | 해당 로그에 적용된 발생 후 범위 |
| `OCCURRED_TIMESTAMP` | 기존 DATETIME NOT NULL | 범위 계산의 중심 시각 |
| `ALARM_REQ_ID` | 기존 FK | 요청 원장 연결 |
| `TARGET_USER_ID` | 기존 필드 | 수신자별 로그 구분 |

Migration에서 기존 행을 0초로 초기화하고 새 컬럼은 `NOT NULL DEFAULT 0`으로 유지한다. 방어적으로 API나 프론트에 null이 유입되면 0초로 정규화한다. 신규 로그는 규칙의 값을 명시적으로 저장한다.

## 4. 관계 및 흐름

```text
AlarmRule (기본 정책)
      │ 1
      ▼
AlarmRequest (발생 시각 포함, 클립 정책 없음)
      │ 1
      ▼ fan-out
AlarmLog (수신자별 로그 + 당시 적용된 전/후 초)
      │
      ▼ 알람 이력 선택
PlaybackRange = occurredTimestamp - before ~ occurredTimestamp + after
```

## 5. 검증 규칙

- 값은 정수여야 한다.
- 값은 0 이상이어야 한다.
- 값은 10,800초 이하여야 한다.
- 저장 시 음수, 소수, 숫자가 아닌 문자열을 거부한다.
- 운영상 상한이 필요할 때는 계약에 정의된 서버 검증값을 사용하며, 임의의 UI 제한만으로 방어하지 않는다.
- 기준이 없거나 비활성인 요청은 기존 알람 요청 처리 규칙에 따라 거부하며, 해당 기능은 클립 범위를 새로 만들지 않는다.

## 6. 데이터 보존 규칙

- 알람 기준을 수정해도 이미 생성된 알람 로그의 전후 초는 변경하지 않는다.
- 수신자별 로그는 같은 요청에서 동일한 발생 시각과 전후 초를 가져야 한다.
- 알람 로그를 확인/확인 해제해도 클립 값은 변경하지 않는다.
- 재생 범위는 `Asia/Seoul` 기준으로 계산하며 종료 시각을 포함하고 임의의 1초 보정을 하지 않는다.

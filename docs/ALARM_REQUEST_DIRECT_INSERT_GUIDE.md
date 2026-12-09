# 모델 알람 요청 직접 등록 가이드

모델 프로세스가 `TB_M26_ALARM_REQ`에 알람 요청을 직접 등록할 때 사용하는 SQL 예시입니다.

알람 요청이 저장되면 백엔드의 `AlarmRequestFanoutWorker`가 주기적으로 요청을 조회하여, 해당 알람 기준의 수신자별 `TB_M26_ALARM_LOG`를 생성합니다.

## 사전 조건

1. `TB_M26_ALARM_RULE`에 해당 알람 코드가 활성 상태(`DATA_END_STATUS = 'N'`)로 등록되어 있어야 합니다.
2. 알람 기준에 수신자가 등록되어 있어야 합니다.
   - 테이블: `TB_M26_ALARM_RULE_USER`
   - `RECEIVER_STATUS = 'Y'`
   - 사용자 `TB_M26_USER.DATA_END_STATUS = 'N'`
   - 사용자 `TB_M26_USER.ACCOUNT_STATUS = 'active'`
3. 모델 알람은 `ALARM_CONTEXT`에 `cameraId`와 `modelProcessId`를 JSON으로 저장해야 합니다.
   - `cameraId`: 녹화 영상 조회 대상 카메라 ID
   - `modelProcessId`: 모델 프로세스 ID

## 권장 INSERT

`ALARM_RULE_ID`를 직접 하드코딩하지 않고 `ALARM_CODE`로 활성 알람 기준을 조회하는 방식입니다.

```sql
START TRANSACTION;

SET @alarm_code = 'MODEL_WARNING';
SET @source_event_id = 'MODEL-12-20261208-000001';
SET @model_process_id = 12;
SET @video_source_id = 1;
SET @camera_id = 1;
SET @severity = 'warning';
SET @alarm_message = '모델 알람이 발생했습니다.';
SET @occurred_timestamp = '2026-12-08 15:30:00';
SET @audit_timestamp = CURRENT_TIMESTAMP;

INSERT INTO TB_M26_ALARM_REQ (
    CREATED_OBJECT_TYPE,
    CREATED_OBJECT_ID,
    CREATED_PROGRAM_ID,
    CREATED_TIMESTAMP,
    LAST_UPDATED_OBJECT_TYPE,
    LAST_UPDATED_OBJECT_ID,
    LAST_UPDATED_PROGRAM_ID,
    LAST_UPDATED_TIMESTAMP,
    DATA_END_STATUS,
    DATA_END_OBJECT_TYPE,
    DATA_END_OBJECT_ID,
    DATA_END_PROGRAM_ID,
    DATA_END_TIMESTAMP,
    ALARM_RULE_ID,
    ALARM_CODE,
    ALARM_SEVERITY,
    ALARM_MESSAGE,
    SOURCE_EVENT_ID,
    ALARM_GROUP_ID,
    OCCURRED_TIMESTAMP,
    ALARM_CONTEXT
)
SELECT
    'M',
    CAST(@model_process_id AS CHAR),
    'MODEL_PROCESS',
    @audit_timestamp,
    'M',
    CAST(@model_process_id AS CHAR),
    'MODEL_PROCESS',
    @audit_timestamp,
    'N',
    NULL,
    NULL,
    NULL,
    NULL,
    r.ALARM_RULE_ID,
    r.ALARM_CODE,
    @severity,
    @alarm_message,
    @source_event_id,
    CASE
        WHEN UPPER(r.ACKNOWLEDGEMENT_SCOPE) = 'GROUP' THEN UUID()
        ELSE NULL
    END,
    @occurred_timestamp,
    JSON_OBJECT(
        'sourceType', 'MODEL',
        'modelProcessId', @model_process_id,
        'videoSourceId', @video_source_id,
        'cameraId', @camera_id
    )
FROM TB_M26_ALARM_RULE r
WHERE UPPER(r.ALARM_CODE) = UPPER(@alarm_code)
  AND r.DATA_END_STATUS = 'N'
  AND NOT EXISTS (
      SELECT 1
      FROM TB_M26_ALARM_REQ existing
      WHERE existing.SOURCE_EVENT_ID = @source_event_id
  );

SELECT ROW_COUNT() AS inserted_count;
SET @alarm_req_id = LAST_INSERT_ID();

COMMIT;
```

`inserted_count = 1`이면 등록 성공입니다. `0`이면 활성 알람 기준이 없거나 동일한 `SOURCE_EVENT_ID`가 이미 등록된 경우입니다.

`SOURCE_EVENT_ID`는 요청마다 유일해야 합니다. 같은 이벤트를 재전송할 수 있는 모델이라면 모델 프로세스 ID와 이벤트 ID를 조합하여 항상 같은 값을 사용하면 중복 등록을 방지할 수 있습니다.

## 등록 전 확인 SQL

### 알람 기준 확인

```sql
SELECT
    ALARM_RULE_ID,
    ALARM_CODE,
    ALARM_CATEGORY,
    ACKNOWLEDGEMENT_SCOPE,
    CLIP_BEFORE_SECONDS,
    CLIP_AFTER_SECONDS,
    DATA_END_STATUS
FROM TB_M26_ALARM_RULE
WHERE UPPER(ALARM_CODE) = UPPER('MODEL_WARNING')
  AND DATA_END_STATUS = 'N';
```

### 수신자 설정 확인

```sql
SELECT
    ru.ALARM_RULE_ID,
    ru.USER_ID,
    ru.RECEIVER_STATUS,
    u.ACCOUNT_STATUS,
    u.DATA_END_STATUS
FROM TB_M26_ALARM_RULE_USER ru
JOIN TB_M26_USER u ON u.USER_ID = ru.USER_ID
JOIN TB_M26_ALARM_RULE r ON r.ALARM_RULE_ID = ru.ALARM_RULE_ID
WHERE UPPER(r.ALARM_CODE) = UPPER('MODEL_WARNING')
  AND r.DATA_END_STATUS = 'N';
```

### 등록 결과 및 생성 로그 확인

```sql
SELECT *
FROM TB_M26_ALARM_REQ
WHERE SOURCE_EVENT_ID = 'MODEL-12-20261208-000001';

SELECT
    ALARM_LOG_ID,
    ALARM_REQ_ID,
    ALARM_TYPE,
    TARGET_USER_ID,
    APP_STATUS,
    EMAIL_STATUS,
    TEAMS_STATUS,
    CLIP_BEFORE_SECONDS,
    CLIP_AFTER_SECONDS
FROM TB_M26_ALARM_LOG
WHERE ALARM_REQ_ID = (
    SELECT ALARM_REQ_ID
    FROM TB_M26_ALARM_REQ
    WHERE SOURCE_EVENT_ID = 'MODEL-12-20261208-000001'
);
```

## 필수 컬럼

| 컬럼 | 설명 |
|---|---|
| `ALARM_RULE_ID` | `TB_M26_ALARM_RULE.ALARM_RULE_ID`와 연결되는 FK. 예시처럼 코드로 조회하는 것을 권장합니다. |
| `ALARM_CODE` | 활성 알람 기준의 `ALARM_CODE`와 일치해야 합니다. |
| `ALARM_SEVERITY` | 예: `info`, `warning`, `critical` |
| `ALARM_MESSAGE` | 사용자에게 표시할 알람 메시지 |
| `SOURCE_EVENT_ID` | 원천 이벤트의 유일한 ID. 중복 등록 방지 기준입니다. |
| `OCCURRED_TIMESTAMP` | 알람 발생 시각. `DATETIME` 형식입니다. |
| `ALARM_CONTEXT` | JSON 형식의 모델·영상 문맥입니다. `cameraId`, `modelProcessId`를 포함해야 합니다. |

## Audit 컬럼 입력 기준

JPA 저장 시에는 `AuditEntityListener`가 audit 값을 자동으로 채우지만, 직접 INSERT 시에는 자동 처리되지 않습니다. 신규 알람 요청은 아래 기준으로 입력합니다.

| 컬럼 | 직접 INSERT 값 |
|---|---|
| `CREATED_OBJECT_TYPE` | `M` (모델 프로세스) |
| `CREATED_OBJECT_ID` | 모델 프로세스 ID 문자열 |
| `CREATED_PROGRAM_ID` | `MODEL_PROCESS` |
| `CREATED_TIMESTAMP` | INSERT 실행 시각 |
| `LAST_UPDATED_OBJECT_TYPE` | 생성 시에는 `M` |
| `LAST_UPDATED_OBJECT_ID` | 모델 프로세스 ID 문자열 |
| `LAST_UPDATED_PROGRAM_ID` | `MODEL_PROCESS` |
| `LAST_UPDATED_TIMESTAMP` | INSERT 실행 시각 |
| `DATA_END_STATUS` | `N` (사용 중) |
| `DATA_END_OBJECT_TYPE` | 신규 등록 시 `NULL` |
| `DATA_END_OBJECT_ID` | 신규 등록 시 `NULL` |
| `DATA_END_PROGRAM_ID` | 신규 등록 시 `NULL` |
| `DATA_END_TIMESTAMP` | 신규 등록 시 `NULL` |

`OCCURRED_TIMESTAMP`는 알람이 실제 발생한 시각이고, `CREATED_TIMESTAMP`와 `LAST_UPDATED_TIMESTAMP`는 DB에 요청 원장을 등록한 audit 시각이므로 서로 다를 수 있습니다.

알람 요청을 종료 처리할 때는 삭제하지 말고 다음과 같이 데이터 종료 audit을 남깁니다.

```sql
UPDATE TB_M26_ALARM_REQ
SET DATA_END_STATUS = 'Y',
    DATA_END_OBJECT_TYPE = 'M',
    DATA_END_OBJECT_ID = CAST(@model_process_id AS CHAR),
    DATA_END_PROGRAM_ID = 'MODEL_PROCESS',
    DATA_END_TIMESTAMP = CURRENT_TIMESTAMP,
    LAST_UPDATED_OBJECT_TYPE = 'M',
    LAST_UPDATED_OBJECT_ID = CAST(@model_process_id AS CHAR),
    LAST_UPDATED_PROGRAM_ID = 'MODEL_PROCESS',
    LAST_UPDATED_TIMESTAMP = CURRENT_TIMESTAMP
WHERE ALARM_REQ_ID = @alarm_req_id
  AND DATA_END_STATUS = 'N';
```

## 주의사항

- `TB_M26_ALARM_REQ`에는 전·후 녹화 초를 저장하지 않습니다. 녹화 시간은 알람 기준에서 읽어 `TB_M26_ALARM_LOG` 생성 시 snapshot됩니다.
- 알람 코드에 해당하는 활성 기준이 없으면 fan-out되지 않습니다.
- 수신자 설정이 없거나 수신자가 비활성 상태이면 알람 로그가 생성되지 않습니다.
- `ALARM_CODE`와 `ALARM_RULE_ID`가 서로 다른 기준을 가리키지 않도록 해야 합니다. 워커는 실제 처리 시 `ALARM_CODE`로 활성 기준을 다시 조회합니다.
- `ALARM_CONTEXT`에 `cameraId`가 없으면 알람 자체는 생성될 수 있지만 화면 확대 보기에서 자동 녹화 재생 대상을 찾을 수 없습니다.
- `ALARM_CONTEXT`에는 `modelProcessId`, `videoSourceId`, `cameraId`를 함께 넣어야 영상별 알람 이력 필터링과 녹화 대상 식별이 정확해집니다.
- 직접 INSERT 방식은 `/api/alarms/events`의 입력 검증을 우회하므로, 필수값·코드·중복·영상 문맥을 모델 프로세스에서 직접 보장해야 합니다.
- `ALARM_REQ_ID`는 AUTO_INCREMENT이므로 직접 입력하지 않습니다. INSERT 후 생성된 ID가 필요하면 같은 DB 세션에서 `LAST_INSERT_ID()`를 사용합니다.
- `DATA_END_STATUS = 'Y'`인 요청은 신규 처리 대상이 아니므로, 운영 중인 요청은 반드시 `N`으로 등록합니다.


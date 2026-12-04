# 알람 녹화 클립 계약

## 1. 알람 기준 관리 계약

기존 알람 기준 관리 계약을 확장한다.

### 응답/요청 필드 추가

```json
{
  "clipBeforeSeconds": 10,
  "clipAfterSeconds": 20
}
```

- `clipBeforeSeconds`: 알람 발생 전 녹화 시간(초)
- `clipAfterSeconds`: 알람 발생 후 녹화 시간(초)
- 두 값은 0 이상 10,800 이하의 정수다.
- `GENERAL` 알람은 두 값 모두 0이며 관리 화면에서 편집할 수 없다.
- 기존 레코드에서 값이 없으면 응답은 0으로 정규화하거나 frontend가 0으로 처리한다.

### 오류

유효하지 않은 값은 저장하지 않고 기존 API 오류 형식으로 반환한다.

```json
{
  "success": false,
  "error": "VALIDATION_ERROR",
  "message": "알람 전후 녹화 시간은 0 이상인 정수여야 합니다."
}
```

## 2. 알람 이력 계약

기존 `GET /api/alarms`, `GET /api/alarms/unacknowledged` 응답에 다음 필드를 추가한다.

```json
{
  "id": 1001,
  "type": "MODEL_WARNING",
  "timestamp": "2026-12-04T08:00:05Z",
  "clipBeforeSeconds": 10,
  "clipAfterSeconds": 20
}
```

`timestamp`를 중심으로 frontend가 다음 범위를 계산한다.

```text
requestedFrom = timestamp - clipBeforeSeconds
requestedTo   = timestamp + clipAfterSeconds
```

## 3. 카메라 이벤트 변환 계약

화면 확대 보기에서 사용하는 이벤트 타입은 알람 로그의 클립 값을 보존해야 한다.

```ts
type AlarmClipWindow = {
  beforeSeconds: number
  afterSeconds: number
  source: 'alarm-rule' | 'legacy-default'
}
```

기존 playback hint를 유지하는 경우 다음 의미로 확장한다.

```ts
type EventPlaybackHint = {
  from: string
  to: string
  seekAt: string
  clipWindow?: AlarmClipWindow
}
```

## 4. 모델 알람 요청 계약

`POST /api/alarms/events`의 요청 형식은 변경하지 않는다. 모델 서버는 가능한 경우 다음의 `occurredAt`을 전달한다.

```json
{
  "type": "MODEL_WARNING",
  "severity": "warning",
  "description": "모델 경고",
  "occurredAt": "2026-12-04T08:00:05Z",
  "sourceEventId": "model-42-event-1001",
  "metadata": {
    "cameraId": 1,
    "modelProcessId": 42
  }
}
```

클립 전후 초는 모델 서버가 보내지 않고 서버의 알람 기준에서 결정한다. 모델 알람은 `modelProcessId`와 함께 `metadata.cameraId`를 보내야 한다.

## 5. 재생 요청 변환 규칙

- 범위 계산은 `Asia/Seoul` 기준의 실제 날짜 연산으로 수행한다.
- 자정 전후로 날짜가 바뀌는 것을 허용한다.
- `end`는 종료 시각을 포함하며 별도 1초 보정을 하지 않는다.
- `to <= from`이면 녹화 요청을 실행하지 않고 기존 범위 오류를 표시한다.
- 로그의 클립 값이 누락되면 0초로 정규화하고 사용자가 직접 조정할 수 있는 기존 녹화 화면을 유지한다.
- 모델 알람에 `cameraId`가 없으면 자동 재생하지 않고 영상 식별자 누락 상태를 표시한다.

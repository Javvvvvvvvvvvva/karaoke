# 1월 17일 Small Room 예약 조회

이 API를 사용하여 1월 17일의 Small Room 예약을 조회할 수 있습니다.

## API 엔드포인트

```
GET /api/reservations/by-date?date=2026-01-17&roomType=small
```

## 사용 방법

### 브라우저에서:
```
https://your-vercel-url.vercel.app/api/reservations/by-date?date=2026-01-17&roomType=small
```

### 터미널에서:
```bash
curl "https://your-vercel-url.vercel.app/api/reservations/by-date?date=2026-01-17&roomType=small"
```

## 응답 형식

```json
{
  "date": "2026-01-17",
  "roomType": "small",
  "total": 3,
  "reservations": [
    {
      "id": "...",
      "name": "홍길동",
      "phone": "612-123-4567",
      "email": "email@example.com",
      "date": "2026-01-17",
      "start_time_chicago": "2026-01-17 14:30",
      "end_time_chicago": "2026-01-17 16:30",
      "status": "approved",
      "requested_room_type": "small",
      "assigned_room": {
        "id": "...",
        "name": "Small Room 1",
        "type": "small"
      },
      "guests": 6,
      "notes": "..."
    }
  ]
}
```

## 주의사항

- `date` 파라미터는 YYYY-MM-DD 형식이어야 합니다 (Chicago 시간 기준)
- `roomType` 파라미터는 선택 사항입니다 ('small' 또는 'large', 없으면 모든 타입)
- 시간은 Chicago 시간대(CST/CDT)로 표시됩니다


# 예약 확인 사이트 방 선택 기능 구현 가이드

예약 확인 사이트(관리자 대시보드)에서 예약 승인 시 특정 방을 선택할 수 있도록 구현하는 가이드입니다.

---

## 📋 개요

현재 상황:
- 고객 예약 시 방 타입만 선택됨 (small/large)
- 관리자가 승인 시 특정 방(Small Room 1, 2, 3 또는 Large Room 1)을 지정할 수 없음

구현 목표:
- 예약 승인 시 방 선택 드롭다운 표시
- 선택한 방으로 예약 할당
- 구글 캘린더에 선택한 방 정보 저장

---

## 🔌 API 엔드포인트

### 1. 사용 가능한 방 목록 조회

**GET** `/api/reservations/available-rooms?reservationId={reservationId}`

**요청:**
```typescript
const response = await fetch(
  `https://your-karaoke-site.vercel.app/api/reservations/available-rooms?reservationId=${reservationId}`
);
const data = await response.json();
```

**응답 예시:**
```json
{
  "reservation": {
    "id": "uuid",
    "start_time": "2025-11-12T09:00:00Z",
    "end_time": "2025-11-12T11:00:00Z",
    "roomType": "small"
  },
  "availableRooms": [
    {
      "id": "room-uuid-1",
      "name": "Small Room 1",
      "type": "small",
      "capacity": 8,
      "available": true
    },
    {
      "id": "room-uuid-2",
      "name": "Small Room 2",
      "type": "small",
      "capacity": 8,
      "available": true
    },
    {
      "id": "room-uuid-3",
      "name": "Small Room 3",
      "type": "small",
      "capacity": 8,
      "available": true
    }
  ],
  "busyTimeSlots": []
}
```

---

### 2. 예약 승인 (방 선택 포함)

**POST** `/api/reservations/approve`

**요청 본문:**
```json
{
  "reservationId": "reservation-uuid",
  "roomId": "room-uuid"  // 선택사항 - 특정 방 ID
}
```

**roomId 없이 승인 시:**
- 예약된 방 타입의 첫 번째 방으로 자동 할당
- 기존 동작과 동일

**roomId와 함께 승인 시:**
- 지정한 방으로 예약 할당
- 구글 캘린더 이벤트에 선택한 방 이름 저장

**응답 예시:**
```json
{
  "success": true,
  "reservation": {
    "id": "uuid",
    "status": "approved",
    "room_id": "selected-room-uuid",
    "calendar_event_id": "google-calendar-event-id",
    // ... 기타 예약 정보
  },
  "calendarEvent": {
    "id": "google-calendar-event-id",
    "summary": "Karaoke Reservation - 고객이름",
    // ...
  },
  "assignedRoom": {
    "id": "room-uuid",
    "name": "Small Room 1",
    "type": "small"
  }
}
```

---

## 💻 예약 확인 사이트 구현 예시

### 1. 예약 카드 컴포넌트에 방 선택 추가

```typescript
// components/ReservationCard.tsx 또는 유사한 컴포넌트

import { useState, useEffect } from 'react';

interface ReservationCardProps {
  reservation: Reservation;
  onApprove: (reservationId: string, roomId?: string) => void;
}

export default function ReservationCard({ reservation, onApprove }: ReservationCardProps) {
  const [availableRooms, setAvailableRooms] = useState<any[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<string>('');
  const [loadingRooms, setLoadingRooms] = useState(false);

  // 사용 가능한 방 목록 조회
  useEffect(() => {
    const fetchAvailableRooms = async () => {
      if (reservation.status !== 'pending') return;
      
      setLoadingRooms(true);
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'https://your-karaoke-site.vercel.app'}/api/reservations/available-rooms?reservationId=${reservation.id}`
        );
        const data = await response.json();
        
        if (data.availableRooms) {
          setAvailableRooms(data.availableRooms);
          // 첫 번째 방을 기본 선택
          if (data.availableRooms.length > 0) {
            setSelectedRoomId(data.availableRooms[0].id);
          }
        }
      } catch (error) {
        console.error('Error fetching available rooms:', error);
      } finally {
        setLoadingRooms(false);
      }
    };

    fetchAvailableRooms();
  }, [reservation.id, reservation.status]);

  const handleApprove = () => {
    if (selectedRoomId) {
      onApprove(reservation.id, selectedRoomId);
    } else {
      // roomId 없이도 승인 가능 (자동 할당)
      onApprove(reservation.id);
    }
  };

  return (
    <div className="reservation-card">
      {/* 예약 정보 표시 */}
      <div>
        <h3>{reservation.name}</h3>
        <p>Phone: {reservation.phone}</p>
        <p>Time: {format(reservation.start_time)} - {format(reservation.end_time)}</p>
        <p>Room Type: {reservation.room?.type === 'small' ? 'Small' : 'Large'}</p>
        {/* ... 기타 예약 정보 */}
      </div>

      {/* 방 선택 (대기 중인 예약만) */}
      {reservation.status === 'pending' && (
        <div className="room-selection">
          <label htmlFor="room-select">Assign Room:</label>
          {loadingRooms ? (
            <span>Loading rooms...</span>
          ) : (
            <select
              id="room-select"
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="room-select"
            >
              {availableRooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name} {room.available ? '' : '(Unavailable)'}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* 승인 버튼 */}
      {reservation.status === 'pending' && (
        <button onClick={handleApprove} disabled={loadingRooms}>
          Approve
        </button>
      )}
    </div>
  );
}
```

---

### 2. 승인 핸들러 수정

```typescript
// app/page.tsx 또는 관리자 대시보드 페이지

const handleApprove = async (reservationId: string, roomId?: string) => {
  try {
    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL || 'https://your-karaoke-site.vercel.app'}/api/reservations/approve`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reservationId,
          roomId, // 선택사항
        }),
      }
    );

    const data = await response.json();

    if (data.success) {
      console.log('Reservation approved!');
      console.log('Assigned room:', data.assignedRoom);
      
      // 예약 목록 새로고침
      fetchReservations();
      
      // 성공 알림
      alert(`Reservation approved! Room: ${data.assignedRoom?.name || 'Auto-assigned'}`);
    } else {
      alert(`Error: ${data.error}`);
    }
  } catch (error) {
    console.error('Error approving reservation:', error);
    alert('Failed to approve reservation');
  }
};
```

---

## 🔧 환경 변수

예약 확인 사이트의 `.env.local`에 다음을 추가:

```env
# 예약 사이트 API URL (현재 프로젝트의 Vercel URL)
NEXT_PUBLIC_API_URL=https://your-karaoke-site.vercel.app
```

또는 직접 하드코딩:

```typescript
const API_URL = 'https://your-karaoke-site.vercel.app';
```

---

## 📝 구현 체크리스트

- [ ] 예약 카드에 방 선택 드롭다운 추가
- [ ] `GET /api/reservations/available-rooms` API 호출
- [ ] 사용 가능한 방 목록 표시
- [ ] 방 선택 상태 관리
- [ ] `POST /api/reservations/approve`에 `roomId` 포함
- [ ] 승인 후 할당된 방 정보 표시
- [ ] 에러 처리 및 로딩 상태

---

## 🎨 UI 예시

```
┌─────────────────────────────────────┐
│ 예약자: holy                        │
│ 전화번호: 7152226634                │
│ 시간: 2025-11-12 09:00 ~ 11:00      │
│ 방 타입: Small                      │
│                                     │
│ 방 할당: [Small Room 1 ▼]          │
│   - Small Room 1                    │
│   - Small Room 2                    │
│   - Small Room 3                    │
│                                     │
│ [Approve] [Reject]                  │
└─────────────────────────────────────┘
```

---

## ⚠️ 주의사항

1. **API URL**: 예약 확인 사이트에서 예약 사이트의 API를 호출하므로 올바른 URL 설정 필요
2. **CORS**: 필요 시 예약 사이트에서 CORS 설정 확인
3. **에러 처리**: 방 목록 조회 실패 시에도 승인 가능하도록 처리 (roomId 없이 승인)
4. **방 타입 검증**: API에서 이미 방 타입이 일치하는지 확인하지만, UI에서도 필터링 가능

---

## 🔗 참고

- API 엔드포인트: `src/app/api/reservations/approve/route.ts`
- 사용 가능한 방 조회: `src/app/api/reservations/available-rooms/route.ts`
- 데이터베이스 방 정보: `supabase/migrations/001_initial_schema.sql` (89-93줄)

---

위 가이드를 따라 구현하면 예약 승인 시 특정 방을 선택할 수 있습니다!


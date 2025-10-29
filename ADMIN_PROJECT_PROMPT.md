# 관리자 예약 확인 사이트 프로젝트 프롬프트

다음 프롬프트를 복사해서 새 프로젝트에서 사용하세요:

---

## 프로젝트 요구사항

새로운 Next.js 관리자 예약 확인 사이트를 만들어주세요. 이 사이트는 기존 예약 사이트(고객용)에서 신청된 예약들을 관리하는 **별도의 독립 프로젝트**입니다.

## 🎯 주요 기능

1. **예약 목록 조회**: Supabase에서 모든 예약 조회 (특히 `status: 'pending'` 예약 필터링)
2. **예약 상세 정보**: 예약자 정보, 날짜/시간, 방 종류, 인원 수 등 표시
3. **예약 승인**: 승인 버튼 클릭 시:
   - 예약 상태를 `pending` → `approved`로 변경
   - 구글 캘린더에 자동으로 이벤트 생성
   - 구글 캘린더 이벤트 ID를 예약 레코드에 저장
4. **예약 거절**: 예약 상태를 `cancelled`로 변경
5. **예약 필터링**: 상태별(pending, approved, cancelled), 날짜별 필터링
6. **실시간 업데이트**: 새 예약이 들어오면 자동으로 목록 업데이트 (선택사항)

## 🛠 기술 스택

- **Framework**: Next.js 16.0.0 (App Router)
- **Language**: TypeScript
- **Styling**: TailwindCSS 4
- **Database**: Supabase (기존 예약 사이트와 동일한 데이터베이스 사용)
- **API**: Google Calendar API (예약 승인 시 자동 등록)

## 📊 데이터베이스 스키마

### Reservations 테이블
```sql
CREATE TABLE reservations (
  id UUID PRIMARY KEY,
  room_id UUID NOT NULL REFERENCES rooms(id),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  dob DATE NOT NULL,
  notes TEXT,
  start_time TIMESTAMP WITH TIME ZONE NOT NULL,
  end_time TIMESTAMP WITH TIME ZONE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')), -- ⚠️ 아래 SQL로 'approved' 추가 필요
  source TEXT NOT NULL DEFAULT 'web',
  guests INTEGER NOT NULL,
  calendar_event_id TEXT,  -- 구글 캘린더 이벤트 ID (승인 시 저장)
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

### Rooms 테이블 (참조용)
```sql
CREATE TABLE rooms (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('small', 'large')),
  capacity INTEGER NOT NULL
);
```

## 🔧 환경 변수 (.env.local)

```env
# Supabase Configuration (기존 예약 사이트와 동일)
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url_here
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key_here

# Google Calendar API (예약 승인 시 자동 등록용)
GOOGLE_CLIENT_ID=your_google_client_id_here
GOOGLE_CLIENT_SECRET=your_google_client_secret_here
GOOGLE_REFRESH_TOKEN=your_google_refresh_token_here
GOOGLE_CALENDAR_ID=primary
```

## 📋 Supabase 클라이언트 설정

### src/lib/supabase.ts
```typescript
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

export const supabase = supabaseUrl && supabaseAnonKey 
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

// Server-side client with service role key for admin operations
export const getSupabaseAdmin = () => {
  if (typeof window !== 'undefined') {
    throw new Error('supabaseAdmin can only be used on the server side')
  }
  
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing required Supabase environment variables')
  }
  
  return createClient(
    supabaseUrl,
    serviceRoleKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  )
}
```

## 🔑 Google Calendar API 설정

### src/lib/googleCalendar.ts
```typescript
import { google } from 'googleapis';

export function getGoogleCalendarClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
  const calendarId = process.env.GOOGLE_CALENDAR_ID || 'primary';

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error('Missing Google Calendar credentials');
  }

  const oauth2Client = new google.auth.OAuth2(
    clientId,
    clientSecret,
    'urn:ietf:wg:oauth:2.0:oob'
  );

  oauth2Client.setCredentials({
    refresh_token: refreshToken,
  });

  const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

  return { calendar, calendarId };
}

// 구글 캘린더에 이벤트 생성
export async function createCalendarEvent(
  summary: string,
  description: string,
  startDateTime: string,
  endDateTime: string,
  attendeeEmail?: string
) {
  try {
    const { calendar, calendarId } = getGoogleCalendarClient();

    const event = {
      summary,
      description,
      start: {
        dateTime: startDateTime,
        timeZone: 'America/Chicago', // 미네소타 시간대
      },
      end: {
        dateTime: endDateTime,
        timeZone: 'America/Chicago',
      },
      ...(attendeeEmail && {
        attendees: [{ email: attendeeEmail }],
      }),
    };

    const response = await calendar.events.insert({
      calendarId,
      requestBody: event,
    });

    return response.data;
  } catch (error) {
    console.error('Error creating calendar event:', error);
    throw error;
  }
}
```

## 📡 예약 승인 API 엔드포인트

### src/app/api/reservations/approve/route.ts
```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { createCalendarEvent } from '@/lib/googleCalendar';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { reservationId } = body;

    if (!reservationId) {
      return NextResponse.json(
        { error: 'Reservation ID is required' },
        { status: 400 }
      );
    }

    const supabaseAdmin = getSupabaseAdmin();

    // 예약 정보 조회 (rooms 정보 포함)
    const { data: reservation, error: fetchError } = await supabaseAdmin
      .from('reservations')
      .select('*, rooms(*)')
      .eq('id', reservationId)
      .single();

    if (fetchError || !reservation) {
      return NextResponse.json(
        { error: 'Reservation not found' },
        { status: 404 }
      );
    }

    // 이미 승인된 예약인지 확인
    if (reservation.status === 'approved') {
      return NextResponse.json(
        { error: 'Reservation is already approved' },
        { status: 400 }
      );
    }

    // 구글 캘린더에 이벤트 생성
    try {
      const eventSummary = `Karaoke Reservation - ${reservation.name}`;
      const eventDescription = `
Room: ${(reservation.rooms as any)?.name || 'Unknown'}
Guests: ${reservation.guests}
Phone: ${reservation.phone}
${reservation.email ? `Email: ${reservation.email}` : ''}
${reservation.notes ? `Notes: ${reservation.notes}` : ''}
      `.trim();

      const calendarEvent = await createCalendarEvent(
        eventSummary,
        eventDescription,
        reservation.start_time,
        reservation.end_time,
        reservation.email || undefined
      );

      // 예약 상태 업데이트 및 구글 캘린더 이벤트 ID 저장
      const { error: updateError } = await supabaseAdmin
        .from('reservations')
        .update({
          status: 'approved',
          calendar_event_id: calendarEvent.id,
        })
        .eq('id', reservationId);

      if (updateError) {
        throw updateError;
      }

      return NextResponse.json({
        success: true,
        reservation: {
          ...reservation,
          status: 'approved',
          calendar_event_id: calendarEvent.id,
        },
        calendarEvent,
      });
    } catch (calendarError: any) {
      console.error('Error creating calendar event:', calendarError);
      
      // 캘린더 생성 실패해도 예약은 승인 처리
      if (calendarError.message?.includes('Missing Google Calendar credentials')) {
        const { error: updateError } = await supabaseAdmin
          .from('reservations')
          .update({ status: 'approved' })
          .eq('id', reservationId);

        if (updateError) {
          throw updateError;
        }

        return NextResponse.json({
          success: true,
          reservation: {
            ...reservation,
            status: 'approved',
          },
          warning: 'Reservation approved but Google Calendar event not created',
        });
      }

      throw calendarError;
    }
  } catch (error: any) {
    console.error('Error approving reservation:', error);
    return NextResponse.json(
      { error: 'Failed to approve reservation', details: error.message },
      { status: 500 }
    );
  }
}
```

## 🎨 UI/UX 요구사항

1. **대시보드 레이아웃**:
   - 상단: 필터 (상태별, 날짜별)
   - 중앙: 예약 목록 테이블/카드
   - 각 예약 카드/행에: 승인 버튼, 거절 버튼, 상세 정보 보기

2. **예약 카드/테이블에 표시할 정보**:
   - 예약자 이름
   - 전화번호
   - 이메일 (있는 경우)
   - 예약 날짜 및 시간
   - 방 종류 (Small/Large)
   - 인원 수
   - 상태 배지 (Pending/Approved/Cancelled)
   - 예약 신청 시간

3. **디자인**:
   - 깔끔하고 전문적인 관리자 인터페이스
   - 상태별 색상 구분 (Pending: 노란색, Approved: 초록색, Cancelled: 회색)
   - 반응형 디자인 (모바일, 태블릿, 데스크톱)

4. **상호작용**:
   - 승인 버튼 클릭 시 확인 모달/다이얼로그
   - 승인 성공 시 토스트 알림 또는 메시지
   - 로딩 상태 표시

## 📦 필수 패키지

```json
{
  "dependencies": {
    "@supabase/supabase-js": "^2.76.1",
    "date-fns": "^4.1.0",
    "googleapis": "^164.1.0",
    "next": "16.0.0",
    "react": "19.2.0",
    "react-dom": "19.2.0"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4",
    "@types/node": "^20",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "eslint": "^9",
    "eslint-config-next": "16.0.0",
    "tailwindcss": "^4",
    "typescript": "^5"
  }
}
```

## 🔄 작동 흐름

1. 관리자가 대시보드 접속
2. Supabase에서 `reservations` 테이블 조회 (`status = 'pending'` 필터링)
3. 예약 목록 표시
4. 관리자가 "승인" 버튼 클릭
5. `/api/reservations/approve` API 호출 (POST 요청, `reservationId` 전달)
6. API에서:
   - 예약 정보 조회
   - 구글 캘린더에 이벤트 생성
   - 예약 상태를 `approved`로 업데이트
   - `calendar_event_id` 저장
7. 성공 응답 반환
8. 프론트엔드에서 목록 새로고침 또는 상태 업데이트

## ⚠️ 중요 사항

1. **보안**: 
   - 관리자 전용 사이트이므로 기본적인 보안 조치 필요 (간단한 비밀번호 또는 IP 제한 등, 선택사항)
   - Supabase RLS (Row Level Security) 정책 확인

2. **환경 변수**:
   - 기존 예약 사이트와 동일한 Supabase 프로젝트 사용
   - 동일한 Google Calendar API 인증 정보 사용

3. **데이터베이스 - 필수 SQL 마이그레이션**:
   ⚠️ **프로젝트 시작 전 Supabase에서 반드시 실행해야 합니다!**
   
   기존 마이그레이션 파일에는 다음 컬럼들이 없을 수 있으므로, 다음 SQL을 Supabase SQL Editor에서 실행해주세요:
   
   ```sql
   -- 1. guests 컬럼 확인 (이미 존재하므로 스킵)
   -- ALTER TABLE reservations ADD COLUMN IF NOT EXISTS guests INTEGER;
   
   -- 2. calendar_event_id 컬럼 추가 (구글 캘린더 이벤트 ID) ⚠️ 필수!
   ALTER TABLE reservations 
   ADD COLUMN IF NOT EXISTS calendar_event_id TEXT;
   
   -- 3. status CHECK 제약조건 업데이트 ⚠️ 필수!
   -- 현재 스키마는 ('pending', 'confirmed', 'cancelled')만 허용
   -- 하지만 approve API 코드는 'approved'를 사용하므로 제약조건 업데이트 필요
   
   -- 먼저 기존 제약조건 확인 및 삭제
   ALTER TABLE reservations 
   DROP CONSTRAINT IF EXISTS reservations_status_check;
   
   -- 새로운 제약조건 추가 ('approved' 포함)
   ALTER TABLE reservations 
   ADD CONSTRAINT reservations_status_check 
   CHECK (status IN ('pending', 'approved', 'cancelled'));
   
   -- 만약 기존에 'confirmed' 상태의 예약이 있다면 (선택사항)
   -- UPDATE reservations SET status = 'approved' WHERE status = 'confirmed';
   ```
   
   **확인 방법**: 
   - Supabase 대시보드 → Table Editor → reservations 테이블
   - `guests` 컬럼 존재 확인 ✅ (이미 있음)
   - `calendar_event_id` 컬럼 추가 확인 ⚠️
   - status CHECK 제약조건이 `('pending', 'approved', 'cancelled')`인지 확인 ⚠️
   
   **중요**: 현재 스키마는 `('pending', 'confirmed', 'cancelled')`만 허용하지만, 
   approve API 코드는 `'approved'`를 사용하므로 **반드시** 위 SQL을 실행해야 합니다!

4. **시간대**:
   - Google Calendar 이벤트 생성 시 `America/Chicago` 시간대 사용
   - 예약 시간 표시 시 적절한 시간대 변환 필요

## 🚀 시작하기

1. `npx create-next-app@latest` 로 새 프로젝트 생성
2. 위의 환경 변수 설정
3. Supabase 클라이언트 및 Google Calendar 클라이언트 설정
4. 예약 승인 API 엔드포인트 구현
5. 관리자 대시보드 UI 구현
6. 테스트 및 배포

---

이 프롬프트를 사용하여 완전한 관리자 예약 확인 사이트를 만들어주세요!


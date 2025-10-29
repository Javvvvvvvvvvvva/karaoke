# 🔧 예약 사이트 수정 필요 사항

현재 상태 확인 결과, 다음 수정 작업이 필요합니다.

---

## 1️⃣ Supabase 데이터베이스 수정 (필수)

Supabase 대시보드 → SQL Editor에서 다음 SQL을 실행하세요:

```sql
-- 1. calendar_event_id 컬럼 추가
ALTER TABLE reservations 
ADD COLUMN IF NOT EXISTS calendar_event_id TEXT;

-- 2. status CHECK 제약조건 업데이트 (approved 추가)
-- 현재: ('pending', 'confirmed', 'cancelled')
-- 변경: ('pending', 'approved', 'cancelled')
ALTER TABLE reservations 
DROP CONSTRAINT IF EXISTS reservations_status_check;

ALTER TABLE reservations 
ADD CONSTRAINT reservations_status_check 
CHECK (status IN ('pending', 'approved', 'cancelled'));
```

**실행 후 확인**:
- Supabase → Table Editor → reservations 테이블
- `calendar_event_id` 컬럼이 추가되었는지 확인
- Constraints 탭에서 status CHECK 제약조건이 `('pending', 'approved', 'cancelled')`인지 확인

---

## 2️⃣ TypeScript 타입 정의 수정 (필수)

**파일**: `src/types/database.ts`

**현재 코드**:
```typescript
export interface Reservation {
  // ... 다른 필드들
  status: 'pending' | 'confirmed' | 'cancelled'  // ❌ 'confirmed'를 사용
  // ...
}
```

**수정 후**:
```typescript
export interface Reservation {
  // ... 다른 필드들
  status: 'pending' | 'approved' | 'cancelled'  // ✅ 'approved'로 변경
  // ...
}
```

**변경 위치**: 19번째 줄

---

## 📋 수정 순서

1. ✅ **먼저 Supabase SQL 실행** (위의 SQL 스크립트)
2. ✅ **그 다음 TypeScript 타입 수정** (`src/types/database.ts`)

---

## ⚠️ 주의사항

- `calendar_event_id` 컬럼이 없으면 approve API에서 저장하려고 할 때 에러가 발생할 수 있습니다.
- status 제약조건이 업데이트되지 않으면 `'approved'` 값을 저장할 때 CHECK 제약조건 위반 에러가 발생합니다.
- TypeScript 타입이 맞지 않으면 타입 에러가 발생할 수 있습니다.

---

## ✅ 완료 후 확인

1. Supabase에서 `calendar_event_id` 컬럼 존재 확인
2. Supabase에서 status CHECK 제약조건이 `('pending', 'approved', 'cancelled')`인지 확인
3. `src/types/database.ts`에서 `status` 타입이 `'pending' | 'approved' | 'cancelled'`인지 확인
4. 테스트: 예약 승인 API 호출이 정상 작동하는지 확인

---

위 작업을 완료하면 새 관리자 프로젝트를 시작할 준비가 완료됩니다!


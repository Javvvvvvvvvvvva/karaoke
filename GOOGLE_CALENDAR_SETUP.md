# Google Calendar 연동 설정 가이드

이 가이드는 구글 캘린더와 예약 시스템을 연동하는 방법을 설명합니다.

## 🎯 기능

1. **실시간 예약 가능 시간 체크**: 구글 캘린더에 이미 예약된 시간은 선택 불가
2. **자동 캘린더 등록**: 예약 승인 시 구글 캘린더에 자동으로 이벤트 생성

## 📋 필요 사항

1. Google Cloud Console 프로젝트
2. Google Calendar API 활성화
3. OAuth 2.0 인증 정보

## 🔧 설정 단계

### 1. Google Cloud Console 설정

1. [Google Cloud Console](https://console.cloud.google.com/)에 접속
2. 새 프로젝트 생성 또는 기존 프로젝트 선택
3. **API 및 서비스 > 라이브러리**에서 "Google Calendar API" 검색 후 활성화

### 2. OAuth 2.0 인증 정보 생성

1. **API 및 서비스 > 사용자 인증 정보**로 이동
2. **+ 사용자 인증 정보 만들기 > OAuth 클라이언트 ID** 선택
3. **애플리케이션 유형**: "웹 애플리케이션" 선택
4. **승인된 리디렉션 URI**: `http://localhost:3000` (로컬 개발용), 프로덕션 도메인 추가
5. 클라이언트 ID와 클라이언트 보안 비밀번호 복사

### 3. Refresh Token 생성

1. OAuth 2.0 Playground 사용:
   - [OAuth 2.0 Playground](https://developers.google.com/oauthplayground/) 접속
   - 우측 상단 **설정 아이콘** 클릭
   - **Use your own OAuth credentials** 체크
   - 생성한 Client ID와 Client Secret 입력
   - 왼쪽에서 **Google Calendar API v3** 선택
   - 필요한 범위 선택:
     - `https://www.googleapis.com/auth/calendar` (이벤트 읽기/쓰기)
   - **Authorize APIs** 클릭
   - Google 계정 로그인 및 권한 승인
   - **Exchange authorization code for tokens** 클릭
   - 생성된 **Refresh Token** 복사

### 4. Calendar ID 확인

- 기본 캘린더 사용: `primary`
- 특정 캘린더 사용: [Google Calendar](https://calendar.google.com/)에서 캘린더 설정 > 통합 > 캘린더 ID 확인

### 5. 환경 변수 설정

`.env.local` 파일에 다음 변수 추가:

```env
# Google Calendar API
GOOGLE_CLIENT_ID=your_client_id_here
GOOGLE_CLIENT_SECRET=your_client_secret_here
GOOGLE_REFRESH_TOKEN=your_refresh_token_here
GOOGLE_CALENDAR_ID=primary
```

**Vercel 배포 시:**
Vercel 대시보드에서 환경 변수로도 추가해야 합니다:
- **Settings > Environment Variables**
- 위의 모든 변수를 Production, Preview, Development 환경에 추가

## 🚀 작동 방식

### 예약 가능 시간 체크

1. 사용자가 예약 폼에서 날짜 선택
2. `/api/calendar/available-times?date=YYYY-MM-DD` API 호출
3. 구글 캘린더에서 해당 날짜의 예약 조회
4. 예약된 시간대는 드롭다운에서 비활성화 표시

### 예약 승인 및 자동 등록

1. 관리자가 예약 승인
2. `/api/reservations/approve` API 호출
3. 구글 캘린더에 이벤트 자동 생성
4. 예약 상태가 `approved`로 업데이트되고 `calendar_event_id` 저장

## 🧪 테스트

1. 로컬 서버 실행: `npm run dev`
2. 예약 페이지에서 날짜 선택
3. 구글 캘린더에 이미 있는 예약 시간이 비활성화되는지 확인
4. 새 예약 생성 후 승인 API 호출하여 캘린더 등록 확인

## ⚠️ 주의사항

- 환경 변수가 설정되지 않은 경우:
  - 예약 가능 시간 필터링은 작동하지 않음 (모든 시간 선택 가능)
  - 예약 승인 시 구글 캘린더 이벤트는 생성되지 않지만 예약은 승인됨

- Rate Limiting:
  - Google Calendar API는 일일 요청 제한이 있습니다
  - 과도한 API 호출을 피하기 위해 필요시 캐싱 추가 고려

## 📚 참고 자료

- [Google Calendar API 문서](https://developers.google.com/calendar/api/guides/overview)
- [OAuth 2.0 설정 가이드](https://developers.google.com/identity/protocols/oauth2)
- [googleapis 라이브러리](https://github.com/googleapis/google-api-nodejs-client)


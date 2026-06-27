# Karaoke Site — Design Files Map

디자인 관련 파일·요소를 한곳에 정리한 문서입니다.

---

## 1. 설정·전역 (기반)

| 파일 | 디자인 요소 |
|------|-------------|
| `tailwind.config.ts` | `background` / `foreground` 색, `serif`·`sans` 폰트, `glow` keyframes |
| `postcss.config.mjs` | Tailwind v4 PostCSS 연결 |
| `src/app/globals.css` | CSS 변수, body 폰트(Georgia), 스크롤바, **공통 클래스** (아래) |
| `src/app/layout.tsx` | Geist Sans/Mono 폰트, `min-h-screen bg-black`, **Toaster** (다크/노란 테두리) |

### `globals.css` 커스텀 클래스

| 클래스 | 용도 |
|--------|------|
| `.btn-outline` | 흰 테두리 버튼 + hover glow |
| `.form-input` | 반투명 입력창 |
| `.card` | 반투명 카드 + blur |
| `.text-glow` | 제목 글로우 |
| `.animate-fadeIn` | 챗봇 등 페이드인 |
| `.animate-pulse-slow` | 데스크톱 노란 펄스 (lg+) |

### 디자인 토큰 (반복 사용)

| 항목 | 값 |
|------|-----|
| 배경 | `bg-gradient-to-br from-gray-900 via-black to-gray-800` |
| 포인트 색 | `yellow-400` ~ `yellow-600` |
| 텍스트 | `text-white`, `text-white/50` (placeholder) |
| 폰트 | `font-serif` (제목), `font-mono` (전화번호) |
| 테두리 | `border-white/20`, `border-yellow-500/50` |

---

## 2. 페이지 UI

### `src/app/page.tsx` — 메인 홈

| 영역 | 스타일 |
|------|--------|
| 전체 | 그라데이션 배경 + 흰 글자 |
| 네비 | `border-white/20`, `backdrop-blur`, KOREA RESTAURANT / KARAOKE |
| 히어로 | `.text-glow`, 큰 serif 제목 |
| CTA 버튼 | 노란 그라데이션 + 큰 shadow + `hover:scale-110` |
| 기능 카드 3개 | `.card` + hover scale/shadow |
| Small/Large 선택 카드 | `.card` + `text-yellow-500` |
| 푸터 연락처 | `text-yellow-500 font-mono` |

### `src/app/reserve/page.tsx` — 예약 페이지

| 영역 | 스타일 |
|------|--------|
| 전체 | 홈과 동일 그라데이션 |
| 성공 화면 | 중앙 카드, Zelle QR (`/zelle-qr.png`) |
| 성공 버튼 | 노란 그라데이션 |
| 하단 | 전화번호 `text-yellow-500` |
| 본문 | `ReservationForm` 임베드 |

### `src/app/admin/notices/page.tsx` — 관리자

| 영역 | 스타일 |
|------|--------|
| 로그인 | 노란 아이콘 박스, `border-yellow-500/30` 카드 |
| 대시보드 | 헤더 `text-yellow-400`, 탭/카드 |
| 공지 카드 | DnD + `GripVertical` (lucide), hover `border-yellow-500/30` |
| 로딩 | 노란 `animate-spin` 링 |
| 아이콘 | lucide-react (`Lock`, `Bell`, `Calendar` 등) |

---

## 3. 컴포넌트 UI

### `src/components/ReservationForm.tsx` (가장 큼)

| 영역 | 스타일 |
|------|--------|
| 스텝 UI | 단계별 폼 레이아웃 |
| 달력 | `date-fns` + Tailwind 그리드 |
| 시간 슬롯 | busy/available 버튼 스타일 |
| 방 선택 | small / large 카드 |
| 입력 필드 | `.form-input` 또는 Tailwind input |
| 결제 | Venmo / Zelle 선택 UI |
| Zelle | `next/image` → `/zelle-qr.png` |
| 버튼 | 노란 CTA, disabled 상태 |
| 에러/검증 | 빨간/회색 텍스트 |

### `src/components/Chatbot.tsx`

| 영역 | 스타일 |
|------|--------|
| 플로팅 버튼 | 고정 위치, 노란/다크 |
| 채팅 창 | `.animate-fadeIn`, 다크 패널 |
| 메시지 버블 | 사용자/봇 구분 색 |

### `src/components/AnnouncementPopup.tsx`

| 영역 | 스타일 |
|------|--------|
| 오버레이 | 반투명 배경 |
| 모달 | `border-yellow-500/50`, 그라데이션 배경 |
| 제목 | `text-yellow-400 font-serif` |
| 닫기 | lucide `X` |
| 확인 버튼 | `bg-yellow-500` |

---

## 4. 이메일 (웹 UI 아님, 디자인 템플릿)

| 파일 | 디자인 요소 |
|------|-------------|
| `src/lib/email.ts` | 인라인 HTML/CSS — 노란 헤더 `#EAB308`, 카드형 info-row, 버튼 (관리자 대시보드 링크) |

---

## 5. 정적 자산 (`public/`)

| 파일 | 용도 |
|------|------|
| `public/zelle-qr.png` | 예약 성공 / Zelle 결제 QR (코드에서 참조) |
| `public/file.svg`, `window.svg`, `vercel.svg` | Next 기본 (현재 메인 UI에서 거의 미사용) |

---

## 6. 디자인과 무관한 파일 (참고)

| 파일 | 역할 |
|------|------|
| `src/app/api/**` | API만, UI 없음 |
| `src/lib/supabase.ts`, `auth.ts`, `googleCalendar.ts` | 로직만 |
| `supabase/migrations/**` | DB 스키마 |

---

## 7. 수정할 때 가이드

| 바꾸고 싶은 것 | 먼저 볼 파일 |
|----------------|-------------|
| 사이트 전체 색/폰트/버튼 규칙 | `globals.css` → `tailwind.config.ts` → `layout.tsx` |
| 메인 랜딩 | `page.tsx` |
| 예약 폼·달력·시간 | `ReservationForm.tsx` |
| 예약 페이지 레이아웃·성공 화면 | `reserve/page.tsx` |
| 팝업 공지 | `AnnouncementPopup.tsx` |
| 챗봇 | `Chatbot.tsx` |
| 관리자 화면 | `admin/notices/page.tsx` |
| 메일 디자인 | `email.ts` |

---

## 8. 파일 트리 (디자인 관련만)

```
karaoke/
├── tailwind.config.ts
├── postcss.config.mjs
├── DESIGN_FILES.md          ← 이 문서
├── public/
│   ├── zelle-qr.png
│   ├── file.svg
│   ├── window.svg
│   └── vercel.svg
└── src/
    ├── app/
    │   ├── globals.css
    │   ├── layout.tsx
    │   ├── page.tsx
    │   ├── reserve/page.tsx
    │   └── admin/notices/page.tsx
    ├── components/
    │   ├── ReservationForm.tsx
    │   ├── Chatbot.tsx
    │   └── AnnouncementPopup.tsx
    └── lib/
        └── email.ts
```

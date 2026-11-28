# 은혜의 하핑 비서실

은혜님의 앱 네 개를 한 화면에서 여는 단독 PWA 허브입니다.

- 주소: https://laima0213-web.github.io/haping-office/
- 구성: 📍 오피스 맵 · 📋 오늘 요약 · 🗓️ 정기 루틴 · 📝 메모
- 바로 가기: 윤봄패밀리의 하루 · 우리집 가계부 · 학원 스케줄 · 은혜네 냉장고

## 데이터 규칙

- 오늘 요약은 가족 앱 Firebase RTDB를 **읽기만** 합니다 (`homes/6013b071e038aa90/state`, `/academy/yunbom_schedule_v1`, `/fridge/eunhye_fridge_v1`).
- 기존 경로에는 절대 쓰지 않고, 메모만 `homes/6013b071e038aa90/office_memo` 잎 경로에 저장합니다.
- 가족 암호는 코드에 넣지 않습니다. 같은 도메인에서 가족 앱에 로그인되어 있으면 그 세션을 그대로 쓰고, 없으면 화면에서 한 번만 입력합니다.
- 가계부는 부부 전용 계정으로 잠겨 있어 요약하지 않고 앱으로 바로 연결합니다.

## 파일

- `index.html` · `styles.css` · `app.js` — 화면
- `office-map.jpg` — 3D 클레이 비서실 배경
- `icon-192.png` · `icon-512.png` · `icon-maskable-512.png` · `icon-180.png` — 앱 아이콘
- `manifest.json` · `sw.js` — 단독 설치(PWA)

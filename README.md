# 헨버스 카드배틀 (HentaiVerse Card Battle)

HentaiVerse 전투 화면을 타로카드 카드게임 화면으로 바꿔 보여 주는 유저스크립트입니다.
[핸버스 횡스크롤](https://github.com/Veylithra/hentaiverse-side-scroll)의 엔진(페이지 읽기, 버튼 연결, JPX 연동, 효과음·배경음악, 캐릭터 그림)을 그대로 쓰고 화면만 새로 만들었습니다.

## 설치
Tampermonkey / Violentmonkey에서 아래 주소를 엽니다.

https://raw.githubusercontent.com/Veylithra/hentaiverse-card-battle/main/dist/HentaiVerse-Card-Battle.user.js

## 화면
- 위 왼쪽: 프로필(HP/MP/SP), 버프, 행동 로그, 퀵바
- 위 가운데: 라운드 · 스태미나 · 랜덤 인카운터
- 가운데: 몬스터 카드(한 줄 5장). 누르면 대상 지정, 쓰러진 카드는 회색으로 기울어짐
- 아래: 내 카드와 스탯, 덱(남은 라운드) · 버림(처치 수), 행동 버튼과 JPX 버튼
- PC(1600×900 기준), 휴대폰 세로·가로 화면을 따로 맞춥니다.

## 횡스크롤과 같이 쓰기
설정 저장 칸과 화면 이름이 따로라 둘 다 깔아도 됩니다. 횡스크롤 창이 열려 있으면 카드배틀은 자동으로 열리지 않고 🃏 카드배틀 버튼으로만 열립니다.

## 빌드
```
node tools/build.cjs
```
`src/` 와 `assets/` 를 묶어 `dist/HentaiVerse-Card-Battle.user.js` 한 파일을 만듭니다.
캐릭터 그림 묶음은 횡스크롤 저장소에 올라간 것을 받아 씁니다.

## 바뀐 점
- 0.2.0: 타격감 보강. ChatGPT로 만든 이펙트 12종(베기·X베기·스파크·치명타 폭발·불·얼음·번개·바람·성광·암흑·회복·카드 파편), 히트스톱, 화면 흔들림, 카드 넉백, 파편 튀김, 치명타 플래시와 CRITICAL 표시, 처치 시 카드 깨짐, 피격 시 몬스터 카드 돌진과 붉은 테두리, 큰 콤보 숫자, 스킬 시전 마법진.
- 0.1.0: 첫 공개. 타로카드 레이아웃, 횡스크롤 엔진 연결.

# 헨버스 카드배틀 (HentaiVerse Card Battle)

HentaiVerse 전투 화면을 타로카드 카드게임 화면으로 바꿔 보여 주는 유저스크립트입니다.
[핸버스 횡스크롤](https://github.com/Veylithra/hentaiverse-side-scroll)의 엔진(페이지 읽기, 버튼 연결, JPX 연동, 효과음·배경음악)에서 출발했으며 그림과 다운로드 저장소를 독립적으로 관리합니다.

![전투 화면](docs/battle.gif)

[현재 전투 화면](docs/battle.jpg) · [전투 연출](docs/battle-action.jpg) · [화면 비교 이미지](docs/overview.jpg) · [전투 영상 MP4](docs/battle.mp4)

## Development story / 제작 과정

These four snapshots trace the visual evolution behind the HentaiVerse battle projects: from the original text-focused page to custom character art, clearer combat information and a more polished battle scene. They are historical milestones; the live preview above shows the current TCG presentation.

| 00 · Starting point | 01 · First visual pass |
|---|---|
| The original battle page, with its native controls and combat log. | The early layout begins adding custom art and a dedicated combat stage. |
| ![Stage 00](docs/evolution/00.gif) | ![Stage 01](docs/evolution/01.gif) |

| 02 · Cards and character presentation | 03 · Refining the battle view |
|---|---|
| Character and monster art gain a clearer place alongside battle information. | Framing, readability and combat presentation continue to improve. |
| ![Stage 02](docs/evolution/02.gif) | ![Stage 03](docs/evolution/03.gif) |

The companion Side Scroll project takes the same HentaiVerse data into a moving battlefield; this project turns it into a card-battle view. Both are visual layers over the real game.
## 설치
Tampermonkey / Violentmonkey에서 쓰는 언어 하나만 설치합니다.

- 한국어: [HentaiVerse Card Battle](https://raw.githubusercontent.com/Veylithra/hentaiverse-card-battle/main/dist/HentaiVerse-Card-Battle.user.js)
- English: [HentaiVerse Card Battle (English)](https://raw.githubusercontent.com/Veylithra/hentaiverse-card-battle/main/dist/HentaiVerse-Card-Battle.en.user.js)
- 日本語: [HentaiVerse Card Battle (日本語)](https://raw.githubusercontent.com/Veylithra/hentaiverse-card-battle/main/dist/HentaiVerse-Card-Battle.ja.user.js)
- 简体中文: [HentaiVerse Card Battle (简体中文)](https://raw.githubusercontent.com/Veylithra/hentaiverse-card-battle/main/dist/HentaiVerse-Card-Battle.zh-CN.user.js)
- 繁體中文: [HentaiVerse Card Battle (繁體中文)](https://raw.githubusercontent.com/Veylithra/hentaiverse-card-battle/main/dist/HentaiVerse-Card-Battle.zh-TW.user.js)

## 화면
- 위 왼쪽: 프로필(HP/MP/SP), 버프, 행동 로그, 퀵바
- 위 가운데: 라운드 · 스태미나 · 랜덤 인카운터
- 가운데: 몬스터 카드(한 줄 5장). 누르면 대상 지정, 쓰러진 카드는 회색으로 기울어짐
- 아래: 내 카드와 스탯, 덱(남은 라운드) · 버림(처치 수), 행동 버튼과 JPX 버튼
- PC(1600×900 기준), 휴대폰 세로·가로 화면을 따로 맞춥니다.

## 횡스크롤과 같이 쓰기
설정 저장 칸과 화면 이름이 따로라 둘 다 깔아도 됩니다. 횡스크롤 창이 열려 있으면 카드배틀은 자동으로 열리지 않고 🃏 카드배틀 버튼으로만 열립니다.

## 빌드

한국어 메인 원본을 수정한 뒤 기존 번역표로 5개 언어판을 모두 빌드합니다. 검사: `node tools/test-no-screen-flash.cjs`. 배포 ZIP: `python tools/package-release.py`.

```
for L in ko en ja zh-CN zh-TW; do HVS_LANG=$L node tools/build.cjs; done
```
`src/` 와 `assets/` 를 묶어 언어별 `dist/HentaiVerse-Card-Battle{,.en,.ja,.zh-CN,.zh-TW}.user.js` 를 만듭니다. 번역표는 `tools/i18n.cjs`(한국어 원문 → 각 언어, 원문을 못 찾으면 빌드가 멈춤).
TCG 전용 그림은 `assets/cardfx/`에 있습니다. 카드 묶음과 효과음은 이 저장소의 `dist/packs/`에서, 홀 배경과 음악은 `assets/cardfx/`와 `assets/bgm/`에서 받습니다.

## 바뀐 점

- **0.8.23** · 행동 버튼을 눌렀을 때 스킬·주문·아이템 목록이 전투 화면 뒤에 가리는 문제를 수정했습니다. JPX가 중단 사유를 알리면 주황색과 안내 문구로 표시합니다.
- **0.8.22** · Tampermonkey 스크립트 목록에 파란 눈의 성녀 카드 아이콘이 표시되도록 스크립트에 그림을 포함했습니다.
- **0.8.21** · 연속 공격의 로그와 체력 정보를 한 번에 처리하고 변경된 카드만 갱신합니다. 배경음 캐시를 정리하고 전투 그래픽과 함께 사용할 때 JPX 버튼의 입력 위치를 바로잡았습니다.
- **0.8.20** · 콤보를 내 캐릭터 카드 왼쪽 위에 고정했습니다. 세로 화면에서는 카드 바로 위에 표시됩니다. 아래쪽 막대는 다음 타격까지 남은 콤보 유지 시간입니다.
- **0.8.19** · 성속성 공격의 십자광을 타격 위치에 맞췄습니다. 기본 설정에서 금빛 기둥이 내려오고 빛의 날개가 펼쳐집니다. 치명타는 더 크고 길게 표시됩니다.
- **0.8.18** · 스킬·치명타·경고 컷인의 배경과 표시 요소를 재사용하고, 전투판과 상태창 뒤를 매 프레임 흐리게 처리하던 효과를 뺐습니다. 네임드 카드의 테두리와 반사광도 매번 다시 그리지 않고 움직입니다.
- **0.8.17** · JPX의 자동·수동 상태가 바뀌면 원형 버튼에 바로 반영합니다. 버튼을 누를 때 불필요한 전투 전체 갱신과 효과음 준비 작업을 줄였습니다.
- **0.8.16** · JPX 직업과 자주 쓰는 주문의 효과를 미리 준비합니다. 준비된 마법은 곧바로 표시합니다. 준비가 35ms 이상 걸릴 때만 시전음을 내고 같은 주문의 타격을 모아 표시합니다. 대기 한도는 150ms입니다. 여러 카드가 동시에 튕길 때 화면을 다시 계산하는 범위도 줄였습니다. 전투 화면을 닫거나 탭을 숨기면 재생 중이거나 로딩 중인 배경음악을 멈춥니다.
- **0.8.15** · 첫 타격에 쓸 효과 그림을 유휴 시간에 미리 준비합니다. 연타 시 불꽃과 파편을 한 캔버스에 그리며, 마법진과 폭발 이미지는 재사용합니다. 라운드가 바뀌면 진행 중인 타격 효과를 정리합니다.
- **0.8.14** · 0.8.12의 속성별 마법 폭발, 치명타 추가 폭발, 카드가 멈칫하고 튕기는 동작을 복원했습니다. 화면 전체의 점멸은 차단하고 연타 피해 숫자는 위로 쌓습니다.
- **0.8.13** · 기존 속성 원화에 짧은 섬광과 궤적을 더했습니다. 카드는 타격에 맞춰 기울고, 피해 숫자는 효과 위에 표시됩니다. 연타 시 잔광이 겹치며, 프레임이 연속으로 늦어지면 이전 잔광부터 줄입니다.
- **0.8.12** · 세로 화면에서 소리 안내와 퀵슬롯을 분리했습니다. 효과 강도와 컷인 설정은 전투 화면을 다시 열어도 유지됩니다. 소리 안내를 누를 때 아래 버튼이 함께 눌리지 않도록 고쳤습니다. 퀵슬롯 순서가 바뀌어도 처음 누른 칸에만 입력을 전달합니다. 숨겨진 결과창은 전투 조작을 가리지 않습니다. 두 스크립트를 함께 설치하면 실행 버튼이 위아래로 나뉘고 화면을 닫아도 다른 게임이 자동으로 열리지 않습니다.
- **0.8.11** · 구형 JPX의 단일 텍스트 위젯을 원형 버튼에 다시 연결했습니다. JPX-PLUS는 언어와 무관하게 상태값과 정보 영역을 사용합니다. 원래 창은 JPX 창 버튼으로 열고 닫습니다. 행동 메뉴는 원본 명령의 ID로 연결하며 터치 시에도 명령 정보를 준비합니다.
- **0.8.10** · 이전 버튼 배치와 사용하지 않는 JPX 탐색 및 음향 합성 코드를 정리했습니다. 원형 버튼, 명령 연결, 저장 설정과 리소스 형식은 유지합니다.
- **0.8.9** · 원형 JPX 버튼과 불투명한 행동창을 적용했습니다. 설정창을 최대 500px로 넓히고 리소스 목록에 휠·터치 스크롤을 추가했습니다. 첫 접속에 전체 파일을 받아 두고 전투에 필요한 그림부터 표시합니다. 설정 → 리소스 관리 → 받은 파일 전체 삭제를 두 번 누르면 자동 다운로드가 멈춥니다. 파일 다시 받기로 복원합니다. 다른 프로그램의 그림과 등록한 음성은 유지합니다. 6프레임 캐릭터와 예전 몬스터·배경을 제거하고 카드 전용 그림으로 통일했습니다. 스파이크에는 용족 카드를 사용합니다. 카드 한 장의 등장 시간은 680ms, 간격은 100ms입니다.

- **0.8.8** · 같은 프레임의 콤보와 전투 안내를 한 번에 표시하고 피격 동작의 중복 예약을 줄였습니다. 첫 타격음의 잔향을 미리 나눠 준비합니다. 준비 중에는 원음부터 재생합니다. 같은 대상에 겹치는 타격 연출을 줄이고 화면 좌표를 프레임마다 공유합니다. [연타 검사 결과](docs/hit-notes-0.8.8.md)
- 0.8.7: 광역·연타 때 겹치던 원형 타격 이펙트를 공통 캔버스 고리로 통합했습니다. 동시 고리는 연출 강도별 1/2/3개로 제한하고, 같은 위치의 고리는 중복 생성하지 않습니다. 시전 마법진은 최대 2개, 큰 타격의 균열·환경 입자는 짧은 구간에서 최대 2회로 묶습니다. 겹치는 큰 폭발·광택·장식 입자도 대표 대상에만 표시하며, 모든 대상의 피해 숫자·주요 속성 효과·작은 입자·개별 피격 동작과 기존 컷인 시간은 유지합니다. RAF 타임스탬프가 앞서는 경우 음수 시간 간격 때문에 원형 렌더링이 중단되던 예외도 방지합니다.

- 0.8.6: 캐릭터 스킬·치명타 컷인을 0.7초, 네임드 WARNING 컷인을 1초로 조정했습니다. 띠·초상·문구·공격/대기 프레임 전환과 제거 시간을 함께 맞췄습니다.

- 0.8.5: 빠른 라운드 전환 시 카드 드로우 대기열·타이머·이전 카드 애니메이션을 정리해 누적 지연을 수정했습니다. JPX 버튼의 자체 스타일 변경이 반복 갱신을 부르던 루프를 차단하고, JPX·라운드 탐색에서 오래된 전투 로그를 제외하고, 컷인의 띠·속도선을 합성 가능한 이동 애니메이션으로 바꿔 반복 페인트를 줄였습니다.

- 0.8.4: 타격감 완화 복원 — 짧은 화면 흔들림(최대 4px, 연속 타격 제한), 대상 주변의 작은 속성 조명·충격파·짧은 성광, 개별 피격 하이라이트와 처치의 작은 확대를 복원했습니다. 이동·밝기는 기존보다 낮추고, 전체 화면 흰 번쩍임·흑백 반전·반복 점멸은 계속 끕니다.
- 0.8.3: 눈부심 방지 — 화면이나 카드가 하얗게(또는 붉게) 번쩍이거나 깜빡이는 효과를 모두 뺐습니다: 치명타·레전더리 보상의 화면 번쩍임, 치명타 흑백 반전·집중선, 속성 색 조명·성광 기둥, 맞은 카드의 흰 번쩍임과 맞는 순간 하얘지는 것, 처치 때 하얘지는 것, 피격 때 화면 전체 붉은 번쩍임, 번개 처치의 깜빡임. 위기(HP 30% 이하)는 프로필의 고정 테두리로, 1턴 남은 버프는 고정 표시로 바꿨습니다. 화면 흔들림·왜곡·확대와 컷인의 전체 화면 암전도 제거했습니다.
- 0.8.2: 연출 강화(횡스크롤과 같은 모듈 `src/ui/fxplus.js`·`fxplus.css`, 그림 파일 없이 캔버스·CSS로 그려 추가 다운로드 없음): 치명타 임팩트 프레임(흑백 반전 → 집중선·망점), 속성별 처치(화염 재·얼음 조각·번개 그을림·암흑 빨려 듦·바람 잎·성광 기둥), 라운드 마지막 처치 슬로모션과 줌, 카드 탄성(맞을 때 눌림·드로우 착지 통통), 속성 색 조명·카드 테두리 빛, 큰 타격의 충격파·공간 굴절·바닥 균열(라운드가 바뀌면 사라짐), 대전장별 살아 있는 배경 입자(숲 잎·던전 빛 입자·신전 먼지, 큰 타격에 밀려남), 컷인 때 배경 패닝, HP 잔상 바, HP 30% 이하 화면 가장자리 붉은 맥박, 남은 1턴 버프 깜빡임, 네임드 카드 뒤 마법진과 공전 룬. 설정에 '연출 강도'(낮음·보통·높음, 휴대폰 기본 보통). 라운드 누적 대비: 라운드가 바뀌면 남은 연출 조각을 비우고, 불꽃 조각이 한꺼번에 너무 많으면 줄이며, 전투 로그는 최근 100줄만 읽음. 묶음 저장소를 횡스크롤과 분리('hvcb-assets', 이전엔 같은 이름이라 둘을 번갈아 쓰면 묶음을 매번 다시 받았음).
- 0.8.1: 영어·일본어·简体中文·繁體中文판 추가(언어마다 따로 설치, 에셋 묶음은 같이 씀). 전투 영상(docs/battle.gif·mp4).
- 0.8.0: 에셋 분리 — 설치 파일 2.5MB → 1.2MB. 맵(홀 배경·음악)·효과음·몬스터 그림을 dist/packs/assets/*.json 묶음으로 나눠 필요할 때 받고 브라우저(IndexedDB 'hvcb-assets')에 보관. 설정에 리소스 관리 추가: 메인·부클래스·추가 직업, 맵, 효과음을 골라 나머지는 지움. assets/에 맵(bgm·stages·cardfx/hall-<맵>)이나 효과음 폴더를 더 넣고 빌드하면 맵 버튼·효과음 목록·리소스 관리에 저절로 항목이 생김(이름은 assets/maps.json).
- 0.7.0: 버프칸 여러 줄(PC 3줄·폰 2줄, 넘치면 +N)과 줄 수에 맞춰 행동 로그·퀵바·몬스터 카드를 내림. 숲길·던전·신전 TCG 대전장 배경 3종(ChatGPT)을 맵·배경음악과 함께 바뀌게.
- 0.6.1: 스킬·치명타 컷인도 새 직업 일러스트로(설정에서 직업 일러스트를 끄면 예전 6프레임 캐릭터).
- 0.6.0: 설치 파일 8.7MB → 2.5MB. 카드 그림·뒷면·홀 배경을 dist/packs/cardfx.json 으로 나눠 처음 한 번만 받고 브라우저(IndexedDB 'hvcb-cardfx')에 저장. 보상 카드: 드랍·크레딧·경험치가 등급별(일반·레어·에픽·레전더리·피어리스) 카드로 날아와 쌓이고, 결과창에 이번 라운드 보상을 카드로 펼침. 레전더리·피어리스는 홀로그램과 배너.
- 0.5.0: 일반 몬스터 13종족과 내 직업 10종 카드 일러스트 추가(같은 캐주얼 그림체, 오리지널). 내 카드와 프로필 사진이 직업 일러스트로 나오고 HP 30% 이하면 붉게 맥박침. 설정에서 끄면 예전처럼 캐릭터 6프레임. 컷인은 그대로 6프레임 캐릭터.
- 0.4.0: 카드 드로우(덱에서 뒷면으로 날아와 뒤집힘), 처치한 카드가 처치 더미로 날아감, 네임드 홀로그램 포일·무지개 테두리, PC에서 마우스 따라 3D로 기울어지는 카드, 네임드 첫 등장 WARNING 컷인, ChatGPT로 만든 카드 뒷면·보라 홀 배경(맵마다 색), 네임드 32종 카드배틀 전용 오리지널 일러스트.
- 0.3.0: 스킬·치명타 컷인(캐릭터 6프레임 공식 그대로: 공격 프레임 → 대기 프레임, 상반신 확대, 설정에서 끌 수 있음, 3.5초에 한 번). 내 카드도 6프레임으로 움직임(대기·공격·피격·빈사). 버프칸을 한 줄로 정리하고 넘치면 +N으로 묶음. 퀵바는 4칸씩 끊어 여러 줄로. 가로로 긴 화면은 크기와 상관없이 와이드 배치. 덱·버림을 남은 라운드·처치로 이름 바꿈.
- 0.2.0: 타격감 보강. ChatGPT로 만든 이펙트 12종(베기·X베기·스파크·치명타 폭발·불·얼음·번개·바람·성광·암흑·회복·카드 파편), 히트스톱, 화면 흔들림, 카드 넉백, 파편 튀김, 치명타 플래시와 CRITICAL 표시, 처치 시 카드 깨짐, 피격 시 몬스터 카드 돌진과 붉은 테두리, 큰 콤보 숫자, 스킬 시전 마법진.
- 0.1.0: 첫 공개. 타로카드 레이아웃, 횡스크롤 엔진 연결.

## 성능 회귀 검사

Node.js와 Playwright를 설치한 개발 환경에서 `node tools/test-round-performance.cjs`를 실행합니다. `HVS_PLAYWRIGHT`로 별도 설치한 모듈 경로, `HVS_CHROME`으로 테스트 브라우저 실행 파일 경로를 지정할 수 있습니다. 격리된 헤드리스 브라우저에서 실제 그림을 사용해 100라운드, 3만 줄 로그, 컷인과 보상 폭주를 검사하며 로그인 전투를 조작하지 않습니다. 결과는 `docs/performance-0.8.5.json`에 기록했습니다.

검증 조건과 남은 한계: [성능 점검 기록](docs/performance-notes-0.8.5.md).

## 광역 타격 검사

`node tools/test-fx-budget.cjs`로 고리 제한·프레임 시간 역전을, `node tools/test-multitarget-fx.cjs docs/multitarget-0.8.8.json`으로 8대상 연속 타격과 라운드 정리를 검사합니다. Playwright 경로는 기존 성능 검사와 같은 환경 변수를 사용합니다. [검증 기록](docs/hit-notes-0.8.8.md).

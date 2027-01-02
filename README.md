# WebCarrot 오프라인 설정 데모 v1.2.1 | WebCarrot Offline Settings Demo v1.2.1

[데모 바로 실행 · Open the demo](https://fullmetalsonic.github.io/webcarrot-offline-demo/) · [최신 HTML 다운로드 · Download the latest HTML](https://github.com/fullmetalsonic/webcarrot-offline-demo/releases/latest/download/webcarrot-offline-demo.html) · [변경 기록 · Releases](https://github.com/fullmetalsonic/webcarrot-offline-demo/releases)

**한국어** | [English](#english)

WebCarrot 설정 메뉴를 오프라인에서 살펴보고, 차량·파라미터 값을 편집해 백업 JSON으로 주고받는 비공식 데모입니다. 원본 제작자의 공식 웹캐럿이 아니며, 기기와 통신하거나 차량 설정을 직접 적용하지 않습니다.

## 빠른 시작

**도구 → 화면 언어 → English**를 누르면 영어 화면으로 바뀝니다. 기본 언어는 한국어이며 이 브라우저에만 선택을 저장합니다. 백업의 기기 언어와 음성 언어는 바뀌지 않습니다.

1. 위의 **데모 바로 실행**을 누릅니다. 오프라인에서 사용하려면 **최신 HTML 다운로드**로 단일 HTML 파일을 저장해 엽니다.
2. **도구 → JSON 백업 불러오기**에서 기존 콤마 파라미터 백업을 선택합니다. 백업이 없으면 데모가 제공하는 원본 기본값으로 시작할 수 있습니다.
3. **설정 → 화면 표시 → 밝기·주행화면 → 당근웹 선택**에서 **0 레거시** 또는 **1 모던**을 선택합니다. 기본은 모던입니다. 데모는 바로 전환되며 콤마에서는 재부팅 후 적용됩니다. **온로드 그래픽**은 별도로 유지됩니다.
4. **도구 → 백업 JSON 내보내기**를 누릅니다. 콤마의 파일 복원에서 지원하는 키와 값만 적용됩니다. 기기에 적용할 때는 그 기기의 백업을 먼저 가져와 필요한 항목만 편집하고, 복원 후 변경값을 확인하세요.

설정을 검색하거나 분류별로 찾아 값을 편집하세요. 숫자 가운데를 누르면 직접 입력할 수 있습니다. 백업에 `CarrotWebMode`가 없으면 모던으로 열고, 직접 변경할 때만 이 키를 추가합니다.

## 다른 사람의 백업과 비교하기

1. **도구 → 백업 비교 · 선택 적용**에서 왼쪽 **내 설정**과 오른쪽 **상대 설정**에 파일을 불러옵니다. 이미 연 내 파일은 그대로 사용할 수 있습니다.
2. 왼쪽 숫자를 눌러 직접 입력하거나 배율을 고르고 **− / +**로 조절합니다. **← 복사**는 오른쪽 값 하나를 내 설정에 반영합니다. 오른쪽 파일은 읽기 전용입니다.
3. **내 파일 저장**으로 새 JSON을 받습니다. 체크한 항목이 있으면 내용을 확인한 뒤 **적용 후 저장**합니다. 직접 고친 항목은 선택이 풀립니다.
4. 여러 항목은 체크한 뒤 **검토 → 적용**할 수 있습니다. 내 파일에서 수정하지 않은 값과 미지원 키는 유지되고 상대 파일의 미지원 키는 섞이지 않습니다. **상대 파일로 교체**는 확인 후 작업 전체를 교체합니다.
5. **수정 전후 비교**, **마지막 복원 이전 값**, **수정이력**에서 항목별로 되돌릴 수 있습니다. 적용 후 다시 편집한 항목은 마지막 복원 취소에서 보호됩니다.

**모던 선택 복원**은 [공식 복원 조건](https://github.com/ajouatom/openpilot/blob/83e652968d38d47d7f5272bf7d3c24a28a9780be/openpilot/selfdrive/carrot/webapp/crates/server/src/settings/backup/restore.rs#L83-L99)에 맞춰 현재 백업에 유효한 값이 있는 설정만 대상으로 합니다. 없거나 잘못된 값은 왼쪽 편집란이나 설정 메뉴에서 직접 편집하세요. 기기 항목 25개는 JSON에 보존하며 모던 선택 복원에서 제외합니다. 레거시에서는 기존처럼 지원하는 항목을 골라 추가할 수 있습니다. 실제 콤마의 저장 상태와 차종에 따라 복원 가능 항목은 달라집니다.

공식 `values` 형식은 안쪽 설정만 편집하고 JSON을 내보낼 때 바깥 정보도 보존합니다. 같은 키가 반복되거나 설정이 안팎에 섞인 파일은 기존 작업을 유지하고 오류를 표시합니다. 모던 정수 항목에서는 `55.0`, `1e0`과 같은 표기를 제외합니다. 서로 다른 차량, 단위, 차간거리 단계 또는 설정 구성은 기준 비교 전에 새 기준을 저장하세요.

### 기기 없이 설정 살펴보기

- **설정**에서 ☆로 즐겨찾기를 지정하고 **변경한 설정**에서 공식 기본값과 비교합니다. **프로필**에서 최대 40개를 저장하고 옵션을 별도로 편집한 뒤 일부만 적용할 수 있습니다. 프로필과 즐겨찾기는 같은 브라우저에 남습니다. 공용 기기에서는 개인 백업을 저장하지 마세요.
- **설정 코드**는 현재 파일에 포함된 표시 가능 설정의 요약입니다. 기준 저장 후 같은 탭에서 비교하세요. 실제 기기와 차종·키가 다르면 코드도 달라집니다. 이력은 현재 작업의 최근 1,000건이며 다른 파일을 열면 새로 시작합니다. 기존 버전에서 편집한 이력은 소급 생성되지 않습니다.
- **도구 → 값 보기 · JSON 복사**에서 백업 원문 값을 확인합니다. **QR 백업**은 PNG 저장 및 텍스트 복사를 지원합니다. CQR1~4를 읽고, 문자열 백업은 CQR4로, 자료형을 보존해야 할 때는 CQR1으로 만듭니다. QR 한 장을 넘는 파일은 JSON으로 전달하세요. 촬영과 클립보드는 브라우저 지원에 따라 다릅니다.
- 이력·프로필·즐겨찾기·비교 기준은 기기로 내보내는 JSON에 추가하지 않습니다. [외부 라이브러리 고지](THIRD_PARTY_NOTICES.txt)는 단일 HTML에도 포함됩니다.

휴대폰 브라우저의 뒤로가기는 차량 선택·값 선택창을 닫고, 설정 하위 그룹을 한 단계씩 거슬러 올라갑니다. 설정 첫 화면에서는 브라우저 기본 뒤로가기가 동작합니다.

## 디바이스와 백업 항목

**설정 → 디바이스** 또는 **도구 → 디바이스 백업 항목 보기**에서 기기 언어, 오픈파일럿 활성화, 가속 페달 조작 시 해제, 미터법, 주행 성향, 차량을 편집합니다. 주행 성향은 누를 때마다 네 단계를 순환합니다. 여기서 언어를 변경하면 콤마용 백업값만 바뀝니다.

- 공식 파일 백업 대상은 270개입니다. 당근파일럿 설정에 245개가 있고 디바이스에서 나머지 25개를 확인할 수 있습니다. 이 중 기기 상태와 약관 기록, 이전 버전 값 등 19개는 읽기 전용입니다.
- 새 데모는 공식 파일 백업 대상인 메뉴 기본값 245개로 시작합니다. 기기 기록이나 차량 선택을 임의로 채우지 않습니다. 기존 파일을 가져오면 없는 키는 직접 편집할 때만 추가됩니다.
- 내부 모델(CD210 · Scarab · K-model Nav) 선택은 [별도 파일](https://github.com/ajouatom/openpilot/blob/83e652968d38d47d7f5272bf7d3c24a28a9780be/openpilot/common/big_model_catalog.py#L95-L108)에 저장됩니다. 외부 모델 선택도 일반 백업에 들어가지 않습니다. 콤마의 웹캐럿에서 **도구 → 모델 변경**을 사용하세요.

## 차량 선택과 백업 보존

- **차량 선택**에서 제조사 → 모델 → 확인 순서로 `CarSelected3`를 편집합니다. 공식 모던 선택 복원은 이 항목을 건너뜁니다. 차량 선택은 콤마에서 직접 확인하세요.
- 기존 백업을 불러오면 설정 수 차이를 이유로 파라미터를 자동 추가하거나 지우지 않습니다. 모르는 키, 수정하지 않은 값의 자료형과 중첩값은 내보낼 때 유지됩니다. 명시적으로 변경한 값만 저장되며, 선택한 차량은 `CarSelected3`에 기록됩니다.
- 이진 설정은 원본에 등록된 BOOL/INT 자료형으로 해석합니다. BOOL의 `"True"`, `"yes"`, `"on"` 등은 원본 복원 규칙에 따라 표시하고, INT에서 복원할 수 없는 문자열 등은 확인이 필요한 원본 값으로 표시합니다. 편집 전 원래 값은 내보내기에서 유지됩니다.
- 정수 설정의 원본 값이 `"2.5"`라면 레거시는 2를 기준으로 증감하고 모던은 정수가 아닌 값으로 표시합니다. 두 화면 모두 직접 편집하기 전까지 원본 값을 보존합니다.
- 불러온 파일 이름과 임시 보관 상태를 화면에서 확인할 수 있습니다. 같은 탭을 새로고침하면 임시 보관한 작업을 복원합니다. 탭을 닫거나 다른 브라우저로 옮길 때는 JSON 파일로 내보내세요. 저장소가 차단되거나 가득 차면 경고하며, 손상된 보관본을 읽었을 때는 새 백업을 불러오거나 **새 데모 시작**을 선택하기 전까지 내보내기를 막습니다.
- 파일을 읽는 동안 편집·내보내기·새 데모 시작을 막습니다. 다른 파일을 연속 선택하면 마지막 선택만 적용합니다. 새 파일이 적용되면 이전 편집창과 조작은 종료됩니다. 인식하지 못하는 중첩 객체는 보존합니다.
- 화면의 유효값과 백업 원본이 다르면 구분해 표시합니다. 사용자가 값을 명시적으로 적용하면 해당 원본 키에 저장하고, 보기·취소만 했을 때는 누락된 키도 추가하지 않습니다. 내보내기 파일명에는 공식 데모 구분, 원본 파일 이름과 시각이 들어갑니다.
- 내장 차량 목록은 원본의 차량 정의를 바탕으로 합니다. 기기별 추가 차량은 목록에 없을 수 있습니다. 기존 백업에 있는 그런 값도 그대로 보존됩니다.
- 콤마 서버에서 받는 실제 차종별 인기값은 데모가 알 수 없어 표시하지 않습니다. 오프라인 안내로 구분합니다.
- 차량 선택 목록에서 확인된 현대·기아·제네시스 및 토요타·렉서스에는 공식 브랜드 조건을 적용합니다. 콤마는 실제 차량 식별 결과를 사용하고, 데모는 선택 차량과 백업에서 확인할 수 있는 정보로 설정을 표시합니다. 갭 단계는 백업의 `LongitudinalPersonalityMax`에 따라 최대 3 또는 4로 표시합니다. 숨겨지거나 표시 범위를 벗어난 가져온 값도 편집 전에는 보존합니다.
- 레이 EV의 페달 제어 상태에 따라 표시되는 롱컨 튜닝 항목 3개는 콤마에서 실제 차량 능력을 확인해야 열립니다. 데모는 해당 정보가 없을 때의 원본 브랜드 필터를 적용합니다.
- ONNX 차선·BSD의 세부값 6개는 원본 `detail_parent` 관계에 따라 **상세 설정**에서 열며, 일반 목록과 설정 개수에는 포함하지 않습니다.

- 공식에서 제거한 연구 모드는 메뉴에서 숨깁니다. 이전 파일의 `CarrotResearchMode`는 그대로 보존합니다.
- 이 버전의 기준 커밋에 포함된 모던 웹의 백업 목록에는 이전에 빠졌던 Tesla 12개와 `JetlinkTransport`가 모두 들어 있습니다. 기기에 설치된 버전과 차종에 따라 복원 가능한 항목이 달라집니다.

**복원 호환성:** 콤마의 일반 파일 복원은 지원하지 않는 키와 `DriverMonitoringEnabled`, `ModelVSignalDecel` 등 제외 항목을 건너뜁니다. `"True"`·`"False"`는 BOOL 키에 쓸 수 있지만 INT 키에서는 실패할 수 있습니다. 데모는 가져온 값을 자동으로 바꾸지 않습니다. 콤마는 일부 값이 실패해도 복원 응답을 반환할 수 있으며, 파일 복원은 설정 화면의 범위 보정과 다릅니다. 새 데모의 기본값 묶음은 실제 기기에서 받은 전체 백업과 다릅니다.

## 업데이트

- **v1.2.1**에서 복사나 편집 후 비교 목록과 건수가 함께 바뀝니다. 잘못된 숫자는 검색 중에도 표시합니다. 레거시 기본값 복원과 업데이트 오류 번역을 수정했습니다.
- **v1.2.0**은 공식 [carrot-wip 83e65296](https://github.com/ajouatom/openpilot/commit/83e652968d38d47d7f5272bf7d3c24a28a9780be) 기준입니다. 모던과 레거시에서 두 파일을 나란히 보고 편집·저장합니다. 기기 기록 5개는 복원 대상에서 빠지며 기존 파일에 있으면 보존합니다.
- **v1.1.2**에서는 모던과 레거시의 긴 제목과 관련 설정 버튼이 내용에 맞춰 늘어납니다. 수정이력, 백업 오류, 새 데모 내보내기 안내가 현재 화면 언어를 따릅니다. 가져온 파일 이름과 백업 안의 언어 설정은 유지됩니다.
- **v1.1.1**은 한국어와 영어 화면 전환을 추가하고 모던 복원 대상, 중첩 JSON, 중복 키, 숫자 형식, 검색 선택 해제와 편집 이력 보호를 수정했습니다.
- **v1.1.0**은 공식 carrot-wip [d85d3129](https://github.com/ajouatom/openpilot/commit/d85d3129b966eab828629616f843943b3578e054)의 계기판 AUTO 녹색 표시와 모던 증감 단위를 반영했습니다. 설정 비교, 선택 적용, 이력, 프로필, 즐겨찾기, 설정 코드와 QR을 오프라인에서 지원합니다.
- **v1.0.28**은 공식 carrot-wip [ac1dc24](https://github.com/ajouatom/openpilot/commit/ac1dc247adc107c1efdb34546d49b1cae0bd0584)의 설정 250개를 반영했습니다. 모던과 레거시를 선택할 수 있으며, 화면별로 숫자 조절과 차량 목록이 달라집니다.
- **v1.0.27**은 공식 carrot-wip [6bffc9a](https://github.com/ajouatom/openpilot/commit/6bffc9aca797d888eb8d7c993c2f67d343601371)의 당근크루즈모드 3번 선택지와 LFA 버튼 설명을 반영합니다. 백업의 `ParallaxHorn`은 **디바이스 → 이전 버전 항목**에서 읽기 전용으로 표시합니다. 기존 파일에 없으면 추가하지 않습니다.
- **v1.0.26**은 공식 carrot-wip [562c031](https://github.com/ajouatom/openpilot/commit/562c031a688d388746ce153f3e4f6cffdd7e1886)의 설정과 설명, 디바이스 백업 항목, Genesis GV80 PE (with HDA II) 2027을 반영합니다. 잘못된 형식의 숫자를 직접 입력창에서 그대로 적용해도 원래 값이 유지됩니다.
- **v1.0.25**는 공식 carrot-wip [960874f](https://github.com/ajouatom/openpilot/commit/960874fd24a3322ffaa232f537b86d7abf04fa46)의 설정 230개를 반영합니다. 최상위 **ATC · 자동회전** 메뉴와 주행 제어의 **순정 내비 (vNAVI)** 그룹으로 기존 항목을 재배치했습니다. 하이패스·vNAVI 경로주행 및 전용 ATC 설정 9개를 추가하고, 순정 내비 커브 속도 비율의 상한을 300으로 확장했습니다. 변경된 6개 항목의 전체 설명도 반영했습니다. 가져온 백업의 미수정 값·미지원 키는 보존하며, 누락된 새 설정은 직접 적용하기 전까지 백업에 추가하지 않습니다.
- **v1.0.24**는 공식 carrot-wip [abbe9fa](https://github.com/ajouatom/openpilot/commit/abbe9fa525cbd420188f91623fd11580698d7dac)의 설정 221개를 반영합니다. 원본에서 제거된 구형 SPAS 출력 `CanfdBlinkerControl`과 정차 시험 `CanfdBlinkerTest`는 화면에서 제외합니다. 기존 백업의 해당 키·값은 그대로 보존합니다. Panda 출력 모드는 **ECU 응답 필수 / 피기백 허용** 선택창으로 맞추고, Panda 출력과 Tesla 자동 속도 휠의 전체 설명을 갱신했습니다.
- **v1.0.23**은 공식 carrot-wip [2c380c9](https://github.com/ajouatom/openpilot/commit/2c380c9bec3a05a547e259f0717d3f0e029b3fe1)의 설정 223개를 반영합니다. 차량 내비 커브·MPP·램프 감속, 속도 계수·종료 및 교차로 보조 6개 설정과 변경된 설명·단위를 원본에 맞췄습니다. 백업의 `IsMetric`에 따라 km/h·m·cm 또는 mph·ft·mi로 표시하고, 배율·길게 누르기·직접 입력도 같은 단위로 계산합니다. 원본에서 선택 단위로 해석하는 크루즈 속도값은 이중 변환하지 않습니다. 변환은 편집기에만 적용하며 수정하지 않은 값·미지원 키·새로 추가된 설정의 누락 상태는 그대로 보존합니다.
- **v1.0.22**는 공식 carrot-wip [8391409](https://github.com/ajouatom/openpilot/commit/8391409993343755de87040ab12cb71d0815c9aa)의 설정 217개를 반영합니다. 깜박이 제어를 차량·하드웨어의 전용 그룹으로 옮기고, 우회전 전 자동 차선변경 거리 상한을 2,000m로 확장했습니다. 원본에서 제거된 `StopGoLongAssist`, `CanfdBlinkerKickModelMode`는 화면에서 제외하며 기존 백업에 들어 있는 값은 내보낼 때 보존합니다. 변경된 10개 항목의 표시명·전체 설명도 반영했습니다.
- **v1.0.21**은 공식 carrot-wip [2760b40](https://github.com/ajouatom/openpilot/commit/2760b406e2187ec82e0f9027b248b57f72d44a9f)의 설정 219개를 반영합니다. Tesla 전용 그룹에 기존 5개 항목과 자동 속도 휠을 배치하고, 정차·출발 롱컨 보정, CANFD 깜빡이 및 CCNC 계기판 설정을 추가했습니다. 기존 항목 8개의 표시명 또는 설명도 원본에 맞췄습니다.
- **v1.0.20**은 공식 carrot-wip [e318f76](https://github.com/ajouatom/openpilot/commit/e318f767ff7dc96d25a3bcc2b46f9f3daf6e9e42) 기준으로 상시 조향의 전체 설명을 갱신했습니다. 저장소 정리 실패 뒤 같은 구버전 백업으로 재업데이트할 때 다른 보관본이 선택되는 문제와, 이전 화면에서 편집한 최신 탭 보관값이 과거 복구 후보에 가려지는 문제를 수정했습니다. 설정 개수·입력 방식·백업 형식은 유지합니다.
- **v1.0.19**는 v1.0.16의 업데이트 백업이 예전 탭 보관값이나 새 데모 표식에 가려지는 문제를 수정했습니다. 두 보관본이 충돌하면 **구버전 업데이트 백업 사용** 또는 **이전 탭 보관값 유지**를 선택하며, 선택 전 새로고침해도 후보를 유지합니다. 구버전에서 수정한 뒤 업데이트했다면 첫 번째 백업을 선택하세요. 수정하지 않은 값과 미지원 키의 원문은 그대로 보존합니다.
- **v1.0.18**은 일반 INT의 소수·불리언 입력 증감, `"4.0"`·`"4e0"` 갭 능력값, 대소문자·공백이 있는 언어 표시를 원본에 맞췄습니다. 값 표시 폭이 바뀔 때 한 번의 터치로 입력창까지 열리는 문제도 수정했습니다. 설정 정의와 차량 목록은 그대로입니다.
- **v1.0.17**은 백업 처리 수리입니다. 새로고침 후 기본값이 내보내지는 문제, 읽기 완료 순서 역전, 이전 편집창의 값 덮어쓰기, 업데이트 보관본의 탭 간 덮어쓰기, 표시값과 저장값의 불일치를 수정했습니다. 원본 설정 212개와 차량 목록은 v1.0.16 기준을 유지합니다.
- **v1.0.16**은 공식 carrot-wip [0df8361](https://github.com/ajouatom/openpilot/commit/0df83618f196357165a29218c9a588b0131c7d20) 기준입니다. 수동 턴 자동깜박이와 Tesla CAN 빨간불 정지·수동 차로변경 램프·모델 의도 램프·모델 경로 램프 설정을 추가했습니다. 새 항목은 모두 기본 꺼짐이며, 원본의 전체 설명·주의문과 메뉴 순서를 반영했습니다. 수동 차로변경 표시·항상 조향·Tesla 자동 방향지시등·현대 카메라 SCC 설명도 갱신했습니다.
- **v1.0.15**는 공식 ajouatom/openpilot의 carrot-wip 커밋 [14c5398](https://github.com/ajouatom/openpilot/commit/14c5398fca00d298c2791ecf43f46b3e3fd6cc38)을 기준으로 합니다. `CommaPedalEnabled`를 추가하고 우회전 전 자동 차선변경을 0~500m 거리 설정으로 갱신했습니다. 그 설정에서 `1`은 최신 콤마에서 기존 켜짐 값인 250m로 해석됩니다.
- 모던은 표시 단위에 맞는 배율만 보여 주고 한 번씩 조절합니다. 레거시는 **×1 → ×2 → ×5 → ×10 → ×50 → ×100**을 순환하며 ±를 0.9초 이상 누르면 약 0.16초마다 반복합니다. 두 화면 모두 미터법에서 `VEgoStopping`을 50에서 ×5로 한 번 올리면 55가 됩니다.
- v1.0.25 기준 차량 문서 이름은 333개였습니다. v1.0.10에서 기존 데모 차량 목록에 누락됐던 Tesla Model 3·Model Y의 HW3/HW4 문서 이름 4개를 복구해 공식 목록 333개와 맞췄습니다. 이번 업스트림에 새로 추가된 차종은 아닙니다.
- v1.0.7의 검색창 유지 방식은 보존해 한글 조합 중 입력창을 다시 만들지 않습니다.
- v1.0.6에서는 운전자 감시 메뉴의 `DisableDM`을 `DriverMonitoringMode`와 `CarrotVisionEnabled`로 교체했습니다. 기존 백업의 `DisableDM` 값은 내보낼 때 보존합니다.
- 인터넷에 연결된 상태로 데모를 실행하면 최신 정식 Release를 백그라운드에서 확인합니다. **도구 → 데모 업데이트**에서 현재/최신 버전과 상태를 확인하거나 수동으로 다시 확인할 수 있습니다. 새 버전이 있을 때 **업데이트하기**가 나타납니다.
- 웹 데모에서는 업데이트 전에 현재 백업을 브라우저에 임시 보관하고 새 버전을 연 뒤 복원합니다. 업데이트 과정의 문제에 대비해 중요한 값은 먼저 JSON 파일로도 내보내 두세요.
- 다운로드한 HTML은 자기 파일을 직접 덮어쓸 수 없습니다. 업데이트 화면에서 **현재 설정 JSON 백업**을 저장하고, 새 HTML을 내려받아 연 뒤 백업을 다시 불러오세요.
- 업데이트 배포에는 전체 HTML이 포함되므로 새 파라미터뿐 아니라 설명과 메뉴 위치도 함께 갱신됩니다. 원본 carrot-wip 변경을 자동으로 모두 가져오지는 않습니다. 유지보수자가 원본 변경을 검토하고 새 데모 Release를 만들어야 업데이트에 나타납니다.
- 네트워크 오류, 요청 제한, 시간 초과 또는 미배포 상태에서도 현재 설정 편집은 계속 가능합니다. 사전 릴리스는 일반 업데이트로 제공하지 않습니다.

## 데모의 범위

현재 임베디드 원본 정의에는 **파라미터 250개**와 **차량 이름 모던 341개, 레거시 334개**가 포함됩니다. 서버 연결이 필요한 주행·로그·터미널·실제 장치 설정 기능은 제공하지 않습니다. 원본 정의 자체에 설명이 없는 파라미터에는 데모가 설명을 지어내지 않습니다.

원본 carrot-wip가 바뀌어도 이 저장소의 데모가 자동으로 바뀌지는 않습니다. 공식 복원 코드를 시험용 저장소에서 검증했으며, 실제 콤마 복원과 재시작 후 값 확인은 별도입니다.

## 개인정보와 라이선스

파라미터 백업은 GitHub로 보내지 않습니다. 인터넷 연결 시 업데이트 확인을 위해 공개 GitHub Release API만 조회합니다. 데모에는 GitHub 토큰이나 기기 접속 정보가 들어 있지 않습니다.

이 데모는 comma.ai openpilot 및 opendbc의 설정·차량 문서와 WebCarrot UI를 참고합니다. 원본 저작권·MIT 라이선스 고지는 [LICENSE](LICENSE)와 [LICENSE.opendbc](LICENSE.opendbc)에 있습니다. WebCarrot의 공식 배포물은 아니며, 기기 적용 전 사용자가 백업 내용을 직접 확인해야 합니다.

---

<a id="english"></a>

## English

An unofficial offline demo for browsing WebCarrot settings, editing vehicle and parameter values, and sharing them as a JSON backup. It is not the official WebCarrot website. It does not connect to a device or apply settings to a car.

Choose **도구 (Tools) → English** to switch the demo from Korean to English. This preference stays in your browser. It leaves the device and sound language fields in your backup unchanged.

### Get started

1. Select **Open the demo** above. To work offline, download the single HTML file and open it on your device.
2. Select **Tools → Import JSON backup** to open your own file or start with the included defaults.
3. Go to **설정 → 화면 표시 → 밝기·주행화면 → 당근웹 선택** and choose **0 레거시** (Legacy) or **1 모던** (Modern, default). The demo switches immediately. The device uses your choice after a reboot. The on-road graphics setting remains independent.
4. In **도구** (Tools), select **백업 JSON 내보내기** (Export parameter backup). Comma's file restore applies supported keys and values. For a device, start with its own backup, edit only the intended settings, and check those settings after restore.

Browse or search to edit settings. Tap a numeric value for direct entry. A backup without `CarrotWebMode` opens in Modern and keeps that key absent until you edit it.

### Compare two backups offline

1. In **Tools → Compare and apply selected settings**, load **Mine** on the left and **Theirs** on the right in either order. You can keep the current working file.
2. Type a number, change the multiplier and tap **− / +**, or tap **← Copy** to take a value from the read-only right side. Editing a checked row clears its selection.
3. **Save mine** downloads a new JSON file. If rows are checked, review them and choose **Apply & save**. Unedited values and unsupported keys in your backup stay intact. **Replace with their file** replaces the working document after confirmation.
4. Export JSON or use **Compare with original**, **Undo last restore** and **Edit history**. Later edits are protected, even if you type the same value again. History covers up to 1,000 edits in this document.

**Modern selective restore** requires an eligible menu setting with a valid current value. Edit missing or invalid values on the left or in Settings. The 25 device fields stay in your file and are excluded from Modern selective restore. Legacy allows supported additions. Actual restore eligibility depends on vehicle capabilities and device state.

The demo edits settings inside a `values` envelope and keeps outer metadata on JSON export. Duplicate keys and ambiguous envelopes leave the current draft intact. Modern integer fields reject decimal and exponent tokens such as `55.0` and `1e0`. Save a new baseline if the vehicle, units, gap capability or settings differ.

Use the star for favorites, **변경한 설정** for differences from menu defaults, **설정 코드** for a tab-local reference and **프로필** for up to 40 editable profiles. Codes cover visible settings present in the file and may differ from a device. Profiles and favorites persist in this browser. Avoid shared devices. No workspace metadata is added to exported JSON.

**값 보기 · JSON 복사** shows the backup. **QR 백업** saves PNG or copies text. The demo reads CQR1–4, writes CQR4 for string values and uses CQR1 to preserve other JSON types. Use JSON if the file exceeds one QR code. Camera and clipboard support depend on the browser. [Third-party notices](THIRD_PARTY_NOTICES.txt) are embedded in the offline HTML.

On a phone, browser Back closes vehicle and value dialogs first, then walks back through settings groups one level at a time. At the top-level Settings screen, normal browser Back is allowed.

### Device settings in the backup

Open **설정 → 디바이스** (Settings → Device) or **도구 → 디바이스 백업 항목 보기** (Tools → View device backup items). Edit the device language, openpilot enable switch, accelerator disengagement, metric units, driving personality or vehicle. Tap the personality to cycle through the four choices. Device language changes the value for the Comma device. Use Tools to change the demo language.

- The official file backup covers 270 keys. The CarrotPilot menu covers 245 and Device shows the remaining 25. Of these, 19 entries for device state, history, legacy values and other parameters without an official editor are read-only.
- A new demo starts with the 245 eligible menu defaults. It leaves vehicle choices and device records unset. Importing a file adds no missing keys until you edit them.
- The [internal model choice](https://github.com/ajouatom/openpilot/blob/83e652968d38d47d7f5272bf7d3c24a28a9780be/openpilot/common/big_model_catalog.py#L95-L108) (CD210, Scarab or K-model Nav) and external model choice live in separate files. Use **도구 → 모델 변경** (Tools → Change model) on the device.

### Vehicle selection and backup preservation

- **Select car** edits `CarSelected3` after you choose a make and model and confirm. Modern selective restore skips this field. Check your vehicle selection on the device.
- Importing a backup does not add or delete parameters just because the parameter counts differ. Unknown keys and unedited values, including their JSON types and nested structures, are preserved on export. Only explicit edits are saved; the chosen vehicle is recorded as `CarSelected3`.
- Binary values follow the original registered BOOL/INT types. BOOL strings such as `"True"`, `"yes"` and `"on"` follow the official restore rules; invalid INT strings are marked for review. Original values remain intact until an explicit edit.
- For a stored integer setting of `"2.5"`, Legacy starts from 2 and Modern flags a non-integer value. Both preserve the original value until you edit it.
- The screen identifies the loaded file and draft status. A reload in the same tab restores the draft. Export JSON before closing the tab or moving to another browser. Blocked/full storage is reported. A corrupt saved draft blocks export until a valid import or an explicit new demo.
- Editing, export and reset are blocked during import; the last selected file wins. A committed import invalidates previous editors and gestures. Unknown keys and nested formats are retained with appropriate notices.
- Effective values and stored originals are distinguished. Explicit Apply writes the chosen key; browsing and cancellation keep missing keys absent. Export names identify the official demo, source filename and timestamp.
- The embedded vehicle catalog is based on upstream vehicle definitions. A device may include additional vehicles that are absent from this catalog; existing backup values for those vehicles are preserved.
- Per-vehicle popular values come from the Comma server and are unavailable offline, so the demo labels them as unavailable instead of inventing statistics.

Recognized Hyundai/Kia/Genesis and Toyota/Lexus models follow the official visibility rules. The device uses its live fingerprint; the demo uses the chosen vehicle and available backup information. `LongitudinalPersonalityMax` limits gap levels to 3 or 4. Hidden or out of range backup values stay intact until edited. The six ONNX lane/BSD detail values remain under **상세 설정** (Details), following `detail_parent`.

The device shows three longitudinal tuning settings on the Ray EV after confirming active pedal control from live vehicle data. The demo applies upstream's brand filter for cases without that capability data.

The retired research setting is hidden. Imported `CarrotResearchMode` values are preserved. The current upstream Modern package includes the 12 Tesla keys and `JetlinkTransport` missing from the earlier build. Installed versions and vehicle eligibility may differ.

**Restore compatibility:** The device skips unsupported and excluded keys such as `DriverMonitoringEnabled` and `ModelVSignalDecel`. The strings `"True"` and `"False"` work for BOOL keys, but can fail for INT keys. The demo preserves imported values. Restore can return a response even when some entries fail, and it does not apply the settings screen's range correction. A new demo's default export is different from a full device backup.

### Updates

- **v1.2.1** keeps the list and counts in sync after a copy or edit. Invalid inputs stay visible during search. Legacy resets and update error translations now follow the active mode and language.
- **v1.2.0** follows [carrot-wip 83e65296](https://github.com/ajouatom/openpilot/commit/83e652968d38d47d7f5272bf7d3c24a28a9780be). Edit and save side by side in Modern and Legacy. Five counters removed from official restore remain intact in existing backups.
- **v1.1.2** lets long titles and related settings wrap. Edit history, backup errors and new demo exports follow the display language. Imported names and device language values stay unchanged.
- **v1.1.1** adds Korean and English display controls and fixes Modern selection rules, nested backups, duplicate keys, numeric tokens, filtered selection, baseline compatibility and undo protection.
- **v1.1.0** follows official carrot-wip [d85d3129](https://github.com/ajouatom/openpilot/commit/d85d3129b966eab828629616f843943b3578e054) for cluster AUTO color and Modern increments. Adds offline comparison, selective restore, history, profiles, favorites, setting codes and QR.
- **v1.0.28** follows the 250 settings in official carrot-wip [ac1dc24](https://github.com/ajouatom/openpilot/commit/ac1dc247adc107c1efdb34546d49b1cae0bd0584). Switch between Modern and Legacy to use their respective controls and vehicle lists.
- **v1.0.27** follows official carrot-wip [6bffc9a](https://github.com/ajouatom/openpilot/commit/6bffc9aca797d888eb8d7c993c2f67d343601371). It adds option 3 to Carrot Cruise Mode and updates the LFA button description. The inactive `ParallaxHorn` preference is read-only under Device → Legacy. Backups without it stay unchanged.
- **v1.0.26** follows official carrot-wip [562c031](https://github.com/ajouatom/openpilot/commit/562c031a688d388746ce153f3e4f6cffdd7e1886) for settings, descriptions, device backup items and Genesis GV80 PE (with HDA II) 2027. Applying an unchanged invalid numeric entry preserves its original value.
- **v1.0.25** matches all 230 settings in official carrot-wip [960874f](https://github.com/ajouatom/openpilot/commit/960874fd24a3322ffaa232f537b86d7abf04fa46). Existing controls move into the top-level **ATC · Auto Turn** menu and **Driving / Stock Navi (vNAVI)** groups. Nine Hi-Pass, vNAVI route-driving and dedicated ATC settings were added; the stock-navigation curve-speed factor now allows up to 300. Full descriptions for six existing settings were synchronized. Untouched values and unsupported keys remain preserved, and absent new settings are not inserted until explicitly applied.
- **v1.0.24** matches the 221 settings in official carrot-wip [abbe9fa](https://github.com/ajouatom/openpilot/commit/abbe9fa525cbd420188f91623fd11580698d7dac). The retired SPAS output `CanfdBlinkerControl` and parked trial `CanfdBlinkerTest` are removed from the menu; their imported keys and raw values remain intact. Panda output mode now uses the source **ECU reply required / Allow piggyback** choice dialog. Full Panda output and Tesla automatic speed-wheel descriptions were updated.
- **v1.0.23** matches all 223 settings in official carrot-wip [2c380c9](https://github.com/ajouatom/openpilot/commit/2c380c9bec3a05a547e259f0717d3f0e029b3fe1). It adds the six vehicle-navigation curve/MPP/ramp, speed-factor/end and junction-assist settings, with updated source descriptions and units. The imported `IsMetric` selects metric or imperial display, stepping, hold and direct-entry units. Cruise values already interpreted in the selected speed unit are not converted twice. Conversion stays inside the editor: untouched values, unsupported keys and missing new settings remain intact in exports.
- **v1.0.22** matches the 217 settings in official carrot-wip [8391409](https://github.com/ajouatom/openpilot/commit/8391409993343755de87040ab12cb71d0815c9aa). Indicator controls have their own Vehicle & Hardware group, and the pre-turn lane-change distance supports up to 2,000m. The upstream-removed `StopGoLongAssist` and `CanfdBlinkerKickModelMode` are removed from the menu. Their imported backup values are preserved on export. Labels or full descriptions for ten definitions were synchronized.
- **v1.0.21** matches the 219 settings in official carrot-wip [2760b40](https://github.com/ajouatom/openpilot/commit/2760b406e2187ec82e0f9027b248b57f72d44a9f). The new Tesla group contains five relocated settings and the automatic speed wheel. The update also adds stop/go longitudinal assist and the CANFD blinker and CCNC cluster settings, and refreshes labels or descriptions for eight existing settings.
- **v1.0.20** follows official carrot-wip [e318f76](https://github.com/ajouatom/openpilot/commit/e318f767ff7dc96d25a3bcc2b46f9f3daf6e9e42), including the full revised Always Lateral descriptions. It fixes repeated identical legacy updates after snapshot-cleanup failure selecting the wrong backup, and older recovery snapshots hiding a newer draft saved by a resumed document. Setting counts, input controls and the backup payload format are unchanged.
- **v1.0.19** repairs v1.0.16 update backups being hidden by an older tab draft or a new-demo marker. Conflicting backups require an explicit choice: **구버전 업데이트 백업 사용** (use the legacy update backup) or **이전 탭 보관값 유지** (keep the existing tab backup). Candidates survive reloads before selection. Choose the first option after editing in the older version and updating. Untouched values and unknown keys keep their original JSON tokens.
- **v1.0.18** aligns fractional/boolean INT edits, `"4.0"`/`"4e0"` gap capability and case/whitespace-insensitive language labels with upstream. A touch no longer opens the value editor after a step changes the label width. The settings schema and vehicle catalog are unchanged.
- **v1.0.17** repairs backup lifecycle problems: default exports after reload, reversed import completion, stale editor writes, cross-tab update handoff overwrites and displayed/stored value mismatches. The 212-setting schema and vehicle catalog remain pinned to v1.0.16.
- **v1.0.16** follows official carrot-wip [0df8361](https://github.com/ajouatom/openpilot/commit/0df83618f196357165a29218c9a588b0131c7d20). It adds Manual Turn Indicator and Tesla CAN Red Light Stop, Manual Lane Lamps, Model Desire Lamps and Model Path Lamps. All five default to OFF. Full upstream descriptions, cautions and menu order are included, with revised descriptions for Manual Lane Change Indicator, Always Lateral, Tesla Automatic Turn Signals and Hyundai Camera SCC.
- **v1.0.15** follows official ajouatom/openpilot carrot-wip commit [14c5398](https://github.com/ajouatom/openpilot/commit/14c5398fca00d298c2791ecf43f46b3e3fd6cc38). It adds `CommaPedalEnabled` and updates the pre-turn lane-change setting to a 0–500m distance. Current device code interprets the stored value `1` as the legacy enabled value of 250m.
- Modern offers multipliers within the displayed range and adjusts once per press. Legacy cycles through **×1 → ×2 → ×5 → ×10 → ×50 → ×100** and repeats every 0.16 seconds after a 0.9-second hold. In metric mode, one ×5 increment of `VEgoStopping` from 50 gives 55 in both.
- The v1.0.25 catalog contained 333 vehicle document names. In v1.0.10, four previously omitted Tesla Model 3/Model Y HW3/HW4 document names were restored, matching the 333-name official catalog. These are corrections to the existing demo, not newly added upstream vehicles.
- The v1.0.7 search behavior is preserved: the input stays mounted during Korean text composition.
- v1.0.6 replaced `DisableDM` in the driver monitoring menu with `DriverMonitoringMode` and `CarrotVisionEnabled`. Imported `DisableDM` values remain in exported backups.
- When opened with an internet connection, the demo checks the latest stable GitHub Release in the background. Open **도구 → 데모 업데이트** (Tools → Demo update) to see the current/latest versions and status or check manually. An **업데이트하기** (Update) button appears when a newer stable version is available.
- On the hosted web demo, the update flow temporarily saves the current backup in browser storage, opens the new version and restores the backup. For important settings, export a JSON backup first as well.
- A downloaded HTML file cannot overwrite itself. Use the update dialog to save a JSON backup, download and open the new HTML, then import the backup.
- Each update contains the complete demo, including parameter definitions, descriptions and menu locations. Official upstream carrot-wip commits are not imported automatically. A maintainer must review upstream changes and publish a new demo Release before it appears here.
- Editing remains available when offline or when GitHub is rate-limited, times out, or has no published release. Prereleases are excluded from normal updates.

### Scope

The embedded upstream definitions currently include **250 parameters** and **341 vehicle names in Modern or 334 in Legacy**. Features that require a device connection—drive controls, logs, terminal and live device settings—are not available. The demo does not invent descriptions when the upstream definition has none.

The demo does not automatically track changes in upstream carrot-wip. Restore compatibility was checked with the official code and a test parameter store; a physical Comma restore and post-restart readback are separate checks.

### Privacy and license

Parameter backups are not uploaded to GitHub. When online, the demo only queries the public GitHub Releases API to check for updates. No GitHub token or device connection details are embedded in the demo.

This demo references settings, vehicle documents and WebCarrot UI from comma.ai openpilot and opendbc. Upstream copyright and MIT license notices are included in [LICENSE](LICENSE) and [LICENSE.opendbc](LICENSE.opendbc). This is not an official WebCarrot distribution; review backup contents before applying them to a device.

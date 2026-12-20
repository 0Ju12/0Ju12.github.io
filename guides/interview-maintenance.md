# 면접 준비 앱: 기록·녹음·자료 상태 개선

## 변경 내용

- `templates/interview/`에 저장·백업 병합, 질문, 모의 면접, 발표, 자소서, 공채, 이력서, 알고리즘, NCS, 음성 분석, 자료 상태 모듈 분리.
- 모듈은 Jinja include로 빌드 시 합쳐집니다. 개인 질문·답변을 외부 JS 파일로 내보내지 않습니다.
- 기존 `interview-app-v1` 기록과 v1 백업 유지. 별표 변경 시각, 빈 메모, 지원 카드·수동 알고리즘 기록의 삭제 이력을 보존합니다. 백업은 검증 후 복사본에 병합하여 실패 시 기존 기록을 유지합니다.
- 전체 초기화 이전 백업의 의도치 않은 복원을 차단합니다. 예전 백업을 의도적으로 복원해야 하면 초기화하지 않은 별도 브라우저에서 가져오세요.
- 같은 브라우저의 다른 탭에서 변경한 기록은 storage 이벤트로 병합합니다. 다른 기기 사이에는 여전히 백업 파일이 필요하며 클라우드 동기화 서버는 추가하지 않습니다.
- 녹음은 dataavailable/stop 이벤트 후 재생합니다. 권한 승인을 기다리는 동안 취소하거나 화면을 바꾸면 나중에 열린 마이크도 종료합니다. 녹음별 스트림·청크를 격리합니다. 브라우저가 종료 이벤트를 보내지 않으면 8초 후 자원을 해제하고 녹음 없이 진행합니다.
- 음성 받아쓰기는 최종 종료 이벤트를 기다립니다(브라우저가 응답하지 않으면 2초 후 현재 결과 사용). 음성 인식은 브라우저 제공자의 서버 처리가 포함될 수 있습니다.
- `자료 현황`에 빌드 시각, 원본별 확인일, 최신 배포 여부 표시. 7일이 지난 확인일은 재확인 안내. 분석 방식은 규칙 기반이며 AI 채점·OPIc 등급 판정이 아님을 표시합니다.
- `docs/interview/version.json`은 배포 버전과 빌드 시각만 담습니다. 개인 본문이나 질문 수는 포함하지 않습니다. 실시간 원본 동기화 기능은 아닙니다.

## 적용

1. 배포 전 현재 앱의 `도구 → 기록 · 기기 옮기기`에서 백업하세요.
2. 패치 파일을 저장소 루트에서 `git apply interview-improvements.patch`로 적용하거나 ZIP의 `changes/` 파일을 동일한 경로에 복사하세요. 패치는 함께 제공한 BASE_COMMIT.txt 기준입니다. 다른 수정과 충돌하면 `git apply --check`로 먼저 확인하세요.
3. 커밋 후 main에 반영하면 기존 GitHub Actions가 테스트·빌드·암호화·배포합니다. `PRIVATE_KEY`, `STUDY_PASSWORD` 또는 `PRIVATE_PASSWORD`는 기존 설정을 사용합니다. 비밀 값을 공유할 필요가 없습니다.
4. 배포 후 `/interview/index.html`에서 잠금을 해제하고 `자료 현황`을 열어 새 빌드 시각을 확인하세요. 생성된 docs 파일을 수동으로 덮어쓸 필요가 없습니다.

## 검증 명령

Python: `pip install jinja2 pyyaml markdown cryptography pypdf`

- `node --test tests/interview.test.cjs`
- `python -m unittest discover -s tests -p 'test_*.py'`
- `python tests/render_interview_fixture.py`
- `npm install playwright@1.47.2 && npx playwright install --with-deps chromium`
- `node tests/interview-browser.cjs`
- `node tests/desk-bridge-browser.cjs` (네오 업무실 연결: 요약·메뉴 열기·받은 자료 적용)
- `python tests/render_illustrated_fixture.py --library` → `node tests/illustrated-browser.cjs`

브라우저 테스트 전에는 위 두 `render_*_fixture.py`를 **매번 다시 실행**합니다. `work/`의 예전 fixture가 지금은 없는 이미지를 가리키면 illustrated 테스트가 이미지 디코딩 오류로 실패합니다. 로케일이 비어 있는 컨테이너(`LANG` 미설정)에서는 Chromium이 한글 파일 이름을 `download`로 바꾸므로, `interview-browser.cjs`가 실행 시 `LANG=C.UTF-8`을 스스로 지정합니다.

설치된 Chromium을 쓰려면 `CHROMIUM_PATH=/usr/bin/chromium`을 지정합니다. 브라우저 테스트는 합성 질문 한 개로 실행하며 개인키·실제 개인 답변을 읽지 않습니다. 음성 장치 이벤트는 단위 테스트에서 모의합니다. 실제 마이크와 브라우저 제공자 음성 인식 품질은 사용자 기기에서 확인해야 합니다.

## 자료 기반 1분 답변 초안

패치에 `content/private_sealed/interview_drafts_json.sealed.json`이 포함되어 있습니다. 이 파일은 저장소의 기존 공개키로 잠갔으며, 배포가 기존 PRIVATE_KEY로 풀어 질문에 합칩니다. 비밀번호나 개인키를 공유하지 않아도 됩니다.

초안을 로컬에서 다시 수정할 때 개인 초안 파일은 공개 저장소에 평문으로 커밋하지 않습니다. 별도 다운로드한 `interview_drafts.json`을 로컬 `content/private/interview_drafts.json`에 넣고 `python scripts/private_seal.py interview_drafts.json`으로 잠근 결과만 커밋하세요. 빌드에서 기존 `PRIVATE_KEY`로 복호화해 다른 질문과 합칩니다.

앱의 `내 답변 초안`에서 답변을 편집하면 브라우저에 자동 저장되고 모의 면접의 비교 답변에도 반영됩니다. `원래 초안으로`는 배포에 포함된 초안으로 되돌립니다. 편집 내용은 기존 기록 백업에 포함되며 JSON/Markdown으로 별도 내보낼 수도 있습니다. JSON 가져오기는 ID 또는 정확히 같은 질문으로 매칭한 답변만 바꾸며, 알 수 없는 질문은 건너뛰었다고 표시합니다.

기존 암호화된 개인 질문은행의 원문 전체를 읽은 것은 아닙니다. 이번 새 초안집은 공개 포트폴리오·회고·AI 글·회사별 준비 자료를 기반으로 작성했습니다. 실전 답변 전에 본인의 의사, 역할, 최신 자격과 채용 정보를 확인하세요. 예상 소요 시간은 글자 수 기반의 참고값입니다.

## OPIc 실전 모드

기존 유형별 2분 랜덤 연습 대신 `OPIc 실전` 메뉴를 사용하세요. 사전 설문·난이도·장치 확인 뒤 40분 전체 타이머, 두 번 청취, 7문항 후 난이도 재조정, 시험 종료 후 녹음 복습·ZIP 내보내기를 제공합니다. 공식과의 차이와 저장 방식은 `guides/opic-simulation.md`에 명시했습니다.

## 저장·자기소개서·발표자료 개편

- 입력 즉시 저장하며 저장 시각과 실패 상태를 화면 위에 표시합니다. 서버나 GitHub로 개인 기록을 전송하지 않습니다.
- 저장 전 직전 기록을 `interview-app-v1:recovery`에 남깁니다. 저장 공간이 부족하면 복구본 생성 실패와 별개로 본 저장을 시도합니다. 손상된 JSON을 발견하면 자동 덮어쓰기를 멈춥니다. 브라우저 데이터 자체가 삭제되면 파일 백업 없이 복원할 수 없습니다.
- 자소서는 질문 해시 ID를 사용하고 기존 e0… 기록을 최초 연결 시 보존합니다. 기존 글이 빈 문자열이어도 새 초안으로 덮어쓰지 않습니다. 편집 시작·수동 저장 시 최근 5개 버전을 남깁니다.
- 30개 수정용 초안은 공개 portfolio/prep/case_notes 데이터만 사용해 빌드합니다. 확인되지 않은 상황·회사 정보는 대괄호로 남기며 제출용 완성본으로 표시하지 않습니다.
- 발표는 직무별 1분 자기소개 2개, 직무별 5분 발표 2개, 프로젝트 9개로 구성합니다. 목표 시간과 글자 수 추정 시간을 구분합니다. 제목·핵심 문장·발표 대본을 수정하면 발표자 모드·PDF·PPTX에 반영됩니다.
- 기존 비공개 미리보기의 답변 JSON은 ‘내 답변 초안 → 수정한 JSON 가져오기’로 옮깁니다. 처음 보는 질문도 로컬 질문으로 추가하며 전체 기록 백업에도 포함됩니다. 개인 초안 파일 자체는 공개 저장소에 추가하지 않습니다.
- `tests/career-browser.cjs`는 입력 직후 이동·새로고침, 기존 글 유지, 자소서 이전 버전, 발표 수정·PPTX·파일 백업, 질문 가져오기, 저장 공간 부족과 손상 복구를 검사합니다.

## 그림을 포함한 장문 발표 (2026-11-16)

- `scripts/presentation_long.py`는 공개 회고 원문과 기존 프로젝트 그림·사진을 사용해 13개 발표를 각각 5~10분으로 구성합니다. 1분 자기소개와 3분 발표로 표시하던 분량을 경험 소개·직무·프로젝트 장문 발표로 바꿨습니다.
- 원본 이미지, 외부 참고 사진, 재구성 개념도, 기존 지표를 다시 그린 차트를 구분합니다. 외부 사진은 저자·라이선스·원문 URL을 표시합니다.
- 도식 SVG와 수치 비교 차트는 `scripts/presentation_assets.py`에서 재생성할 수 있습니다. 차트 재생성에만 matplotlib이 필요하며, 배포 빌드에서는 커밋된 SVG를 사용합니다. 실제로 측정하지 않은 학습 곡선을 생성하지 않습니다.
- PPTX 내보내기는 원본 이미지의 종횡비를 유지하고 SVG를 PNG로 변환해 포함합니다. 이미지를 읽지 못하면 조용히 빼고 성공으로 표시하지 않습니다. 대본·권장 시간·이미지 출처·내용 근거를 발표자 메모에 넣습니다.
- 기존 브라우저의 수정본은 자동으로 덮어쓰지 않습니다. 새 원본의 revision이 다르면 안내하고, 사용자가 백업 후 [새 5~10분 원본 적용]을 선택할 수 있습니다.
- `tests/illustrated-browser.cjs`는 공개 자료만 사용한 work/illustrated fixture에서 전체 슬라이드·사진을 모바일/데스크톱으로 확인하고 실제 PPTX 13개를 내려받습니다. 비공개 원문·키를 사용하지 않습니다.
- Google Drive 플러그인의 설치 상태는 확인했으나 이 작업에서 파일 읽기 도구가 제공되지 않아 Drive 원문은 사용하지 않았습니다.

## 진단 실행 계획 (#/plan, 2026-12-20)
취업역량진단 결과를 2주 단위 행동으로 옮긴 화면입니다. 메뉴는 `지원 › 실행 계획`, 홈 위쪽 카드에서도 열립니다.
- 할 일·CS 개념 5개·목표치: `data/prep.yaml`의 `plan` (공개 저장소라 점수 없이 행동만 적음). 주간 칸에 `hours`(취업 준비 시간) 추가.
- 진단 점수: `content/private/diagnosis.json`(평문, 커밋 금지) → `python3 scripts/private_seal.py diagnosis.json` → 잠긴 묶음만 커밋. 배포 빌드가 `PRIVATE_KEY`로 풀어 `D.prep.baseline`에 넣고, 없으면 점수 칸만 숨깁니다.
- 숫자는 기존 기록에서 셉니다: 지원 보드 카드가 '서류'에 들어간 날 = 제출일(`hist.doc`), '인적성·코테' 이상 = 서류 통과, 탈락은 `dropFrom`으로 어느 단계였는지 남김. 면접 경험 = 보드 '면접' + 모의 면접.
- 새로 쓰는 기록(할 일 체크·피드백·CS 한 문단·고정 블록·2주 점검)은 `S.plan`에 키마다 `{ts}`로 저장해 기존 백업·기기 옮기기·Drive 동기화를 그대로 탑니다. 지운 피드백은 `{del:true}`로 남습니다.
- 검증: `node --test tests/interview.test.cjs`, `python tests/render_interview_fixture.py && node tests/interview-browser.cjs`(안에서 `tests/plan-browser.cjs` 실행).

// 할 수 있는 일: every job NEO takes, drawn as what goes in, who works on it and what comes out.
// One file for two places: docs/neo/guide.js in the site and neo_guide.js in the PC app are the same bytes. Change both together.
// It is public, so every example is made up. It knows no address and no record: the page around it hands over `live` and `act`.
//   live = { here: 'phone' | 'pc', files: true when the PC takes files from the phone, pc: 'on' | 'off' | '', needs: ['github', 'sandbox', …] | null, done: { mode: count } | null }
//   act  = { start(job), open(job), go(id) where the page has no address of its own for a job }
// at:   both  asked from the phone or the PC, the PC does it     pc    only on the PC's own screen
//       here  works on this screen, PC on or off                 auto  runs by itself while the PC is on
// use:  how much of the AI limits one go takes. 0 none, 1 one call, 2 three to six, 3 seven or more (README of the PC app)
export const FIELDS = [
  { id: 'ask', name: '묻고 정하기', icon: 'M4 5h16v11H11l-4.5 3.5V16H4zM8 9h8M8 12h5' },
  { id: 'dig', name: '조사와 분석', icon: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.4 15.4 20 20M8 12v-2M10.5 12V8M13 12v-3' },
  { id: 'career', name: '취업 준비', icon: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16' },
  { id: 'code', name: '코드', icon: 'M8.5 7.5 4 12l4.5 4.5M15.5 7.5 20 12l-4.5 4.5M13.5 5l-3 14' },
  { id: 'auto', name: '저절로 하는 일', icon: 'M5 12a7 7 0 0 1 12-4.9L19 9M19 4.5V9h-4.5M19 12a7 7 0 0 1-12 4.9L5 15M5 19.500V15h4.500' },
  { id: 'keep', name: '기억하기', icon: 'M6 4h12v16l-6-4-6 4zM9.500 8.500h5M9.500 11.500h3' },
];
export const NEED = {
  programs: 'PC에 ChatGPT와 Claude 프로그램 설치', models: 'PC에서 ChatGPT와 Claude 로그인', git: 'PC에 Git 설치',
  github: 'PC의 네오를 GitHub에 연결하기', sandbox: 'AI가 쓴 코드를 따로 돌려 볼 안전한 공간',
};
const WHO = { me: '나', neo: '네오', gpt: 'ChatGPT', claude: 'Claude', gemini: 'Gemini', all: '쓸 수 있는 AI들' };

export const JOBS = [
  { id: 'quick', field: 'ask', name: '바로 답 듣기', line: '번역, 글 다듬기, 짧은 질문처럼 금방 끝나는 일이에요.', at: 'both', use: 1, mode: 'claude',
    scene: ['say:이 문장,다듬어 줘', 'one:claude', 'answer'], caps: ['한 줄로 부탁', 'AI 하나가 답', '바로 쓸 글'],
    task: '아래 글을 자연스럽게 다듬어 주세요. 뜻은 그대로 두고, 바꾼 곳을 알려 주세요.\n\n[다듬을 글]',
    steps: [['me', '부탁할 내용을 적어요.'], ['claude', '한 번에 답을 써요.'], ['neo', '답을 업무 기록에 남겨요.']],
    sample: { edit: { before: '데이터를 정리하는 작업을 진행했습니다.', after: '흩어진 데이터를 한 표로 정리했습니다.', why: ['무엇을 했는지 바로 보이게 바꿨어요.'] } },
    know: '다른 AI가 검토하지 않아요. 중요한 글이면 토론이나 자기소개서 고치기로 맡겨 주세요.' },
  { id: 'decide', field: 'ask', name: '두 AI가 토론해서 정하기', line: '중요한 선택을 ChatGPT와 Claude가 따로 생각한 뒤 서로 따져 봐요.', at: 'both', use: 3, mode: 'debate',
    scene: ['say:A와 B 중,뭐가 나아?', 'talk', 'versus'], caps: ['고민을 적기', '서로 따지고 고침', '추천과 남은 걱정'],
    task: '[A]와 [B] 중 무엇을 먼저 할지 정해 주세요.\n\n[지금 상황과 중요하게 보는 것]\n\n표로 비교하고, 추천과 그 이유, 아직 확실하지 않은 점을 나눠 주세요.',
    steps: [['me', '고민과 상황을 적어요.'], ['gpt', '서로의 답을 보지 않고 따로 생각해요.', 'claude'], ['claude', '좋은 답의 기준을 정하고 초안에 점수를 매겨요.'], ['gpt', '지적을 받아들이거나 근거를 대고 반박하며 고쳐요.'], ['neo', '점수가 더 오르지 않으면 멈추고, 풀리지 않은 점은 따로 적어요.']],
    sample: { versus: { heads: ['자격증 먼저', '프로젝트 먼저'], rows: [['걸리는 기간', '3주', '5주'], ['면접에서 할 말', '적음', '많음'], ['마감과 맞나', '맞음', '빠듯함']], pick: 1, note: '남은 걱정: 두 번째 회사의 마감일이 아직 확실하지 않아요.' } },
    know: 'AI를 여러 번 불러서 남은 사용량을 많이 써요.' },
  { id: 'files', field: 'ask', name: '문서와 사진 읽고 정리하기', line: 'PDF, 엑셀, 한글(HWPX), PPT, 사진을 읽고 필요한 것만 뽑아요.', at: 'both', use: 2, mode: 'pair', attach: true, path: 'PC의 네오에서 새 업무 요청을 열고 파일을 붙이면 돼요.',
    scene: ['files', 'pass', 'marks'], caps: ['파일 붙이기', '읽고 서로 확인', '요점과 할 일'],
    task: '첨부한 파일을 읽고 정리해 주세요.\n- 핵심 다섯 줄\n- 내가 해야 할 일과 날짜\n- 파일에서 확인되지 않는 것',
    steps: [['me', '파일을 붙여요. 한 번에 5개까지예요.'], ['neo', '문서를 AI가 읽을 수 있는 글로 바꿔요.'], ['gpt', '요점을 뽑아 초안을 써요.'], ['claude', '빠진 것이 없는지 검토해요.']],
    sample: { marks: [['ok', '제출 서류는 세 가지', '3쪽'], ['ok', '접수는 1월 15일 18시까지', '5쪽'], ['part', '사진 크기는 적혀 있지 않음', '담당자에게 확인']] },
    know: '문서는 하나에 5MB까지예요. 폰에서 붙인 파일은 내 비공개 저장소를 거쳐 PC로 가고, 받은 뒤에 지워요. 내용은 PC의 AI가 읽어요.' },
  { id: 'make', field: 'ask', name: '발표 자료, Word, Excel 만들기', line: '적은 내용이나 붙인 파일로 바로 열어 쓸 수 있는 파일을 만들어요.', at: 'both', use: 2, mode: 'pair', attach: true, fresh: true, make: 'pptx',
    scene: ['say:발표 자료,만들어 줘', 'pass', 'deck'], caps: ['내용과 자료', '구성하고 검토', '열어 쓰는 파일'],
    task: '[무엇에 대한 발표인지, 누가 듣는지, 몇 분인지]로 발표 자료를 만들어 주세요.\n\n[넣을 내용이나 붙인 파일에 대한 설명]\n\n숫자는 그래프로 보여 주고, 장마다 말할 내용을 발표자 메모에 적어 주세요.',
    steps: [['me', '내용을 적고 필요하면 사진이나 문서를 붙여요.'], ['gpt', '무엇을 어떤 순서로 보여 줄지 정해요.'], ['claude', '빠진 것과 지어낸 것이 없는지 검토해요.'], ['neo', '파일을 만들고, 다시 열어 글이 다 들어갔는지 봐요.'], ['me', '폰이나 PC에서 받아요. 고칠 곳을 말하면 새 버전이 나와요.']],
    sample: { list: [['1장', '매일 채점하니 오차가 보였습니다', '표지 다음'], ['2장', '겨울로 갈수록 오차가 커졌습니다', '막대그래프'], ['3장', '자료가 점수가 되기까지', '네 단계 그림']] },
    know: 'Excel은 계산식이 살아 있어요. 자료에 없는 숫자는 "확인 필요"로 적어요. 디자인은 네오가 정한 한 가지예요.' },

  { id: 'research', field: 'dig', name: '웹에서 조사해 보고서 받기', line: '여러 AI가 질문을 나눠 찾고, 네오가 출처를 직접 열어 확인해요.', at: 'both', use: 3, mode: 'research', web: true,
    scene: ['say:이 회사,알아봐 줘', 'fan', 'report'], caps: ['궁금한 것 적기', '나눠서 찾기', '출처 붙은 보고서'],
    task: '[회사나 주제]를 조사해 주세요. 최근 1년의 중요한 소식, 데이터 조직과 쓰는 기술, 지원자가 알아야 할 점을 출처와 함께 정리해 주세요.',
    steps: [['me', '궁금한 것을 적어요.'], ['claude', '조사할 질문을 2~5개로 나눠요.'], ['all', '질문을 나눠 맡아 동시에 찾아요.'], ['neo', '인용한 페이지를 직접 열어 그 말이 정말 있는지 봐요.'], ['claude', '출처 번호를 붙여 보고서를 써요.'], ['gpt', '숫자와 주장을 다시 맞춰 봐요.']],
    sample: { report: { lines: [['예시전력은 올해 데이터 조직을 새로 만들었어요.', 1], ['신입 채용은 봄과 가을에 있었어요.', 2]], sources: [['ok', '회사 소식 페이지', '원문에 같은 말이 있어요'], ['part', '채용 기사', '숫자만 확인했어요']] } },
    know: '출처를 열지 못한 내용에는 "원문 미확인"이라고 적어요.' },
  { id: 'data', field: 'dig', name: '데이터 파일 분석하기', line: '엑셀이나 CSV를 주면 실제로 계산해서 표와 그래프로 보여 줘요.', at: 'both', use: 2, mode: 'analyze', attach: true, path: 'PC의 네오에서 새 업무 요청을 열고 파일을 붙인 뒤, 처리 방식에서 분석을 고르면 돼요.',
    scene: ['grid', 'sql', 'chart'], caps: ['파일과 궁금한 점', 'SQL로 진짜 계산', '그래프와 설명'],
    task: '첨부한 데이터에서 알고 싶은 것: [예: 달마다 얼마나 늘었는지, 이상한 값은 없는지]\n\n결과를 그래프와 쉬운 설명으로 보여 주세요.',
    steps: [['me', '파일을 붙이고 알고 싶은 것을 적어요.'], ['gpt', '분석 계획과 SQL을 써요.'], ['neo', '그 SQL을 PC에서 실제로 돌려 숫자를 얻어요.'], ['gpt', '나온 숫자로만 설명을 써요.'], ['claude', '설명과 숫자가 맞는지 대조해요.']],
    sample: { bars: { title: '달마다 발전량', rows: [['9월', '310', .62], ['10월', '420', .84], ['11월', '500', 1], ['12월', '455', .91]], note: '11월이 가장 많았고, 12월은 9% 줄었어요.' } },
    know: '파일은 5개, 합쳐서 15MB까지예요. 원본은 바꾸지 않아요. 계산한 표는 CSV로 받을 수 있어요.' },

  { id: 'briefing', field: 'career', name: '아침마다 채용 소식 받기', line: '새 공고에서 접수 중인지와 연봉을 확인해 아침에 모아 둬요.', at: 'here', use: 0, open: { phone: '#prep/career', pc: 'career' }, go: '오늘 소식 보기',
    scene: ['clock', 'neo', 'posts'], caps: ['매일 아침', '접수와 연봉 확인', '볼 만한 공고'],
    steps: [['neo', '아침마다 새로 모은 공고를 받아요.'], ['neo', '접수 중인지, 연봉이 적혀 있는지 나눠요.'], ['me', '폰이나 PC에서 보고 고르기만 해요.']],
    sample: { list: [['D-3', '예시전력 데이터 엔지니어', '접수와 연봉 확인'], ['D-9', '샘플에너지 분석가', '연봉은 확인 필요']] },
    know: 'PC가 꺼져 있어도 폰에 와요.' },
  { id: 'posting', field: 'career', name: '채용 공고 뜯어보기', line: '공고의 조건을 내 경험과 하나씩 맞춰 봐요.', at: 'both', use: 2, mode: 'pair', web: true,
    scene: ['job', 'pass', 'marks'], caps: ['공고 붙여 넣기', '조건을 대조', '맞는 점, 부족한 점'],
    task: '아래 채용 공고를 분석해 주세요.\n- 필수와 우대 조건을 표로 정리\n- 내 경험과 맞는 점, 부족한 점과 채우는 방법\n- 지원서와 면접에서 강조할 말\n\n[공고 본문 또는 링크]\n\n[내 경험 요약]',
    steps: [['me', '공고와 내 경험을 붙여 넣어요.'], ['gpt', '조건을 표로 나누고 하나씩 맞춰 봐요.'], ['claude', '부풀린 말이 없는지 검토해요.'], ['gpt', '지적을 반영해 고쳐요.']],
    sample: { marks: [['ok', 'SQL로 데이터 다루기', '프로젝트 두 개로 말할 수 있어요'], ['part', '클라우드 경험', '배포해 본 일을 더 자세히 적기'], ['no', 'Spark 사용', '마감 전에 작은 실습 하나 해 보기']] },
    know: '합격할지는 예측하지 않아요.' },
  { id: 'essay', field: 'career', name: '자기소개서 고치기', line: '문항에 맞게 고치고, 왜 고쳤는지도 알려 줘요.', at: 'both', use: 2, mode: 'pair',
    scene: ['sheet:자소서', 'pass', 'diff'], caps: ['문항과 내 글', '고치고 검토', '고친 글과 이유'],
    task: '[지원 회사와 직무]\n\n[자기소개서 문항과 글자 수 제한]\n\n[내가 쓴 답변]\n\n문항에 맞게 고쳐 주세요. 근거 없는 숫자나 과장은 짚어 주고, 고친 글과 고친 이유를 함께 보여 주세요.',
    steps: [['me', '문항, 글자 수, 내 글을 넣어요.'], ['gpt', '문항에 맞춰 고친 글을 써요.'], ['claude', '과장과 빠진 내용을 찾아 지적해요.'], ['gpt', '지적을 반영해요. 많아야 두 번이에요.']],
    sample: { edit: { before: '열정적으로 프로젝트를 이끌었습니다.', after: '세 명이 쓰던 표 형식을 하나로 맞춰 정리 시간을 줄였습니다.', why: ['한 일을 그대로 적었어요.', '줄어든 시간은 숫자로 확인해서 넣어 주세요.'] } },
    know: '없는 경험은 지어내지 않아요. 확인할 숫자는 표시해 둬요.' },
  { id: 'draft', field: 'career', name: '지원서 초안 만들기', line: '아침에 온 공고마다 내 기록으로 이력서와 자기소개서의 빈칸을 채워 둬요.', at: 'pc', use: 0, path: 'PC의 네오에서 준비 공간의 지원을 열면 돼요.', open: { pc: 'drafts' }, go: '지원서 열기',
    scene: ['job', 'neo', 'form'], caps: ['공고 고르기', '내 기록에서 찾기', '빈칸 표시된 초안'],
    steps: [['me', '공고에서 지원서 작성을 눌러요.'], ['neo', '내 자기소개서와 기록에서 맞는 글을 골라 넣어요.'], ['neo', '기록에 없는 것은 [빈칸]으로 남겨요.'], ['me', '읽고 고친 뒤 회사에는 직접 내요.']],
    sample: { form: [['지원 직무', '데이터 엔지니어'], ['지원 이유', '에너지 데이터를 다룬 경험에서…'], ['전화번호', ''], ['입사 가능한 날', '']] },
    know: '지원서 글은 PC에만 저장돼요. 회사에 내는 일은 네오가 하지 않아요.' },
  { id: 'questions', field: 'career', name: '면접 예상 질문 뽑기', line: '회사와 내 프로젝트를 보고 나올 만한 질문과 꼬리 질문을 만들어요.', at: 'both', use: 2, mode: 'pair',
    scene: ['say:이 회사,면접이야', 'pass', 'cards'], caps: ['회사와 내 경험', '질문 만들고 검토', '질문과 답 방향'],
    task: '[회사와 직무] 면접을 준비해요. 예상 질문 10개와 답변 방향을 정리해 주세요. 기술 질문과 인성 질문을 나누고, 내 프로젝트에서 나올 꼬리 질문도 넣어 주세요.\n\n[내 경험과 프로젝트 요약]',
    steps: [['me', '회사, 직무, 내 경험을 적어요.'], ['gpt', '질문과 답변 방향을 써요.'], ['claude', '너무 뻔하거나 틀린 질문을 걸러요.'], ['me', '마음에 드는 질문은 연습하기에서 말로 연습해요.']],
    sample: { cards: [['기술', '같은 데이터를 두 번 넣어도 결과가 같게 하려면?'], ['꼬리', '그때 다른 방법은 왜 고르지 않았나요?'], ['인성', '의견이 달랐던 동료와 어떻게 정했나요?']] } },
  { id: 'practice', field: 'career', name: '면접, CS, 코딩 연습하기', line: '모의 면접부터 약한 유형 복습까지 준비 화면에서 바로 해요.', at: 'here', use: 0, open: { phone: '#prep/t/mock', pc: 'prep' }, go: '모의 면접 시작',
    scene: ['mic', 'neo', 'score'], caps: ['답해 보기', '약한 곳 기록', '점수와 복습거리'],
    steps: [['neo', '오늘 볼 질문을 꺼내 줘요.'], ['me', '답하고 스스로 점검해요.'], ['neo', '약한 유형을 기억했다가 다시 보여 줘요.']],
    sample: { bars: { title: '질문 유형별 익힘', rows: [['프로젝트', '8/10', .8], ['데이터베이스', '6/12', .5], ['네트워크', '2/9', .22]], note: '네트워크부터 다시 보면 좋아요.' } } },

  { id: 'review', field: 'code', name: '코드 검토받기', line: '틀리게 움직이는 곳과 위험한 곳부터 찾아 고치는 예를 보여 줘요.', at: 'both', use: 2, mode: 'pair',
    scene: ['code', 'pass', 'issues'], caps: ['코드 붙여 넣기', '찾고 다시 확인', '문제와 고친 예'],
    task: '[검토할 코드]\n\n[이 코드가 하려는 일]\n\n실제로 틀리는 동작과 보안, 데이터가 사라질 위험부터 찾아 주세요. 지적마다 위치, 문제가 생기는 조건, 고치는 예를 붙여 주세요.',
    steps: [['me', '코드와 하려는 일을 적어요.'], ['gpt', '문제가 될 곳을 찾아요.'], ['claude', '정말 문제인지 다시 봐요.'], ['gpt', '고친 예를 붙여 정리해요.']],
    sample: { code: [['rows = load(day)', ''], ['save(rows)', '같은 날을 두 번 돌리면 두 번 저장돼요'], ['send_report()', '']] },
    know: '코드를 직접 고치거나 올리지는 않아요.' },
  { id: 'build', field: 'code', name: '두 AI가 따로 만들고 비교하기', line: '같은 일을 ChatGPT와 Claude가 각자 구현하면 나은 쪽을 골라요.', at: 'pc', use: 2, mode: 'compete', path: 'PC의 네오에서 새 업무 요청을 열고 처리 방식에서 비교 구현을 고르면 돼요.', needs: ['git', 'github', 'sandbox'],
    scene: ['repo', 'race', 'twins'], caps: ['고칠 저장소', '각자 구현', '나란히 비교'],
    task: '[고치고 싶은 것]\n\n[끝났다고 볼 기준]',
    steps: [['me', '저장소와 고칠 내용을 적어요.'], ['gpt', '서로 보지 않고 각자 만들어요.', 'claude'], ['neo', '두 코드를 따로 시험해요.'], ['claude', '서로의 코드를 검토하고 점수를 매겨요.', 'gpt'], ['me', '마음에 드는 쪽만 골라 올려요.']],
    sample: { versus: { heads: ['ChatGPT 코드', 'Claude 코드'], rows: [['시험', '통과', '통과'], ['상대가 준 점수', '7.5', '8.5'], ['바꾼 줄', '64', '41']], pick: 1 } } },
  { id: 'experiment', field: 'code', name: '새 기술 직접 실험해 보기', line: '모은 후보 중 하나를 승인하면 작은 코드를 만들어 시험해요.', at: 'pc', use: 3, count: 'experiment', needs: ['programs', 'models', 'git', 'github', 'sandbox'], open: { phone: '#lab', pc: 'radar' }, go: '실험실 보기',
    scene: ['bulb', 'pass', 'tube'], caps: ['후보 승인', '만들고 검토', '시험한 결과'],
    steps: [['me', '실험 후보를 읽고 승인해요.'], ['gpt', '작은 실험 코드를 만들어요.'], ['claude', '코드를 검토해요.'], ['neo', '따로 떨어진 공간에서 시험을 돌려요.'], ['me', '결과를 보고 쓸지 정해요.']],
    sample: { marks: [['ok', '실험 코드 만들기', '폴더 하나'], ['ok', '시험 통과', '6개 중 6개'], ['part', '쓸 만한가', '내가 정하기']] } },

  { id: 'videos', field: 'auto', name: 'AI 영상 골라 분석하기', line: '정해 둔 유튜브 채널에서 새 영상을 찾아 쓸 만한지 점수를 매겨요.', at: 'auto', use: 2, count: 'radar-pair', open: { phone: '#lab/radar', pc: 'radar' }, go: '분석한 영상 보기',
    scene: ['video', 'pass', 'card'], caps: ['하루 세 번 찾기', '초안과 검토', '요약과 점수'],
    steps: [['neo', '8시, 14시, 19시에 새 영상을 찾아요.'], ['gpt', '무슨 기술인지 정리해요.'], ['claude', '웹에서 근거를 찾아 검토해요.'], ['neo', '관련도 점수와 해 볼 만한 실험을 남겨요.']],
    sample: { card: { title: '에이전트가 스스로 시험을 짜는 방법', sub: '예시 채널, 12월 20일', score: 4, text: '작은 시험부터 만들게 하면 실수를 빨리 찾아요. 내 프로젝트의 데이터 점검에 써 볼 만해요.' } },
    know: '유튜브가 자막을 막아서, 지금은 제목과 웹 검색으로 짐작한 분석이에요.' },
  { id: 'github', field: 'auto', name: '뜨는 GitHub 저장소 모으기', line: '하루에 한 번 별이 많이 늘어난 저장소를 순위로 보여 줘요.', at: 'auto', use: 1, open: { phone: '#lab/github', pc: 'ghrank' }, go: '오늘 순위 보기',
    scene: ['clock', 'neo', 'ranks'], caps: ['하루 한 번', '별과 언어 집계', '순위와 관심사'],
    steps: [['neo', '아침에 순위를 모아요.'], ['neo', '어제와 비교해 얼마나 늘었는지 세요.'], ['claude', '오늘의 흐름을 몇 줄로 요약해요.'], ['me', '궁금한 저장소는 분석을 맡겨요.']],
    sample: { bars: { title: '오늘 늘어난 별', rows: [['sample/tiny-etl', '+820', 1], ['demo/plot-kit', '+540', .66], ['test/query-lens', '+310', .38]], note: '관심사와 맞는 저장소에는 표시가 붙어요.' } } },
  { id: 'routine', field: 'auto', name: '정한 시간에 반복하기', line: '자주 하는 부탁을 저장해 두면 정한 시간에 스스로 시작해요.', at: 'auto', use: -1, open: { phone: '#ask/saved', pc: 'skills' }, go: '저장한 부탁 보기',
    scene: ['clock', 'neo', 'week'], caps: ['요일과 시간', '제시간에 시작', '쌓이는 결과'],
    steps: [['me', 'PC에서 부탁을 스킬로 저장해요.'], ['me', '매일, 평일, 매주 중에 고르고 시간을 정해요.'], ['neo', '그 시간이 되면 스스로 시작해요.'], ['neo', '꺼져 있어 놓친 일은 다시 켜면 한 번 해요.']],
    sample: { list: [['매일 08:00', '어제 배운 것 복습 질문', '다음은 내일 아침'], ['매주 월 09:00', '신입 데이터 채용 흐름', '다음은 월요일']] },
    know: '시간을 정하는 것은 PC에서 해요. 폰에서는 저장한 부탁을 바로 실행할 수 있어요.' },
  { id: 'haewon', field: 'auto', name: '해원이 남긴 일 이어받기', line: 'ChatGPT의 해원이 맡긴 일을 읽고, 실행을 누르면 네오가 이어서 해요.', at: 'both', use: -1, open: { phone: '#home', pc: 'today' }, go: '맡긴 일 보기',
    scene: ['mail', 'pass', 'answer'], caps: ['해원이 남긴 일', '읽고 실행 누르기', '함께 보는 결과'],
    steps: [['gpt', '해원이 할 일을 남겨요.'], ['me', '내용을 읽고 실행을 눌러요.'], ['neo', '이어서 처리하고 결과를 해원도 볼 수 있게 남겨요.']],
    sample: { list: [['기다리는 중', '이번 주 공고를 표로 정리', '읽고 실행을 눌러 주세요']] },
    know: '남긴 일은 누르기 전에는 시작하지 않아요.' },

  { id: 'notes', field: 'keep', name: '메모 남기기', line: '떠오른 생각을 한 줄 적으면 폰과 PC에 같이 남아요.', at: 'here', use: 0, open: { phone: '#notes', pc: 'notes' }, go: '메모 열기',
    scene: ['pen', 'neo', 'note'], caps: ['한 줄 적기', '폰과 PC에 저장', '끝나면 체크'],
    steps: [['me', '홈에서 한 줄 적어요.'], ['neo', '인터넷이 없으면 폰에 두었다가 나중에 보내요.'], ['me', '끝난 메모는 체크해요.']],
    sample: { marks: [['part', '포트폴리오 그림 순서 바꾸기', '오늘 09:10'], ['ok', '자격증 일정 확인', '끝냄']] } },
  { id: 'search', field: 'keep', name: '지난 기록 찾기', line: '예전에 맡긴 일, 메모, 정리한 글을 낱말로 한 번에 찾아요.', at: 'here', use: 0, open: { phone: '#search', pc: 'brain' }, go: '기록 찾기',
    scene: ['say:그때 그,정리 뭐였지', 'neo', 'find'], caps: ['기억나는 낱말', '기록 모두 뒤지기', '찾은 곳 표시'],
    steps: [['me', '기억나는 낱말을 넣어요.'], ['neo', '업무, 메모, 위키를 한꺼번에 찾아요.'], ['me', '달이나 종류로 좁혀 열어 봐요.']],
    sample: { list: [['업무', '이번 주 배운 것 요약', '…누적 합계를 다시 정리했어요'], ['위키', '여러 번 돌려도 안전한 저장', '…같은 날짜를 두 번 넣어도']] } },
  { id: 'days', field: 'keep', name: '마감과 일정 챙기기', line: '지원한 회사의 단계와 마감을 달력에 모아 며칠 남았는지 알려 줘요.', at: 'here', use: 0, open: { phone: '#prep/deadlines', pc: 'plan' }, go: '마감 보기',
    scene: ['form', 'neo', 'days'], caps: ['지원 현황 적기', '날짜 세기', '달력과 D-day'],
    steps: [['me', '회사, 직무, 마감일을 적어요.'], ['neo', '남은 날을 세어 홈에 가장 가까운 것부터 보여 줘요.']],
    sample: { list: [['D-2', '예시전력', '서류'], ['D-9', '샘플에너지', '지원 예정']] } },
  { id: 'learn', field: 'keep', name: '나를 기억하고 맞춰 답하기', line: '끝난 일에서 나에 대해 알게 된 것을 모아, 승인한 것만 다음 답에 써요.', at: 'pc', use: 1, path: 'PC의 네오 홈에서 지식·기록을 열면 돼요.', open: { pc: 'learn' }, go: '배운 것 보기',
    scene: ['done', 'one:claude', 'brain'], caps: ['끝난 일', '알게 된 것 뽑기', '승인하면 기억'],
    steps: [['claude', '끝난 일에서 기억할 만한 것을 골라요.'], ['me', '맞는 것만 반영을 눌러요.'], ['neo', '다음 일부터 그 내용을 알고 답해요.']],
    sample: { marks: [['ok', '결과는 표를 먼저 보여 주기', '반영함'], ['part', '관심 분야는 에너지 데이터', '승인을 기다려요']] },
    know: '누르지 않은 것은 기억하지 않아요.' },
];
// What opens once something is connected on the PC. None of it is promised as working now.
export const LATER = [
  ['drive', 'Google Drive 파일 읽고 결과 저장하기', 'PC에서 Google Drive 연결'],
  ['pr', 'GitHub 저장소를 읽고 고친 코드 올리기', 'PC의 네오를 GitHub에 연결'],
  ['mail', '메일과 달력에서 면접 날짜 찾아 주기', '메일과 달력 연결'],
  ['bell', '일이 끝나면 카카오톡이나 텔레그램으로 알려 주기', '알림 보낼 곳 연결'],
  ['three', 'Gemini까지 셋이 함께 조사하고 확인하기', 'PC에 Gemini 설치와 로그인'],
  ['mic', '말로 한 답변을 글로 받아 적기', 'PC에 받아쓰기 준비'],
];

// ---- can it be done right now? ---------------------------------------------------------------------------------
export function ready(job, live) {
  if (job.attach && live.here !== 'pc' && live.files !== true) return job.fresh ? { tone: 'off', text: 'PC의 네오를 새 버전으로 바꾸면 돼요', missing: [] } : { tone: 'pc', text: 'PC의 네오에서 해요', missing: [] };
  const missing = (job.needs || []).filter(n => !live.needs || live.needs.includes(n));
  if (job.at !== 'here' && job.use && live.needs?.includes('programs') && !missing.includes('programs')) missing.unshift('programs');   // no AI on the PC, no AI work
  if (missing.length) return { tone: 'off', text: '준비가 더 필요해요', missing };
  if (job.at === 'here') return { tone: 'on', text: '지금 바로 돼요', missing };
  if (live.here === 'pc') return { tone: 'on', text: job.at === 'auto' ? '켜 두면 저절로 해요' : '지금 바로 돼요', missing };
  if (job.at === 'pc') return { tone: 'pc', text: 'PC의 네오에서 해요', missing };
  if (live.pc !== 'on') return { tone: 'wait', text: 'PC를 켜면 시작해요', missing };
  return { tone: 'on', text: job.at === 'auto' ? '켜 두면 저절로 해요' : '지금 바로 돼요', missing };
}
export const jobOf = id => JOBS.find(j => j.id === id) || null;

// ---- drawing ---------------------------------------------------------------------------------------------------
const NS = 'http://www.w3.org/2000/svg';
function s(tag, attrs = {}, ...kids) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids.flat(9).filter(x => x != null && x !== '')); return e; }
function h(tag, cls, ...kids) { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.flat(9).filter(x => x != null && x !== '' && x !== false)); return e; }
const box = (x, y, w, hh, c = 'p', r = 6) => s('rect', { x, y, width: w, height: hh, rx: r, class: c });
const line = (d, c = 'm') => s('path', { d, class: c });
const dot = (cx, cy, r, c) => s('circle', { cx, cy, r, class: c });
const word = (x, y, text, c = 't', anchor = 'middle') => s('text', { x, y, class: c, 'text-anchor': anchor }, text);
const tick = (x, y, c = 'g') => line(`M${x} ${y}l3.500 3.500 6-7`, c);
const rows = (x, y, widths, gap = 10, c = 'm') => widths.map((w, i) => line(`M${x} ${y + i * gap}h${w}`, c));
const page = (label, c = 'p') => [line('M16 2h50l14 14v66a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4z', c), line('M66 2v14h14'), label && word(39, 25, label, 't b')];

// Things drawn in a 92 by 88 field: what goes in, and what comes out.
const DRAW = {
  say: (a, b) => [line('M8 10h76a7 7 0 0 1 7 7v38a7 7 0 0 1-7 7H34L20 76V62H8a7 7 0 0 1-7-7V17a7 7 0 0 1 7-7z', 'p a'), word(46, 33, a, 't'), word(46, 50, b, 't')],
  sheet: label => [page(label), rows(22, 38, [48, 48, 40, 48, 26])],
  files: () => [s('g', { transform: 'rotate(-9 30 50)' }, box(4, 18, 44, 56), box(4, 18, 44, 15, 'fr', 4), word(26, 29.500, 'PDF', 'k'), rows(11, 43, [30, 24, 30], 9)),
    s('g', { transform: 'rotate(8 64 40)' }, box(44, 8, 44, 56), box(44, 8, 44, 15, 'fg', 4), word(66, 19.500, '엑셀', 'k'), line('M50 32h32M50 42h32M50 52h32M61 26v32M72 26v32')),
    box(30, 42, 42, 40, 'p a'), dot(41, 53, 3.500, 'a'), line('M33 76l11-13 8 8 6-6 11 11', 'a')],
  grid: () => [box(4, 10, 84, 68), line('M4 17a7 7 0 0 1 7-7h70a7 7 0 0 1 7 7v9H4z', 'fa'), word(46, 22, 'CSV', 'k'), line('M4 26h84M4 43h84M4 60h84M32 26v52M60 26v52'), rows(10, 35, [14, 10, 15], 17, 'm b'), rows(38, 35, [15, 12, 9], 17, 'a'), rows(66, 35, [10, 15, 12], 17, 'a')],
  job: () => [page('채용'), dot(26, 40, 3, 'a'), dot(26, 53, 3, 'a'), dot(26, 66, 3, 'a'), rows(35, 40, [34, 28, 34], 13)],
  clock: () => [dot(46, 44, 35, 'p a'), ...[0, 90, 180, 270].map(a => s('path', { d: 'M46 13v5', class: 'm b', transform: `rotate(${a} 46 44)` })), line('M46 24v20l13 9', 'a b')],
  mic: () => [box(34, 8, 24, 42, 'p a', 12), line('M22 38a24 24 0 0 0 48 0M46 62v14M32 77h28', 'a'), line('M8 34v14M84 34v14M14 26v30M78 26v30', 'm b')],
  code: () => [box(3, 9, 86, 70), line('M3 24h86'), dot(12, 16.500, 2, 'a'), dot(19, 16.500, 2, 'm'), rows(13, 36, [30], 1, 'a'), rows(21, 47, [44], 1), rows(21, 58, [32], 1, 'y'), rows(13, 69, [20], 1, 'a')],
  repo: () => [line('M24 22v44M24 52c0-14 42-8 42-26', 'a'), dot(24, 16, 7, 'p a'), dot(24, 72, 7, 'p a'), dot(66, 20, 7, 'p y')],
  bulb: () => [line('M46 6a25 25 0 0 1 14 45.500V62H32V51.500A25 25 0 0 1 46 6zM35 70h22M39 78h14', 'p y'), line('M38 34l8 7 8-7M46 41v20', 'y')],
  video: () => [box(3, 14, 86, 58), line('M39 31v24l21-12z', 'fr'), line('M10 64h72'), line('M10 64h26', 'r b')],
  mail: () => [box(4, 16, 84, 56, 'p a'), line('M6 20l40 28 40-28', 'a'), dot(82, 18, 9, 'fy'), word(82, 22, '1', 'k')],
  pen: () => [box(6, 14, 66, 62), rows(16, 32, [42, 30], 13), line('M44 66l4-13 30-30 9 9-30 30z', 'p a'), line('M72 29l9 9', 'a')],
  done: () => [page(''), rows(22, 26, [38, 48, 30]), dot(62, 66, 16, 'fg'), line('M54 66l6 6 10-12', 'kk')],
  // results
  answer: () => [page(''), rows(22, 28, [30], 1, 'a b'), rows(22, 41, [48, 42, 48, 30])],
  versus: () => [box(2, 8, 42, 72), box(48, 8, 42, 72, 'p g'), word(23, 26, 'A', 't b'), word(69, 26, 'B', 't b g'), rows(10, 38, [26, 18, 24], 12), rows(56, 38, [26, 26, 20], 12, 'g'), dot(84, 12, 9, 'fg'), line('M80 12l3 3.500 5.500-6.500', 'kk')],
  diff: () => [box(3, 6, 86, 34, 'p r'), rows(13, 18, [58, 40], 11, 'r'), box(3, 48, 86, 34, 'p g'), rows(13, 60, [64, 50], 11, 'g'), line('M46 38v12M42 46l4 5 4-5', 'a')],
  report: () => [page(''), rows(20, 24, [30], 1, 'a b'), rows(20, 37, [36, 40, 30], 12), ...[37, 49, 61].map((y, i) => [dot(69, y, 5.500, 'fa'), word(69, y + 3.200, String(i + 1), 'k s')]), line('M20 74h50', 'm')],
  marks: () => [box(3, 5, 86, 78), tick(12, 20), rows(30, 20, [48], 1), tick(12, 38), rows(30, 38, [40], 1), line('M12 56h10', 'y b'), rows(30, 56, [46], 1), line('M13 69l8 8M21 69l-8 8', 'r'), rows(30, 73, [34], 1)],
  chart: () => [box(3, 5, 86, 78), box(14, 48, 11, 24, 'fa', 2), box(31, 36, 11, 36, 'fa', 2), box(48, 22, 11, 50, 'fy', 2), box(65, 31, 11, 41, 'fa', 2), line('M10 72h72'), line('M19 40l17-12 18-12 17 9', 'g')],
  issues: () => [box(3, 9, 86, 70), rows(13, 24, [40], 1), box(8, 33, 76, 17, 'hr', 3), rows(13, 41.500, [44], 1, 'r'), line('M75 36.500v6M75 46v.5', 'r b'), rows(13, 60, [36, 26], 10)],
  cards: () => [s('g', { transform: 'rotate(-7 46 44)' }, box(12, 8, 62, 66)), s('g', { transform: 'rotate(5 46 44)' }, box(16, 10, 62, 66)), box(13, 14, 64, 66, 'p a'), word(45, 46, '?', 't q'), rows(24, 60, [42, 28], 9)],
  posts: () => [0, 1, 2].map(i => [box(3, 5 + i * 27, 86, 23, i ? 'p' : 'p g', 5), box(8, 10.500 + i * 27, 25, 12, i ? 'fm' : 'fg', 4), word(20.500, 19.800 + i * 27, ['D-3', 'D-9', 'D-20'][i], i ? 't s' : 'k s'), rows(40, 16.500 + i * 27, [[42], [34], [38]][i], 1)]),
  form: () => [page(''), rows(20, 26, [22], 1, 'a b'), rows(20, 38, [50, 44], 10), box(20, 56, 50, 9, 'dash', 2), box(20, 70, 34, 9, 'dash', 2)],
  deck: () => [s('g', { transform: 'rotate(-6 46 44)' }, box(10, 8, 66, 44)), box(8, 20, 76, 52, 'p a'), rows(17, 32, [34], 1, 'a b'), box(17, 52, 8, 12, 'fa', 2), box(29, 46, 8, 18, 'fa', 2), box(41, 40, 8, 24, 'fy', 2), rows(57, 46, [19, 14, 17], 8)],
  score: () => [line('M14 62a35 35 0 1 1 64 0', 'mm'), line('M14 62a35 35 0 0 1 48-46', 'aa'), word(46, 52, '7/10', 't b'), word(46, 76, '다시 볼 것 3', 't')],
  twins: () => [box(2, 10, 42, 68), box(48, 10, 42, 68, 'p g'), rows(9, 24, [22, 28, 18, 26], 13, 'c1'), rows(55, 24, [28, 20, 26, 14], 13, 'c2')],
  tube: () => [line('M36 6h20M40 6v28L20 72a7 7 0 0 0 6 10h40a7 7 0 0 0 6-10L52 34V6', 'p a'), line('M31 56h30l8 15a6 6 0 0 1-5 7H28a6 6 0 0 1-5-7z', 'fa'), dot(68, 24, 13, 'fg'), line('M61.500 24l5 5 8-9.500', 'kk')],
  card: () => [box(3, 6, 86, 76), box(11, 14, 30, 22, 'fm', 3), line('M23 20v10l8-5z', 'kk f'), rows(48, 19, [33, 26], 10), rows(12, 48, [68, 58], 10), ...[0, 1, 2, 3, 4].map(i => box(12 + i * 14, 69, 11, 5, i < 4 ? 'fa' : 'fm', 2))],
  ranks: () => [0, 1, 2].map(i => [word(12, 25 + i * 25, String(i + 1), 't b'), box(24, 16 + i * 25, [62, 44, 28][i], 11, i ? 'fm' : 'fa', 3)]),
  week: () => [box(3, 9, 86, 72), line('M3 25h86M24 4v10M68 4v10'), ...[0, 1, 2, 3, 4, 5].map(i => { const x = 18 + (i % 3) * 28, y = 41 + Math.floor(i / 3) * 24; return i < 4 ? [dot(x, y, 9, 'fg'), line(`M${x - 4} ${y}l3 3.500 5.500-6.500`, 'kk')] : dot(x, y, 9, 'dash'); })],
  note: () => [box(8, 10, 76, 68, 'p a'), dot(23, 31, 6.500, 'm'), rows(37, 31, [36], 1), dot(23, 55, 6.500, 'fg'), line('M19.500 55l2.500 3 4.500-5', 'kk'), rows(37, 55, [28], 1, 'g')],
  find: () => [box(3, 7, 62, 74), rows(12, 22, [44, 36], 12), box(8, 41, 52, 13, 'hy', 3), rows(12, 47.500, [38], 1, 'y b'), rows(12, 64, [42], 1), dot(66, 52, 15, 'glass'), line('M77 63l12 13', 'a bb')],
  days: () => [box(3, 9, 86, 72), line('M3 25h86M24 4v10M68 4v10'), ...Array.from({ length: 10 }, (_, i) => dot(14 + (i % 5) * 16, 38 + Math.floor(i / 5) * 15, 2.500, i === 3 ? 'fy' : 'fm')), box(41, 58, 42, 17, 'fy', 5), word(62, 70.500, 'D-2', 'k')],
  brain: () => [dot(46, 44, 14, 'p a'), ...[[14, 16], [78, 18], [12, 70], [80, 68], [46, 4]].map(([x, y]) => [line(`M${46 + (x - 46) * .45} ${44 + (y - 44) * .4}L${x} ${y}`, 'a'), dot(x, y, 6, 'fa')]), line('M39 44l5 5 9-10', 'g b')],
};
// Who works, inside NEO's ring. The centre of the ring is 0,0.
const lamp = (x, y, who, r = 8) => [dot(x, y, r + 4.500, 'halo ' + who), dot(x, y, r, 'lamp ' + who)];
const WORK = {
  one: who => lamp(0, 0, who, 10),
  talk: () => [line('M-10-9a15 15 0 0 1 20 0M7-13.500l3.500 4.500-5.500 1.500M10 9a15 15 0 0 1-20 0M-7 13.500l-3.500-4.500 5.500-1.500', 'a'), lamp(-16, 0, 'gpt', 6.500), lamp(16, 0, 'claude', 6.500)],
  pass: () => [line('M-7 0H5M1-4l4 4-4 4', 'a'), lamp(-16, 0, 'gpt', 6.500), lamp(16, 0, 'claude', 6.500)],
  race: () => [line('M-20-10H6M-20 10H6', 'a'), lamp(14, -10, 'gpt', 6), lamp(14, 10, 'claude', 6)],
  fan: () => [line('M-20 0C-8 0-8-15 6-15M-20 0H8M-20 0C-8 0-8 15 6 15', 'a'), lamp(12, -16, 'gpt', 5), lamp(16, 0, 'claude', 5), lamp(12, 16, 'gemini maybe', 5)],
  sql: () => [line('M-9-10v20c0 3 4 5 9 5s9-2 9-5v-20M-9-10c0 3 4 5 9 5s9-2 9-5-4-5-9-5-9 2-9 5M-9 0c0 3 4 5 9 5s9-2 9-5', 'a'), lamp(-21, 0, 'gpt', 4.500), lamp(21, 0, 'claude', 4.500)],
  neo: () => [0, 30, 60, 90, 120, 150].map(a => s('ellipse', { rx: 21, ry: 8, transform: `rotate(${a})`, class: 'a thin' })),
};
export function scene(job) {
  const part = (spec, from) => { const [name, more = ''] = spec.split(':'); return from[name](...more.split(',')); };
  const [a, b, c] = job.scene;
  return s('svg', { class: 'can-scene', viewBox: '0 0 360 108', 'aria-hidden': 'true' },
    line('M102 54h38M220 54h38', 'wire'), line('M102 54H258', 'run'),
    s('g', { transform: 'translate(4 10)' }, part(a, DRAW)),
    s('g', { transform: 'translate(180 54)' }, dot(0, 0, 40, 'hub'), dot(0, 0, 40, 'rim'), s('g', { class: 'arcs' }, dot(0, 0, 36, 'arc')), part(b, WORK)),
    s('g', { transform: 'translate(264 10)' }, part(c, DRAW)));
}

// ---- the made-up result --------------------------------------------------------------------------------------------
const MARK = { ok: '확인됨', part: '더 확인', no: '부족함' };
const mark = tone => { const i = h('i', 'can-mark'); i.dataset.tone = tone; i.setAttribute('role', 'img'); i.setAttribute('aria-label', MARK[tone]); return i; };
const wide = (el, part) => { el.style.setProperty('--w', (part * 100).toFixed(0) + '%'); return el; };
const SAMPLE = {
  edit: d => [h('p', 'can-old', h('small', '', '고치기 전'), d.before), h('p', 'can-new', h('small', '', '고친 뒤'), d.after), h('ul', 'can-why', d.why.map(w => h('li', '', w)))],
  versus: d => { const cell = (tag, text, i) => { const c = h(tag, i === d.pick ? 'pick' : '', text); return c; };
    return [h('table', 'can-versus', h('thead', '', h('tr', '', h('td'), d.heads.map((x, i) => cell('th', x, i)))), h('tbody', '', d.rows.map(([k, ...v]) => h('tr', '', h('th', '', k), v.map((x, i) => cell('td', x, i)))))), h('p', 'can-pick', `추천: ${d.heads[d.pick]}`), d.note && h('p', 'can-dim', d.note)]; },
  marks: d => [h('ul', 'can-marks', d.map(([tone, name, note]) => h('li', '', mark(tone), h('span', '', h('b', '', name), h('small', '', note)))))],
  report: d => [h('p', '', d.lines.map(([t, n]) => [t, h('sup', '', String(n)), ' '])), h('ol', 'can-sources', d.sources.map(([tone, name, note]) => h('li', '', mark(tone), h('span', '', h('b', '', name), h('small', '', note)))))],
  bars: d => [h('b', 'can-bars-title', d.title), h('ul', 'can-bars', d.rows.map(([k, v, part]) => h('li', '', h('span', '', k), wide(h('i'), part), h('strong', '', v)))), d.note && h('p', 'can-dim', d.note)],
  code: d => [h('ol', 'can-code', d.map(([t, flag]) => h('li', flag ? 'flag' : '', h('code', '', t), flag && h('small', '', flag))))],
  cards: d => [h('ul', 'can-cards', d.map(([tag, q]) => h('li', '', h('small', '', tag), q)))],
  list: d => [h('ul', 'can-list', d.map(([lead, name, note]) => h('li', '', h('em', '', lead), h('span', '', h('b', '', name), h('small', '', note)))))],
  form: d => [h('dl', 'can-form', d.map(([k, v]) => h('div', '', h('dt', '', k), h('dd', v ? '' : 'blank', v || '내가 채울 곳'))))],
  card: d => { const pips = h('span', 'can-pips', [1, 2, 3, 4, 5].map(i => h('i', i <= d.score ? 'on' : ''))); pips.setAttribute('role', 'img'); pips.setAttribute('aria-label', `관련도 5점 중 ${d.score}점`); return [h('b', '', d.title), h('small', '', d.sub), pips, h('p', '', d.text)]; },
};
const sample = job => { const [kind, data] = Object.entries(job.sample)[0]; return h('figure', 'can-sample', h('figcaption', '', '예시로 만든 결과예요'), SAMPLE[kind](data)); };

// ---- the screens ---------------------------------------------------------------------------------------------------
const lampRow = who => { const i = h('i', 'can-lamp ' + who); i.setAttribute('aria-hidden', 'true'); return i; };
const status = r => { const p = h('p', 'can-status', r.text); p.dataset.tone = r.tone; return p; };
const icon = d => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'can-icon' }, s('path', { d }));
function button(job, live, act, r) {
  const opens = job.open?.[live.here];
  if (r.tone === 'pc' || r.tone === 'off' && !opens) return null;
  const b = h('button', opens ? 'can-go quiet' : 'can-go', opens ? job.go : '이 일 맡기기');
  b.type = 'button'; if (!opens) b.setAttribute('aria-label', job.name + ' 맡기기');
  b.onclick = () => opens ? act.open(job) : act.start(job);
  return b;
}

function dial(picked, live, choose) {
  const C = [180, 148], R = 106, at = (deg, r) => [C[0] + Math.cos(deg * Math.PI / 180) * r, C[1] + Math.sin(deg * Math.PI / 180) * r].map(v => +v.toFixed(1));
  const svg = s('svg', { class: 'can-dial', viewBox: '0 0 360 296', role: 'tablist', 'aria-label': '분야' });
  svg.append(s('g', { class: 'can-light', 'aria-hidden': 'true' }, [0, 20, 40, 60, 80, 100, 120, 140, 160].map(a => s('ellipse', { cx: C[0], cy: C[1], rx: 35, ry: 14, transform: `rotate(${a} ${C})` }))), dot(...C, 46, 'in'));
  FIELDS.forEach((f, i) => {
    const mid = -90 + i * 60, on = f.id === picked, [a, b] = [mid - 28.500, mid + 28.500], jobs = JOBS.filter(j => j.field === f.id);
    const [p1, p2, p3, p4] = [at(a, R), at(b, R), at(b, 50), at(a, 50)];
    const g = s('g', { class: 'can-sector' + (on ? ' on' : ''), role: 'tab', tabindex: on ? 0 : -1, id: 'can-tab-' + f.id, 'aria-selected': on, 'aria-controls': 'can-list', 'aria-label': `${f.name}, ${jobs.length}가지` });
    g.append(s('path', { class: 'wedge', d: `M${p1}A${R} ${R} 0 0 1 ${p2}L${p3}A50 50 0 0 0 ${p4}Z` }), s('path', { class: 'edge', d: `M${p1}A${R} ${R} 0 0 1 ${p2}` }));
    const [x, y] = at(mid, 77); g.append(s('g', { transform: `translate(${x - 13} ${y - 13}) scale(1.083)`, class: 'pic' }, s('path', { d: f.icon })));
    jobs.forEach((j, n) => { const [dx, dy] = at(mid + (n - (jobs.length - 1) / 2) * 9, R); g.append(s('circle', { cx: dx, cy: dy, r: 4, class: 'spot', 'data-tone': ready(j, live).tone })); });
    const side = Math.cos(mid * Math.PI / 180), [lx, ly] = at(mid, R + 14);
    g.append(s('text', { x: lx, y: ly + (i === 0 ? 0 : i === 3 ? 9 : 4), 'text-anchor': side > .3 ? 'start' : side < -.3 ? 'end' : 'middle' }, f.name));
    g.onclick = () => choose(f.id);
    g.onkeydown = e => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (step) { e.preventDefault(); choose(FIELDS[(i + step + FIELDS.length) % FIELDS.length].id, true); } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(f.id, true); }
    };
    svg.append(g);
  });
  return svg;
}
const KEY = [['on', '지금 돼요'], ['wait', 'PC를 켜면'], ['pc', 'PC에서만'], ['off', '준비 필요']];
let field = FIELDS[0].id;

function strip(job, live, act) {
  const r = ready(job, live), a = h('a', '', job.name), el = h('article', 'can-job');
  a.href = '#guide/' + job.id; a.onclick = e => { if (act.go) { e.preventDefault(); act.go(job.id); } };
  el.dataset.tone = r.tone;
  el.append(h('h3', '', a), h('p', 'can-line', job.line), scene(job), h('ol', 'can-caps', job.caps.map(c => h('li', '', c))), h('div', 'can-foot', status(r), button(job, live, act, r)));
  return el;
}
function overview(host, live, act) {
  const tones = JOBS.map(j => ready(j, live).tone), n = tones.filter(t => t === 'on').length, f = FIELDS.find(x => x.id === field);
  const list = h('div', 'can-list-of', JOBS.filter(j => j.field === field).map(j => strip(j, live, act)));
  list.id = 'can-list'; list.setAttribute('role', 'tabpanel'); list.setAttribute('aria-labelledby', 'can-tab-' + field);
  const later = h('details', 'can-later', h('summary', '', `연결하면 더 열리는 일 ${LATER.length}가지`), h('ul', '', LATER.map(([, name, need]) => h('li', '', h('b', '', name), h('small', '', '필요한 것: ' + need)))));
  host.replaceChildren(
    h('div', 'can-map', h('h2', 'can-title', `맡길 수 있는 일 ${JOBS.length}가지`), h('p', 'can-dim', n ? `${n}가지는 지금 바로 돼요. 분야를 눌러 보세요.` : '분야를 눌러 보세요.'),
      dial(field, live, (id, focus) => { field = id; overview(host, live, act); if (focus) host.querySelector('#can-tab-' + id)?.focus(); }),
      h('ul', 'can-key', KEY.filter(([t]) => tones.includes(t)).map(([t, text]) => { const li = h('li', '', text); li.dataset.tone = t; return li; }))),
    h('div', 'can-body', h('h2', 'can-field', icon(f.icon), f.name, h('span', 'can-who', ['gpt', 'claude'].map(w => h('span', w, WHO[w])))), list, later));
}
const USE = { '-1': '부탁에 따라 달라요', ...['쓰지 않음', '조금 (한 번)', '보통 (3~6번)', '많이 (7번 이상)'] };
function detail(host, job, live, act) {
  const r = ready(job, live), facts = h('dl', 'can-facts'), fact = (k, ...v) => facts.append(h('div', '', h('dt', '', k), h('dd', '', ...v)));
  const meter = h('span', 'can-use', [1, 2, 3].map(i => h('i', i <= job.use ? 'on' : ''))); meter.setAttribute('aria-hidden', 'true');
  fact('할 수 있는 곳', job.at === 'here' ? '폰과 PC 어디서나' : job.at === 'pc' ? 'PC의 네오' : job.at === 'auto' ? 'PC가 켜져 있으면 저절로' : '폰과 PC에서 맡기고, 일은 PC가 해요');
  fact('AI 사용량', job.use > 0 && meter, USE[job.use]);
  const way = job.count || job.mode, done = live.done?.[way];
  if (way && live.done) fact('해 본 일', !done ? '최근 기록에는 아직 없어요. 처음에는 결과를 꼼꼼히 봐 주세요.' : job.count ? `최근 ${done}개를 끝냈어요` : `최근 같은 방식으로 ${done}번 끝냈어요`);
  if (job.know) fact('알아 두기', job.know);
  const back = h('a', '', icon('M14.5 6 8.5 12l6 6'), '할 수 있는 일'); back.href = '#guide'; back.onclick = e => { if (act.go) { e.preventDefault(); act.go(''); } };
  const go = button(job, live, act, r);
  host.replaceChildren(h('div', 'can-main', h('p', 'can-back', back), h('h2', 'can-title', job.name), h('p', 'can-line', job.line), status(r),
    r.missing.length > 0 && h('ul', 'can-need', r.missing.map(n => h('li', '', NEED[n]))),
    h('div', 'can-stage', scene(job), h('ol', 'can-caps', job.caps.map(c => h('li', '', c)))),
    job.task && h('section', 'can-ask', h('h3', '', '이렇게 부탁하면 돼요'), h('p', 'can-bubble', job.task.split(/(\[[^\]]+\])/).map(t => /^\[/.test(t) ? h('mark', '', t) : t)), job.attach && h('p', 'can-dim', job.fresh ? '사진이나 문서는 있을 때만 붙이면 돼요.' : '파일을 함께 붙여 주세요.')),
    go, r.tone === 'pc' && job.path && h('p', 'can-dim', job.path)),
  h('div', 'can-side', h('section', '', h('h3', '', '이런 순서로 해요'), h('ol', 'can-steps', job.steps.map(([who, text, also]) => h('li', '', lampRow(who), also && lampRow(also + ' also'), h('span', '', h('b', '', also ? `${WHO[who]}와 ${WHO[also]}` : WHO[who]), text))))),
    h('section', '', h('h3', '', '이런 결과가 나와요'), sample(job)), facts));
}
export function drawGuide(host, id, live, act) {
  const job = jobOf(id);
  host.classList.add('can'); host.dataset.here = live.here; host.dataset.at = job ? 'job' : 'all';
  if (job) { field = job.field; detail(host, job, live, act); } else overview(host, live, act);
}

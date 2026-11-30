/* ============================================================
   리뷰브릿지 MVP 데모 — 데이터
   - 리뷰어 데이터: 데모용 시뮬레이션(실제 개인정보 아님)
   - 규칙 사전: 표시광고법·공정위 추천·보증 심사지침(2024.12 개정) 문구 기준
   ============================================================ */
window.RB_DATA = (function () {
  "use strict";

  const categories = [
    { id: "cafe", label: "카페·브런치", icon: "☕" },
    { id: "food", label: "음식점·주점", icon: "🍽️" },
    { id: "beauty", label: "뷰티·네일", icon: "💅" },
    { id: "stay", label: "숙박·게하", icon: "🛏️" },
    { id: "activity", label: "액티비티·체험", icon: "🎢" },
  ];

  const regions = [
    { id: "busanjin", label: "부산진구 서면" },
    { id: "suyeong", label: "수영구 광안리" },
    { id: "haeundae", label: "해운대구" },
    { id: "dongnae", label: "동래구" },
    { id: "busan", label: "부산 전역" },
  ];

  // 키워드 → 카테고리 매핑(키워드 노출 점수 계산에 사용)
  const keywordBank = {
    "서면 맛집": "food", "서면 카페": "cafe", "광안리 맛집": "food", "광안리 카페": "cafe",
    "해운대 맛집": "food", "해운대 카페": "cafe", "부산 데이트": "cafe", "브런치": "cafe",
    "부산 숙소": "stay", "부산 여행": "stay", "네일아트": "beauty", "부산 피부관리": "beauty",
    "부산 체험": "activity", "가성비 맛집": "food", "주점": "food", "오션뷰": "stay",
  };

  /* 리뷰어 12명 — 채널/카테고리별 실측 지표(데모 시뮬레이션)
     inflow90 : 최근 90일 자체 추적링크(UTM/QR) 클릭 수, 카테고리별
     exposure : 해당 카테고리 검색 노출 지수(0~100, 블로그 글 노출률·평균 노출 순위 기반)
     keywords : 주요 키워드 평균 노출 순위
     quality  : 체류시간(분)·사진 수·본문 길이(자)·재방문 유도율              */
  const reviewers = [
    {
      id: "r01", name: "서면먹짱", handle: "@seomyeon_eats", platform: "네이버 블로그",
      tier: "파워", posts: 142, area: "부산진구",
      inflow90: { cafe: 190, food: 512, beauty: 0, stay: 0, activity: 0 },
      exposure: { cafe: 62, food: 92, beauty: 0, stay: 18, activity: 24 },
      keywords: { "서면 맛집": 2, "부산 데이트": 8, "서면 카페": 14, "가성비 맛집": 5 },
      reliability: { n: 46, completion: 0.97, noShow: 0.01, onTime: 0.95, cancels: 0 },
      quality: { stayMin: 5.4, photos: 21, bodyLen: 2500, revisit: 0.36 },
      region: { busanjin: 0.96, dongnae: 0.7, suyeong: 0.3, haeundae: 0.34, busan: 0.85 },
    },
    {
      id: "r02", name: "광안리브런치", handle: "@gwangalli_brunch", platform: "네이버 블로그",
      tier: "파워", posts: 96, area: "수영구",
      inflow90: { cafe: 438, food: 210, beauty: 22, stay: 40, activity: 55 },
      exposure: { cafe: 95, food: 55, beauty: 30, stay: 48, activity: 40 },
      keywords: { "광안리 카페": 1, "브런치": 4, "부산 데이트": 6, "오션뷰": 12 },
      reliability: { n: 38, completion: 0.95, noShow: 0.02, onTime: 0.91, cancels: 1 },
      quality: { stayMin: 6.1, photos: 26, bodyLen: 3100, revisit: 0.42 },
      region: { busanjin: 0.42, dongnae: 0.4, suyeong: 0.97, haeundae: 0.7, busan: 0.8 },
    },
    {
      id: "r03", name: "해운대감성", handle: "@haeundae_mood", platform: "네이버 블로그",
      tier: "성장", posts: 58, area: "해운대구",
      inflow90: { cafe: 260, food: 150, beauty: 60, stay: 320, activity: 180 },
      exposure: { cafe: 78, food: 46, beauty: 52, stay: 90, activity: 70 },
      keywords: { "해운대 카페": 3, "부산 숙소": 2, "오션뷰": 5, "부산 여행": 9 },
      reliability: { n: 21, completion: 0.93, noShow: 0.03, onTime: 0.9, cancels: 1 },
      quality: { stayMin: 4.8, photos: 24, bodyLen: 2200, revisit: 0.3 },
      region: { busanjin: 0.38, dongnae: 0.4, suyeong: 0.66, haeundae: 0.98, busan: 0.78 },
    },
    {
      id: "r04", name: "부산뷰티로그", handle: "@busan_beautylog", platform: "네이버 블로그",
      tier: "파워", posts: 118, area: "부산진구",
      inflow90: { cafe: 70, food: 60, beauty: 460, stay: 30, activity: 60 },
      exposure: { cafe: 34, food: 32, beauty: 96, stay: 26, activity: 44 },
      keywords: { "네일아트": 1, "부산 피부관리": 2, "부산 데이트": 22 },
      reliability: { n: 52, completion: 0.98, noShow: 0.0, onTime: 0.96, cancels: 0 },
      quality: { stayMin: 5.9, photos: 28, bodyLen: 2700, revisit: 0.38 },
      region: { busanjin: 0.9, dongnae: 0.66, suyeong: 0.55, haeundae: 0.5, busan: 0.82 },
    },
    {
      id: "r05", name: "동네탐험가", handle: "@dongne_explorer", platform: "네이버 클립",
      tier: "성장", posts: 74, area: "동래구",
      inflow90: { cafe: 205, food: 240, beauty: 15, stay: 35, activity: 300 },
      exposure: { cafe: 60, food: 58, beauty: 22, stay: 44, activity: 82 },
      keywords: { "부산 체험": 4, "서면 카페": 9, "가성비 맛집": 11 },
      reliability: { n: 18, completion: 0.9, noShow: 0.04, onTime: 0.86, cancels: 1 },
      quality: { stayMin: 4.1, photos: 15, bodyLen: 1600, revisit: 0.26 },
      region: { busanjin: 0.72, dongnae: 0.95, suyeong: 0.4, haeundae: 0.52, busan: 0.8 },
    },
    {
      id: "r06", name: "야식대장", handle: "@yasik_captain", platform: "네이버 블로그",
      tier: "성장", posts: 210, area: "부산진구",
      inflow90: { cafe: 60, food: 640, beauty: 0, stay: 0, activity: 25 },
      exposure: { cafe: 40, food: 70, beauty: 0, stay: 10, activity: 18 },
      keywords: { "주점": 3, "서면 맛집": 12, "가성비 맛집": 7 },
      reliability: { n: 64, completion: 0.82, noShow: 0.07, onTime: 0.78, cancels: 3 },
      quality: { stayMin: 3.2, photos: 9, bodyLen: 1200, revisit: 0.18 },
      region: { busanjin: 0.88, dongnae: 0.6, suyeong: 0.45, haeundae: 0.62, busan: 0.7 },
    },
    {
      id: "r07", name: "키즈맘부산", handle: "@kidsmom_busan", platform: "네이버 블로그",
      tier: "파워", posts: 132, area: "해운대구",
      inflow90: { cafe: 120, food: 180, beauty: 70, stay: 280, activity: 240 },
      exposure: { cafe: 50, food: 54, beauty: 48, stay: 84, activity: 78 },
      keywords: { "부산 숙소": 6, "부산 여행": 4, "부산 체험": 7 },
      reliability: { n: 44, completion: 0.99, noShow: 0.0, onTime: 0.98, cancels: 0 },
      quality: { stayMin: 6.4, photos: 30, bodyLen: 3400, revisit: 0.45 },
      region: { busanjin: 0.4, dongnae: 0.5, suyeong: 0.62, haeundae: 0.95, busan: 0.84 },
    },
    {
      id: "r08", name: "하루로그", handle: "@haru_log_", platform: "네이버 블로그",
      tier: "신규", posts: 14, area: "부산진구",
      inflow90: { cafe: 68, food: 42, beauty: 20, stay: 0, activity: 12 },
      exposure: { cafe: 58, food: 34, beauty: 30, stay: 0, activity: 16 },
      keywords: { "서면 카페": 18, "브런치": 26 },
      reliability: { n: 2, completion: 1.0, noShow: 0.0, onTime: 1.0, cancels: 0 },
      quality: { stayMin: 5.6, photos: 17, bodyLen: 2300, revisit: 0.33 },
      region: { busanjin: 0.92, dongnae: 0.6, suyeong: 0.3, haeundae: 0.25, busan: 0.7 },
    },
    {
      id: "r09", name: "카페수집가", handle: "@cafe_collector", platform: "네이버 블로그",
      tier: "성장", posts: 63, area: "부산진구",
      inflow90: { cafe: 355, food: 90, beauty: 25, stay: 25, activity: 20 },
      exposure: { cafe: 88, food: 40, beauty: 28, stay: 32, activity: 22 },
      keywords: { "서면 카페": 2, "브런치": 7, "부산 데이트": 3 },
      reliability: { n: 24, completion: 0.94, noShow: 0.02, onTime: 0.93, cancels: 0 },
      quality: { stayMin: 5.2, photos: 22, bodyLen: 2450, revisit: 0.35 },
      region: { busanjin: 0.94, dongnae: 0.72, suyeong: 0.4, haeundae: 0.36, busan: 0.8 },
    },
    {
      id: "r10", name: "미식노트", handle: "@misiknote", platform: "네이버 블로그",
      tier: "파워", posts: 301, area: "부산 전역",
      inflow90: { cafe: 240, food: 480, beauty: 40, stay: 60, activity: 45 },
      exposure: { cafe: 74, food: 97, beauty: 40, stay: 52, activity: 46 },
      keywords: { "서면 맛집": 1, "가성비 맛집": 1, "광안리 맛집": 3, "해운대 맛집": 2 },
      reliability: { n: 88, completion: 0.96, noShow: 0.01, onTime: 0.94, cancels: 0 },
      quality: { stayMin: 7.2, photos: 34, bodyLen: 3800, revisit: 0.51 },
      region: { busanjin: 0.8, dongnae: 0.78, suyeong: 0.8, haeundae: 0.82, busan: 0.96 },
    },
    {
      id: "r11", name: "웰니스데이", handle: "@wellness_day", platform: "네이버 블로그",
      tier: "성장", posts: 51, area: "해운대구",
      inflow90: { cafe: 80, food: 55, beauty: 230, stay: 150, activity: 90 },
      exposure: { cafe: 36, food: 30, beauty: 76, stay: 68, activity: 56 },
      keywords: { "부산 피부관리": 5, "부산 숙소": 14, "오션뷰": 18 },
      reliability: { n: 16, completion: 0.92, noShow: 0.03, onTime: 0.88, cancels: 1 },
      quality: { stayMin: 4.6, photos: 19, bodyLen: 1900, revisit: 0.29 },
      region: { busanjin: 0.44, dongnae: 0.46, suyeong: 0.6, haeundae: 0.9, busan: 0.72 },
    },
    {
      id: "r12", name: "부산액티비티", handle: "@busan_activity", platform: "네이버 클립",
      tier: "파워", posts: 89, area: "수영구",
      inflow90: { cafe: 90, food: 110, beauty: 30, stay: 120, activity: 410 },
      exposure: { cafe: 42, food: 44, beauty: 34, stay: 62, activity: 94 },
      keywords: { "부산 체험": 1, "부산 여행": 2, "오션뷰": 9 },
      reliability: { n: 31, completion: 0.95, noShow: 0.02, onTime: 0.92, cancels: 0 },
      quality: { stayMin: 4.4, photos: 20, bodyLen: 1500, revisit: 0.28 },
      region: { busanjin: 0.4, dongnae: 0.48, suyeong: 0.9, haeundae: 0.78, busan: 0.82 },
    },
  ];

  /* 캠페인 — ROI 대시보드 (14일 추적, 데모 시뮬레이션)
     day: [일자, 노출, 클릭, 저장(스크랩), 예약전환(추정)] */
  const campaigns = [
    {
      id: "c1", name: "모닝브루 서면점", category: "cafe", region: "부산진구",
      type: "방문형", reviewers: 12, budget: 1800000, unitPrice: 28000,
      period: "11.03 ~ 11.24",
      days: [
        ["11.03", 3100, 190, 34, 9], ["11.05", 3400, 224, 41, 12], ["11.07", 3900, 268, 52, 16],
        ["11.09", 4200, 301, 61, 19], ["11.11", 3800, 262, 48, 15], ["11.13", 3500, 236, 44, 13],
        ["11.15", 3300, 214, 39, 11], ["11.17", 3600, 249, 47, 14], ["11.19", 3100, 205, 36, 10],
        ["11.21", 2900, 187, 32, 9], ["11.22", 2700, 178, 30, 8], ["11.24", 2600, 171, 28, 7],
      ],
      fulfil: { done: 11, planned: 1, missed: 0 },
    },
    {
      id: "c2", name: "글로우살롱 광안점", category: "beauty", region: "수영구",
      type: "방문형", reviewers: 8, budget: 1200000, unitPrice: 45000,
      period: "11.05 ~ 11.23",
      days: [
        ["11.05", 2400, 132, 28, 6], ["11.07", 2600, 149, 33, 7], ["11.09", 2100, 118, 24, 5],
        ["11.11", 2800, 165, 39, 9], ["11.13", 2500, 141, 31, 7], ["11.15", 2300, 126, 27, 6],
        ["11.17", 2200, 119, 25, 5], ["11.19", 2000, 108, 22, 4], ["11.21", 1900, 101, 20, 4],
        ["11.23", 1800, 96, 18, 3],
      ],
      fulfil: { done: 7, planned: 0, missed: 1 },
    },
    {
      id: "c3", name: "바다뷰하우스 해운대", category: "stay", region: "해운대구",
      type: "숙박형", reviewers: 6, budget: 1500000, unitPrice: 120000,
      period: "11.01 ~ 11.22",
      days: [
        ["11.01", 1900, 121, 30, 8], ["11.04", 2100, 138, 35, 10], ["11.07", 2350, 156, 40, 12],
        ["11.10", 2400, 161, 42, 13], ["11.13", 2200, 147, 37, 11], ["11.16", 2050, 136, 34, 9],
        ["11.19", 1900, 124, 30, 8], ["11.22", 1750, 113, 27, 7],
      ],
      fulfil: { done: 6, planned: 0, missed: 0 },
    },
  ];

  // 리뷰어별 캠페인 성과(클릭·저장·예약·이행 상태)
  const campaignDetail = {
    c1: [
      { name: "서면먹짱", clicks: 486, saves: 92, bookings: 31, status: "게시완료", visits: 2 },
      { name: "카페수집가", clicks: 412, saves: 84, bookings: 27, status: "게시완료", visits: 2 },
      { name: "미식노트", clicks: 388, saves: 76, bookings: 24, status: "게시완료", visits: 1 },
      { name: "광안리브런치", clicks: 341, saves: 66, bookings: 21, status: "게시완료", visits: 1 },
      { name: "하루로그", clicks: 214, saves: 41, bookings: 14, status: "게시완료", visits: 1 },
      { name: "서면먹짱", clicks: 0, saves: 0, bookings: 0, status: "게시예정", visits: 0 },
    ],
    c2: [
      { name: "부산뷰티로그", clicks: 402, saves: 79, bookings: 22, status: "게시완료", visits: 1 },
      { name: "웰니스데이", clicks: 268, saves: 52, bookings: 15, status: "게시완료", visits: 1 },
      { name: "광안리브런치", clicks: 221, saves: 44, bookings: 12, status: "게시완료", visits: 1 },
      { name: "부산액티비티", clicks: 186, saves: 33, bookings: 9, status: "게시완료", visits: 1 },
      { name: "동네탐험가", clicks: 152, saves: 27, bookings: 7, status: "미이행", visits: 0 },
    ],
    c3: [
      { name: "키즈맘부산", clicks: 318, saves: 71, bookings: 26, status: "게시완료", visits: 1 },
      { name: "해운대감성", clicks: 276, saves: 58, bookings: 22, status: "게시완료", visits: 1 },
      { name: "부산액티비티", clicks: 232, saves: 46, bookings: 17, status: "게시완료", visits: 1 },
      { name: "미식노트", clicks: 141, saves: 29, bookings: 11, status: "게시완료", visits: 1 },
    ],
  };

  /* ------------------------------------------------------------
     검수 규칙 사전
     ------------------------------------------------------------ */
  // 경제적 대가 표시 문구(제목 또는 첫 부분에 있어야 함)
  const disclosurePatterns = [
    /제공\s*받아/, /제공받았/, /협찬/, /체험단/, /무상으로/, /무상\s*제공/, /서비스\s*제공/,
    /원고료/, /경제적\s*대가/, /업체로부터/, /초대받아/, /지원받아/, /제품을\s*제공/,
  ];

  // 표시광고법상 문제가 되는 절대·과장 표현
  const bannedWords = [
    { word: "최고", alt: "좋은", variants: [["최고예요", "좋았어요"], ["최고입니다", "좋습니다"], ["최고의", "좋은"]] },
    { word: "최상", alt: "좋은", variants: [["최상의", "좋은"], ["최상급", "좋은 편인"]] },
    { word: "최강", alt: "든든한", variants: [["최강의", "든든한"]] },
    { word: "완벽", alt: "만족스러운", variants: [["완벽합니다", "만족스럽습니다"], ["완벽해요", "만족스러워요"], ["완벽한", "괜찮은"], ["완벽하게", "깔끔하게"]] },
    { word: "무조건", alt: "꼭" },
    { word: "100%", alt: "충분히" },
    { word: "절대", alt: "그리" },
    { word: "유일", alt: "드문", variants: [["유일한", "드문"], ["유일하게", "드물게"]] },
    { word: "국내 1위", alt: "지역에서 이름난" },
    { word: "1위", alt: "상위권", variants: [["1위를", "상위권을"], ["1위", "상위권"]] },
    { word: "부작용 없음", alt: "자극이 적은 편" },
    { word: "만병통치", alt: "도움이 되는" },
    { word: "보장", alt: "기대할 수 있는", variants: [["보장합니다", "기대할 수 있습니다"], ["보장해요", "기대할 수 있어요"]] },
  ];
  // 검수 프리셋
  const presets = {
    good: {
      label: "성실 블로거 초안",
      hint: "대가성 표시 · 키워드 · 사진 3장",
      title: "서면 브런치 카페 '모닝브루' 주말 방문 후기",
      keywords: ["모닝브루", "서면 브런치", "아보카도 토스트"],
      photos: ["menu", "exterior", "interior"],
      channel: "네이버 블로그",
      body:
        "안녕하세요, 부산 로컬 맛집을 다니는 발 넓은 부산사람입니다. 이번 글은 업체로부터 식사를 무상으로 제공받아 작성한 후기임을 먼저 밝힙니다.\n\n" +
        "서면 전포카페거리 골목 안쪽에 자리한 모닝브루는 평일 오전 9시에 문을 엽니다. 주말 11시쯤 도착했더니 대기 2팀이 있었고, 15분 정도 기다려 창가 자리에 앉았습니다.\n\n" +
        "주문한 메뉴는 시그니처 아보카도 토스트(12,000원)와 플랫화이트(5,500원)입니다. 아보카도 토스트는 빵을 두껍게 잘라 겉은 바삭하고 속은 촉촉했고, 수란을 터뜨려 먹으니 간이 딱 맞았습니다. 플랫화이트는 우유 거품이 얇게 올라가 산미가 적은 편이라 식사와 잘 어울렸습니다.\n\n" +
        "매장은 20석 정도로 넓지 않지만 창가 좌석에서 빛이 잘 들어와 사진 찍기 좋았고, 콘센트가 테이블마다 있어 노트북 작업하는 분들도 보였습니다. 화장실은 2층에 있고 깨끗했습니다.\n\n" +
        "응대도 편안했습니다. 주문할 때 사장님이 메뉴 설명을 해주셨고, 아보카도 토스트는 7~10분 정도 걸린다고 미리 알려주셔서 기다림이 길지 않았습니다. 2층 창가 자리는 오후 3시 이후가 한산해서 사진 찍기 가장 좋았고, 반려동물은 야외 테이블에서만 동반할 수 있다고 합니다.\n\n" +
        "아쉬운 점은 주말 오후에는 대기가 길어진다는 것, 그리고 주차 공간이 따로 없다는 점입니다. 근처 공영주차장을 이용하면 1시간 무료입니다. 다음에는 평일 오전에 다시 와서 크루아상 세트를 먹어보려 합니다.",
    },
    noDisclosure: {
      label: "대가성 표시 누락",
      hint: "표시 문구 없음 · 과장 표현",
      title: "인생 브런치집 찾음! 모닝브루",
      keywords: ["모닝브루", "서면 브런치", "아보카도 토스트"],
      photos: ["menu", "exterior"],
      channel: "네이버 블로그",
      body:
        "와 진짜 여기 최고예요. 서면에서 브런치 먹을 데 찾다가 발견한 모닝브루, 완벽한 선택이었습니다.\n\n" +
        "아보카도 토스트는 무조건 먹어야 하고, 커피도 100% 만족입니다. 사장님도 친절하시고 인테리어도 감각적이라 사진이 잘 나와요.\n\n" +
        "주차는 좀 불편하지만 그거 빼면 완벽합니다. 재방문 의사 200% 있고요. 서면 브런치 고민이면 여기 가세요!",
    },
    middle: {
      label: "중반 표시 · 사진 1장",
      hint: "표시가 글 중간 · 해시태그 폭주",
      title: "광안리 데이트 코스로 다녀온 카페",
      keywords: ["광안리 카페", "오션뷰", "브런치"],
      photos: ["interior"],
      channel: "네이버 블로그",
      body:
        "주말에 광안리 나들이 다녀왔습니다. 바다 보고 카페 한 곳 들렀는데 분위기가 좋아서 남겨둡니다.\n\n" +
        "창가 자리에서 광안대교가 보이고, 음악 볼륨도 적당해서 대화하기 편했습니다. 디저트는 무난했고 커피는 산미가 있는 편이었어요.\n\n" +
        "참고로 이 리뷰는 업체에서 음료를 제공받아 작성했습니다.\n\n" +
        "#광안리 #광안리카페 #부산카페 #부산여행 #부산데이트 #오션뷰카페 #브런치카페 #카페투어 #부산핫플 #데이트코스 #주말나들이 #커피맛집 #디저트맛집 #감성카페 #부산가볼만한곳",
    },
    copied: {
      label: "복붙·저품질 초안",
      hint: "업체 소개문 그대로 · 사진 없음",
      title: "모닝브루 소개",
      keywords: ["모닝브루", "서면 브런치", "아보카도 토스트"],
      photos: [],
      channel: "네이버 블로그",
      body:
        "모닝브루는 정성을 다해 준비한 브런치와 스페셜티 커피를 선보이는 공간입니다. 모닝브루는 정성을 다해 준비한 브런치와 스페셜티 커피를 선보이는 공간입니다.\n\n" +
        "모닝브루는 정성을 다해 준비한 브런치와 스페셜티 커피를 선보이는 공간입니다. 넓은 매장과 편안한 분위기에서 최고의 브런치를 즐기실 수 있습니다. 많은 이용 부탁드립니다.",
    },
  };

  return {
    categories, regions, keywordBank, reviewers, campaigns, campaignDetail,
    disclosurePatterns, bannedWords, presets,
    meta: {
      liveUrl: "https://qkrrkdhzdl-arch.github.io/review-bridge-demo/",
      repoUrl: "https://github.com/qkrrkdhzdl-arch/review-bridge-demo",
      blogUrl: "https://blog.naver.com/nomad_eats",
      weights: [
        { key: "inflow", label: "실유입", max: 30, desc: "자체 UTM·QR 추적 클릭(90일)" },
        { key: "exposure", label: "검색노출", max: 25, desc: "키워드 노출률·평균 순위" },
        { key: "reliability", label: "이행신뢰", max: 25, desc: "완료율·노쇼율·기한 준수" },
        { key: "quality", label: "품질", max: 10, desc: "체류·사진·본문·재방문 유도" },
        { key: "region", label: "지역적합", max: 10, desc: "활동 반경·방문 이동거리" },
      ],
    },
  };
})();

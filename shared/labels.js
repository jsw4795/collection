"use strict";

// Korean display names for the English keys in both JSON files. A value that is
// not listed here is shown as it is, so new records never need a change.
const koreanNames = {
  // Countries
  France: "프랑스", "New Zealand": "뉴질랜드", Spain: "스페인", Italy: "이탈리아", "United States": "미국", Germany: "독일", Chile: "칠레", Australia: "호주",
  Portugal: "포르투갈", Greece: "그리스", Argentina: "아르헨티나", Moldova: "몰도바", Romania: "루마니아", Scotland: "스코틀랜드", Japan: "일본", Taiwan: "대만",
  "South Korea": "한국", Ireland: "아일랜드", Canada: "캐나다", Austria: "오스트리아", Hungary: "헝가리", "South Africa": "남아프리카공화국",
  // Wine regions
  Champagne: "샹파뉴", Marlborough: "말보로", Cava: "까바", Bordeaux: "보르도", Burgundy: "부르고뉴", Languedoc: "랑그독", Piedmont: "피에몬테", Veneto: "베네토", Tuscany: "토스카나",
  Salento: "살렌토", California: "캘리포니아", Washington: "워싱턴", "Columbia Valley": "컬럼비아 밸리", Michigan: "미시간", "Hawke's Bay": "혹스 베이", "Central Valley": "센트럴 밸리",
  "Maipo Valley": "마이포 밸리", "Leyda Valley": "레이다 밸리", Mendoza: "멘도사", Rheingau: "라인가우", Mosel: "모젤", Porto: "포르투", "Rías Baixas": "리아스 바이샤스", Jumilla: "후미야",
  "Castilla y León": "카스티야 이 레온", Catalunya: "카탈루냐", Cariñena: "카리녜나", Epanomi: "에파노미", Codru: "코드루", Banat: "바나트", Victoria: "빅토리아",
  "Langhorne Creek": "랭혼 크릭", "South Eastern Australia": "호주 남동부",
  // Whisky regions
  Speyside: "스페이사이드", Highlands: "하이랜드", Islay: "아일라", Lowlands: "로우랜드", Campbeltown: "캠벨타운", Islands: "아일랜즈", Kentucky: "켄터키", Tennessee: "테네시",
  Cognac: "코냑", Yamanashi: "야마나시", Yilan: "이란현",
  // Grapes
  "Pinot Noir": "피노 누아", "Pinot Meunier": "피노 뫼니에", Chardonnay: "샤르도네", "Sauvignon Blanc": "소비뇽 블랑", "Cabernet Sauvignon": "까베르네 소비뇽", "Cabernet Franc": "까베르네 프랑",
  Merlot: "메를로", Syrah: "시라", Grenache: "그르나슈", Mourvèdre: "무르베드르", Cinsault: "생소", Riesling: "리슬링", "Pinot Gris": "피노 그리", "Pinot Blanc": "피노 블랑",
  "Xarel-lo": "자렐로", Macabeo: "마카베오", Parellada: "파레야다", Tempranillo: "템프라니요", Monastrell: "모나스트렐", Trepat: "트레팟", Verdejo: "베르데호", Albariño: "알바리뇨",
  Carménère: "카르메네르", Malbec: "말벡", Barbera: "바르베라", Brachetto: "브라케토", Moscato: "모스카토", Garganega: "가르가네가", Glera: "글레라", Vermentino: "베르멘티노",
  Pecorino: "페코리노", Viognier: "비오니에", Primitivo: "프리미티보", "Nero d'Avola": "네로 다볼라", Montepulciano: "몬테풀치아노", Sémillon: "세미용", Malagousia: "말라구지아",
  "Muscat Ottonel": "뮈스카 오토넬", Gewürztraminer: "게뷔르츠트라미너", Blend: "여러 품종 블렌드", Cherry: "체리",
  // Whisky categories
  "Single Malt Scotch": "싱글 몰트 스카치", "Blended Scotch": "블렌디드 스카치", "Blended Malt Scotch": "블렌디드 몰트 스카치", "Kentucky Straight Bourbon": "버번",
  "Tennessee Whiskey": "테네시 위스키", "Single Malt Taiwanese Whisky": "대만 싱글 몰트", "Japanese Single Malt Whisky": "일본 싱글 몰트", "Blended Japanese Whisky": "일본 블렌디드",
  // Distilleries and houses
  "The GlenDronach": "글렌드로낙", "The Balvenie": "발베니", "The Macallan": "맥캘란", "The Glenlivet": "글렌리벳", "The GlenAllachie": "글렌알라키", Glenfiddich: "글렌피딕", Kavalan: "카발란",
  Bruichladdich: "브룩라디", Hakushu: "하쿠슈", Suntory: "산토리", "Johnnie Walker": "조니워커", "Royal Salute": "로얄 살루트", Hennessy: "헤네시", "Henri Mounier": "헨리 무니에",
  "Jim Beam": "짐 빔", "Maker's Mark": "메이커스 마크", "Wild Turkey": "와일드 터키", "Buffalo Trace Distillery": "버팔로 트레이스", "Jack Daniel Distillery": "잭 다니엘",
  // Classifications
  "Grand Cru": "그랑 크뤼", "Premier Cru": "프리미에 크뤼", "Premier Grand Cru Classé": "프리미에 그랑 크뤼 클라세", Vintage: "빈티지", "Gran Reserva": "그란 레세르바", Reserva: "레세르바",
};

const countryFlags = {
  France: "🇫🇷", "New Zealand": "🇳🇿", Spain: "🇪🇸", Italy: "🇮🇹", "United States": "🇺🇸", Germany: "🇩🇪", Chile: "🇨🇱", Australia: "🇦🇺", Portugal: "🇵🇹", Greece: "🇬🇷", Argentina: "🇦🇷",
  Moldova: "🇲🇩", Romania: "🇷🇴", Scotland: "🏴󠁧󠁢󠁳󠁣󠁴󠁿", Japan: "🇯🇵", Taiwan: "🇹🇼", "South Korea": "🇰🇷", Ireland: "🇮🇪", Canada: "🇨🇦", Austria: "🇦🇹", Hungary: "🇭🇺", "South Africa": "🇿🇦",
};

// Sweetness on a five-step scale. Sparkling and still wines use different words.
const sweetnessScale = {
  "Brut Nature": [1, "아주 드라이"], "Extra Brut": [1, "아주 드라이"], Brut: [2, "드라이"], Dry: [2, "드라이"], "Extra Dry": [3, "살짝 달콤"], "Off-Dry": [3, "살짝 달콤"],
  Sec: [3, "살짝 달콤"], "Demi-Sec": [4, "달콤"], "Medium Sweet": [4, "달콤"], Sweet: [5, "아주 달콤"],
};

// First match wins.
const foodIcons = [
  [/식전주/, "🥂"], [/캐비아|어란|타라마/, "🥄"], [/파스타|뇨키|피자|리소토|봉골레|첫 코스/, "🍝"], [/굴$|조개|관자/, "🦪"], [/새우|랍스터|랑구스틴|갑각|해산물/, "🦐"],
  [/생선|연어|참치|초밥|김초밥|농어|도미|가자미|아귀|넙치|장어/, "🐟"], [/치즈/, "🧀"], [/디저트|초콜릿|페이스트리|파이/, "🍰"], [/과일|딸기|무화과/, "🍓"],
  [/샐러드|채소|채식|아스파라거스|아티초크/, "🥗"], [/치킨|닭|오리|비둘기|메추라기/, "🍗"], [/하몽|햄|소시지|초리소/, "🥓"], [/커리|중식|매콤/, "🍛"], [/파에야|쌀/, "🥘"], [/스튜/, "🍲"],
  [/고기|스테이크|갈비|바비큐|비프|육회|안심|로스트|푸아그라/, "🥩"], [/타파스|스낵|전채|카르파초|타르타르/, "🫒"], [/칵테일/, "🍹"],
];

const ko = (value) => koreanNames[value] ?? value;
const flag = (country) => countryFlags[country] ?? "";
const flagged = (country) => [flag(country), ko(country)].filter(Boolean).join(" ");
const foodIcon = (food) => foodIcons.find(([pattern]) => pattern.test(food))?.[1] ?? "🍽️";

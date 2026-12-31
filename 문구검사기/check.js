// 검사 방법. 행사가 바뀔 때는 이 파일이 아니라 rules.js를 고치세요.
const 판정순서 = { "통과": 0, "사람 확인": 1, "수정 필요": 2 };

// ---------- 숫자 읽기 ----------
const 한글숫자 = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
const 자리 = { 십: 10, 백: 100, 천: 1000 };
const 세는수 = (function () {
  const 하나 = [["하나", "한"], ["둘", "두"], ["셋", "세"], ["넷", "네"], ["다섯"], ["여섯"], ["일곱"], ["여덟"], ["아홉"]];
  const 열 = [["열"], ["스물", "스무"], ["서른"], ["마흔"], ["쉰"]];
  const m = {};
  하나.forEach((ws, i) => ws.forEach(w => { m[w] = i + 1; }));
  열.forEach((ts, t) => ts.forEach(a => {
    m[a] = (t + 1) * 10;
    하나.forEach((ws, i) => ws.forEach(w => { m[a + w] = (t + 1) * 10 + i + 1; }));
  }));
  return m;
})();
const 세는수식 = Object.keys(세는수).sort((a, b) => b.length - a.length).join("|");
const 개수식 = "(\\d+|" + 세는수식 + "|[일이삼사오육칠팔구십]+)";

// "2만 9,900", "1만9천", "이만구천구백" → 숫자
function 금액읽기(s) {
  let total = 0, section = 0, num = null;
  for (const t of s.replace(/[\s,]/g, "").match(/\d+(?:\.\d+)?|[가-힣]/g) || []) {
    if (/^\d/.test(t)) num = Number(t);
    else if (한글숫자[t]) num = 한글숫자[t];
    else if (자리[t]) { section += (num === null ? 1 : num) * 자리[t]; num = null; }
    else if (t === "만") { total += (section + (num || 0) || 1) * 10000; section = 0; num = null; }
  }
  return Math.round(total + section + (num || 0));
}
function 개수읽기(s) { return /^\d+$/.test(s) ? Number(s) : (세는수[s] || 금액읽기(s)); }

const 원표시 = n => n.toLocaleString("ko-KR") + "원";
const 글자식 = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const 빈칸으로 = m => " ".repeat(m.length);

// ---------- 말 찾기 ----------
function 말찾기(text, 말, 규칙) {
  const 표현들 = [말].concat((규칙.같은말 && 규칙.같은말[말]) || []);
  for (const 표현 of 표현들) {
    const w = 표현.normalize("NFKC").replace(/\s/g, "");
    const chars = [...w].map(글자식);
    const 앞 = /^\d/.test(w) ? "(?<![\\d.,])" : "";
    // "100프로그램"은 100프로가 아님
    const 뒤 = /프로$/.test(w) ? "(?!그램|젝트|모션|필)" : "";
    let m = text.match(new RegExp(앞 + chars.join("") + 뒤, "i"));
    if (!m && chars.length >= 3) m = text.match(new RegExp(앞 + chars.join("\\s*") + 뒤, "i"));
    // 두 글자 말은 "정리할 인테리어"가 "할인"으로 잡히지 않게, 따로 떨어진 경우만
    if (!m && chars.length === 2) {
      m = text.match(new RegExp("(?<![가-힣\\w])" + chars.join("\\s+") + "(?![가-힣\\w])", "i"));
    }
    if (m) return m[0];
  }
  return null;
}

// ---------- 날짜 ----------
const 시작말 = "시작|오픈|부터|출시|개시";
const 마감말 = "마감|종료|까지|끝";

function 날짜찾기(text) {
  const found = [];
  let rest = text;
  const 담기 = (re, fn) => {
    rest = rest.replace(re, function (...a) {
      const g = a.slice(0, a.findIndex(x => typeof x === "number"));
      const at = a[g.length];
      const r = fn(g, at);
      if (!r) return a[0];
      [].concat(r).forEach((d, i) => found.push(Object.assign({ at: at + i, end: at + a[0].length, 글: a[0].trim() }, d)));
      return 빈칸으로(a[0]);
    });
  };
  const 날 = (월, 일, 연도) => ({ 월: Number(월), 일: Number(일), 연도: 연도 ? Number(연도) : null });
  const 말이됨 = (m, d) => m >= 1 && m <= 12 && d >= 1 && d <= 31;

  담기(/(?:(\d{4})\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일?\s*[~\-–]\s*(\d{1,2})\s*일/g, g => [날(g[2], g[3], g[1]), 날(g[2], g[4], g[1])]);
  담기(/(?:(\d{4})\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일/g, g => 날(g[2], g[3], g[1]));
  담기(/(?<![\d.\/-])(\d{4})\s*[.\/-]\s*(\d{1,2})\s*[.\/-]\s*(\d{1,2})(?![\d])/g, g => 말이됨(+g[2], +g[3]) && 날(g[2], g[3], g[1]));
  담기(/(?<![\d.,\/])(\d{1,2})\s*\/\s*(\d{1,2})(?![\d\/])/g, g => 말이됨(+g[1], +g[2]) && 날(g[1], g[2]));
  담기(/(?<![\d.,\/])(\d{1,2})\.\s?(\d{1,2})(?![\d,]|\.\d|\s*(?:cm|mm|m|kg|g|l|ml|%|배|점|만|천|원|평|리터|미터|센티|킬로|인치|시간|초|분))/gi,
    (g, at) => 말이됨(+g[1], +g[2]) && !/[별평]점\s*$/.test(rest.slice(0, at)) && 날(g[1], g[2]));
  // 달 없이 날만 쓴 경우: "18일까지", "~18일"
  담기(/(?<![\d.,])(\d{1,2})\s*일(?=\s*(?:\(|까지|부터|마감|종료|시작|오픈|오전|오후|[월화수목금토일]요일))/g, g => ({ 월: null, 일: Number(g[1]) }));
  담기(/(?<=~\s*)(\d{1,2})\s*일/g, g => ({ 월: null, 일: Number(g[1]) }));
  // 날 없이 달만 쓴 경우: "2월까지"
  담기(/(?<![\d.,])(\d{1,2})\s*월(?!\s*\d)/g, g => ({ 월: Number(g[1]), 일: null }));
  return found.sort((a, b) => a.at - b.at);
}

function 시간찾기(text) {
  const out = [];
  const re = new RegExp("(오전|오후|낮|밤|저녁|새벽|아침)?\\s*(?:(\\d{1,2})\\s*:\\s*(\\d{2})(?!\\d)|(?<!\\d)(\\d{1,2}|" + 세는수식 +
    ")\\s*시(?!간|작|즌|리|스|트|공|대|장|원)(?:\\s*(\\d{1,2})\\s*분|\\s*(반)(?![가-힣]))?)|(자정|정오)", "g");
  let m;
  while ((m = re.exec(text))) {
    let 후보;
    if (m[6] === undefined && m[7]) 후보 = [m[7] === "정오" ? 720 : 1440];
    else {
      const h = m[2] ? Number(m[2]) : 개수읽기(m[4]);
      const min = m[2] ? Number(m[3]) : m[6] ? 30 : Number(m[5] || 0);
      if (h > 24 || min > 59) continue;
      if (/오전|새벽|아침/.test(m[1] || "")) 후보 = [(h === 12 ? 0 : h) * 60 + min];
      else if (m[1]) 후보 = [(h < 12 ? h + 12 : h) * 60 + min];
      else 후보 = h < 12 && !m[2] ? [h * 60 + min, (h + 12) * 60 + min] : [h * 60 + min];
    }
    out.push({ at: m.index, 글: m[0].trim(), 후보: 후보 });
  }
  return out;
}

function 날짜검사(text, 규칙, 걸림) {
  const 시작 = 규칙.판매시작, 마감 = 규칙.행사마감;
  const 날짜글 = d => d.월 + "월 " + d.일 + "일(" + d.요일 + ")";
  const 시각글 = d => (d.시 < 12 ? "오전 " : "오후 ") + (d.시 % 12 || 12) + "시" + (d.분 ? " " + d.분 + "분" : "");
  const 기준글 = "기준은 판매 시작 " + 날짜글(시작) + ", 행사 마감 " + 날짜글(마감) + " " + 시각글(마감);
  const 확인 = s => 걸림("사람 확인", s);
  const 날짜들 = 날짜찾기(text);

  날짜들.forEach((d, i) => {
    const 맞음 = b => d.일 !== null && d.일 === b.일 && (d.월 === null || d.월 === b.월);
    d.기준 = 맞음(시작) ? 시작 : 맞음(마감) ? 마감 : null;
    if (!d.기준) {
      if (d.일 === null && (d.월 === 시작.월 || d.월 === 마감.월)) { d.넘김 = true; return; }
      확인("기준에 없는 날짜: \"" + d.글 + "\" (" + 기준글 + ")");
      return;
    }
    if (d.연도) 확인("연도는 기준에 없어요: \"" + d.글 + "\"");

    const 다음 = 날짜들[i + 1];
    let 뒤 = text.slice(d.end, 다음 ? Math.max(d.end, 다음.at) : undefined);

    const 요일 = 뒤.match(/^\s*(?:[(\[]\s*([월화수목금토일])(?:요일)?\s*[)\]]|([월화수목금토일])요일)/);
    if (요일 && (요일[1] || 요일[2]) !== d.기준.요일) {
      확인("요일이 기준과 달라요: \"" + (요일[1] || 요일[2]) + "요일\" (기준은 " + 날짜글(d.기준) + ")");
    }

    // 시작·마감이 뒤바뀌었는지: 앞에 붙은 이름표("마감일: 1/15")가 먼저, 없으면 뒤에 오는 말
    const 앞 = text.slice(i ? 날짜들[i - 1].end : 0, d.at);
    const 이름표 = "(" + 시작말 + "|" + 마감말 + ")";
    const 표 = 앞.match(new RegExp(이름표 + "(?:일은|일|은|는)?\\s*:\\s*$")) ||
      앞.match(new RegExp(이름표 + "(?:일은|일|은|는)\\s*$")) ||
      (i === 0 && 앞.match(new RegExp(이름표 + "\\s*$")));
    뒤 = 뒤.split(/[!?,]|\.\s/)[0].replace(new RegExp(이름표 + "(?:일은|일|은|는)?\\s*:\\s*$"), "");
    const 말 = 표 ? 표[1] : (뒤.match(new RegExp(이름표)) || [])[1];
    if (말) {
      const 마감뜻 = new RegExp("^(?:" + 마감말 + ")$").test(말);
      if (시작 !== 마감 && 마감뜻 !== (d.기준 === 마감)) {
        확인("시작일과 마감일이 뒤바뀐 것 같아요: \"" + d.글 + "\"과 \"" + 말 + "\" (" + 기준글 + ")");
      }
    }
  });

  const 진짜날짜 = 날짜들.filter(d => !d.넘김);
  const 마감얘기 = new RegExp(마감말).test(text), 시작얘기 = new RegExp(시작말).test(text);
  시간찾기(text).forEach(t => {
    const 앞날짜 = 진짜날짜.filter(d => d.at < t.at).pop() || 진짜날짜[0];
    const 기준 = 앞날짜 ? 앞날짜.기준 : 마감얘기 ? 마감 : 시작얘기 ? 시작 : null;
    if (!기준) return;
    if (기준.시 === undefined) 확인("판매 시작 시각은 기준에 없어요: \"" + t.글 + "\"");
    else if (!t.후보.includes(기준.시 * 60 + (기준.분 || 0))) {
      확인("시간이 기준과 달라요: \"" + t.글 + "\" (기준은 " + 시각글(기준) + ")");
    }
  });
  if (!진짜날짜.length && (마감얘기 || 시작얘기)) {
    const 요일 = text.match(/([월화수목금토일])요일/), 기준 = 마감얘기 ? 마감 : 시작;
    if (요일 && 요일[1] !== 기준.요일) 확인("요일이 기준과 달라요: \"" + 요일[0] + "\" (기준은 " + 날짜글(기준) + ")");
  }
  return 날짜들;
}

// ---------- 가격 ----------
function 가격검사(text, 규칙, 걸림) {
  const 수 = "(?:\\d[\\d,]*(?:\\.\\d+)?|[일이삼사오육칠팔구])";
  const 금액 = "((?:" + 수 + "?\\s*[만천백십]\\s*)+" + 수 + "?|" + 수 + ")";
  const 기준 = " (맞는 가격은 " + 원표시(규칙.가격) + ")";
  const 처리 = (글, 값, 어림) => {
    if (어림) 걸림("사람 확인", "정확하지 않은 가격: \"" + 글 + "\"" + 기준);
    else if (값 !== 규칙.가격) 걸림("수정 필요", "틀린 가격: \"" + 글 + "\"" + 기준);
  };
  // "29,900원" / "1만9천 원" / "이만구천구백원"
  let rest = text.replace(new RegExp(금액 + "\\s*원(?!단|룸|피스|두|래|목|본|형|료|터|플|하[는던]|산지)(\\s*대(?!한|비)|\\s*(?:정도|쯤|안팎|초반|중반|후반|이하|이상|미만|내외))?", "g"),
    function (m, a, 뒤, at) {
      const 앞글자 = text[at + m.search(/\S/) - 1] || "";
      if (!/^\s*\d/.test(a) && (/[가-힣]/.test(앞글자) || !/[만천백]/.test(a))) return m;
      처리(m.trim(), 금액읽기(a), 뒤);
      return 빈칸으로(m);
    });
  rest = rest.replace(/₩\s*(\d[\d,]*)/g, function (m, a) { 처리(m, 금액읽기(a), false); return 빈칸으로(m); });
  // "원"이 없어서 가격인지 확실하지 않은 숫자
  const 단위아님 = "(?![\\d,]|\\s*(?:%|명|개|장|건|회|번|세트|분|시간|곳|팀|점|권|km|m|kg|g))";
  const 원없음 = new RegExp("(?<![\\d,.])(\\d{1,3}(?:,\\d{3})+|\\d+\\s*만\\s*\\d+\\s*천(?:\\s*\\d+\\s*백)?|\\d+\\s*만\\s*\\d{4}|\\d+\\s*만\\s*\\d,\\d{3})" + 단위아님, "g");
  for (const m of rest.matchAll(원없음)) {
    if (금액읽기(m[1]) !== 규칙.가격) 걸림("사람 확인", "가격처럼 보이는 숫자: \"" + m[1] + "\"" + 기준);
  }
}

// ---------- 전화번호 ----------
const 사이 = "[-–.\\s·)]{0,3}";
const 전화식 = new RegExp("(?<!\\d)(?:" + [
  "\\+?82" + 사이 + "\\(?0?\\)?1[016789]" + 사이 + "\\d{3,4}" + 사이 + "\\d{4}",
  "01[016789]" + 사이 + "\\d{3,4}" + 사이 + "\\d{4}",
  "0(?:2|3[1-3]|4[1-4]|5[1-5]|6[1-4]|70|80|50\\d?)" + 사이 + "\\d{3,4}" + 사이 + "\\d{4}",
  "1(?:5|6|8)\\d{2}" + 사이 + "\\d{4}"
].join("|") + ")(?!\\d)", "g");

// ---------- 문구 하나 검사 ----------
function 문구검사(문구, 채널, 규칙) {
  문구 = 문구.normalize("NFC");
  const 글자수 = [...문구].length;
  const 이유 = [];
  const 걸림 = (판정, 글) => { if (!이유.some(r => r.글 === 글)) 이유.push({ 판정: 판정, 글: 글 }); };
  let text = 문구.normalize("NFKC");

  if (글자수 > 채널.최대글자) {
    걸림("수정 필요", "글자 수 초과: " + 글자수 + "자 (" + 채널.이름 + "은 " + 채널.최대글자 + "자까지, " + (글자수 - 채널.최대글자) + "자 줄이기)");
  }

  text = text.replace(전화식, m => { 걸림("수정 필요", "전화번호가 있어요: \"" + m + "\""); return 빈칸으로(m); });

  // "최고 높이 32cm"는 맞는 사실이라 "최고"를 잡기 전에 따로 본다
  text = text.replace(/(최고\s*)?높이(?:는|가|은|도|:|약|\s)*(\d+(?:\.\d+)?)\s*(cm|mm|m|센티미터|센티|미터)(?![a-z])/gi, function (m, a, n, u) {
    const cm = Number(n) * (/^mm$/i.test(u) ? 0.1 : /^(m|미터)$/i.test(u) ? 100 : 1);
    if (Math.abs(cm - 규칙.최고높이cm) > 0.001) 걸림("사람 확인", "높이가 기준과 달라요: \"" + m + "\" (기준은 최고 높이 " + 규칙.최고높이cm + "cm)");
    return 빈칸으로(m);
  });

  규칙.안쓰는말.forEach(w => { const f = 말찾기(text, w, 규칙); if (f) 걸림("수정 필요", "안 쓰는 말: \"" + f + "\""); });
  규칙.없는혜택.forEach(w => { const f = 말찾기(text, w, 규칙); if (f) 걸림("수정 필요", "이번 행사에 없는 혜택: \"" + f + "\""); });

  const 날짜들 = 날짜검사(text, 규칙, 걸림);
  let 날짜뺀글 = text;
  날짜들.forEach(d => { 날짜뺀글 = 날짜뺀글.slice(0, d.at) + " ".repeat(Math.max(0, d.end - d.at)) + 날짜뺀글.slice(Math.max(d.at, d.end)); });
  가격검사(날짜뺀글, 규칙, 걸림);

  규칙.수량.forEach(q => {
    const 이름 = [q.이름].concat(q.다른이름 || []).map(n => 글자식(n).replace(/\s+/g, "\\s*")).join("|");
    const 식 = "(?:" + 이름 + ")(?:은|는|이|가|을|를|만|\\s)*" + 개수식 + "\\s*" + q.단위 + "|(?<![\\d,가-힣])" + 개수식 + "\\s*" + q.단위 + "(?:의|짜리|\\s)*(?:" + 이름 + ")";
    for (const m of text.matchAll(new RegExp(식, "g"))) {
      if (개수읽기(m[1] || m[2]) !== q.개수) 걸림("사람 확인", q.이름 + " 수가 기준과 달라요: \"" + m[0] + "\" (기준은 " + q.개수 + q.단위 + ")");
    }
  });

  이유.sort((a, b) => 판정순서[b.판정] - 판정순서[a.판정]);
  return { 문구: 문구, 글자수: 글자수, 판정: 이유.length ? 이유[0].판정 : "통과", 이유: 이유 };
}

// 한 줄이 문구 하나. 빈 줄은 무시한다.
function 전체검사(글, 채널, 규칙) {
  return 글.split(/\r\n|\r|\n/).filter(l => l.trim()).map(l => 문구검사(l, 채널, 규칙));
}

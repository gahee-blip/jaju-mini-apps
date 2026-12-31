// 뉴스레터 제작: 입력 칸을 읽어 메일 HTML을 만들고 미리보기에 바로 보여 준다.
// 규칙 값은 모두 rules.js에서 읽는다.

const 입력칸 = [...document.querySelectorAll("[data-key]")];
const $ = id => document.getElementById(id);

// ---------- 글과 주소 다듬기 ----------

// 넣은 글을 글자 그대로 보여 준다 (코드가 섞여 있어도 실행하지 않는다)
const 글자로 = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");

// 올바른 주소면 그대로, 아니면 빈 글자를 돌려준다
function 바른주소(s) {
  s = s.trim();
  if (!s.toLowerCase().startsWith(RULES.주소시작) || /\s/.test(s)) return "";
  try { return new URL(s).hostname ? s : ""; } catch { return ""; }
}

// 제목 앞에 광고 표시를 한 번만 붙인다
function 완성제목(s) {
  s = s.trim();
  if (s.startsWith(RULES.광고표시)) s = s.slice(RULES.광고표시.length).trim();
  return RULES.광고표시 + " " + s;
}

// 이모지도 한 글자로 센다
const 글자수 = s => typeof Intl.Segmenter === "function"
  ? [...new Intl.Segmenter("ko").segment(s)].length
  : [...s].length;

// ---------- 사진 ----------

// 대표 이미지. 사진방법은 "파일" 또는 "주소"
// 사진은 파일로 넣은 사진 { 자료: "data:image/jpeg;base64,...", 이름, 폭, 높이 }
const 대표 = { 사진방법: "파일", 사진: null, 사진모양: "", 사진가로: "가운데", 사진세로: "가운데" };

let 디자인 = RULES.처음디자인;

// 하단 로고를 넣을지 디자인마다 따로 기억한다 { 기본: false, 매거진: false, 모노: true }
const 하단로고켬 = Object.fromEntries(Object.keys(RULES.디자인).map(이름 => [이름, RULES.하단로고.처음켬.includes(이름)]));

// 고른 디자인의 색과 글자 크기. 적지 않은 값은 기본 메일 모양을 따른다
function 메일모양(이름) {
  const 더 = RULES.디자인[이름];
  return { 배경색: "#FFFFFF", ...RULES.메일, ...더, 글자크기: { ...RULES.메일.글자크기, ...더.글자크기 } };
}

// 메일에는 용량에 맞게 더 줄인 사진을 넣는다. 원래 넣은 사진 → { 목표, 자료, 폭, 높이 }
// 저장은 처음 넣은 사진으로 해서, 다른 사진을 빼면 다시 선명해진다
const 줄인사진 = new WeakMap();
const 보낼사진 = 사진 => 줄인사진.get(사진) || 사진;

const 바른사진 = 사진 => typeof 사진?.자료 === "string" && 사진.자료.startsWith("data:image/jpeg;base64,") ? 사진 : null;

// ---------- 사진 모양 ----------
// 메일은 물결 같은 모양을 지원하지 않아서, 사진을 그 모양으로 자르고 바깥을 메일 배경색으로 칠한다

const 자를곳 = { 사진가로: ["왼쪽", "가운데", "오른쪽"], 사진세로: ["위", "가운데", "아래"] };
const 모양값 = 내용 => ({
  사진모양: Object.hasOwn(RULES.사진모양, 내용?.사진모양) ? 내용.사진모양 : "", // 비어 있으면 디자인의 처음 모양
  사진가로: 자를곳.사진가로.includes(내용?.사진가로) ? 내용.사진가로 : "가운데",
  사진세로: 자를곳.사진세로.includes(내용?.사진세로) ? 내용.사진세로 : "가운데"
});

const 자른사진 = new Map();   // 키 → { 목표, 자료, 폭, 높이 }
const 못자른것 = new Set();   // 받아 오거나 자르지 못한 사진의 이름표. 원본 모양으로 둔다
const 사진번호 = new WeakMap();
let 다음사진번호 = 1;
function 이름표(것) {
  if (것.방법 !== "파일") return 것.주소;
  if (!사진번호.has(것.사진)) 사진번호.set(것.사진, 다음사진번호++);
  return "파일" + 사진번호.get(것.사진);
}

const 모양이름 = (것, 디자인이름) => 디자인이름 === "기본" ? "원본" : 것.사진모양 || RULES.디자인[디자인이름].처음모양[것.종류];
const 사진폭 = (것, 디자인이름) => 디자인이름 === "기본" ? (것.종류 === "대표" ? RULES.메일.폭 : RULES.메일.폭 - 40)
  : 것.종류 === "대표" ? RULES.사진모양[모양이름(것, 디자인이름)].대표폭 : RULES.메일.폭 / 2 - 30;

// 잘라야 하는 사진이면 자르는 방법을, 아니면 null을 돌려준다
function 자르는방법(것, 디자인이름) {
  const 이름 = 모양이름(것, 디자인이름);
  if (이름 === "원본" || !(것.방법 === "파일" ? 것.사진 : 바른주소(것.주소)) || 못자른것.has(이름표(것))) return null;
  const M = 메일모양(디자인이름), 배경색 = M.배경색, 무늬 = 바른주소(M.배경무늬?.주소 || ""), 폭 = 사진폭(것, 디자인이름) * 2; // 선명한 화면에 맞춰 두 배로 만든다
  return { 이름, 배경색, 무늬, 폭, 가로: 것.사진가로, 세로: 것.사진세로,
    키: [이름표(것), 이름, 배경색, 무늬, 폭, 것.사진가로, 것.사진세로].join("|") };
}

// 메일에 실제로 들어갈 그림 { 자료, 폭, 높이 }. 넣을 것이 없으면 null
function 보낼그림(것, 디자인이름) {
  const 자른것 = 자른사진.get(자르는방법(것, 디자인이름)?.키);
  if (자른것) return 자른것;
  if (것.방법 === "파일") return 것.사진 ? 보낼사진(것.사진) : null;
  const 주소 = 바른주소(것.주소);
  return 주소 ? { 자료: 주소 } : null;
}

const 사진것 = (종류, 대상, 주소) => ({ 종류, 방법: 대상.사진방법, 사진: 대상.사진, 주소: 주소.trim(),
  사진모양: 대상.사진모양, 사진가로: 대상.사진가로, 사진세로: 대상.사진세로 });
const 지금사진 = 대상 => 대상 === 대표 ? 사진것("대표", 대표, $("image").value) : 사진것("주제", 대상, 대상.사진주소);

// 넣은 사진을 위에서부터 모은다 (주소가 틀린 것도 들어간다)
const 사진목록 = 값 => [
  { ...사진것("대표", 값, 값.이미지주소), 이름: "대표 이미지", 설명: 값.사진설명.trim(), 고르기칸: "heroPick", 주소칸: "image", 설명칸: "alt" },
  ...값.주제들.map((주제, 순서) => {
    const 앞 = `topic${주제들[순서].번호}Photo`;
    return { ...사진것("주제", 주제, 주제.사진주소), 이름: `주제 ${순서 + 1} 사진`, 설명: 주제.사진설명.trim(), 고르기칸: 앞 + "Pick", 주소칸: 앞 + "Url", 설명칸: 앞 + "Alt" };
  })
].filter(것 => 것.방법 === "파일" ? 것.사진 : 것.주소);

const 담겼나 = 그림 => Boolean(그림?.자료.startsWith("data:"));
const 담은사진 = 값 => 사진목록(값).map(것 => 보낼그림(것, 값.디자인)).filter(담겼나);

// 메일에 넣을 그림. 넣을 것이 없으면 빈 글자를 돌려준다
function 그림HTML(것, 설명, 디자인이름) {
  const M = 메일모양(디자인이름), 그림 = 보낼그림(것, 디자인이름), 폭 = 사진폭(것, 디자인이름);
  if (!그림) return "";
  // 높이를 알면 적어 두어, 그림이 뜨기 전에도 자리가 밀리지 않게 한다
  const 높이 = 그림.높이 ? ` height="${Math.round(폭 * 그림.높이 / 그림.폭)}"` : "";
  const 가운데 = 디자인이름 === "기본" ? "" : "margin:0 auto;";
  return `<img src="${글자로(그림.자료)}" alt="${글자로(설명.trim())}" width="${폭}"${높이} style="display:block;${가운데}width:100%;max-width:${폭}px;height:auto;border:0;font-size:${M.글자크기.사진설명}px;line-height:1.6;color:${M.연한글자색};">`;
}

// ---------- 본문 주제 ----------

const 주제칸 = ["제목", "내용", "버튼글자", "버튼링크", "사진주소", "사진설명"];
const 사진위치들 = ["제목 위", "제목 아래", "내용 아래"];
let 주제들 = [];     // [{ 번호, 제목, 내용, 버튼글자, 버튼링크, 사진방법, 사진, 사진주소, 사진설명, 사진위치 }] 번호는 화면에서 칸을 찾을 때만 쓴다
let 다음번호 = 1;
let 지운주제 = null; // [되돌리기]로 살릴 주제 { 주제, 자리 }

const 주제만들기 = (내용 = {}) => ({
  번호: 다음번호++,
  ...Object.fromEntries(주제칸.map(키 => [키, typeof 내용?.[키] === "string" ? 내용[키] : ""])),
  사진방법: 내용?.사진방법 === "주소" ? "주소" : "파일",
  사진: 바른사진(내용?.사진),
  사진위치: 사진위치들.includes(내용?.사진위치) ? 내용.사진위치 : RULES.처음사진위치,
  ...모양값(내용)
});

// ---------- 메일 HTML ----------
// 메일마다 지원하는 모양이 달라서 표(table)와 style 속성만 쓴다.
// <style>과 class에 기대지 않아야 Gmail, 네이버, Outlook 등에서 모양이 덜 깨진다.

function 본문HTML(본문, M) {
  const 표시 = RULES.본문표시;
  const 문단 = `margin:0 0 20px;font-size:${M.글자크기.본문}px;line-height:1.8;color:${M.글자색};`;
  const 결과 = [];
  let 줄들 = [];
  const 문단끝 = () => {
    if (줄들.length) 결과.push(`<p style="${문단}">${줄들.map(글자로).join("<br>")}</p>`);
    줄들 = [];
  };
  for (const 원래줄 of 본문.split(/\r?\n/)) {
    const 줄 = 원래줄.trim();
    if (!줄) 문단끝();
    else if (줄 === 표시.구분선) {
      문단끝();
      결과.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px dashed ${M.강조색};font-size:0;line-height:0;height:28px;">&nbsp;</td></tr></table>`);
    } else if (줄.startsWith(표시.소제목)) {
      문단끝();
      결과.push(`<h3 style="margin:8px 0 6px;font-size:${M.글자크기.소제목}px;line-height:1.6;font-weight:bold;color:${M.제목색};">${글자로(줄.slice(표시.소제목.length).trim())}</h3>`);
    } else 줄들.push(줄);
  }
  문단끝();
  return 결과.join("\n");
}

const 칸 = (안쪽, 모양) => `<tr><td style="${모양}">${안쪽}</td></tr>`;
const 표 = (안쪽, 모양 = "") => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;table-layout:fixed;${모양}">${안쪽}</table>`;

function 기본주제줄(값, M, 미리보기) {
  const 줄 = [];
  // 본문 주제. 비어 있는 주제는 넣지 않고, 주제 사이에는 점선을 둔다
  const 버튼모양 = `display:inline-block;padding:15px 28px;font-size:${M.글자크기.버튼}px;line-height:1.4;font-weight:bold;color:${M.버튼글자색};text-decoration:none;`;
  let 넣은주제 = 0;
  for (const 주제 of 값.주제들) {
    const 제목 = 주제.제목.trim(), 내용 = 주제.내용.trim(), 글 = 주제.버튼글자.trim(), 링크 = 바른주소(주제.버튼링크);
    const 그림 = 그림HTML(사진것("주제", 주제, 주제.사진주소), 주제.사진설명, 값.디자인);
    const 넣을것 = [];
    if (제목) {
      const 태그 = 넣은주제 ? "h2" : "h1";
      넣을것.push(["제목", `<${태그} style="margin:0;font-size:${M.글자크기.본문제목}px;line-height:1.45;font-weight:bold;color:${M.제목색};">${글자로(제목)}</${태그}>`]);
    }
    if (내용) 넣을것.push(["내용", 본문HTML(내용, M)]);
    if (그림) 넣을것.splice(
      주제.사진위치 === "제목 위" ? 0 : 주제.사진위치 === "내용 아래" ? 넣을것.length : 제목 ? 1 : 0, 0, ["사진", 그림]);
    // 버튼은 Outlook에서도 색이 보이도록 칸(td)에 색을 칠한다
    if (글 && (링크 || 미리보기)) 넣을것.push(["버튼",
      `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;"><tr><td align="center" bgcolor="${M.강조색}" style="background-color:${M.강조색};border-radius:4px;">` +
      (링크 ? `<a href="${글자로(링크)}" target="_blank" style="${버튼모양}">${글자로(글)}</a>` : `<span style="${버튼모양}">${글자로(글)}</span>`) +
      `</td></tr></table>`]);
    if (!넣을것.length) continue;
    if (넣은주제++) 줄.push(칸(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px dashed ${M.강조색};font-size:0;line-height:0;height:1px;">&nbsp;</td></tr></table>`, "padding:0 20px;"));
    넣을것.forEach(([종류, 안쪽], 자리) => {
      const 앞것 = 넣을것[자리 - 1]?.[0];
      const 위 = !앞것 ? 32 : 앞것 === "내용" ? (종류 === "버튼" ? 16 : 4) : { 버튼: 28, 내용: 18, 사진: 18, 제목: 24 }[종류];
      const 아래 = 자리 < 넣을것.length - 1 ? 0 : { 버튼: 40, 내용: 16, 사진: 32, 제목: 32 }[종류];
      줄.push(칸(안쪽, `padding:${위}px 20px ${아래}px;${종류 === "버튼" ? "text-align:center;" : ""}`));
    });
  }
  return 줄;
}

// 매거진과 모노에 넣을 주제. 비어 있는 주제는 뺀다
const 넣을주제 = (값, M, 미리보기) => 값.주제들.map(주제 => {
  const 글 = 주제.버튼글자.trim(), 링크 = 바른주소(주제.버튼링크);
  return {
    제목: 주제.제목.trim(),
    내용: 주제.내용.trim() && 본문HTML(주제.내용, M),
    그림: 그림HTML(사진것("주제", 주제, 주제.사진주소), 주제.사진설명, 값.디자인),
    버튼: 글 && (링크 || 미리보기) ? { 글, 링크 } : null
  };
}).filter(것 => 것.제목 || 것.내용 || 것.그림 || 것.버튼);

const 누를글 = ({ 글, 링크 }, 끝, 모양) => 링크
  ? `<a href="${글자로(링크)}" target="_blank" style="${모양}">${글자로(글)}${끝}</a>`
  : `<span style="${모양}">${글자로(글)}${끝}</span>`;

// 매거진: 사진과 제목을 나란히 두고 주제마다 좌우를 바꾼다
function 매거진주제줄(값, M, 미리보기) {
  let 사진수 = 0;
  return 넣을주제(값, M, 미리보기).flatMap(({ 제목, 내용, 그림, 버튼 }) => {
    const 줄 = [];
    const 제목글 = 제목 && `<h2 style="margin:0;font-size:${M.글자크기.본문제목}px;line-height:1.4;font-weight:bold;color:${M.제목색};">${글자로(제목)}</h2>`;
    if (그림 && 제목) {
      const 왼쪽 = 사진수++ % 2 === 0;
      const 반 = (안쪽, 쪽) => `<td width="50%" valign="middle" style="width:50%;vertical-align:middle;padding:${쪽 ? "0 0 0 10px" : "0 10px 0 0"};">${안쪽}</td>`;
      줄.push(칸(표(`<tr>${왼쪽 ? 반(그림, 0) + 반(제목글, 1) : 반(제목글, 0) + 반(그림, 1)}</tr>`), "padding:28px 20px 0;"));
    } else if (제목 || 그림) 줄.push(칸(제목글 || 그림, "padding:28px 20px 0;"));
    if (내용) 줄.push(칸(내용, `padding:${줄.length ? 18 : 28}px 20px 0;`));
    if (버튼) 줄.push(칸(표(`<tr><td style="border-top:1px solid ${M.선색};border-bottom:1px solid ${M.선색};text-align:center;">` +
      누를글(버튼, " &rarr;", `display:block;padding:13px 8px;font-size:${M.글자크기.버튼}px;line-height:1.5;font-weight:bold;color:${M.강조색};text-decoration:none;`) + `</td></tr>`),
      `padding:${내용 ? 4 : 18}px 20px 12px;`));
    return 줄;
  }).concat(칸("&nbsp;", "height:28px;font-size:0;line-height:0;"));
}

// 모노: 번호를 붙인 주제를 두 칸씩 놓고, 하나가 남으면 넓게 놓는다
function 모노주제줄(값, M, 미리보기) {
  const 주제들 = 넣을주제(값, M, 미리보기), 줄 = [];
  const 선 = `border-top:${M.선두께}px solid ${M.선색};`;
  const 글칸 = (주제, 순서, 그림) => [
    `<p style="margin:0 0 4px;font-family:${M.번호글꼴};font-size:${M.글자크기.번호}px;line-height:1.5;color:${M.글자색};">${String(순서 + 1).padStart(2, "0")}</p>`,
    주제.제목 && `<h2 style="margin:0 0 14px;font-size:${M.글자크기.본문제목}px;line-height:1.35;font-weight:bold;letter-spacing:-0.03em;color:${M.제목색};">${글자로(주제.제목)}</h2>`,
    그림 && `<div style="margin:0 0 14px;">${그림}</div>`,
    주제.내용,
    주제.버튼 && `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${M.강조색}" style="background-color:${M.강조색};">` +
      누를글(주제.버튼, "", `display:inline-block;padding:11px 14px;font-size:${M.글자크기.버튼}px;line-height:1.4;font-weight:bold;color:${M.버튼글자색};text-decoration:none;`) + `</td></tr></table>`
  ].filter(Boolean).join("\n");
  const 반 = (안쪽, 오른쪽) => `<td width="50%" valign="top" style="width:50%;vertical-align:top;padding:${오른쪽 ? "0 0 0 10px" : "0 10px 0 0"};">${안쪽}</td>`;
  for (let i = 0; i < 주제들.length; i += 2) {
    const 하나 = 주제들[i], 둘 = 주제들[i + 1];
    const 안쪽 = 둘 ? 표(`<tr>${반(글칸(하나, i, 하나.그림), 0)}${반(글칸(둘, i + 1, 둘.그림), 1)}</tr>`)
      : 하나.그림 ? 표(`<tr>${반(하나.그림, 0)}${반(글칸(하나, i, ""), 1)}</tr>`) : 글칸(하나, i, "");
    줄.push(칸(표(`<tr><td style="${선}padding:16px 0 28px;">${안쪽}</td></tr>`), "padding:0 20px;"));
  }
  return 줄;
}

// 매거진과 모노의 큰 제목. 따로 넣지 않으면 메일 제목에서 광고 표시를 뺀다
const 큰제목글 = 값 => 값.큰제목.trim() || 완성제목(값.제목).slice(RULES.광고표시.length).trim();

// 하단 정보 위에 넣는 로고. 고른 디자인에서 꺼 두었으면 null
const 하단로고 = 값 => 값.하단로고켬[값.디자인] ? RULES.하단로고 : null;

// 미리보기일 때만 아직 비어 있는 자리를 안내로 채운다
function 메일HTML(값, 미리보기) {
  const M = 메일모양(값.디자인), 기본인가 = 값.디자인 === "기본", 모노인가 = 값.디자인 === "모노";
  const 이미지 = 그림HTML(사진것("대표", 값, 값.이미지주소), 값.사진설명, 값.디자인), 거부 = 바른주소(값.수신거부링크);
  const 줄 = [];

  // 맨 위 로고. 주소가 없으면 보내는 이름을 글자로 넣는다
  const 로고 = 바른주소(RULES.로고.주소);
  if (로고) 줄.push(칸(
    `<img src="${글자로(로고)}" alt="${글자로(RULES.로고.설명)}" width="${RULES.로고.폭}" style="display:inline-block;width:${RULES.로고.폭}px;max-width:100%;height:auto;border:0;font-size:${M.글자크기.보내는이름}px;line-height:1.3;font-weight:bold;color:${M.제목색};">`,
    `padding:24px 20px 18px;text-align:${모노인가 ? "left" : "center"};`));
  else if (값.보내는이름.trim()) 줄.push(칸(글자로(값.보내는이름.trim()),
    `padding:36px 20px 28px;text-align:${모노인가 ? "left" : "center"};font-size:${M.글자크기.보내는이름}px;line-height:1.3;font-weight:bold;color:${M.제목색};`));

  const 소개 = 값.미리보기문구.trim();
  const 소개줄 = () => 소개 && 줄.push(칸(글자로(소개),
    `padding:${모노인가 ? "0 20px 20px" : "20px 20px 4px"};font-size:${M.글자크기.소개}px;line-height:1.6;font-weight:${모노인가 ? "normal" : "bold"};color:${M.글자색};`));
  if (!기본인가) {
    const 큰제목 = 큰제목글(값);
    if (큰제목) 줄.push(칸(
      `<h1 style="margin:0;font-size:${M.글자크기.큰제목}px;line-height:${모노인가 ? 1.1 : 1.18};font-weight:bold;letter-spacing:-0.05em;color:${M.제목색};">${글자로(큰제목)}</h1>`,
      `padding:4px 20px 20px;text-align:${모노인가 ? "left" : "right"};`));
    if (모노인가) 소개줄();
  }

  if (이미지) 줄.push(모노인가 ? 칸(표(`<tr><td style="border-top:${M.선두께}px solid ${M.선색};padding:20px 0;">${이미지}</td></tr>`), "padding:0 20px;")
    : 칸(이미지, 기본인가 ? "padding:0;" : "padding:0 20px;"));
  else if (미리보기) 줄.push(칸("대표 이미지 자리<br>넣지 않으면 메일에는 나오지 않아요.",
    `padding:60px 20px;text-align:center;font-size:${M.글자크기.사진설명}px;line-height:1.6;color:#6E6A64;background-color:#F0EEEA;`));

  if (값.디자인 === "매거진") 소개줄();
  줄.push(...{ 기본: 기본주제줄, 매거진: 매거진주제줄, 모노: 모노주제줄 }[값.디자인](값, M, 미리보기));

  const 끝로고 = 하단로고(값), 끝로고주소 = 바른주소(끝로고?.주소 || "");
  if (끝로고주소) 줄.push(칸(
    `<img src="${글자로(끝로고주소)}" alt="${글자로(끝로고.설명)}" width="${끝로고.폭}" height="${끝로고.높이}" style="display:block;margin:0 auto;width:100%;max-width:${끝로고.폭}px;height:auto;border:0;font-size:${M.글자크기.보내는이름}px;line-height:1.3;font-weight:bold;color:${M.제목색};">`,
    `padding:${기본인가 ? 24 : 0}px 20px 28px;text-align:center;`));

  const 연락처 = [값.회사전화, 값.회사이메일].map(s => s.trim()).filter(Boolean).map(글자로).join(" | ");
  const 하단 = [
    값.회사이름.trim() && `<strong>${글자로(값.회사이름.trim())}</strong>`,
    값.회사주소.trim() && 글자로(값.회사주소.trim()),
    연락처,
    거부 && `<a href="${글자로(거부)}" target="_blank" style="color:${M.연한글자색};text-decoration:underline;">${글자로(RULES.수신거부글자)}</a>`
  ].filter(Boolean).join("<br>");
  const 하단모양 = `border-top:${M.선두께 || 1}px solid ${M.선색};text-align:center;font-size:${M.글자크기.하단}px;line-height:1.8;color:${M.연한글자색};`;
  if (하단) 줄.push(기본인가 ? 칸(하단, `padding:24px 20px 40px;${하단모양}`)
    : 칸(표(`<tr><td style="padding:24px 0 40px;${하단모양}">${하단}</td></tr>`), "padding:0 20px;"));

  // 배경 무늬를 지원하지 않는 메일에서는 배경색만 보인다
  const 무늬주소 = 글자로(바른주소(M.배경무늬?.주소 || ""));
  const 무늬속성 = 무늬주소 && ` background="${무늬주소}"`, 무늬모양 = 무늬주소 && `background-image:url('${무늬주소}');background-repeat:repeat;`;

  const 숨은문구 = 값.미리보기문구.trim()
    ? `<div style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:${M.배경색};">${글자로(값.미리보기문구.trim())}</div>` : "";

  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${글자로(완성제목(값.제목))}</title>
</head>
<body style="margin:0;padding:0;background-color:${M.배경색};">
${숨은문구}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${M.배경색}"${무늬속성} style="background-color:${M.배경색};${무늬모양}">
<tr><td align="center" style="padding:0;">
<!--[if mso]><table role="presentation" align="center" width="${M.폭}" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:${M.폭}px;margin:0 auto;font-family:${M.글꼴};text-align:left;word-break:keep-all;overflow-wrap:anywhere;">
${줄.join("\n")}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
}

// ---------- 화면 ----------

const 값읽기 = () => ({ ...Object.fromEntries(입력칸.map(칸 => [칸.dataset.key, 칸.value])), ...대표, 디자인, 하단로고켬: { ...하단로고켬 }, 주제들: 주제들.map(({ 번호, ...내용 }) => 내용) });

function 안내(칸, 글) {
  const 자리 = $(칸.id + "Note");
  if (자리.textContent !== 글) 자리.textContent = 글;
  if (글) 칸.setAttribute("aria-invalid", "true"); else 칸.removeAttribute("aria-invalid");
}

let 이전메일 = "";
const 못연이미지 = new Set(); // 불러오지 못한 이미지 주소
let 로고못엶 = false;
const 이미지안내 = "이미지를 불러오지 못했어요. 이미지 주소인지, 인터넷이 연결됐는지 확인해 주세요.";

// 주소 칸마다 바른 주소인지, 이미지가 열리는지 알린다
function 주소안내() {
  for (const 칸 of document.querySelectorAll("#fields input[type=url]")) {
    const 글 = 칸.value.trim();
    안내(칸, !글 || 바른주소(글) ? (칸.hasAttribute("data-image") && 못연이미지.has(글) ? 이미지안내 : "") :
      글.toLowerCase().startsWith(RULES.주소시작) ? "주소를 다시 확인해 주세요." : `주소는 ${RULES.주소시작}로 시작해야 해요.`);
  }
}

function 다시그리기() {
  const 값 = 값읽기();

  // 받은 편지함
  const 제목 = 완성제목(값.제목);
  $("inboxName").textContent = 값.보내는이름.trim() || "보내는 이름";
  $("inboxSubject").textContent = 값.제목.trim() ? 제목 : RULES.광고표시 + " 제목";
  $("inboxText").textContent = 값.미리보기문구.trim();

  // 제목 글자 수
  const 수 = 글자수(제목.trim()), 넘침 = 수 - RULES.제목최대글자;
  $("subjectCount").textContent = `${수}/${RULES.제목최대글자}자 (앞에 붙는 "${RULES.광고표시}" 포함)`;
  안내($("subject"), 넘침 > 0 ? `${넘침}자 줄여 주세요.` : "");

  주소안내();
  점검하기(값);

  // 메일
  const 메일 = 메일HTML(값, true);
  if (메일 === 이전메일) return;
  이전메일 = 메일;
  const 문서 = $("preview").contentDocument;
  const 위치 = 문서.scrollingElement ? 문서.scrollingElement.scrollTop : 0;
  // 이미 뜬 그림은 그대로 옮겨 써서, 글을 쓸 때 깜빡이지 않게 한다
  const 뜬그림 = new Map([...문서.images].filter(그림 => 그림.complete && 그림.naturalWidth).map(그림 => [그림.getAttribute("src"), 그림]));
  문서.documentElement.innerHTML = 메일;
  if (문서.scrollingElement) 문서.scrollingElement.scrollTop = 위치;
  for (const 새그림 of [...문서.images]) {
    const 주소 = 새그림.getAttribute("src"), 옛그림 = 뜬그림.get(주소);
    if (!옛그림) continue;
    뜬그림.delete(주소);
    for (const { name } of [...옛그림.attributes]) if (!새그림.hasAttribute(name)) 옛그림.removeAttribute(name);
    for (const { name, value } of 새그림.attributes) if (옛그림.getAttribute(name) !== value) 옛그림.setAttribute(name, value);
    새그림.replaceWith(옛그림);
  }
  if (문서.scrollingElement) 문서.scrollingElement.scrollTop = 위치;
  // 로고 주소가 있으면 미리보기의 첫 그림이 로고다. 없으면 로고는 글자다
  const 그림들 = [...문서.images], 로고그림 = 바른주소(RULES.로고.주소) ? 그림들.shift() : null;
  const 로고확인 = 못엶 => () => {
    if (!로고그림.isConnected || 로고못엶 === 못엶) return;
    로고못엶 = 못엶;
    점검하기(값읽기());
  };
  if (로고그림) {
    로고그림.onerror = 로고확인(true);
    로고그림.onload = 로고확인(false);
  }
  for (const 그림 of 그림들) {
    const 주소 = 그림.getAttribute("src");
    if (주소.startsWith("data:")) continue;
    그림.onerror = () => {
      if (!그림.isConnected) return;
      못연이미지.add(주소);
      주소안내();
      점검하기(값읽기());
    };
    그림.onload = () => {
      if (!그림.isConnected) return;
      못연이미지.delete(주소);
      주소안내();
      이미지크기읽기(주소);
    };
  }
}

$("bodyHelp").textContent = `내용 줄 맨 앞에 "${RULES.본문표시.소제목}"를 쓰면 소제목, "${RULES.본문표시.구분선}"만 적으면 점선이 돼요.`;

// ---------- 보내기 전 점검 ----------

const 이미지크기 = new Map(); // 이미지 주소 → 크기(바이트). null이면 주소로 읽지 못한 것
let 잰크기들 = {};            // 원본 파일로 잰 크기 { 주소: 크기 }
let 잴주소 = "";              // 지금 원본 파일을 고르고 있는 이미지 주소

// 이미지를 올려 둔 곳이 허락할 때만 크기를 읽을 수 있다. 같은 주소는 한 번만 읽는다
async function 이미지크기읽기(주소) {
  if (이미지크기.has(주소)) return 점검하기(값읽기());
  이미지크기.set(주소, undefined);
  let 크기 = null;
  try {
    const 답 = await fetch(주소, { credentials: "omit" });
    if (답.ok) 크기 = (await 답.blob()).size || null;
  } catch { /* 읽지 못하면 원본 파일로 잰다 */ }
  이미지크기.set(주소, 크기);
  점검하기(값읽기());
}

const KB = 크기 => (크기 / 1024).toLocaleString("ko", { maximumFractionDigits: 1 }) + "KB";
const 예시주소인가 = 주소 => {
  const 이름 = new URL(주소).hostname;
  return RULES.예시주소.some(예 => 이름 === 예 || 이름.endsWith("." + 예));
};

// 결과 하나: 상태는 "ok"(통과), "warn"(주의), "bad"(확인 필요)
function 링크점검(이름, 주소, 칸) {
  const 글 = 주소.trim();
  const 문제 = !글 ? "링크를 넣어 주세요."
    : !바른주소(글) ? `${RULES.주소시작}로 시작하는 주소인지 확인해 주세요.`
    : 예시주소인가(글) ? "연습용 주소예요. 실제 주소로 바꿔 주세요." : "";
  return { 이름, 칸, 상태: 문제 ? "bad" : "ok", 글: 문제 || "링크가 걸려 있어요." };
}

// 버튼은 주제마다 넣어도 되고 안 넣어도 된다. 글자와 링크 중 하나만 있거나 링크가 틀리면 알린다
function 버튼점검(값) {
  const 이름 = "버튼 링크", 문제들 = [];
  let 버튼수 = 0;
  값.주제들.forEach((주제, 순서) => {
    const 앞칸 = "topic" + 주제들[순서].번호;
    if (!주제.버튼글자.trim() && !주제.버튼링크.trim()) return;
    버튼수++;
    const 결과 = 주제.버튼글자.trim() ? 링크점검(이름, 주제.버튼링크, 앞칸 + "Link")
      : { 칸: 앞칸 + "Button", 상태: "bad", 글: "버튼 글자를 넣어 주세요." };
    if (결과.상태 !== "ok") 문제들.push({ 칸: 결과.칸, 글: `주제 ${순서 + 1}: ${결과.글}` });
  });
  if (문제들.length) return { 이름, 칸: 문제들[0].칸, 상태: "bad", 글: 문제들.map(문제 => 문제.글).join(" ") };
  if (!버튼수) return { 이름, 칸: `topic${주제들[0].번호}Button`, 상태: "warn", 글: "메일에 버튼이 하나도 없어요." };
  return { 이름, 칸: "", 상태: "ok", 글: `버튼 ${버튼수}개에 링크가 걸려 있어요.` };
}

function 용량점검(값, HTML크기) {
  const 이름 = "메일 용량", 기준 = RULES.용량, 목록 = 사진목록(값);
  const 첫칸 = !목록.length ? "heroPick" : 목록[0].방법 === "파일" ? 목록[0].고르기칸 : 목록[0].주소칸;
  const 확인 = (글, 더) => ({ 이름, 칸: 첫칸, 상태: "bad", 글, ...더 });
  if (맞추는중) return 확인("사진을 메일 크기에 맞추고 있어요.", { 칸: "" });

  let 크기 = 담은사진(값).reduce((합, 사진) => 합 + 사진.자료.length, 0);
  let 파일로잰것 = "";
  const 센주소 = new Set();
  for (const 것 of 목록.filter(것 => 것.방법 === "주소")) {
    const 칸 = { 칸: 것.주소칸 };
    if (!바른주소(것.주소)) return 확인(`${것.이름}의 주소를 먼저 고쳐 주세요.`, 칸);
    if (못연이미지.has(것.주소)) return 확인(`${것.이름}: 이미지를 불러오지 못했어요. 주소를 확인해 주세요.`, 칸);
    if (담겼나(보낼그림(것, 값.디자인)) || 센주소.has(것.주소)) continue; // 잘라서 담은 사진은 위에서 셌다
    센주소.add(것.주소);
    let 하나 = 이미지크기.get(것.주소);
    if (!하나 && 잰크기들[것.주소]) { 하나 = 잰크기들[것.주소]; 파일로잰것 = 것.주소; }
    if (하나 === undefined) return 확인(`${것.이름}의 크기를 확인하고 있어요.`, 칸);
    if (하나 === null) return 확인(`${것.이름}의 크기를 주소로 읽지 못했어요. 올린 것과 같은 원본 파일을 골라 주세요.`, { ...칸, 파일: "원본 파일 고르기", 잴주소: 것.주소 });
    크기 += 하나;
  }
  const 합 = HTML크기 + 크기 + (바른주소(RULES.로고.주소) ? RULES.로고.크기KB * 1024 : 0)
    + (바른주소(하단로고(값)?.주소 || "") ? RULES.하단로고.크기KB * 1024 : 0)
    + (바른주소(메일모양(값.디자인).배경무늬?.주소 || "") ? 메일모양(값.디자인).배경무늬.크기KB * 1024 : 0);
  const 설명 = `${KB(합)}예요 (${목록.length ? `사진 ${목록.length}장` : "사진 없음"}${파일로잰것 ? ", 고른 파일 기준" : ""}).`;
  const 더 = 파일로잰것 ? { 파일: "파일 다시 고르기", 잴주소: 파일로잰것 } : {};
  if (합 > 기준.최대 * 1024) return 확인(`${설명} 최대 ${기준.최대}KB를 넘었어요. 사진을 줄이거나 빼 주세요.`, { ...더, 막기: true });
  if (합 > 기준.기준 * 1024) return { 이름, 칸: 첫칸, 상태: "warn", 글: `${설명} ${기준.기준}KB 이하를 권해요.`, ...더 };
  return { 이름, 칸: 첫칸, 상태: "ok", 글: 설명, ...더 };
}

function 점검결과(값) {
  const 결과 = [];
  const 넣기 = (이름, 칸, 문제, 통과글) => 결과.push({ 이름, 칸, 상태: 문제 ? "bad" : "ok", 글: 문제 || 통과글 });

  const 제목 = 완성제목(값.제목).trim(), 수 = 글자수(제목);
  넣기("제목", "subject",
    제목 === RULES.광고표시 ? "제목을 넣어 주세요."
      : 수 > RULES.제목최대글자 ? `${수}자예요. ${수 - RULES.제목최대글자}자 줄여 주세요.` : "",
    `${수}자예요.`);

  const 로고주소 = RULES.로고.주소.trim(), 끝로고 = 하단로고(값);
  넣기("로고", "",
    !로고주소 && !값.보내는이름.trim() ? "보내는 이름을 넣어 주세요. 메일 맨 위에 글자로 나와요."
      : 로고주소 && !바른주소(로고주소) ? `rules.js의 로고 주소가 ${RULES.주소시작}로 시작하는지 확인해 주세요. 지금은 글자로 나가요.`
      : 로고못엶 ? "로고를 불러오지 못했어요. rules.js의 로고 주소를 확인해 주세요."
      : 끝로고 && !바른주소(끝로고.주소) ? `rules.js의 하단로고 주소를 확인해 주세요. ${RULES.주소시작}로 시작해야 하고, 지금은 하단 로고가 빠져요.`
      : 끝로고 && 못연이미지.has(바른주소(끝로고.주소)) ? "하단 로고를 불러오지 못했어요. rules.js의 하단로고 주소를 확인해 주세요." : "",
    로고주소 ? "로고가 들어 있어요." : "보내는 이름이 글자로 들어 있어요.");

  결과.push(버튼점검(값));

  const 빠진칸 = RULES.하단필수.map(키 => 입력칸.find(칸 => 칸.dataset.key === 키)).filter(칸 => !칸.value.trim());
  넣기("회사 내용", 빠진칸[0]?.id || "company",
    빠진칸.length ? `빠진 항목: ${빠진칸.map(칸 => 칸.labels[0].textContent).join(", ")}` : "",
    "모두 들어 있어요.");

  결과.push(링크점검("수신거부", 값.수신거부링크, "unsubscribe"));
  const 사진들 = 사진목록(값), 설명없는것 = 사진들.filter(것 => !것.설명);
  넣기("사진 설명", 설명없는것[0]?.설명칸 || "",
    설명없는것.length ? `설명을 넣어 주세요: ${설명없는것.map(것 => 것.이름).join(", ")}` : "",
    사진들.length ? "모두 들어 있어요." : "넣은 사진이 없어요.");

  // 파일로 넣은 사진은 HTML 용량에서 빼고 메일 용량에만 더한다
  const HTML크기 = new Blob([메일HTML(값, false)]).size - 담은사진(값).reduce((합, 사진) => 합 + 사진.자료.length, 0);
  결과.push(용량점검(값, HTML크기));
  넣기("HTML 용량", `topic${주제들[0].번호}Body`,
    HTML크기 > RULES.용량.HTML최대 * 1024
      ? `${KB(HTML크기)}예요. Gmail에서 뒷부분이 잘려 수신거부 링크가 안 보일 수 있어요. 본문을 줄여 주세요.` : "",
    `${KB(HTML크기)}예요.`);
  return 결과;
}

const 만들기 = (태그, 글, 모양) => {
  const 것 = document.createElement(태그);
  것.textContent = 글;
  if (모양) 것.className = 모양;
  return 것;
};

let 이전점검 = "";
function 점검하기(값) {
  const 결과 = 점검결과(값);
  const 지금점검 = JSON.stringify(결과);
  if (지금점검 === 이전점검) return;
  이전점검 = 지금점검;

  const 확인수 = 결과.filter(r => r.상태 === "bad").length;
  const 주의수 = 결과.filter(r => r.상태 === "warn").length;
  const 요약 = 확인수 ? `확인 필요 ${확인수}개` : 주의수 ? `주의 ${주의수}개` : "모두 통과";
  if ($("checkResult").textContent !== 요약) $("checkResult").textContent = 요약;
  $("checkResult").className = 확인수 ? "bad" : 주의수 ? "warn" : "ok";

  // 하단 정보는 접혀 있어도 빠진 것이 있는지 보여 준다
  const 하단문제 = 결과.filter(r => r.상태 === "bad" && ["회사 내용", "수신거부"].includes(r.이름)).length;
  $("footerState").textContent = 하단문제 ? "확인 필요" : "모두 입력했어요";
  $("footerState").className = 하단문제 ? "bad" : "";

  $("checkList").replaceChildren(...결과.map(r => {
    const 줄 = 만들기("li", "", r.상태);
    const 버튼들 = 만들기("div", "", "actions");
    if (r.파일) {
      const 버튼 = 만들기("button", r.파일);
      버튼.type = "button";
      버튼.onclick = () => { 잴주소 = r.잴주소; $("imageFile").click(); };
      버튼들.append(버튼);
    }
    if (r.상태 !== "ok" && r.칸 && !r.파일) {
      const 버튼 = 만들기("button", "고치기");
      버튼.type = "button";
      버튼.setAttribute("aria-label", `${r.이름} 고치기`);
      버튼.onclick = () => {
        const 접힌곳 = $(r.칸).closest("details");
        if (접힌곳) 접힌곳.open = true;
        $(r.칸).focus({ preventScroll: true });
        $(r.칸).scrollIntoView({ block: "center" });
      };
      버튼들.append(버튼);
    }
    줄.append(만들기("span", { ok: "통과", warn: "주의", bad: "확인 필요" }[r.상태], "state"),
      만들기("strong", r.이름), 만들기("span", r.글, "why"), 버튼들);
    return 줄;
  }));
}

// ---------- 사진 파일 넣기 ----------
// 사진은 이 컴퓨터 안에서만 줄인다. 밖으로 보내지 않는다

// 사진 칸은 대표 이미지와 주제마다 하나씩 있다. 칸의 id는 모두 앞(hero, topic1Photo 등)으로 시작하고,
// 넣은 사진은 대상(대표 또는 주제)에 담는다
function 사진화면(앞, 대상) {
  const 칸 = 이름 => $(앞 + 이름);
  if (!칸("Pick")) return; // 지운 주제
  const { 사진 } = 대상, 파일방법 = 대상.사진방법 === "파일";
  칸("ModeFile").setAttribute("aria-pressed", 파일방법);
  칸("ModeUrl").setAttribute("aria-pressed", !파일방법);
  칸("FilePart").hidden = !파일방법;
  칸("UrlPart").hidden = 파일방법;
  칸("Thumb").hidden = 칸("Remove").hidden = !사진;
  if (!사진) 칸("Thumb").removeAttribute("src");
  else if (칸("Thumb").getAttribute("src") !== 사진.자료) 칸("Thumb").src = 사진.자료;
  칸("Pick").textContent = 사진 ? "사진 바꾸기" : "파일 고르기";
  const 보낼 = 사진 && 보낼그림({ ...지금사진(대상), 방법: "파일" }, 디자인);
  칸("Info").textContent = 사진
    ? `${사진.이름} (${보낼.폭}×${보낼.높이}px, 메일에서 ${KB(보낼.자료.length)})`
    : "JPG, PNG, WebP 사진을 넣어요. 메일에 맞게 저절로 줄어요.";

  // 모양은 매거진과 모노에서만 고른다
  칸("ShapePart").hidden = 디자인 === "기본";
  if (디자인 === "기본") return;
  const 것 = 지금사진(대상), 이름 = 모양이름(것, 디자인);
  칸("Shape").options[0].textContent = `디자인에 맞춤 (${RULES.디자인[디자인].처음모양[것.종류]})`;
  칸("Shape").value = 대상.사진모양;
  칸("ShapeX").value = 대상.사진가로;
  칸("ShapeY").value = 대상.사진세로;
  칸("ShapeCut").hidden = !RULES.사진모양[이름].비율;
  const 못자름 = 이름 !== "원본" && (것.방법 === "파일" ? 것.사진 : 바른주소(것.주소)) && 못자른것.has(이름표(것));
  칸("ShapeNote").textContent = !못자름 ? "" : 것.방법 === "파일" ? "이 사진은 모양을 바꾸지 못했어요. 다른 사진을 골라 주세요."
    : "이 주소의 사진은 모양을 바꿀 수 없어 원본으로 보여요. 사진 파일로 넣어 주세요.";
}
function 모든사진화면() {
  사진화면("hero", 대표);
  for (const 주제 of 주제들) 사진화면(`topic${주제.번호}Photo`, 주제);
}

// 주소로 넣은 사진을 모양대로 자르려고 받아 온다. 올려 둔 곳이 허락해야 받을 수 있다
const 받은사진 = new Map();
async function 사진받기(주소) {
  if (!받은사진.has(주소)) {
    const 답 = await fetch(주소, { credentials: "omit", signal: AbortSignal.timeout(RULES.사진주소기다림) });
    if (!답.ok) throw new Error("받지 못한 사진");
    받은사진.set(주소, await 답.blob());
  }
  return 받은사진.get(주소);
}

// 메일에 담는 사진들이 권장 용량을 똑같이 나눠 쓰게 줄이고, 고른 모양으로 자른다
let 맞춤번호 = 0, 맞추는중 = false;
async function 사진맞추기() {
  const 번호 = ++맞춤번호, 규칙 = RULES.사진파일;
  const 담을것 = [대표, ...주제들].map(지금사진).map(것 => ({ 것, 방법: 자르는방법(것, 디자인) }))
    .filter(({ 것, 방법 }) => 방법 || (것.방법 === "파일" && 것.사진));
  // 사진을 글자로 바꿔 담으면 크기가 4/3배가 된다
  const 목표 = Math.min(규칙.목표KB, Math.floor((RULES.용량.기준 - 규칙.여유KB) * 0.75 / 담을것.length));
  const 할것 = 담을것.filter(({ 것, 방법 }) => (방법 ? 자른사진.get(방법.키) : 줄인사진.get(것.사진))?.목표 !== 목표);
  맞추는중 = 할것.length > 0;
  if (!맞추는중) return;
  for (const { 것, 방법 } of 할것) {
    if (방법) {
      let 임시주소 = "", 결과 = null;
      try {
        if (것.방법 !== "파일") 임시주소 = URL.createObjectURL(await 사진받기(것.주소));
        결과 = await 그림줄이기(임시주소 || 것.사진.자료, 목표, 방법);
      } catch { /* 아래에서 원본 모양으로 돌린다 */ }
      if (임시주소) URL.revokeObjectURL(임시주소);
      if (번호 !== 맞춤번호) return; // 그사이 사진이 또 바뀌었다
      if (!결과) {
        못자른것.add(이름표(것));
        return 사진바뀜(); // 담는 사진 수가 달라졌으니 처음부터 다시 나눈다
      }
      자른사진.set(방법.키, { 목표, ...결과 });
      continue;
    }
    let 결과 = 것.사진;
    if (것.사진.자료.length * 0.75 > 목표 * 1024) {
      try { 결과 = await 그림줄이기(것.사진.자료, 목표); } catch { /* 줄이지 못하면 넣은 사진을 그대로 쓴다 */ }
      if (번호 !== 맞춤번호) return;
    }
    줄인사진.set(것.사진, { 목표, 자료: 결과.자료, 폭: 결과.폭, 높이: 결과.높이 });
  }
  맞추는중 = false;
  const 쓰는키 = new Set(담을것.map(({ 방법 }) => 방법?.키));
  for (const 키 of [...자른사진.keys()]) if (!쓰는키.has(키)) 자른사진.delete(키);
  모든사진화면();
  다시그리기();
}

// 사진을 넣거나 빼거나 옮긴 뒤에 부른다
function 사진바뀜() {
  사진맞추기();
  모든사진화면();
  주제표시();
  다시그리기();
  저장예약();
}

async function 사진줄이기(파일) {
  const 임시주소 = URL.createObjectURL(파일);
  try { return { ...await 그림줄이기(임시주소, RULES.사진파일.목표KB), 이름: 파일.name }; }
  finally { URL.revokeObjectURL(임시주소); }
}

// 붓이 고른 모양 안에만 칠하게 한다
function 모양따기(붓, 이름, 폭, 높이) {
  const 규칙 = RULES.사진모양[이름], 한바퀴 = Math.PI * 2, 반폭 = 폭 / 2, 반높이 = 높이 / 2;
  const 동그라미 = (x, y, rx, ry) => { 붓.moveTo(x + rx, y); 붓.ellipse(x, y, rx, ry, 0, 0, 한바퀴); };
  붓.beginPath();
  if (이름 === "둥근 사각") 붓.roundRect(0, 0, 폭, 높이, 폭 * 규칙.모서리);
  else if (이름 === "원형" || 이름 === "타원") 동그라미(반폭, 반높이, 반폭, 반높이);
  else if (이름 === "물결 원형") {
    // 큰 원의 둘레에 작은 원을 빙 둘러 놓는다
    const 거리 = 반폭 * 0.78, 작은원 = 반폭 - 거리;
    동그라미(반폭, 반높이, 거리, 거리);
    for (let i = 0; i < 규칙.물결수; i++) {
      const 각도 = 한바퀴 * i / 규칙.물결수;
      동그라미(반폭 + 거리 * Math.cos(각도), 반높이 + 거리 * Math.sin(각도), 작은원, 작은원);
    }
  } else if (이름 === "겹친 타원")
    for (const [가운데, 반] of [[0.24, 0.24], [0.5, 0.18], [0.77, 0.23]]) 동그라미(반폭, 높이 * 가운데, 반폭, 높이 * 반);
  else 붓.rect(0, 0, 폭, 높이);
  붓.clip();
}

// 모양을 주면 { 이름, 배경색, 무늬, 폭, 가로, 세로 }대로 자르고, 없으면 크기만 줄인다
async function 그림줄이기(주소, 목표KB, 모양) {
  const 규칙 = RULES.사진파일;
  const 원본 = new Image();
  원본.src = 주소;
  await 원본.decode();
  const 그림판 = document.createElement("canvas"), 붓 = 그림판.getContext("2d");
  // 원본에서 쓸 부분
  const 비율 = (모양 && RULES.사진모양[모양.이름].비율) || 원본.naturalWidth / 원본.naturalHeight;
  const 쓸폭 = Math.min(원본.naturalWidth, 원본.naturalHeight * 비율), 쓸높이 = 쓸폭 / 비율;
  const 왼쪽 = (원본.naturalWidth - 쓸폭) * (모양 ? 자를곳.사진가로.indexOf(모양.가로) / 2 : 0);
  const 위쪽 = (원본.naturalHeight - 쓸높이) * (모양 ? 자를곳.사진세로.indexOf(모양.세로) / 2 : 0);
  // 모양 바깥도 메일 배경과 같은 무늬로 채운다. 무늬를 받지 못하면 배경색만 칠한다
  let 무늬 = null;
  if (모양?.무늬) try { 무늬 = 붓.createPattern(await createImageBitmap(await 사진받기(모양.무늬)), "repeat"); } catch { /* 배경색만 쓴다 */ }
  let 폭 = Math.max(1, Math.round(Math.min(규칙.최대폭, 쓸폭, 모양 ? 모양.폭 : Infinity)));
  for (;;) {
    그림판.width = 폭;
    그림판.height = Math.max(1, Math.round(폭 / 비율));
    붓.fillStyle = 모양 ? 모양.배경색 : "#FFFFFF"; // 투명한 곳과 모양 바깥을 채운다
    붓.fillRect(0, 0, 그림판.width, 그림판.height);
    if (무늬) {
      무늬.setTransform(new DOMMatrix().scale(폭 * 2 / 모양.폭)); // 메일에서 보이는 크기에 맞춘다
      붓.fillStyle = 무늬;
      붓.fillRect(0, 0, 그림판.width, 그림판.height);
    }
    if (모양) 모양따기(붓, 모양.이름, 그림판.width, 그림판.height);
    붓.drawImage(원본, 왼쪽, 위쪽, 쓸폭, 쓸높이, 0, 0, 그림판.width, 그림판.height);
    for (const 품질 of 규칙.품질) {
      const 자료 = 그림판.toDataURL("image/jpeg", 품질);
      if (!자료.startsWith("data:image/jpeg")) throw new Error("너무 큰 그림");
      if (자료.length * 0.75 <= 목표KB * 1024 || (폭 <= 300 && 품질 === 규칙.품질.at(-1)))
        return { 자료, 폭: 그림판.width, 높이: 그림판.height };
    }
    폭 = Math.max(300, Math.round(폭 * 0.8));
  }
}

function 사진칸잇기(앞, 대상) {
  const 칸 = 이름 => $(앞 + 이름);
  const 고르개 = (이름, 글, 것들) => `<div class="field"><label for="${앞}${이름}">${글}</label><select id="${앞}${이름}">${것들.map(것 => `<option>${것}</option>`).join("")}</select></div>`;
  칸("ShapePart").innerHTML = 고르개("Shape", "사진 모양", ["", ...Object.keys(RULES.사진모양)]) +
    `<div class="pair" id="${앞}ShapeCut">${고르개("ShapeX", "살릴 부분 (가로)", 자를곳.사진가로)}${고르개("ShapeY", "살릴 부분 (세로)", 자를곳.사진세로)}</div>
    <p class="note" id="${앞}ShapeNote" role="status"></p>`;
  칸("Shape").options[0].value = "";
  for (const [이름, 키] of [["Shape", "사진모양"], ["ShapeX", "사진가로"], ["ShapeY", "사진세로"]])
    칸(이름).addEventListener("change", e => {
      대상[키] = e.target.value;
      못자른것.delete(이름표(지금사진(대상))); // 인터넷이 잠깐 끊겼을 수 있으니 다시 해 본다
      사진바뀜();
    });
  const 바꾸기 = (방법, 사진) => {
    대상.사진방법 = 방법;
    대상.사진 = 사진;
    if (칸("Note")) 칸("Note").textContent = "";
    사진바뀜();
  };
  칸("File").accept = RULES.사진파일.형식.join(",");
  칸("Pick").addEventListener("click", () => 칸("File").click());
  칸("Remove").addEventListener("click", () => { 바꾸기("파일", null); 칸("Pick").focus(); });
  칸("ModeFile").addEventListener("click", () => 바꾸기("파일", 대상.사진));
  칸("ModeUrl").addEventListener("click", () => 바꾸기("주소", 대상.사진));
  칸("File").addEventListener("change", async e => {
    const 파일 = e.target.files[0], 알림 = 칸("Note");
    e.target.value = "";
    if (!파일) return;
    if (!RULES.사진파일.형식.includes(파일.type)) {
      알림.textContent = "JPG, PNG, WebP 사진만 넣을 수 있어요.";
      return;
    }
    알림.textContent = "";
    칸("Info").textContent = "사진을 줄이고 있어요.";
    try { 바꾸기("파일", await 사진줄이기(파일)); }
    catch {
      사진화면(앞, 대상);
      알림.textContent = "사진을 열지 못했어요. 다른 파일을 골라 주세요.";
    }
  });
}
사진칸잇기("hero", 대표);

// 주소로 넣은 이미지의 크기를 잴 때 고른 파일은 크기만 잰다. 메일에 넣거나 밖으로 보내지 않는다
$("imageFile").addEventListener("change", e => {
  const 파일 = e.target.files[0];
  e.target.value = "";
  if (!파일 || !파일.size) return;
  잰크기들[잴주소] = 파일.size;
  점검하기(값읽기());
  저장예약();
});

// ---------- 본문 주제 편집 ----------

function 주제카드(주제) {
  const 앞 = "topic" + 주제.번호;
  const 카드 = 만들기("div", "", "topic");
  카드.id = 앞;
  // 넣은 글은 아래에서 value로만 넣는다. 여기에는 번호만 들어간다
  카드.innerHTML = `
    <details>
      <summary><strong></strong><span></span></summary>
      <div>
        <div class="field"><label for="${앞}Title">제목</label><input type="text" id="${앞}Title" data-topic="제목" autocomplete="off"></div>
        <div class="field"><label for="${앞}Body">내용</label><textarea id="${앞}Body" data-topic="내용" autocomplete="off" aria-describedby="bodyHelp"></textarea></div>
        <div class="topicPhoto" role="group" aria-labelledby="${앞}PhotoTitle">
          <h3 id="${앞}PhotoTitle">사진 (선택)</h3>
          <div class="views photoModes" role="group" aria-label="사진 넣는 방법">
            <button type="button" id="${앞}PhotoModeFile">사진 파일</button>
            <button type="button" id="${앞}PhotoModeUrl">사진 주소</button>
          </div>
          <div id="${앞}PhotoFilePart">
            <div class="photoRow">
              <img id="${앞}PhotoThumb" alt="" hidden>
              <button type="button" class="sub" id="${앞}PhotoPick" aria-describedby="${앞}PhotoInfo ${앞}PhotoNote">파일 고르기</button>
              <button type="button" class="sub" id="${앞}PhotoRemove" hidden>빼기</button>
            </div>
            <p class="help" id="${앞}PhotoInfo"></p>
            <p class="note" id="${앞}PhotoNote" role="status"></p>
            <input type="file" id="${앞}PhotoFile" aria-label="주제 사진 파일" hidden>
          </div>
          <div class="field" id="${앞}PhotoUrlPart">
            <label for="${앞}PhotoUrl">이미지 주소</label>
            <input type="url" id="${앞}PhotoUrl" data-topic="사진주소" data-image autocomplete="off" placeholder="https://" aria-describedby="${앞}PhotoUrlNote">
            <p class="note" id="${앞}PhotoUrlNote" role="status"></p>
          </div>
          <div id="${앞}PhotoMore">
            <div class="field"><label for="${앞}PhotoAlt">사진 설명</label><input type="text" id="${앞}PhotoAlt" data-topic="사진설명" autocomplete="off"></div>
            <div class="shape" id="${앞}PhotoShapePart"></div>
            <div class="field" data-basic><label for="${앞}PhotoPlace">사진 위치</label><select id="${앞}PhotoPlace" data-topic="사진위치">${사진위치들.map(위치 => `<option>${위치}</option>`).join("")}</select></div>
            <div class="photoMove">
              <button type="button" class="sub" data-photo="위로">사진 위로</button>
              <button type="button" class="sub" data-photo="아래로">사진 아래로</button>
            </div>
          </div>
        </div>
        <div class="pair">
          <div class="field"><label for="${앞}Button">버튼 글자 (선택)</label><input type="text" id="${앞}Button" data-topic="버튼글자" autocomplete="off"></div>
          <div class="field"><label for="${앞}Link">버튼 링크</label><input type="url" id="${앞}Link" data-topic="버튼링크" autocomplete="off" placeholder="https://" aria-describedby="${앞}LinkNote"><p class="note" id="${앞}LinkNote" role="status"></p></div>
        </div>
      </div>
    </details>
    <div class="tools">
      <button type="button" class="sub" data-do="위로">위로</button>
      <button type="button" class="sub" data-do="아래로">아래로</button>
      <button type="button" class="sub" data-do="삭제">삭제</button>
    </div>`;
  for (const 칸 of 카드.querySelectorAll("[data-topic]")) {
    칸.value = 주제[칸.dataset.topic];
    칸.addEventListener("input", () => {
      주제[칸.dataset.topic] = 칸.value;
      if (칸.hasAttribute("data-image")) { 사진맞추기(); 사진화면(앞 + "Photo", 주제); }
      주제표시();
      다시그리기();
      저장예약();
    });
  }
  카드.querySelector(".photoMove").addEventListener("click", e => {
    if (e.target.dataset.photo) 사진옮기기(주제, e.target.dataset.photo);
  });
  카드.querySelector(".tools").addEventListener("click", e => {
    const 할일 = e.target.dataset.do, 자리 = 주제들.indexOf(주제);
    if (할일 === "삭제") {
      지운주제 = { 주제, 자리 };
      주제들.splice(자리, 1);
      주제바뀜();
      $("undoButton").focus();
    } else if (할일) {
      주제들.splice(자리, 1);
      주제들.splice(자리 + (할일 === "위로" ? -1 : 1), 0, 주제);
      주제바뀜();
      // 맨 끝에 닿아 버튼이 꺼지면 반대쪽 버튼으로 옮긴다
      (e.target.disabled ? 카드.querySelector(`[data-do=${할일 === "위로" ? "아래로" : "위로"}]`) : e.target).focus();
    }
  });
  return 카드;
}

const 사진있나 = 주제 => Boolean(주제.사진방법 === "파일" ? 주제.사진 : 주제.사진주소.trim());

// 글은 그대로 두고 사진만 앞뒤 주제와 바꾼다
function 사진옮기기(주제, 방향) {
  const 상대 = 주제들[주제들.indexOf(주제) + (방향 === "위로" ? -1 : 1)];
  for (const 키 of ["사진방법", "사진", "사진주소", "사진설명", "사진위치", "사진모양", "사진가로", "사진세로"]) [주제[키], 상대[키]] = [상대[키], 주제[키]];
  for (const 것 of [주제, 상대]) {
    for (const 칸 of $("topic" + 것.번호).querySelectorAll(".topicPhoto [data-topic]")) 칸.value = 것[칸.dataset.topic];
    $(`topic${것.번호}PhotoNote`).textContent = "";
  }
  사진바뀜();
  // 옮겨 간 사진을 이어서 옮길 수 있게 그 주제를 펼친다
  const 카드 = $("topic" + 상대.번호);
  카드.querySelector("details").open = true;
  const 버튼 = 카드.querySelector(`[data-photo=${방향}]`);
  const 누를것 = 버튼.disabled ? 카드.querySelector(`[data-photo=${방향 === "위로" ? "아래로" : "위로"}]`) : 버튼;
  누를것.focus({ preventScroll: true });
  누를것.scrollIntoView({ block: "center" });
}

// 번호, 요약, 누를 수 있는 버튼을 맞춘다
function 주제표시() {
  주제들.forEach((주제, 순서) => {
    const 카드 = $("topic" + 주제.번호), 이름 = `주제 ${순서 + 1}`;
    카드.querySelector("strong").textContent = 이름;
    카드.querySelector("summary span").textContent = (주제.제목.trim() || "제목 없음") + (사진있나(주제) ? " · 사진" : "");
    $(`topic${주제.번호}PhotoMore`).hidden = !사진있나(주제);
    for (const 버튼 of 카드.querySelectorAll("[data-photo]"))
      버튼.disabled = 순서 === (버튼.dataset.photo === "위로" ? 0 : 주제들.length - 1);
    for (const 버튼 of 카드.querySelectorAll("[data-do]")) {
      버튼.setAttribute("aria-label", `${이름} ${버튼.dataset.do}`);
      버튼.disabled = { 위로: 순서 === 0, 아래로: 순서 === 주제들.length - 1, 삭제: 주제들.length === 1 }[버튼.dataset.do];
    }
  });
  // 사진 위치는 기본에서만 쓴다. 매거진과 모노는 자리가 정해져 있다
  for (const 칸 of document.querySelectorAll("[data-basic]")) 칸.hidden = 디자인 !== "기본";
  const 다참 = 주제들.length >= RULES.최대주제수;
  $("addTopic").disabled = 다참;
  $("addTopic").textContent = 다참 ? `주제는 ${RULES.최대주제수}개까지 넣을 수 있어요` : "+ 주제 추가";
  $("undoTopic").hidden = !지운주제 || 다참;
  $("undoText").textContent = 지운주제 ? `"${지운주제.주제.제목.trim() || "제목 없음"}" 주제를 지웠어요.` : "";
}

// 화면의 카드를 주제 순서에 맞춘다. 이미 있는 카드는 펼친 상태 그대로 옮긴다
function 주제맞추기() {
  const 자리 = $("topics"), 남길것 = new Set(주제들.map(주제 => "topic" + 주제.번호));
  for (const 카드 of [...자리.children]) if (!남길것.has(카드.id)) 카드.remove();
  주제들.forEach((주제, 순서) => {
    const 있던카드 = $("topic" + 주제.번호), 카드 = 있던카드 || 주제카드(주제);
    if (자리.children[순서] !== 카드) 자리.insertBefore(카드, 자리.children[순서] || null);
    if (!있던카드) 사진칸잇기(`topic${주제.번호}Photo`, 주제);
  });
  주제표시();
}
function 주제바뀜() {
  주제맞추기();
  사진바뀜();
}

$("addTopic").addEventListener("click", () => {
  const 주제 = 주제만들기();
  주제들.push(주제);
  주제바뀜();
  for (const 접을것 of $("topics").querySelectorAll("details")) 접을것.open = false;
  $("topic" + 주제.번호).querySelector("details").open = true;
  $("topic" + 주제.번호 + "Title").focus({ preventScroll: true });
  $("topic" + 주제.번호).scrollIntoView({ block: "start" });
});
$("undoButton").addEventListener("click", () => {
  const { 주제, 자리 } = 지운주제;
  지운주제 = null;
  주제들.splice(자리, 0, 주제);
  주제바뀜();
  $("topic" + 주제.번호).querySelector("summary").focus();
});

// ---------- 메일 HTML 내려받기와 메일 복사 ----------

function 지금시각() {
  const 지금 = new Date(), 두자리 = 수 => String(수).padStart(2, "0");
  return `${지금.getFullYear()}-${두자리(지금.getMonth() + 1)}-${두자리(지금.getDate())}_${두자리(지금.getHours())}${두자리(지금.getMinutes())}`;
}

function 알리기(글, 문제) {
  $("downloadNote").textContent = 글;
  $("downloadNote").classList.toggle("problem", Boolean(문제));
}

// 확인 창을 오래 읽으면 브라우저가 복사를 막는다. 그때 다시 누르면 같은 내용은 묻지 않는다
let 이미확인한글 = "", 마지막물음 = "";

// 점검 결과를 보고 내보내도 되면 넣은 값을, 아니면 null을 돌려준다
function 내보내기전확인(할일) {
  알리기("");
  마지막물음 = "";
  if (맞추는중) {
    알리기("사진을 메일 크기에 맞추고 있어요. 잠시 뒤 다시 눌러 주세요.", true);
    return null;
  }
  const 값 = 값읽기();
  const 고칠것 = 점검결과(값).filter(r => r.상태 === "bad");

  const 막는것 = 고칠것.find(r => r.막기);
  if (막는것) {
    $("check").open = true;
    알리기(`${할일}할 수 없어요. ${막는것.이름}: ${막는것.글}`, true);
    return null;
  }
  if (고칠것.length) {
    const 글 = [`아직 확인이 필요한 항목이 있어요.\n${고칠것.map(r => `- ${r.이름}: ${r.글}`).join("\n")}`];
    const 빠지는것 = [
      ...사진목록(값).filter(것 => 것.방법 === "주소" && !바른주소(것.주소)).map(것 => 것.이름),
      ...값.주제들.map((주제, 순서) => (주제.버튼글자.trim() || 주제.버튼링크.trim())
        && !(주제.버튼글자.trim() && 바른주소(주제.버튼링크)) && `주제 ${순서 + 1}의 버튼`),
      !바른주소(값.수신거부링크) && "수신거부 링크"
    ].filter(Boolean);
    if (빠지는것.length) 글.push(`이대로 ${할일}하면 빠지는 것: ${빠지는것.join(", ")}`);
    const 물음 = [...글, `이대로 ${할일}할까요?`].join("\n\n");
    const 다시누름 = 물음 === 이미확인한글;
    이미확인한글 = "";
    if (!다시누름 && !confirm(물음)) return null;
    마지막물음 = 물음;
  }
  return 값;
}

function 내려받기() {
  const 값 = 내보내기전확인("저장");
  if (!값) return;

  const 이름 = `${RULES.파일이름}_${값.디자인}_${지금시각()}.html`;
  const 주소 = URL.createObjectURL(new Blob([메일HTML(값, false)], { type: "text/html" }));
  const 링크 = document.createElement("a");
  링크.href = 주소;
  링크.download = 이름;
  링크.click();
  setTimeout(() => URL.revokeObjectURL(주소), 60000);
  알리기(`${이름} 파일로 내려받았어요. 보내는 이름과 제목은 메일을 보낼 때 따로 넣어 주세요.${담은사진(값).length ? ` 사진이 파일 안에 들어 있어 발송 서비스에 따라 안 보일 수 있어요. 그때는 ${값.디자인 === "기본" ? "사진 주소로 넣어 주세요." : "사진 주소로 넣고 사진 모양을 원본으로 골라 주세요."}` : ""}`);
}
$("download").addEventListener("click", 내려받기);

// 쓰기 창에 붙여 넣을 때 필요한 부분만 남긴다 (head와 Outlook용 주석은 뺀다)
function 복사HTML(값) {
  const 문서 = new DOMParser().parseFromString(메일HTML(값, false), "text/html");
  const 주석들 = 문서.createTreeWalker(문서.body, NodeFilter.SHOW_COMMENT);
  const 뺄것 = [];
  while (주석들.nextNode()) 뺄것.push(주석들.currentNode);
  뺄것.forEach(주석 => 주석.remove());
  return 문서.body.innerHTML.trim();
}

// 서식을 받지 못하는 곳에 붙여 넣을 때 쓰는 글
function 복사글(값) {
  const 표시 = RULES.본문표시;
  const 주제글 = 값.주제들.flatMap(주제 => [
    주제.제목,
    주제.내용.split(/\r?\n/).map(줄 => 줄.trim())
      .map(줄 => 줄 === 표시.구분선 ? "" : 줄.startsWith(표시.소제목) ? 줄.slice(표시.소제목.length) : 줄).join("\n"),
    주제.버튼글자.trim() && 바른주소(주제.버튼링크) && `${주제.버튼글자.trim()}: ${바른주소(주제.버튼링크)}`
  ]);
  const 거부 = 바른주소(값.수신거부링크) && `${RULES.수신거부글자}: ${바른주소(값.수신거부링크)}`;
  const 하단 = [값.회사이름, 값.회사주소, 값.회사전화, 값.회사이메일, 거부 || ""].map(s => s.trim()).filter(Boolean).join("\n");
  return [값.보내는이름, 값.디자인 !== "기본" && 큰제목글(값), ...주제글, 하단].map(s => (s || "").trim()).filter(Boolean).join("\n\n");
}

async function 복사하기() {
  const 값 = 내보내기전확인("복사");
  if (!값) return;
  const HTML = 복사HTML(값), 글 = 복사글(값);

  let 됨 = false;
  const 담기 = e => {
    e.preventDefault();
    e.stopImmediatePropagation();
    e.clipboardData.setData("text/html", HTML);
    e.clipboardData.setData("text/plain", 글);
    됨 = true;
  };
  document.addEventListener("copy", 담기, true);
  try { 됨 = document.execCommand("copy") && 됨; } catch { 됨 = false; }
  document.removeEventListener("copy", 담기, true);

  // 위 방법이 막히면 다른 방법으로 한 번 더 해 본다
  if (!됨) {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        "text/html": new Blob([HTML], { type: "text/html" }),
        "text/plain": new Blob([글], { type: "text/plain" })
      })]);
      됨 = true;
    } catch { /* 아래에서 알린다 */ }
  }
  if (됨) 알리기(`메일을 복사했어요. Gmail 쓰기 창의 본문에 붙여 넣고, 제목 칸에는 "${완성제목(값.제목).trim()}"을 넣어 주세요.${담은사진(값).length ? " 붙여 넣은 뒤 사진이 보이는지 확인해 주세요." : ""}`);
  else {
    이미확인한글 = 마지막물음;
    알리기("아직 복사되지 않았어요. [메일 복사]를 한 번 더 눌러 주세요.", true);
  }
}
$("copy").addEventListener("click", 복사하기);

// ---------- 자동 저장 ----------
// 넣은 글과 사진을 이 브라우저(localStorage)에 저장한다. 밖으로 보내지 않는다.

function 저장알림(글, 문제) {
  $("saved").textContent = 글;
  $("saved").classList.toggle("problem", Boolean(문제));
}

function 불러오기() {
  try {
    const 값 = JSON.parse(localStorage.getItem(RULES.저장이름));
    return 값 && typeof 값 === "object" ? 값 : null;
  } catch { return null; }
}

let 저장타이머 = 0;
function 저장하기() {
  clearTimeout(저장타이머);
  저장타이머 = 0;
  try {
    localStorage.setItem(RULES.저장이름, JSON.stringify({ ...값읽기(), 잰크기들 }));
    저장알림("자동 저장했어요");
  } catch {
    저장알림("자동 저장을 못 했어요. 쓴 내용을 따로 복사해 두세요.", true);
  }
}
function 저장예약() {
  clearTimeout(저장타이머);
  저장타이머 = setTimeout(저장하기, RULES.저장대기);
}

// 고친 직후에 창을 닫거나 다른 탭으로 가도 바로 저장한다
const 남은것저장 = () => { if (저장타이머) 저장하기(); };
window.addEventListener("pagehide", 남은것저장);
document.addEventListener("visibilitychange", () => { if (document.hidden) 남은것저장(); });

const 저장된값 = 불러오기();
if (Object.hasOwn(RULES.디자인, 저장된값?.디자인)) 디자인 = 저장된값.디자인;
for (const 이름 of Object.keys(하단로고켬)) if (typeof 저장된값?.하단로고켬?.[이름] === "boolean") 하단로고켬[이름] = 저장된값.하단로고켬[이름];
Object.assign(대표, 모양값(저장된값));
if (저장된값) 저장알림("저장한 내용을 불러왔어요");
for (const [주소, 크기] of Object.entries(저장된값?.잰크기들 || {})) if (크기 > 0) 잰크기들[주소] = 크기;
if (typeof 저장된값?.잰크기?.주소 === "string" && 저장된값.잰크기.크기 > 0) 잰크기들[저장된값.잰크기.주소] = 저장된값.잰크기.크기; // 사진이 한 장이던 때의 저장
대표.사진 = 바른사진(저장된값?.사진);
// 사진 파일 기능이 생기기 전에 저장한 내용은 주소가 있으면 주소 방법으로 연다
대표.사진방법 = ["파일", "주소"].includes(저장된값?.사진방법) ? 저장된값.사진방법 : (저장된값?.이미지주소 ?? RULES.예시.이미지주소).trim() ? "주소" : "파일";

// 주제를 여러 개 넣기 전에 저장한 본문은 첫 번째 주제로 옮긴다
const 예전본문 = 저장된값 && ["본문제목", "본문", "버튼글자", "버튼링크"].some(키 => typeof 저장된값[키] === "string")
  ? [{ 제목: 저장된값.본문제목, 내용: 저장된값.본문, 버튼글자: 저장된값.버튼글자, 버튼링크: 저장된값.버튼링크 }] : null;
const 저장된주제 = Array.isArray(저장된값?.주제들) && 저장된값.주제들.length ? 저장된값.주제들 : 예전본문;
주제들 = (저장된주제 || RULES.예시.주제들).map(주제만들기);
주제맞추기();
$("topics").querySelector("details").open = true;
for (const 칸 of 입력칸) {
  const 저장 = 저장된값?.[칸.dataset.key];
  칸.value = typeof 저장 === "string" ? 저장 : RULES.예시[칸.dataset.key] ?? "";
  칸.addEventListener("input", () => {
    if (칸.hasAttribute("data-image")) { 사진맞추기(); 사진화면("hero", 대표); }
    다시그리기();
    저장예약();
  });
}
사진맞추기();
모든사진화면();

// ---------- 디자인 고르기 ----------

function 디자인화면() {
  for (const 버튼 of $("designs").children) 버튼.setAttribute("aria-pressed", 버튼.textContent === 디자인);
  $("headlinePart").hidden = 디자인 === "기본";
  $("footerLogo").checked = 하단로고켬[디자인];
  $("footerLogoHelp").textContent = `지금 고른 ${디자인} 디자인에만 적용돼요. 디자인마다 따로 켜고 끌 수 있어요.`;
}
$("footerLogo").addEventListener("change", () => {
  하단로고켬[디자인] = $("footerLogo").checked;
  다시그리기();
  저장예약();
});
$("designs").append(...Object.keys(RULES.디자인).map(이름 => {
  const 버튼 = 만들기("button", 이름);
  버튼.type = "button";
  버튼.addEventListener("click", () => {
    if (디자인 === 이름) return;
    디자인 = 이름;
    디자인화면();
    사진바뀜();
    const 문서 = $("preview").contentDocument;
    if (문서.scrollingElement) 문서.scrollingElement.scrollTop = 0; // 새 디자인은 맨 위부터 보여 준다
  });
  return 버튼;
}));
디자인화면();

// 두 탭에서 열면 나중에 저장한 쪽만 남으므로 알린다
if (navigator.locks) {
  const 다른탭보기 = async () => {
    try {
      const { held } = await navigator.locks.query();
      $("otherTab").hidden = held.filter(표시 => 표시.name === RULES.저장이름).length < 2;
    } catch { /* 확인할 수 없으면 알리지 않는다 */ }
  };
  navigator.locks.request(RULES.저장이름, { mode: "shared" }, () => {
    다른탭보기();
    return new Promise(() => {}); // 탭을 닫을 때까지 표시를 들고 있는다
  }).catch(() => {});
  setInterval(다른탭보기, RULES.탭확인간격);
}

// ---------- PC, 모바일 미리보기 ----------

let 보는화면 = "PC";

// 자리가 고른 폭보다 좁으면 비율대로 줄여 보여 준다. 메일 내용은 바꾸지 않는다
function 미리보기맞추기() {
  const 자리 = $("stage"), 틀 = $("preview");
  const 자리폭 = 자리.clientWidth, 자리높이 = 자리.clientHeight;
  if (!자리폭 || !자리높이) return;
  const 고른폭 = RULES.미리보기폭[보는화면];
  const 폭 = 보는화면 === "PC" ? Math.max(고른폭, 자리폭) : 고른폭;
  const 비율 = Math.min(1, 자리폭 / 폭);
  틀.style.width = 폭 + "px";
  틀.style.height = 자리높이 / 비율 + "px";
  틀.style.transform = `translateX(${Math.max(0, Math.floor((자리폭 - 폭) / 2))}px) scale(${비율})`;
}

function 화면바꾸기(화면) {
  보는화면 = 화면;
  $("viewPc").setAttribute("aria-pressed", 화면 === "PC");
  $("viewMobile").setAttribute("aria-pressed", 화면 === "모바일");
  미리보기맞추기();
}
$("viewPc").addEventListener("click", () => 화면바꾸기("PC"));
$("viewMobile").addEventListener("click", () => 화면바꾸기("모바일"));
new ResizeObserver(미리보기맞추기).observe($("stage"));
미리보기맞추기();

// 미리보기 안에서는 링크로 이동하지 않는다
const 틀 = $("preview");
function 미리보기준비() {
  const 문서 = 틀.contentDocument;
  문서.addEventListener("click", e => { if (e.target.closest("a")) e.preventDefault(); });
  이전메일 = "";
  다시그리기();
}
틀.addEventListener("load", 미리보기준비);
틀.srcdoc = "<!DOCTYPE html><html lang='ko'><body></body></html>";

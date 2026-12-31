// 계산과 그리기. 크기와 기준 값은 rules.js에서 읽는다.

/* ---------- 계산 ---------- */

// 원본을 비율대로 키우거나 줄여 자리를 꽉 채울 때 남는 부분을 구한다.
// 남는가로, 남는세로는 원본을 1로 봤을 때의 크기다.
function 자르기계산(원본, 자리) {
  const 배율 = Math.max(자리.가로 / 원본.가로, 자리.세로 / 원본.세로);
  const 남는가로 = Math.min(1, 자리.가로 / (원본.가로 * 배율));
  const 남는세로 = Math.min(1, 자리.세로 / (원본.세로 * 배율));
  const 잘림 = Math.round((1 - 남는가로 * 남는세로) * 1000) / 10;
  return {
    남는가로, 남는세로, 잘림,
    방향: 잘림 === 0 ? "" : 남는가로 < 남는세로 ? "양옆" : "위아래",
    작음: 배율 > 1 + 1e-9
  };
}

const 범위안 = (값, 최대) => Math.min(Math.max(값, 0), Math.max(최대, 0));
const 퍼센트 = (값) => 값 * 100 + "%";

/* ---------- 화면 ---------- */

const 찾기 = (이름) => document.getElementById(이름);
const 형식이름 = RULES.형식.map((f) => f.이름).join(", ");
const 넣는곳 = 찾기("drop"), 파일칸 = 찾기("file"), 고르기 = 찾기("pick"), 안내 = 찾기("message");
let 지금주소 = "";
let 넣은순서 = 0;

파일칸.accept = RULES.형식.map((f) => f.종류).join(",");
찾기("formats").textContent = 형식이름;

function 만들기(태그, 클래스, 글) {
  const 요소 = document.createElement(태그);
  if (클래스) 요소.className = 클래스;
  if (글) 요소.textContent = 글;
  return 요소;
}

function 이미지요소(주소, 설명) {
  const 그림 = 만들기("img");
  그림.src = 주소;
  그림.alt = 설명;
  그림.draggable = false;
  return 그림;
}

/* ---------- 고른 것 ---------- */

// 자리 이름이 적힌 크기는 자리의 가로, 세로, 안전영역을 그대로 쓴다
const SNS목록 = RULES.SNS.map((sns) => ({
  이름: sns.이름,
  크기: sns.크기.map((크기) => {
    const 자리 = 크기.자리 && RULES.자리.find((z) => z.이름 === 크기.자리);
    return 자리 ? { ...크기, 가로: 자리.가로, 세로: 자리.세로, 안전영역: 자리.안전영역 } : { ...크기 };
  })
}));
let 지금원본 = null; // 이미지를 넣기 전에는 비어 있다
let 지금SNS = SNS목록[0];
let 지금크기 = 지금SNS.크기[0];
let 지금보기 = 0;
const 위치들 = new Map(); // 크기마다 남길 위치. 0은 왼쪽이나 위 끝, 0.5는 가운데, 1은 반대쪽 끝

const 크기글 = (크기) => 크기.가로 + "×" + 크기.세로;
const 위치값 = () => 위치들.get(지금크기) ?? 0.5;

// 남는 부분. 원본을 1로 봤을 때의 위치와 크기다. 미리보기와 다운로드가 함께 쓴다.
function 남는부분() {
  const 값 = 자르기계산(지금원본, 지금크기);
  return { ...값, x: (1 - 값.남는가로) * 위치값(), y: (1 - 값.남는세로) * 위치값() };
}

/* ---------- 보기 세 가지 ---------- */

// 실제로 남는 부분만 보여 주는 배너
function 배너(클래스) {
  const 틀 = 만들기("div", 클래스);
  틀.style.aspectRatio = 지금크기.가로 + " / " + 지금크기.세로;
  틀.style.setProperty("--ratio", 지금크기.가로 / 지금크기.세로);
  if (!지금원본) {
    틀.classList.add("sample");
    틀.append(만들기("b", "", "배너 자리"), 만들기("span", "", 크기글(지금크기)));
    return 틀;
  }
  const 값 = 남는부분();
  const 그림 = 이미지요소(지금원본.주소, 지금SNS.이름 + " " + 지금크기.이름 + "에서 보이는 모습");
  Object.assign(그림.style, {
    width: 퍼센트(1 / 값.남는가로),
    height: 퍼센트(1 / 값.남는세로),
    left: 퍼센트(-값.x / 값.남는가로),
    top: 퍼센트(-값.y / 값.남는세로)
  });
  틀.append(그림);
  return 틀;
}

// 원본 전체를 보여 주고 잘리는 곳은 어둡게, 안전 영역은 점선으로 그린다
function 잘리는곳() {
  if (!지금원본) return 배너("crop");
  const 크기 = 지금크기;
  const 처음 = 남는부분();
  const 가로로 = 처음.방향 === "양옆";
  const 원본틀 = 만들기("div", "stage");
  원본틀.style.setProperty("--ratio", 지금원본.가로 / 지금원본.세로);
  const 남는곳 = 만들기("div", "keep");
  남는곳.style.width = 퍼센트(처음.남는가로);
  남는곳.style.height = 퍼센트(처음.남는세로);
  if (크기.안전영역) {
    const { 위, 아래, 좌우 } = 크기.안전영역;
    const 안전 = 만들기("div", "safe");
    Object.assign(안전.style, { left: 좌우 + "%", right: 좌우 + "%", top: 위 + "%", bottom: 아래 + "%" });
    남는곳.append(안전);
  }
  원본틀.append(이미지요소(지금원본.주소, "원본에서 잘리는 곳"), 남는곳);

  function 옮기기(새위치) {
    위치들.set(크기, 범위안(새위치, 1));
    const 값 = 남는부분();
    남는곳.style.left = 퍼센트(값.x);
    남는곳.style.top = 퍼센트(값.y);
    const 자리값 = Math.round(위치값() * 100);
    원본틀.setAttribute("aria-valuenow", 자리값);
    원본틀.setAttribute("aria-valuetext", (가로로 ? "왼쪽" : "위") + "에서 " + 자리값 + "%");
    가운데로.disabled = !처음.방향 || Math.abs(위치값() - 0.5) < 1e-6;
  }
  가운데로.onclick = () => {
    옮기기(0.5);
    원본틀.focus({ preventScroll: true });
  };

  if (처음.방향) {
    const 최대 = 가로로 ? 1 - 처음.남는가로 : 1 - 처음.남는세로;
    원본틀.classList.add(가로로 ? "moveX" : "moveY");
    원본틀.tabIndex = 0;
    원본틀.setAttribute("role", "slider");
    원본틀.setAttribute("aria-label", "남길 위치");
    원본틀.setAttribute("aria-orientation", 가로로 ? "horizontal" : "vertical");
    원본틀.setAttribute("aria-valuemin", 0);
    원본틀.setAttribute("aria-valuemax", 100);

    let 잡은곳 = null;
    const 포인터 = (e) => (가로로 ? e.clientX : e.clientY);
    원본틀.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      원본틀.setPointerCapture(e.pointerId);
      잡은곳 = { 포인터: 포인터(e), 위치: 위치값() };
    });
    원본틀.addEventListener("pointermove", (e) => {
      if (!잡은곳) return;
      const 길이 = 가로로 ? 원본틀.clientWidth : 원본틀.clientHeight;
      옮기기(잡은곳.위치 + (포인터(e) - 잡은곳.포인터) / 길이 / 최대);
    });
    const 놓기 = () => { 잡은곳 = null; };
    원본틀.addEventListener("pointerup", 놓기);
    원본틀.addEventListener("pointercancel", 놓기);
    원본틀.addEventListener("keydown", (e) => {
      const 방향 = (가로로 ? { ArrowLeft: -1, ArrowRight: 1 } : { ArrowUp: -1, ArrowDown: 1 })[e.key];
      if (!방향) return;
      e.preventDefault();
      옮기기(위치값() + (방향 * RULES.방향키이동퍼센트) / 100 / 최대);
    });
  }
  옮기기(위치값());
  return 원본틀;
}

// 배너 둘레의 꾸밈. 실제 SNS 화면을 단순하게 흉내 낸 그림이다.
function 꾸밈(클래스, 속) {
  const 요소 = 만들기("div", 클래스);
  요소.setAttribute("aria-hidden", "true");
  요소.innerHTML = 속;
  return 요소;
}
const 아이콘 = {
  하트: '<svg viewBox="0 0 24 24"><path d="M12 20S4 15 4 9a4 4 0 0 1 8-1.5A4 4 0 0 1 20 9c0 6-8 11-8 11z"/></svg>',
  말풍선: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H11l-5 4v-4H4z"/></svg>',
  보내기: '<svg viewBox="0 0 24 24"><path d="M4 11 20 4l-6 16-3-7z"/></svg>'
};
const 버튼들 = 아이콘.하트 + 아이콘.말풍선 + 아이콘.보내기;
const 프로필줄 = '<i class="face"></i><span><i class="bar"></i><i class="bar short"></i></span>';
const 글줄 = '<i class="bar"></i><i class="bar short"></i>';
const 상품그림 = '<i class="pic"></i>' + 글줄;
const 상품칸 = "<div>" + 상품그림 + "</div>";
const SNS화면 = {
  게시물: (배너) => [꾸밈("who", 프로필줄), 배너, 꾸밈("acts", 버튼들), 꾸밈("lines", 글줄)],
  전체: (배너) => [배너, 꾸밈("sideActs", 버튼들), 꾸밈("who over", 프로필줄)],
  영상목록: (배너) => [배너, 꾸밈("who", 프로필줄), 꾸밈("nextVideo", ""), 꾸밈("who", 프로필줄)],
  PC쇼핑몰: (배너) => [꾸밈("windowBar", "<i></i><i></i><i></i><b></b>"), 꾸밈("shopTop", 글줄), 배너, 꾸밈("goods", 상품칸.repeat(4))],
  모바일쇼핑몰: (배너) => [꾸밈("shopTop", 글줄), 배너, 꾸밈("goods", 상품칸.repeat(4))],
  상품목록: (배너) => {
    const 목록 = 만들기("div", "goods");
    const 상품 = 만들기("div");
    상품.append(배너, 꾸밈("", 글줄));
    목록.append(상품, ...Array.from({ length: 5 }, () => 꾸밈("", 상품그림)));
    return [꾸밈("shopTop", 글줄), 목록];
  }
};

function SNS화면보기() {
  const 틀 = 만들기("div", "phone" + (지금크기.화면 === "PC쇼핑몰" ? " pc" : ""));
  틀.append(...SNS화면[지금크기.화면](배너("snsBanner")));
  return 틀;
}

/* ---------- 고르기와 그리기 ---------- */

const 가운데로 = 찾기("center"), 저장안내 = 찾기("saved");
const 보기들 = [
  { 이름: "배너만", 그리기: () => 배너("crop") },
  { 이름: "잘리는 곳", 그리기: 잘리는곳 },
  { 이름: "SNS 화면", 그리기: SNS화면보기 }
];

function 그리기() {
  const 값 = 지금원본 && 남는부분();
  저장안내.textContent = "";
  찾기("previewTitle").textContent = 지금SNS.이름 + " " + 크기글(지금크기);
  찾기("cut").replaceChildren(...(!값 ? ["이미지를 넣으면 미리보기가 여기에 나와요."]
    : 값.잘림 > 0 ? [만들기("strong", "", 값.잘림.toFixed(1) + "%"), " 잘려요 (" + 값.방향 + ")"]
    : [만들기("strong", "", "잘리지 않아요")]));
  찾기("small").hidden = !값 || !값.작음;

  const 안전 = 지금크기.안전영역;
  찾기("cutTools").hidden = !값 || 보기들[지금보기].그리기 !== 잘리는곳;
  찾기("safeItem").hidden = !안전;
  if (안전) {
    const 여백 = Object.values(안전);
    찾기("safeText").textContent = "안전 영역 (사방 " + [...new Set([Math.min(...여백), Math.max(...여백)])].join("~") + "% 안쪽)";
  }
  찾기("moveItem").hidden = !값 || !값.방향;

  [...찾기("sizes").children].forEach((단추, i) => 단추.setAttribute("aria-pressed", 지금SNS.크기[i] === 지금크기));
  [...찾기("views").children].forEach((단추, i) => 단추.setAttribute("aria-pressed", i === 지금보기));
  찾기("view").replaceChildren(보기들[지금보기].그리기());
}

function 단추만들기(글들, 누르면) {
  const 단추 = 만들기("button");
  단추.type = "button";
  단추.append(...글들.map((글) => 만들기("span", "", 글)));
  단추.addEventListener("click", 누르면);
  return 단추;
}

function SNS고르기(번호) {
  지금SNS = SNS목록[번호];
  지금크기 = 지금SNS.크기[0];
  찾기("sizes").replaceChildren(...지금SNS.크기.map((크기) =>
    단추만들기([크기.이름, 크기글(크기)], () => { 지금크기 = 크기; 그리기(); })));
  그리기();
}

찾기("sns").append(...SNS목록.map((sns, i) => new Option(sns.이름, i)));
찾기("sns").value = 0; // 새로고침해도 화면과 어긋나지 않게
찾기("sns").addEventListener("change", (e) => SNS고르기(Number(e.target.value)));
찾기("views").append(...보기들.map((보기, i) => 단추만들기([보기.이름], () => { 지금보기 = i; 그리기(); })));
SNS고르기(0);

/* ---------- 다운로드 ---------- */

// 미리보기에서 남는 부분만 고른 크기 그대로 그린다. 점선과 어두운 표시는 넣지 않는다.
function 저장그림() {
  const 값 = 남는부분();
  const 판 = 만들기("canvas");
  판.width = 지금크기.가로;
  판.height = 지금크기.세로;
  const 붓 = 판.getContext("2d");
  붓.imageSmoothingQuality = "high";
  붓.drawImage(지금원본.그림,
    값.x * 지금원본.가로, 값.y * 지금원본.세로, 값.남는가로 * 지금원본.가로, 값.남는세로 * 지금원본.세로,
    0, 0, 판.width, 판.height);
  return 판;
}

찾기("download").addEventListener("click", async () => {
  if (!지금원본) { 저장안내.textContent = "이미지를 먼저 넣어 주세요."; return; }
  const 이름 = [지금원본.이름.replace(/\.[^.]+$/, ""), 지금SNS.이름, 크기글(지금크기)].join("_");
  const 원본종류 = 지금원본.종류;
  const 덩어리 = await new Promise((끝) => 저장그림().toBlob(끝, 원본종류, RULES.저장화질));
  if (!덩어리) { 저장안내.textContent = "저장하지 못했어요. 다시 눌러 주세요."; return; }
  // 브라우저가 못 만드는 형식이면 PNG로 나오므로, 실제로 나온 형식의 확장자를 쓴다
  const 파일이름 = 이름 + "." + RULES.형식.find((f) => f.종류 === 덩어리.type).확장자;
  const 주소 = URL.createObjectURL(덩어리);
  const 링크 = 만들기("a");
  링크.href = 주소;
  링크.download = 파일이름;
  링크.click();
  setTimeout(() => URL.revokeObjectURL(주소), 60000);
  저장안내.textContent = "다운로드를 시작했어요: " + 파일이름;
});

/* ---------- 이미지 넣기 ---------- */

async function 이미지넣기(파일들) {
  const 순서 = ++넣은순서;
  안내.textContent = "";
  if (파일들.length > 1) { 안내.textContent = "한 장만 넣어 주세요."; return; }
  const 파일 = 파일들[0];
  if (!파일 || !RULES.형식.some((f) => f.종류 === 파일.type)) {
    안내.textContent = 형식이름 + " 이미지만 넣을 수 있어요.";
    return;
  }

  const 주소 = URL.createObjectURL(파일);
  const 그림 = new Image();
  그림.src = 주소;
  try {
    await 그림.decode();
  } catch {
    URL.revokeObjectURL(주소);
    if (순서 === 넣은순서) 안내.textContent = "이미지를 열지 못했어요. 다른 파일을 골라 주세요.";
    return;
  }
  // 여는 동안 다른 이미지를 넣었으면 나중 것만 쓴다
  if (순서 !== 넣은순서) { URL.revokeObjectURL(주소); return; }

  지금원본 = { 주소, 그림, 이름: 파일.name, 종류: 파일.type, 가로: 그림.naturalWidth, 세로: 그림.naturalHeight };
  위치들.clear();
  그리기();
  찾기("thumb").src = 주소;
  찾기("fileName").textContent = 파일.name;
  찾기("fileSize").textContent = 크기글(지금원본);
  찾기("dropGuide").hidden = true;
  찾기("chosen").hidden = false;
  고르기.textContent = "다른 파일 부르기";
  if (지금주소) URL.revokeObjectURL(지금주소);
  지금주소 = 주소;
}

고르기.addEventListener("click", () => 파일칸.click());
파일칸.addEventListener("change", () => {
  const 파일들 = [...파일칸.files];
  파일칸.value = ""; // 같은 파일을 다시 골라도 바뀌게
  if (파일들.length) 이미지넣기(파일들);
});

// 창 어디에 놓아도 받는다. 크롬이 이미지를 새 화면으로 여는 것도 막는다
let 들어온수 = 0;
const 파일인가 = (e) => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
const 표시끄기 = () => { 들어온수 = 0; 넣는곳.classList.remove("dragging"); };
addEventListener("dragenter", (e) => { if (파일인가(e)) { 들어온수++; 넣는곳.classList.add("dragging"); } });
addEventListener("dragleave", (e) => { if (파일인가(e) && --들어온수 <= 0) 표시끄기(); });
addEventListener("dragover", (e) => { if (파일인가(e)) e.preventDefault(); });
addEventListener("drop", (e) => {
  if (!파일인가(e)) return;
  e.preventDefault();
  표시끄기();
  이미지넣기([...e.dataTransfer.files]);
});

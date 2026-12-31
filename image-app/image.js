// 이미지 올리기: 파일을 받아서 확인하고 목록에 보여 준다.
// 규칙 값은 rules.js에서 읽는다. 이미지는 이 브라우저 안에서만 쓴다.

const 찾기 = 이름 => document.getElementById(이름);
const 형식이름들 = RULES.형식.map(형식 => 형식.이름).join(", ");

// 올린 이미지. 한 칸: { 파일, 형식, 주소, 가로, 세로, 결과, 상태, 이유 }
// 파일은 항상 원본이다. 결과는 [모두 적용하기] 뒤에만 있고 { 파일, 형식, 주소, 가로, 세로, 작음, 알림, 설정 }이다.
// 상태는 "대기", "처리중", "실패" 중 하나이고, 그 밖에는 비어 있다. 이유는 실패한 까닭이다.
let 목록 = [];

// 위에 크게 보여 줄 이미지
let 고른이미지 = null;

// 먼저 올린 파일을 다 읽은 뒤 다음 파일을 읽는다. 최대 장수를 넘지 않게 하려고.
let 차례 = Promise.resolve();

function 용량글(바이트) {
  const KB = 바이트 / 1024;
  return KB < 1024 ? Math.max(1, Math.round(KB)) + "KB" : (KB / 1024).toFixed(1) + "MB";
}

// 용량이 얼마나 바뀌었는지. 예: 50% 줄었어요
function 변화글(전, 후) {
  if (전 === 후) return "그대로예요";
  const 퍼센트 = Math.round(Math.abs(후 - 전) / 전 * 100);
  const 얼마나 = 퍼센트 < 1 ? "1% 미만" : `${후 < 전 ? Math.min(퍼센트, 99) : 퍼센트}%`;
  return `${얼마나} ${후 < 전 ? "줄었어요" : "늘었어요"}`;
}

// 예: 800KB → 400KB (50% 줄었어요)
const 용량변화 = (전, 후) => `${용량글(전)} → ${용량글(후)} (${변화글(전, 후)})`;

// 이미지를 열어 크기를 알아낸다. 깨진 파일이면 실패한다.
function 열기(주소) {
  return new Promise((성공, 실패) => {
    const 그림 = new Image();
    그림.onload = () => 그림.naturalWidth ? 성공(그림) : 실패(new Error("크기 없음"));
    그림.onerror = () => 실패(new Error("열기 실패"));
    그림.src = 주소;
  });
}

// 목록에 넣는다. 넣지 못하면 이유를 돌려준다.
async function 하나넣기(파일) {
  const 형식 = RULES.형식.find(형식 => 형식.종류 === 파일.type);
  if (!파일.type.startsWith("image/")) return `이미지 파일이 아니에요. ${형식이름들} 이미지를 올려 주세요.`;
  if (!형식) return `이 이미지 형식은 올릴 수 없어요. ${형식이름들}로 올려 주세요.`;
  if (파일.size > RULES.최대용량MB * 1024 * 1024) return `${RULES.최대용량MB}MB보다 커요.`;
  if (목록.length >= RULES.최대장수) return `${RULES.최대장수}장까지만 올릴 수 있어요.`;

  const 주소 = URL.createObjectURL(파일);
  try {
    const 그림 = await 열기(주소);
    목록.push({ 파일, 형식: 형식.이름, 주소, 가로: 그림.naturalWidth, 세로: 그림.naturalHeight });
    return "";
  } catch {
    URL.revokeObjectURL(주소);
    return "이미지를 열지 못했어요. 파일이 깨졌을 수 있어요.";
  }
}

function 올리기(파일들) {
  const 받은파일 = [...파일들];
  if (!받은파일.length) return;
  차례 = 차례.then(async () => {
    알리기([]);
    const 못넣은것 = [];
    const 전에있던수 = 목록.length;
    for (const 파일 of 받은파일) {
      const 이유 = await 하나넣기(파일);
      if (이유) 못넣은것.push({ 이름: 파일.name, 이유 });
    }
    // 새로 올린 이미지를 바로 보여 준다
    if (목록.length > 전에있던수) 고른이미지 = 목록[전에있던수];
    그리기();
    알리기(못넣은것);
  });
}

function 알리기(못넣은것) {
  const 칸 = 찾기("message");
  칸.replaceChildren();
  if (!못넣은것.length) return;
  const 제목 = document.createElement("p");
  제목.textContent = `${못넣은것.length}개 파일은 올리지 못했어요.`;
  const 줄들 = document.createElement("ul");
  for (const { 이름, 이유 } of 못넣은것) {
    const 줄 = document.createElement("li");
    줄.textContent = `${이름}: ${이유}`;
    줄들.append(줄);
  }
  칸.append(제목, 줄들);
}

function 그림칸(주소, 설명) {
  const 칸 = document.createElement("div");
  칸.className = "pic";
  const 그림 = document.createElement("img");
  그림.src = 주소;
  그림.alt = 설명;
  칸.append(그림);
  return 칸;
}

function 정보칸(항목들) {
  const 정보 = document.createElement("dl");
  for (const [이름, 값] of 항목들) {
    const 묶음 = document.createElement("div");
    const 이름칸 = document.createElement("dt");
    const 값칸 = document.createElement("dd");
    이름칸.textContent = 이름;
    값칸.textContent = 값;
    값칸.title = 이름 === "파일 이름" ? 값 : "";
    if (이름 === "파일 이름") 묶음.className = "wide";
    묶음.append(이름칸, 값칸);
    정보.append(묶음);
  }
  return 정보;
}

function 단추(글, 모양, 이미지, 할일) {
  const 버튼 = document.createElement("button");
  버튼.type = "button";
  버튼.className = `sub ${모양}`;
  버튼.textContent = 글;
  버튼.setAttribute("aria-label", `${이미지.파일.name} ${글}`);
  버튼.addEventListener("click", () => 할일(이미지));
  return 버튼;
}

const 크기와용량 = ({ 파일, 형식, 가로, 세로 }, 용량 = 용량글(파일.size)) =>
  [["크기", `${가로}×${세로}`], ["형식", 형식], ["용량", 용량]];

function 빈칸(글) {
  const 칸 = document.createElement("div");
  칸.className = "pic wait";
  칸.textContent = 글;
  return 칸;
}

function 비교쪽(제목글, ...내용) {
  const 쪽 = document.createElement("div");
  쪽.className = "side";
  const 제목 = document.createElement("h2");
  제목.textContent = 제목글;
  쪽.append(제목, ...내용);
  return 쪽;
}

// 오른쪽 위: 고른 이미지 한 장. 왼쪽 원본, 오른쪽 결과. 이미지가 없으면 빈칸을 보여 준다
function 크게보기(이미지) {
  if (!이미지) {
    return [비교쪽("원본", 빈칸("이미지를 올리면 여기에 보여요.")), 비교쪽("결과", 빈칸("바꾼 이미지는 여기에 나와요."))];
  }
  const { 파일, 주소, 결과, 상태, 이유 } = 이미지;
  const 원본쪽 = 비교쪽("원본", 그림칸(주소, "원본 미리보기"), 정보칸([["파일 이름", 파일.name], ...크기와용량(이미지)]));
  if (!결과) {
    return [원본쪽, 비교쪽("결과", 빈칸(상태 === "실패" ? `실패: ${이유}` : "[모두 적용하기]를 누르면 결과가 여기에 나와요."))];
  }
  const 결과쪽 = 비교쪽("결과", 그림칸(결과.주소, "결과 미리보기"),
    정보칸(크기와용량(결과, 용량변화(파일.size, 결과.파일.size))));
  if (결과.작음) {
    const 안내 = document.createElement("p");
    안내.className = "small";
    안내.textContent = "원본이 작아서 늘리지 않았어요.";
    결과쪽.append(안내);
  }
  return [원본쪽, 결과쪽];
}

// 표의 한 줄에 적을 상태. 모양: warn 확인 필요, bad 실패
function 상태들({ 결과, 상태, 이유 }) {
  if (상태 === "대기") return [["기다리는 중", ""]];
  if (상태 === "처리중") return [["처리 중…", ""]];
  if (상태 === "실패") return [[`실패: ${이유}`, "bad"]];
  if (!결과) return [["적용 전", ""]];
  return 결과.작음 ? [["완료", ""], ["원본이 작음", "warn"]] : [["완료", ""]];
}

function 글칸(글, 모양) {
  const 칸 = document.createElement("span");
  칸.className = 모양;
  칸.textContent = 글;
  return 칸;
}

// 크기와 용량 두 줄. 예: 1000×1000 / 45KB
const 크기글들 = ({ 파일, 가로, 세로 }) => [글칸(`${가로}×${세로}`, ""), 글칸(용량글(파일.size), "")];

// 처리하면서 바뀌는 네 칸: 원본, 결과, 줄어든 %, 상태
function 바뀌는칸들(이미지) {
  const { 파일, 결과, 상태 } = 이미지;
  const 보일결과 = 상태 ? null : 결과;
  const 표칸 = (모양, ...내용) => {
    const 칸 = document.createElement("td");
    칸.className = 모양;
    칸.append(...내용);
    return 칸;
  };
  const 원본칸 = 표칸("size", ...크기글들(이미지));
  const 결과칸 = 표칸("size", ...(보일결과 ? 크기글들(보일결과) : ["–"]));
  원본칸.dataset.label = "원본";
  결과칸.dataset.label = "결과";
  const 줄었나 = 보일결과 && 보일결과.파일.size < 파일.size;
  // 칸 이름이 "줄어든 %"라서, 줄었으면 숫자만 적는다
  const 변화 = 보일결과 ? 변화글(파일.size, 보일결과.파일.size).replace(" 줄었어요", "") : "–";
  return [원본칸, 결과칸, 표칸(`change ${보일결과 ? (줄었나 ? "good" : "warn") : ""}`, 변화),
    표칸("state", ...상태들(이미지).map(([글, 모양]) => 글칸(글, 모양)))];
}

// 표의 한 줄. 누르면 위에 크게 보여 준다. [다운로드]는 download.js가 켜고 끈다
function 목록줄(이미지) {
  const 줄 = document.createElement("tr");
  const 그림 = document.createElement("img");
  그림.className = "photo";
  그림.src = 이미지.주소;
  그림.alt = "";
  const 이름 = document.createElement("button");
  이름.type = "button";
  이름.className = "thumb";
  이름.textContent = 이미지.파일.name;
  const 버튼들 = document.createElement("div");
  버튼들.className = "act";
  const 빼기버튼 = 단추("빼기", "remove", 이미지, 빼기);
  빼기버튼.textContent = "✕";
  빼기버튼.title = "목록에서 빼기";
  버튼들.append(단추("다운로드", "save", 이미지, 다운로드), 빼기버튼);
  const [사진칸, 이름칸, 저장칸] = [그림, 이름, 버튼들].map(내용 => {
    const 칸 = document.createElement("td");
    칸.append(내용);
    return 칸;
  });
  줄.append(사진칸, 이름칸, ...바뀌는칸들(이미지), 저장칸);
  줄.addEventListener("click", 일 => {
    if (일.target.closest(".act")) return;
    고른이미지 = 이미지;
    고른것보이기();
  });
  return 줄;
}

// 처리하는 동안 한 장의 글만 바꾼다. 표를 새로 그리지 않아 스크롤이 움직이지 않는다
function 줄맞추기(이미지) {
  const 줄 = 찾기("list").children[목록.indexOf(이미지)];
  if (!줄) return;
  바뀌는칸들(이미지).forEach((칸, 순서) => 줄.cells[순서 + 2].replaceWith(칸));
  if (이미지 === 고른이미지) 찾기("detail").replaceChildren(...크게보기(이미지));
}

// 이미지를 목록에서 뺄 때 원본과 결과의 미리보기 주소를 함께 지운다
function 주소지우기(이미지) {
  URL.revokeObjectURL(이미지.주소);
  if (이미지.결과) URL.revokeObjectURL(이미지.결과.주소);
}

// 위의 비교 화면과, 표에서 고른 표시를 맞춘다
function 고른것보이기() {
  찾기("detail").replaceChildren(...크게보기(고른이미지));
  찾기("list").querySelectorAll(".thumb").forEach((버튼, 자리) => {
    const 고름 = 목록[자리] === 고른이미지;
    if (!고름) return 버튼.removeAttribute("aria-current");
    버튼.setAttribute("aria-current", "true");
    // 표 안에서만 움직인다. 화면 전체는 움직이지 않는다
    const 상자 = 찾기("listBox"), 틀 = 상자.getBoundingClientRect(), 칸 = 버튼.closest("tr").getBoundingClientRect();
    const 위 = 틀.top + 상자.querySelector("thead").offsetHeight;   // 제목 줄에 가려지지 않게
    상자.scrollBy(0, 칸.top < 위 ? 칸.top - 위 : Math.max(0, 칸.bottom - 틀.bottom));
  });
  document.dispatchEvent(new Event("목록바뀜"));   // resize.js와 download.js가 안내와 버튼을 맞춘다
}

function 그리기() {
  if (!목록.includes(고른이미지)) 고른이미지 = 목록[0] || null;
  const 있음 = 목록.length > 0;
  찾기("thumbs").hidden = !있음;
  찾기("listTitle").textContent = 있음 ? `올린 이미지 ${목록.length}장` : "올린 이미지";
  찾기("list").replaceChildren(...목록.map(목록줄));
  고른것보이기();
}

function 빼기(이미지) {
  const 자리 = 목록.indexOf(이미지);
  if (자리 < 0) return;
  주소지우기(이미지);
  목록.splice(자리, 1);
  // 다음 이미지를 이어서 보여 준다
  if (이미지 === 고른이미지) 고른이미지 = 목록[Math.min(자리, 목록.length - 1)] || null;
  그리기();
  const 버튼들 = 찾기("list").querySelectorAll(".remove");
  (버튼들[Math.min(자리, 버튼들.length - 1)] || 찾기("pick")).focus();
}

function 모두비우기() {
  목록.forEach(주소지우기);
  목록 = [];
  그리기();
  알리기([]);
  찾기("pick").focus();
}

// 버튼으로 올리기
찾기("guide").textContent = `${형식이름들} · 한 장에 ${RULES.최대용량MB}MB까지 · 최대 ${RULES.최대장수}장`;
찾기("file").accept = RULES.형식.map(형식 => 형식.종류).join(",");
찾기("pick").addEventListener("click", () => 찾기("file").click());
찾기("file").addEventListener("change", 일 => {
  올리기(일.target.files);
  일.target.value = "";   // 같은 파일을 다시 골라도 올라가게
});
찾기("clear").addEventListener("click", 모두비우기);

// 끌어다 놓기. 화면 어디에 놓아도 올라간다.
const 화면 = document.querySelector("main");
const 파일인가 = 일 => [...일.dataTransfer.types].includes("Files");

window.addEventListener("dragover", 일 => {
  if (!파일인가(일)) return;
  일.preventDefault();
  일.dataTransfer.dropEffect = "copy";
  화면.classList.add("over");
});
window.addEventListener("dragleave", 일 => {
  if (!일.relatedTarget) 화면.classList.remove("over");
});
window.addEventListener("drop", 일 => {
  if (!파일인가(일)) return;
  일.preventDefault();
  화면.classList.remove("over");
  올리기(일.dataTransfer.files);
});

// 붙여넣기. 화면 캡처, 웹에서 복사한 이미지, 복사한 이미지 파일을 올린다.
// 화면 캡처와 웹 이미지는 이름이 모두 image.png라서 날짜와 시간으로 이름을 새로 짓는다.
function 이름짓기(파일, 번호) {
  if (!/^image\.[a-z]+$/i.test(파일.name)) return 파일;
  const 지금 = new Date();
  const 두자리 = 수 => String(수).padStart(2, "0");
  const 날짜 = [지금.getFullYear(), 두자리(지금.getMonth() + 1), 두자리(지금.getDate())].join("-");
  const 시간 = [지금.getHours(), 지금.getMinutes(), 지금.getSeconds()].map(두자리).join("");
  const 확장자 = 파일.name.split(".").pop();
  return new File([파일], `${RULES.붙여넣은이름}_${날짜}_${시간}${번호 ? `_${번호 + 1}` : ""}.${확장자}`, { type: 파일.type });
}

window.addEventListener("paste", 일 => {
  const 입력칸인가 = 일.target instanceof Element && 일.target.matches("input[type=number]");
  // 엑셀에서 복사한 숫자에는 그림도 함께 들어 있다. 입력칸에서는 글자를 먼저 쓴다
  if (입력칸인가 && 일.clipboardData.types.includes("text/plain")) return;
  const 파일들 = [...일.clipboardData.files];
  if (파일들.length) {
    일.preventDefault();
    return 올리기(파일들.map(이름짓기));
  }
  if (입력칸인가) return;
  const 안내 = document.createElement("p");
  안내.textContent = "복사한 내용에 이미지가 없어요. 이미지를 복사한 뒤 다시 붙여 넣어 주세요.";
  찾기("message").replaceChildren(안내);
});

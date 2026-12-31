// 상품 상세페이지 만들기: 블록 추가, 이미지 여러 장 넣기, 내용 수정, 상세보기와 접기, 순서 바꾸기, 복제, 삭제와 되돌리기, 자동 저장, 두 탭 알림, 내려받기, 작업 파일
// 블록 종류와 모양은 block.js, 규칙 값은 rules.js에서 읽어요.

const $ = id => document.getElementById(id);

// 지금 상세페이지에 쌓인 블록. 위에서 아래 순서예요.
// { 블록: block.js의 종류, 내용: 넣은 내용, 칸: 미리보기에서 이 블록이 보이는 곳, 카드: 내용을 고치는 곳 }
const 쌓은블록 = [];

function 만들기(태그, 속성 = {}) {
  return Object.assign(document.createElement(태그), 속성);
}

/* ---------- 블록 추가 ---------- */

function 블록추가(블록) {
  const 내용 = { ...블록.새내용(), ...structuredClone(RULES.예시[블록.종류] || {}) };
  하나만펼치기(블록넣기(블록, 내용));
  맨아래로();
  $("status").textContent = `${블록.이름} 블록을 맨 아래에 추가했어요. 지금 ${쌓은블록.length}개예요.`;
}

// 위항목을 주면 그 블록 바로 아래에, 안 주면 맨 아래에 넣어요.
function 블록넣기(블록, 내용, 위항목) {
  const 항목 = { 블록, 내용, 칸: 만들기("div") };
  항목.카드 = 카드만들기(항목);
  if (위항목) {
    쌓은블록.splice(쌓은블록.indexOf(위항목) + 1, 0, 항목);
    위항목.칸.after(항목.칸);
    위항목.카드.after(항목.카드);
  } else {
    쌓은블록.push(항목);
    $("page").append(항목.칸);
    $("cards").append(항목.카드);
  }
  번호맞추기();
  다시그리기(항목);
  폭맞추기();
  return 항목;
}

/* ---------- 이미지 여러 장 넣기 ---------- */

let 비운횟수 = 0; // 이미지를 읽는 사이에 새로 만들기나 작업 파일 열기를 했는지 알아보려고 세요.

// 한 장에 블록 하나씩, 파일 이름 순서대로 맨 아래에 넣어요. 못 넣은 파일은 빼고 이름을 알려요.
async function 여러장넣기(파일들) {
  const 차례대로 = [...파일들].sort((가, 나) => 가.name.localeCompare(나.name, "ko", { numeric: true }));
  const 시작때 = 비운횟수;
  const 읽은것 = [], 못넣은것 = [];
  $("addNote").textContent = "";
  $("addImages").disabled = true;
  try {
    for (const [자리, 파일] of 차례대로.entries()) {
      $("status").textContent = `이미지를 읽고 있어요. (${자리 + 1}/${차례대로.length})`;
      if (!RULES.형식.some(형식 => 형식.종류 === 파일.type)) {
        못넣은것.push(`${파일.name}: ${RULES.형식.map(형식 => 형식.이름).join(", ")} 이미지만 넣을 수 있어요.`);
        continue;
      }
      try {
        읽은것.push({ 이름: 파일.name, ...await 이미지읽기(파일) });
      } catch {
        못넣은것.push(`${파일.name}: 이미지를 열지 못했어요.`);
      }
      if (시작때 !== 비운횟수) return; // 다른 작업으로 바뀌었으니 넣지 않아요.
    }
  } finally {
    $("addImages").disabled = false;
  }

  const 블록 = BLOCKS.find(블록 => 블록.종류 === "image");
  const 넣은것 = 읽은것.map(({ 주소, 원본폭 }) => {
    const 항목 = 블록넣기(블록, { ...블록.새내용(), "이미지": 주소 });
    if (원본폭 < RULES.페이지폭) 항목.카드.querySelector("[type=file] ~ .notice").textContent = "이미지가 작아 흐릴 수 있어요.";
    return 항목;
  });
  if (넣은것.length) {
    하나만펼치기(넣은것.length === 1 ? 넣은것[0] : null);
    맨아래로();
  }
  $("status").textContent = 넣은것.length ? `이미지 ${넣은것.length}장을 맨 아래에 추가했어요. 지금 ${쌓은블록.length}개예요.` : "";

  const 작은것 = 읽은것.filter(({ 원본폭 }) => 원본폭 < RULES.페이지폭).map(({ 이름 }) => 이름);
  $("addNote").textContent = [
    못넣은것.length && `넣지 못한 파일이 있어요.\n${못넣은것.join("\n")}`,
    작은것.length && `넣었지만 이미지가 작아 흐릴 수 있어요.\n${작은것.join("\n")}`
  ].filter(Boolean).join("\n\n");
}

$("imageFiles").accept = RULES.형식.map(형식 => 형식.종류).join();
$("addImages").addEventListener("click", () => $("imageFiles").click());
$("imageFiles").addEventListener("change", () => {
  const 파일들 = [...$("imageFiles").files];
  $("imageFiles").value = "";
  if (파일들.length) 여러장넣기(파일들);
});

/* ---------- 미리보기 ---------- */

// 고친 블록만 다시 그려요.
function 다시그리기(항목) {
  항목.칸.innerHTML = 항목.블록.모양(항목.내용);
  요약맞추기(항목);
  저장예약();
}

// 이미지가 다 그려져야 높이가 정해져서, 기다렸다가 맨 아래로 내려가요.
async function 맨아래로() {
  await Promise.allSettled([...$("page").querySelectorAll("img")].map(이미지 => 이미지.decode()));
  $("preview").scrollTop = $("preview").scrollHeight;
}

// 고치는 블록이 미리보기에 보이게 해요.
function 블록보이기(항목) {
  $("preview").scrollTop += 항목.칸.getBoundingClientRect().top - $("preview").getBoundingClientRect().top;
}

// 미리보기에서 누른 블록만 왼쪽에서 펼치고 그리로 가요. 구매 버튼을 눌러도 쇼핑몰로 가지 않아요.
$("page").addEventListener("click", e => {
  e.preventDefault();
  if (!getSelection().isCollapsed) return; // 글자를 끌어서 고르는 중이면 그대로 둬요.
  const 항목 = 쌓은블록.find(({ 칸 }) => 칸.contains(e.target));
  if (!항목) return;
  하나만펼치기(항목);
  const 보던곳 = $("preview").scrollTop;
  항목.카드.querySelector(".toggle").focus({ preventScroll: true });
  $("preview").scrollTop = 보던곳; // 누른 곳이 움직이지 않게 해요.
  항목.카드.scrollIntoView({ block: "start" });
});

let 보는폭 = RULES.페이지폭;

// 미리보기 칸이 상세페이지보다 좁으면 비율대로 줄여요.
function 폭맞추기() {
  $("page").style.width = 보는폭 + "px";
  const 칸 = $("preview").clientWidth;
  if (칸) $("page").style.zoom = Math.min(1, 칸 / 보는폭);
}

// [PC] [모바일]. 보기만 바뀌고 내용과 내려받는 파일은 그대로예요.
function 폭바꾸기(폭) {
  const 위 = $("preview").getBoundingClientRect().top;
  const 보던블록 = 쌓은블록.find(({ 칸 }) => 칸.getBoundingClientRect().bottom > 위 + 1);
  보는폭 = 폭;
  $("viewPc").setAttribute("aria-pressed", 폭 === RULES.페이지폭);
  $("viewMobile").setAttribute("aria-pressed", 폭 === RULES.모바일폭);
  $("page").classList.toggle("mobile", 폭 === RULES.모바일폭);
  폭맞추기();
  if (보던블록) 블록보이기(보던블록);
}

$("viewPc").addEventListener("click", () => 폭바꾸기(RULES.페이지폭));
$("viewMobile").addEventListener("click", () => 폭바꾸기(RULES.모바일폭));

/* ---------- 내용 수정 ---------- */

let 번호표 = 0;

// 넣은 값이 맞지 않을 때의 안내. 맞으면 ""
const 검사 = {
  "금액": 값 => 금액글(값) ? "" : "금액은 1 이상의 숫자로 적어 주세요.",
  "주소": 값 => 맞는주소(값) ? "" : "주소는 https://로 시작해야 해요."
};

function 카드만들기(항목) {
  const 카드 = 만들기("fieldset", { className: "card" });
  const 속 = 만들기("div", { className: "body", id: "b" + ++번호표, hidden: true });
  속.append(순서칸(항목, 카드));
  for (const 칸 of 항목.블록.입력칸) {
    const 넣는곳 = { "이미지": 이미지칸, "표": 표칸 }[칸.종류] || 글칸;
    속.append(넣는곳(항목, 칸));
  }
  카드.append(만들기("legend"), 접기칸(항목, 속), 속);
  카드.addEventListener("focusin", e => {
    if (!카드.contains(e.relatedTarget)) 블록보이기(항목);
  });
  return 카드;
}

/* ---------- 상세보기와 접기 ---------- */

// 접었을 때 보일 짧은 요약. 왼쪽 이름은 block.js의 "종류"와 같아야 해요.
const 요약글 = {
  image: 내용 => !내용["이미지"] ? "" : 내용["이미지"] === RULES.예시.image["이미지"] ? "예시 그림" : 다듬기(내용["이미지 설명"]) || "이미지 넣음",
  price: 내용 => 금액글(내용["금액"]),
  table: 내용 => [다듬기(내용["제목"]), `${내용["줄"].length}줄`].filter(Boolean).join(" · "),
  feature: 내용 => 다듬기(내용["제목"]) || 다듬기(내용["설명"]),
  link: 내용 => 다듬기(내용["버튼 글자"])
};

function 접기칸(항목, 속) {
  const 묶음 = 만들기("div", { className: "fold" });
  const 단추 = 만들기("button", { type: "button", className: "sub toggle", textContent: "상세보기" });
  단추.setAttribute("aria-expanded", "false");
  단추.setAttribute("aria-controls", 속.id);
  단추.addEventListener("click", () => 펼치기(항목, 속.hidden));
  묶음.append(만들기("span", { className: "summary" }), 만들기("strong", { className: "check", textContent: "확인 필요", hidden: true }), 만들기("strong", { className: "example", textContent: "예시 내용", hidden: true }), 단추);
  return 묶음;
}

function 펼치기(항목, 펼침) {
  const 단추 = 항목.카드.querySelector(".toggle");
  항목.카드.querySelector(".body").hidden = !펼침;
  항목.카드.querySelector(".summary").hidden = 펼침;
  단추.setAttribute("aria-expanded", 펼침);
  단추.textContent = 펼침 ? "상세보기 접기" : "상세보기";
}

// 방금 추가하거나 복제한 블록만 펼치고 나머지는 접어요.
function 하나만펼치기(펼칠것) {
  for (const 항목 of 쌓은블록) 펼치기(항목, 항목 === 펼칠것);
}

function 요약맞추기({ 블록, 내용, 카드 }) {
  const 틀린칸 = 블록.입력칸.some(({ 이름, 종류 }) => 검사[종류] && 다듬기(내용[이름]) && 검사[종류](내용[이름]));
  카드.querySelector(".check").hidden = !틀린칸;
  카드.querySelector(".example").hidden = 틀린칸 || !예시남음(블록, 내용).length;
  카드.querySelector(".summary").textContent = 요약글[블록.종류]?.(내용) || (틀린칸 ? "" : "내용 없음");
}

/* ---------- 예시 내용이 남았는지 보기 ---------- */

// 예시 그대로 두면 안 되는 칸. "상품 정보" 같은 표 제목과 "구매하러 가기" 같은 버튼 글자는 그대로 써도 돼서 보지 않아요.
const 예시볼칸 = {
  image: ["이미지"], price: ["금액"], table: ["줄"], feature: ["제목", "설명"], link: ["주소"]
};

// 예시와 똑같은 칸의 이름을 돌려줘요. 없으면 []
function 예시남음(블록, 내용) {
  const 예시 = RULES.예시[블록.종류] || {};
  const 견줄값 = { "금액": 금액글, "주소": 맞는주소 };
  return 블록.입력칸.filter(({ 이름, 종류, 칸 }) => {
    if (!예시볼칸[블록.종류]?.includes(이름) || !예시[이름]) return false;
    if (종류 === "표") return 내용[이름].some(줄 => 예시[이름].some(예시줄 => 칸.every(칸이름 => 다듬기(줄[칸이름]) === 다듬기(예시줄[칸이름]))));
    const 값 = 견줄값[종류] || 다듬기;
    return 값(내용[이름]) !== "" && 값(내용[이름]) === 값(예시[이름]);
  }).map(({ 이름, 종류 }) => 종류 === "표" ? "표 내용" : 이름);
}

/* ---------- 입력 칸 ---------- */

// 한 줄, 여러 줄, 금액, 주소
function 글칸(항목, 칸) {
  const 묶음 = 만들기("div", { className: "field" });
  const 이름표 = 만들기("label", { textContent: 칸.이름, htmlFor: "f" + ++번호표 });
  const 입력 = 만들기(칸.종류 === "여러줄" ? "textarea" : "input", { id: 이름표.htmlFor, value: 항목.내용[칸.이름] });
  if (칸.종류 === "금액") 입력.inputMode = "numeric";
  if (칸.종류 === "주소") { 입력.inputMode = "url"; 입력.placeholder = "https://"; }
  입력.dataset.name = 칸.이름;
  묶음.append(이름표, 입력);

  입력.addEventListener("input", () => {
    항목.내용[칸.이름] = 입력.value;
    다시그리기(항목);
  });

  if (검사[칸.종류]) {
    const 안내 = 만들기("p", { className: "notice", id: 입력.id + "n" });
    안내.setAttribute("role", "alert");
    입력.setAttribute("aria-describedby", 안내.id);
    묶음.append(안내);
    const 확인 = () => {
      안내.textContent = 다듬기(입력.value) ? 검사[칸.종류](입력.value) : "";
      입력.setAttribute("aria-invalid", 안내.textContent !== "");
    };
    // 다 적고 나면 안내하고, 고치는 중에는 맞는 순간 안내를 지워요.
    입력.addEventListener("change", 확인);
    입력.addEventListener("input", () => { if (안내.textContent) 확인(); });
    확인(); // 지난번에 잘못 적어 둔 값도 다시 알려 줘요.
  }
  return 묶음;
}

// 표: 줄 더하기와 지우기
function 표칸(항목, 칸) {
  const 묶음 = 만들기("div", { className: "field" });
  const 줄들 = 만들기("div", { className: "rows" });
  const 더하기 = 만들기("button", { type: "button", className: "sub", textContent: "줄 더하기" });

  const 줄넣기 = 줄 => {
    const 한줄 = 만들기("div", { className: "row" });
    for (const 이름 of 칸.칸) {
      const 입력 = 만들기("input", { value: 줄[이름], placeholder: 이름 });
      입력.setAttribute("aria-label", 이름);
      입력.addEventListener("input", () => { 줄[이름] = 입력.value; 다시그리기(항목); });
      한줄.append(입력);
    }
    const 지우기 = 만들기("button", { type: "button", className: "sub", textContent: "지우기" });
    지우기.setAttribute("aria-label", "이 줄 지우기");
    지우기.addEventListener("click", () => {
      const 모든줄 = 항목.내용[칸.이름];
      모든줄.splice(모든줄.indexOf(줄), 1);
      한줄.remove();
      다시그리기(항목);
      더하기.focus();
    });
    한줄.append(지우기);
    줄들.append(한줄);
    return 한줄;
  };

  더하기.addEventListener("click", () => {
    const 줄 = Object.fromEntries(칸.칸.map(이름 => [이름, ""]));
    항목.내용[칸.이름].push(줄);
    줄넣기(줄).querySelector("input").focus();
    저장예약();
  });

  항목.내용[칸.이름].forEach(줄넣기);
  묶음.append(줄들, 더하기);
  return 묶음;
}

// 이미지: 내 PC에서 고르기
function 이미지칸(항목, 칸) {
  const 묶음 = 만들기("div", { className: "field" });
  const 파일 = 만들기("input", { type: "file", hidden: true, accept: RULES.형식.map(형식 => 형식.종류).join() });
  const 고르기 = 만들기("button", { type: "button", className: "sub", textContent: "내 PC에서 이미지 고르기" });
  const 안내 = 만들기("p", { className: "notice" });
  안내.setAttribute("role", "alert");
  묶음.append(고르기, 파일, 안내);

  let 차례 = 0; // 이미지를 연달아 고르면 마지막에 고른 것만 써요.
  고르기.addEventListener("click", () => 파일.click());
  파일.addEventListener("change", async () => {
    const 고른것 = 파일.files[0];
    파일.value = "";
    if (!고른것) return;
    const 내차례 = ++차례;
    안내.textContent = "";
    if (!RULES.형식.some(형식 => 형식.종류 === 고른것.type)) {
      안내.textContent = `${RULES.형식.map(형식 => 형식.이름).join(", ")} 이미지만 넣을 수 있어요.`;
      return;
    }
    try {
      const { 주소, 원본폭 } = await 이미지읽기(고른것);
      if (내차례 !== 차례) return;
      항목.내용[칸.이름] = 주소;
      예시설명비우기(항목, 묶음);
      다시그리기(항목);
      if (원본폭 < RULES.페이지폭) 안내.textContent = "이미지가 작아 흐릴 수 있어요.";
    } catch {
      if (내차례 === 차례) 안내.textContent = "이미지를 열지 못했어요. 다른 파일을 골라 주세요.";
    }
  });
  return 묶음;
}

// 내 이미지를 넣으면 예시 그림의 설명은 맞지 않으니 비워요. 직접 적은 설명은 그대로 둬요.
function 예시설명비우기(항목, 묶음) {
  const 이름 = "이미지 설명";
  if (항목.내용[이름] !== RULES.예시.image[이름]) return;
  항목.내용[이름] = "";
  묶음.parentElement.querySelector(`[data-name="${이름}"]`).value = "";
}

// 너무 큰 이미지는 비율대로 줄여서 읽어요. 원본 파일은 바뀌지 않아요.
async function 이미지읽기(파일) {
  const 임시주소 = URL.createObjectURL(파일);
  try {
    const 그림 = new Image();
    그림.src = 임시주소;
    await 그림.decode();
    const 원본폭 = 그림.naturalWidth;
    if (원본폭 <= RULES.이미지최대폭) return { 주소: await 파일을주소로(파일), 원본폭 };
    const 종이 = 만들기("canvas", {
      width: RULES.이미지최대폭,
      height: Math.max(1, Math.round(그림.naturalHeight * RULES.이미지최대폭 / 원본폭))
    });
    종이.getContext("2d").drawImage(그림, 0, 0, 종이.width, 종이.height);
    const 주소 = 종이.toDataURL(파일.type, RULES.이미지품질);
    if (!주소.startsWith("data:image/")) throw new Error("이미지를 줄이지 못함");
    return { 주소, 원본폭 };
  } finally {
    URL.revokeObjectURL(임시주소);
  }
}

function 파일을주소로(파일) {
  return new Promise((성공, 실패) => {
    const 읽기 = new FileReader();
    읽기.onload = () => 성공(읽기.result);
    읽기.onerror = () => 실패(읽기.error);
    읽기.readAsDataURL(파일);
  });
}

/* ---------- 순서 바꾸기 ---------- */

let 끄는중 = null; // { 항목, 처음자리, 높이: 지금 마우스의 세로 위치 }

// [끌기] [위로] [아래로] [복제] [삭제]
function 순서칸(항목, 카드) {
  const 묶음 = 만들기("div", { className: "order" });

  // 끌기는 마우스용이에요. 키보드로는 [위로] [아래로]를 써요.
  const 손잡이 = 만들기("span", { className: "grip", textContent: "끌어서 옮기기" });
  손잡이.setAttribute("aria-hidden", "true");
  손잡이.addEventListener("pointerdown", e => {
    if (e.button !== 0 || 끄는중) return;
    e.preventDefault();
    끄는중 = { 항목, 처음자리: 쌓은블록.indexOf(항목), 높이: e.clientY };
    카드.classList.add("dragging");
    requestAnimationFrame(끄는동안);
  });

  const 버튼 = (글자, 방향) => {
    const 단추 = 만들기("button", { type: "button", className: "sub", textContent: 글자 });
    단추.dataset.move = 방향;
    단추.addEventListener("click", () => {
      옮기기(항목, 쌓은블록.indexOf(항목) + 방향);
      옮김알리기(항목);
      // 옮긴 뒤에도 이어서 누를 수 있게 해요. 끝에 닿으면 반대쪽 버튼으로 가요.
      (단추.disabled ? 묶음.querySelector("button:not(:disabled)") : 단추).focus();
      카드.scrollIntoView({ block: "nearest" });
      블록보이기(항목);
    });
    return 단추;
  };
  const 복제 = 만들기("button", { type: "button", className: "sub copy", textContent: "복제" });
  복제.addEventListener("click", () => 복제하기(항목));
  const 삭제 = 만들기("button", { type: "button", className: "sub delete", textContent: "삭제" });
  삭제.addEventListener("click", () => 지우기(항목));
  묶음.append(손잡이, 버튼("위로", -1), 버튼("아래로", 1), 복제, 삭제);
  return 묶음;
}

function 옮기기(항목, 새자리) {
  const 지금자리 = 쌓은블록.indexOf(항목);
  if (새자리 === 지금자리 || 새자리 < 0 || 새자리 >= 쌓은블록.length) return;
  쌓은블록.splice(지금자리, 1);
  const 다음 = 쌓은블록[새자리];
  쌓은블록.splice(새자리, 0, 항목);
  $("cards").insertBefore(항목.카드, 다음 ? 다음.카드 : null);
  $("page").insertBefore(항목.칸, 다음 ? 다음.칸 : null);
  번호맞추기();
}

// 번호, 누를 수 있는 버튼, 보이는 칸을 지금 블록에 맞춰요.
function 번호맞추기() {
  $("empty").hidden = 쌓은블록.length > 0;
  $("preview").hidden = $("downloadPart").hidden = 쌓은블록.length === 0;
  $("edit").hidden = 쌓은블록.length === 0 && !지운것;
  $("saveFile").disabled = $("newWork").disabled = 쌓은블록.length === 0;
  저장예약();
  쌓은블록.forEach(({ 블록, 카드 }, 자리) => {
    카드.querySelector("legend").textContent = `${자리 + 1}. ${블록.이름}`;
    카드.querySelector('[data-move="-1"]').disabled = 자리 === 0;
    카드.querySelector('[data-move="1"]').disabled = 자리 === 쌓은블록.length - 1;
  });
}

function 옮김알리기(항목) {
  $("status").textContent = `${항목.블록.이름} 블록을 ${쌓은블록.indexOf(항목) + 1}번째로 옮겼어요.`;
}

// 끄는 동안 다른 카드의 가운데를 지나면 자리를 바꿔요. 창의 위아래 끝에 가면 화면도 움직여요.
function 끄는동안() {
  if (!끄는중) return;
  const { 높이 } = 끄는중;
  if (높이 < 60) scrollBy(0, -12);
  else if (높이 > innerHeight - 60) scrollBy(0, 12);
  끈곳으로();
  requestAnimationFrame(끄는동안);
}

function 끈곳으로() {
  const { 항목, 높이 } = 끄는중;
  옮기기(항목, 쌓은블록.filter(다른것 => {
    const 네모 = 다른것.카드.getBoundingClientRect();
    return 다른것 !== 항목 && 높이 > 네모.top + 네모.height / 2;
  }).length);
}

function 끌기끝(취소) {
  if (!끄는중) return;
  if (!취소) 끈곳으로();
  const { 항목, 처음자리 } = 끄는중;
  끄는중 = null;
  항목.카드.classList.remove("dragging");
  if (취소) 옮기기(항목, 처음자리);
  else if (쌓은블록.indexOf(항목) !== 처음자리) 옮김알리기(항목);
  블록보이기(항목);
}

addEventListener("pointermove", e => { if (끄는중) 끄는중.높이 = e.clientY; });
addEventListener("pointerup", () => 끌기끝(false));
addEventListener("pointercancel", () => 끌기끝(true));
addEventListener("keydown", e => { if (e.key === "Escape") 끌기끝(true); });

/* ---------- 복제 ---------- */

// 똑같은 블록을 바로 아래에 만들어요. 내용을 따로 복사해서, 고쳐도 원래 블록은 그대로예요.
function 복제하기(항목) {
  const 새항목 = 블록넣기(항목.블록, structuredClone(항목.내용), 항목);
  $("status").textContent = `${항목.블록.이름} 블록을 바로 아래에 복제했어요. 지금 ${쌓은블록.length}개예요.`;
  하나만펼치기(새항목);
  새항목.카드.querySelector(".copy").focus();
  새항목.카드.scrollIntoView({ block: "nearest" });
}

/* ---------- 삭제와 되돌리기 ---------- */

let 지운것 = null; // 방금 지운 블록 하나. { 항목, 알림: 지운 자리에 보이는 안내 }

function 지우기(항목) {
  지운것?.알림.remove();
  const 말 = `${항목.블록.이름} 블록을 지웠어요.`;
  const 알림 = 만들기("div", { className: "undo" });
  const 되돌리기단추 = 만들기("button", { type: "button", className: "sub", textContent: "되돌리기" });
  되돌리기단추.addEventListener("click", 되돌리기);
  알림.append(만들기("p", { textContent: 말 }), 되돌리기단추);

  지운것 = { 항목, 알림 };
  쌓은블록.splice(쌓은블록.indexOf(항목), 1);
  항목.카드.replaceWith(알림);
  항목.칸.remove();
  번호맞추기();
  $("status").textContent = `${말} 지금 ${쌓은블록.length}개예요.`;
  되돌리기단추.focus();
}

// 안내가 있는 자리에 내용 그대로 다시 넣어요.
function 되돌리기() {
  const { 항목, 알림 } = 지운것;
  지운것 = null;
  알림.replaceWith(항목.카드);
  const 자리 = [...$("cards").children].indexOf(항목.카드);
  $("page").insertBefore(항목.칸, 쌓은블록[자리]?.칸 ?? null);
  쌓은블록.splice(자리, 0, 항목);
  번호맞추기();
  폭맞추기();
  $("status").textContent = `${항목.블록.이름} 블록을 되돌렸어요. 지금 ${쌓은블록.length}개예요.`;
  항목.카드.querySelector(".delete").focus();
}

/* ---------- 자동 저장 ---------- */

// 이미지는 용량이 커서 브라우저 안의 큰 저장소(IndexedDB)에 넣어요. 밖으로 보내지 않아요.
const 창고이름 = "작업";
let 저장소; // 한 번 열면 계속 써요.
let 저장타이머 = 0;

function 저장소열기() {
  return 저장소 ??= new Promise((성공, 실패) => {
    const 요청 = indexedDB.open(RULES.저장이름, 1);
    요청.onupgradeneeded = () => 요청.result.createObjectStore(창고이름);
    요청.onsuccess = () => 성공(요청.result);
    요청.onerror = () => 실패(요청.error);
  });
}

function 저장예약() {
  clearTimeout(저장타이머);
  저장타이머 = setTimeout(저장하기, RULES.저장대기);
}

function 저장할내용() {
  return 쌓은블록.map(({ 블록, 내용 }) => ({ 종류: 블록.종류, 내용 }));
}

async function 저장하기() {
  clearTimeout(저장타이머);
  저장타이머 = 0;
  try {
    const 창고 = await 저장소열기();
    await new Promise((성공, 실패) => {
      const 작업 = 창고.transaction(창고이름, "readwrite");
      작업.oncomplete = 성공;
      작업.onabort = 작업.onerror = () => 실패(작업.error);
      작업.objectStore(창고이름).put(저장할내용(), "지금");
      작업.objectStore(창고이름).put($("productName").value, "상품명");
    });
    저장알리기("자동 저장했어요.");
  } catch {
    저장알리기("자동 저장을 못 했어요. 작업 파일로 저장해 주세요.", true);
  }
}

function 저장알리기(글, 문제 = false) {
  if ($("saved").textContent === 글) return;
  $("saved").textContent = 글;
  $("saved").classList.toggle("problem", 문제);
}

async function 불러오기() {
  const 창고 = await 저장소열기();
  const 꺼내기 = 이름 => new Promise((성공, 실패) => {
    const 요청 = 창고.transaction(창고이름).objectStore(창고이름).get(이름);
    요청.onsuccess = () => 성공(요청.result);
    요청.onerror = () => 실패(요청.error);
  });
  const 지난작업 = await 꺼내기("지금") || [];
  $("productName").value = await 꺼내기("상품명") || "";
  for (const { 종류, 내용 } of 지난작업) {
    const 블록 = BLOCKS.find(블록 => 블록.종류 === 종류);
    if (블록) 블록넣기(블록, { ...블록.새내용(), ...내용 });
  }
  if (쌓은블록.length) $("status").textContent = `지난번에 하던 내용을 불러왔어요. 지금 ${쌓은블록.length}개예요.`;
}

// 기다리는 중에 창을 닫거나 다른 탭으로 가면 바로 저장해요.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden" && 저장타이머) 저장하기();
});

/* ---------- 두 탭에서 열었을 때 알리기 ---------- */

// 열려 있는 탭마다 같은 이름의 표시(잠금)를 하나씩 들고 있어요. 탭을 닫으면 브라우저가 알아서 거둬요.
// 표시가 두 개 이상이면 다른 탭에서도 열려 있는 거예요.
async function 다른탭보기() {
  const { held } = await navigator.locks.query();
  $("otherTab").hidden = held.filter(표시 => 표시.name === RULES.저장이름).length < 2;
}

if (navigator.locks) {
  const 보기 = () => 다른탭보기().catch(() => {});
  navigator.locks.request(RULES.저장이름, { mode: "shared" }, () => {
    보기();
    return new Promise(() => {}); // 탭을 닫을 때까지 들고 있어요.
  }).catch(() => {});
  setInterval(보기, 2000);
  document.addEventListener("visibilitychange", 보기);
}

/* ---------- 상세페이지 내려받기 ---------- */

function 내려받기() {
  const 알리기 = 글 => { $("downloadNote").textContent = 글; };
  알리기("");
  const 모양들 = 쌓은블록.map(({ 블록, 내용 }) => 블록.모양(내용));
  const 빠지는것 = 쌓은블록.flatMap(({ 블록 }, 자리) => 모양들[자리] ? [] : [`${자리 + 1}. ${블록.이름}`]);

  if (빠지는것.length === 쌓은블록.length) {
    알리기("상세페이지에 넣을 내용이 없어요. 블록의 내용을 먼저 채워 주세요.");
    return;
  }
  const 예시것 = 쌓은블록.flatMap(({ 블록, 내용 }, 자리) => {
    const 칸들 = 모양들[자리] ? 예시남음(블록, 내용) : [];
    return 칸들.length ? [`${자리 + 1}. ${블록.이름} (${칸들.join(", ")})`] : [];
  });
  const 알릴것 = [];
  if (예시것.length) 알릴것.push(`예시 내용이 그대로 남아 있어요.\n${예시것.join("\n")}`);
  if (빠지는것.length) 알릴것.push(`비어 있거나 잘못 적은 블록은 빼고 저장해요.\n${빠지는것.join("\n")}`);
  if (알릴것.length && !confirm([...알릴것, "이대로 받을까요?"].join("\n\n"))) return;

  const 이름 = 파일이름짓기(RULES.파일이름, "html");
  파일로받기(이름, 상세페이지글(모양들.join("\n")), "text/html");
  알리기(`${이름} 파일로 내려받았어요.`);
}

// 이미지까지 한 파일에 들어 있어서, 다른 폴더나 컴퓨터로 옮겨도 그대로 보여요.
function 상세페이지글(본문) {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${글자그대로(RULES.파일이름)}</title>
<style>
body{margin:0}
.page{max-width:${RULES.페이지폭}px;margin:0 auto}
${BLOCK_CSS.trim()}
</style>
</head>
<body>
<main class="page">
${본문}
</main>
</body>
</html>
`;
}

// 상세페이지_새해 정리 세트_2026-12-30_0941.html. 상품명이 없으면 상세페이지_2026-12-30_0941.html
// 파일 이름에 쓸 수 없는 글자와 보이지 않는 글자는 빼요.
function 파일이름짓기(앞이름, 확장자) {
  const 상품명 = $("productName").value.replace(/[\\/:*?"<>|\p{C}]/gu, " ").replace(/\s+/g, " ").trim();
  return `${[앞이름, 상품명, 지금글()].filter(Boolean).join("_")}.${확장자}`;
}

// 2026-12-30_0941
function 지금글() {
  const 지금 = new Date();
  const 두자리 = 수 => String(수).padStart(2, "0");
  return `${지금.getFullYear()}-${두자리(지금.getMonth() + 1)}-${두자리(지금.getDate())}_${두자리(지금.getHours())}${두자리(지금.getMinutes())}`;
}

function 파일로받기(이름, 글, 종류) {
  const 주소 = URL.createObjectURL(new Blob([글], { type: 종류 }));
  만들기("a", { href: 주소, download: 이름 }).click();
  setTimeout(() => URL.revokeObjectURL(주소), 60000);
}

$("download").addEventListener("click", 내려받기);

/* ---------- 작업 파일 ---------- */

function 작업알리기(글, 문제 = false) {
  $("fileNote").textContent = 글;
  $("fileNote").classList.toggle("problem", 문제);
}

function 작업저장() {
  const 이름 = 파일이름짓기(RULES.작업파일이름, "json");
  파일로받기(이름, JSON.stringify({ 앱: RULES.작업파일표시, 상품명: $("productName").value, 블록: 저장할내용() }), "application/json");
  작업알리기(`${이름} 파일로 저장했어요.`);
}

async function 작업열기(파일) {
  let 새상품명, 새내용들;
  try {
    ({ 새상품명, 새내용들 } = 작업읽기(await 파일.text()));
  } catch {
    작업알리기("이 앱에서 저장한 작업 파일만 열 수 있어요.", true);
    return;
  }
  if (쌓은블록.length && !confirm("지금 내용이 지워지고 작업 파일의 내용으로 바뀌어요.\n\n작업 파일을 열까요?")) return;
  비우기();
  $("productName").value = 새상품명;
  for (const { 블록, 내용 } of 새내용들) 블록넣기(블록, 내용);
  $("preview").scrollTop = 0;
  작업알리기(`${파일.name} 파일을 열었어요. 블록이 ${쌓은블록.length}개예요.`);
}

// 작업 파일의 글을 확인하며 읽어요. 맞지 않으면 오류를 내서, 지금 내용은 그대로 남아요.
function 작업읽기(글) {
  const 틀림 = () => { throw new Error("작업 파일이 아님"); };
  const 글만 = 값 => typeof 값 === "string" ? 값 : 틀림();
  const 작업 = JSON.parse(글);
  if (작업?.앱 !== RULES.작업파일표시 || !Array.isArray(작업.블록)) 틀림();
  const 새상품명 = 글만(작업.상품명 ?? ""); // 상품명 칸이 생기기 전에 저장한 파일에는 없어요.
  const 새내용들 = 작업.블록.map(하나 => {
    const 블록 = BLOCKS.find(블록 => 블록.종류 === 하나?.종류) || 틀림();
    const 내용 = Object.fromEntries(블록.입력칸.map(({ 이름, 종류, 칸 }) => {
      const 값 = 하나.내용?.[이름];
      if (종류 !== "표") return [이름, 글만(값)];
      if (!Array.isArray(값)) 틀림();
      return [이름, 값.map(줄 => Object.fromEntries(칸.map(칸이름 => [칸이름, 글만(줄?.[칸이름])])))];
    }));
    return { 블록, 내용 };
  });
  return { 새상품명, 새내용들 };
}

function 비우기() {
  쌓은블록.length = 0;
  지운것 = null;
  $("cards").replaceChildren();
  $("page").replaceChildren();
  비운횟수++;
  $("productName").value = "";
  $("downloadNote").textContent = $("status").textContent = $("addNote").textContent = "";
  번호맞추기();
}

function 새로만들기() {
  if (!confirm("블록을 모두 지우고 새로 시작할까요?\n\n지운 내용은 되돌릴 수 없어요. 남겨 두려면 [작업 파일 저장]을 먼저 해 주세요.")) return;
  비우기();
  작업알리기("새로 시작해요. 블록을 추가해 주세요.");
  $("addButtons").querySelector("button").focus();
}

$("productName").addEventListener("input", 저장예약);
$("saveFile").addEventListener("click", 작업저장);
$("openFile").addEventListener("click", () => $("workFile").click());
$("newWork").addEventListener("click", 새로만들기);
$("workFile").addEventListener("change", () => {
  const 파일 = $("workFile").files[0];
  if (파일) 작업열기(파일);
  $("workFile").value = "";
});

/* ---------- 처음 열 때 ---------- */

$("blockStyle").textContent = BLOCK_CSS;

new ResizeObserver(폭맞추기).observe($("preview"));

// 지난 내용을 다 불러온 뒤에 [추가] 버튼을 보여 줘요. 먼저 누르면 순서가 섞일 수 있어서예요.
불러오기()
  .catch(() => 저장알리기("지난 내용을 불러오지 못했어요. 자동 저장이 안 될 수 있으니 작업 파일로 저장해 주세요.", true))
  .finally(() => {
    for (const 블록 of BLOCKS) {
      const 버튼 = 만들기("button", { type: "button", textContent: 블록.이름 + " 추가" });
      버튼.addEventListener("click", () => 블록추가(블록));
      $("addButtons").append(버튼);
    }
    $("addImages").hidden = $("filePart").hidden = false;
  });

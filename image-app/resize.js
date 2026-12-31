// 사이즈 변경, 압축, 형식 변환: 올린 이미지를 모두 같은 크기, 품질, 저장 형식으로 바꾼다.
// 배경 지우기를 켜면 cutout.js로 배경을 먼저 지운 뒤에 바꾼다.
// 비율 자동 맞춤이 켜져 있으면 한쪽만 적어도 반대쪽이 원본 비율대로 정해진다.
// 한 장씩 차례대로 하고, 실패한 이미지가 있으면 이유를 적고 다음 장으로 넘어간다.
// 원본보다 크게 늘리지 않는다. 원본이 정한 크기보다 작으면 원래 크기로 둔다.
// 바꾸는 일은 lib의 Compressor.js가 한다. 항상 원본 파일에서 새로 만들고, 앞의 결과는 쓰지 않는다.

const 크기칸 = {
  가로: { 칸: 찾기("width"),  최대: RULES.최대가로 },
  세로: { 칸: 찾기("height"), 최대: RULES.최대세로 }
};

// 비율 자동 맞춤에서 기준이 되는 쪽. 마지막에 적은 쪽이다
let 기준 = "가로";

const 자동맞춤인가 = () => 찾기("keepRatio").checked;
const 맞추는방법 = () => document.querySelector("[name=fit]:checked").value;   // contain: 여백 넣기, cover: 잘라서 채우기
const 적어야할쪽 = () => 자동맞춤인가() ? [기준] : ["가로", "세로"];

// 입력한 크기. 쓸 수 없는 값이면 0
function 입력값(쪽) {
  const { 칸, 최대 } = 크기칸[쪽];
  const 값 = Number(칸.value);
  return Number.isInteger(값) && 값 >= 1 && 값 <= 최대 ? 값 : 0;
}

const 범위안내 = 쪽 => `${쪽}는 1부터 ${크기칸[쪽].최대} 사이의 숫자로 적어 주세요.`;

function 크기알리기(글) {
  찾기("sizeMessage").textContent = 글;
}

// 정한 크기로 만들려면 늘려야 하는 작은 이미지는 늘리지 않는다.
// 잘라서 채울 때 한쪽만 작으면, 정한 크기를 넘는 쪽만 자른다. 예: 1600×800을 1000×1000으로 → 1000×800
const 늘리지않기 = (이미지, 가로, 세로) =>
  ({ 가로: Math.min(가로, 이미지.가로), 세로: Math.min(세로, 이미지.세로), 방법: "cover", 작음: true });

// 이 이미지가 바뀔 크기. 입력한 값이 올바를 때만 부른다
function 바뀔크기(이미지) {
  if (자동맞춤인가()) {
    const 배율 = 입력값(기준) / 이미지[기준];
    const 크기 = 쪽 => Math.max(1, Math.round(이미지[쪽] * 배율));
    if (배율 > 1) return 늘리지않기(이미지, 이미지.가로, 이미지.세로);
    // 반올림한 크기와 딱 맞게 채운다. 비율은 그대로다
    return { 가로: 크기("가로"), 세로: 크기("세로"), 방법: "cover", 작음: false };
  }
  const 가로 = 입력값("가로"), 세로 = 입력값("세로"), 방법 = 맞추는방법();
  const 배율들 = [가로 / 이미지.가로, 세로 / 이미지.세로];
  const 배율 = 방법 === "contain" ? Math.min(...배율들) : Math.max(...배율들);
  return 배율 > 1 ? 늘리지않기(이미지, 가로, 세로) : { 가로, 세로, 방법, 작음: false };
}

// 입력이나 목록이 바뀔 때: 자동으로 정해지는 쪽, 고른 버튼, 작은 원본 안내를 맞춘다
function 크기맞추기() {
  const 자동 = 자동맞춤인가();
  const 틀린쪽 = 적어야할쪽().filter(쪽 => !입력값(쪽));

  if (자동) {
    const 반대 = 기준 === "가로" ? "세로" : "가로";
    // 이미지마다 비율이 달라 값이 하나로 정해지지 않으면 비워 두고 "자동"이라고 보여 준다
    const 값들 = 틀린쪽.length ? [] : [...new Set(목록.map(바뀔크기).filter(크기 => !크기.작음).map(크기 => 크기[반대]))];
    크기칸[반대].칸.value = 값들.length === 1 ? 값들[0] : "";
  }
  for (const 쪽 of ["가로", "세로"]) {
    const { 칸 } = 크기칸[쪽];
    칸.placeholder = 자동 && 쪽 !== 기준 ? "자동" : "";
    칸.setAttribute("aria-invalid", String(틀린쪽.includes(쪽) && 칸.value !== ""));
  }
  for (const 버튼 of 찾기("presets").children) {
    버튼.setAttribute("aria-pressed", String(버튼.dataset.가로 === 찾기("width").value));
  }
  찾기("fitBox").hidden = 자동;
  찾기("fitNote").textContent = 맞추는방법() === "contain"
    ? "이미지 전체가 보여요. 남는 곳은 JPG면 흰색, PNG와 WebP면 투명해요."
    : "빈 곳 없이 채우고, 넘치는 부분은 가운데를 기준으로 잘라요.";

  if (틀린쪽.length) {
    const 잘못적은쪽 = 틀린쪽.find(쪽 => 크기칸[쪽].칸.value !== "");
    return 크기알리기(잘못적은쪽 ? 범위안내(잘못적은쪽) : "");
  }
  const 작은수 = 목록.filter(이미지 => 바뀔크기(이미지).작음).length;
  크기알리기(작은수 ? `${목록.length}장 중 ${작은수}장은 원본이 작아서 늘리지 않아요. 정한 크기보다 작게 나와요.` : "");
}

// 고른 저장 형식 (rules.js의 형식 하나). null이면 원본 그대로
let 고른형식 = null;

const 원본형식 = 이미지 => RULES.형식.find(형식 => 형식.종류 === 이미지.파일.type);
// 배경을 지울 때는 투명한 곳을 담을 수 있는 형식으로만 저장한다
const 담을형식 = 형식 => 배경지우나() && !형식.투명
  ? RULES.형식.find(({ 이름 }) => 이름 === RULES.배경지우기.저장형식)
  : 형식;
const 저장할형식 = 이미지 => 담을형식(고른형식 || 원본형식(이미지));

// 저장 형식 버튼과, 투명한 곳이 흰색이 된다는 안내
function 형식맞추기() {
  for (const 버튼 of 찾기("formats").children) {
    버튼.setAttribute("aria-pressed", String(버튼.dataset.형식 === (고른형식 ? 고른형식.이름 : "")));
  }
  찾기("whiteNote").hidden = !목록.some(이미지 => 원본형식(이미지).투명 && !저장할형식(이미지).투명);
  const 고른것들 = 고른형식 ? [고른형식] : 목록.map(원본형식);
  찾기("cutFormatNote").textContent = `JPG는 투명한 배경을 담을 수 없어서 ${RULES.배경지우기.저장형식}로 저장해요.`;
  찾기("cutFormatNote").hidden = !고른것들.some(형식 => 담을형식(형식) !== 형식);
}

// 품질 막대. 저장할 형식이 모두 품질을 조절할 수 없는 형식(PNG)이면 끈다
function 품질맞추기() {
  const 막대 = 찾기("quality");
  찾기("qualityText").textContent = 막대.value + "%";
  막대.setAttribute("aria-valuetext", 막대.value + "%");
  const 저장할것들 = 고른형식 ? [담을형식(고른형식)] : 목록.map(저장할형식);
  막대.disabled = 저장할것들.length > 0 && !저장할것들.some(형식 => 형식.품질조절);
  찾기("qualityBox").classList.toggle("off", 막대.disabled);
  찾기("pngNote").hidden = 저장할것들.every(형식 => 형식.품질조절);
}

// 이 이미지에 지금 고른 크기, 품질, 형식. 결과를 만든 뒤에 바뀌었는지 비교할 때 쓴다
function 지금설정(이미지) {
  if (적어야할쪽().some(쪽 => !입력값(쪽))) return "";
  const { 가로, 세로, 방법 } = 바뀔크기(이미지);
  const 형식 = 저장할형식(이미지);
  return [가로, 세로, 방법, 형식.이름, 형식.품질조절 ? 찾기("quality").value : "", 배경지우나() ? 지우는정도() : ""].join("/");
}

// 목록에 그대로 보여 줄 실패 이유
class 처리실패 extends Error {}
const 못여는이유 = "이미지를 열지 못했어요. 파일이 깨졌거나 옮겨졌을 수 있어요.";
const 너무큰이유 = "이미지가 너무 커서 만들지 못했어요. 크기를 줄여 보세요.";

function 이유글(문제) {
  if (문제 instanceof 처리실패) return 문제.message;
  if (문제.message === "열기 실패") return 못여는이유;
  return "처리하지 못했어요. 크기를 줄이거나 Chrome에서 다시 해 보세요.";
}

// 파일 하나로 새 결과를 만든다. 사이즈, 품질, 형식을 한 번에 바꾼다
function 줄이기(원본, 크기, 품질, 형식) {
  return new Promise((성공, 실패) => new Compressor(원본, {
    width: 크기.가로,
    height: 크기.세로,
    resize: 크기.방법,               // 여백 넣기나 잘라서 채우기도 라이브러리가 한다
    mimeType: 형식.종류,             // JPG면 투명한 곳을 라이브러리가 흰색으로 채운다
    convertSize: Infinity,           // 큰 PNG를 JPG로 바꾸는 기본 동작을 끈다
    strict: false,                   // 결과가 원본보다 무거워도 원본으로 바꿔치기하지 않는다
    checkOrientation: false,         // 휴대폰 사진의 방향은 브라우저가 맞춘다
    quality: 품질 / 100,             // PNG에는 영향이 없다
    beforeDraw(그리는곳) { 그리는곳.imageSmoothingQuality = "high"; },
    success: 성공,
    error: () => 실패(new 처리실패(못여는이유))
  }));
}

// 배경정도: 배경을 지우는 정도. 0이면 지우지 않는다
async function 결과만들기(이미지, 크기, 품질, 형식, 배경정도) {
  const { 파일: 원본, 알림 } = 배경정도 ? await 배경지우기(이미지, 배경정도) : { 파일: 이미지.파일, 알림: "" };
  const 파일 = await 줄이기(원본, 크기, 품질, 형식);
  // 너무 큰 이미지는 라이브러리가 원본을 그대로 돌려줄 수 있다
  if (파일 === 원본) throw new 처리실패(너무큰이유);
  if (파일.type !== 형식.종류) throw new 처리실패(`이 브라우저는 ${형식.이름}로 저장하지 못해요. Chrome에서 해 보세요.`);
  const 주소 = URL.createObjectURL(파일);
  try {
    const 그림 = await 열기(주소);
    if (그림.naturalWidth !== 크기.가로 || 그림.naturalHeight !== 크기.세로) throw new 처리실패(너무큰이유);
    return { 파일, 형식: 형식.이름, 주소, 가로: 크기.가로, 세로: 크기.세로, 작음: 크기.작음, 알림 };
  } catch (문제) {
    URL.revokeObjectURL(주소);
    throw 문제;
  }
}

function 적용하기() {
  const 틀린쪽 = 적어야할쪽().find(쪽 => !입력값(쪽));
  if (틀린쪽) {
    크기알리기(범위안내(틀린쪽));
    크기칸[틀린쪽].칸.focus();
    return;
  }
  if (!목록.length) return 크기알리기("이미지를 먼저 올려 주세요.");

  const 품질 = Number(찾기("quality").value);
  const 배경정도 = 배경지우나() ? 지우는정도() : 0;
  // 적용하는 중에 다른 값을 골라도 섞이지 않게 지금 고른 크기와 형식을 정해 둔다
  const 할일 = 목록.map(이미지 => ({ 이미지, 크기: 바뀔크기(이미지), 형식: 저장할형식(이미지), 설정: 지금설정(이미지) }));
  const 버튼 = 찾기("apply");
  버튼.disabled = true;
  버튼.textContent = "적용하는 중…";
  for (const { 이미지 } of 할일) {
    이미지.상태 = "대기";
    줄맞추기(이미지);
  }
  진행보이기(할일);
  합계맞추기();
  // 이미지를 올리는 중이면 다 올린 뒤에 시작한다
  차례 = 차례.then(async () => {
    for (const 일 of 할일) {
      const { 이미지, 크기, 형식, 설정 } = 일;
      if (!목록.includes(이미지)) continue;
      이미지.상태 = "처리중";
      줄맞추기(이미지);
      await new Promise(다음 => setTimeout(다음));   // 바뀐 상태가 화면에 보이게 한 번 쉰다
      let 새결과 = null;
      try {
        새결과 = { ...await 결과만들기(이미지, 크기, 품질, 형식, 배경정도), 설정 };
        이미지.상태 = 이미지.이유 = "";
      } catch (문제) {
        이미지.상태 = "실패";
        이미지.이유 = 이유글(문제);
      }
      // 실패했으면 앞에서 만든 결과도 지운다. 예전 설정의 결과를 잘못 쓰지 않게 하려고
      if (이미지.결과) URL.revokeObjectURL(이미지.결과.주소);
      이미지.결과 = 새결과;
      일.끝 = true;
      // 만드는 동안 목록에서 뺐으면 결과도 지운다
      if (새결과 && !목록.includes(이미지)) URL.revokeObjectURL(새결과.주소);
      줄맞추기(이미지);
      진행보이기(할일);
    }
    버튼.disabled = false;
    버튼.textContent = "모두 적용하기";
    그리기();
    진행보이기(할일);
    const 이름들 = 알림 => 목록.filter(({ 결과 }) => 결과 && 결과.알림 === 알림).map(({ 파일 }) => 파일.name).join(", ");
    const 말들 = [찾기("sizeMessage").textContent];
    if (이름들("많이지움")) 말들.push(`상품까지 지워졌을 수 있어요: ${이름들("많이지움")}. 지우는 정도를 낮춰 보세요.`);
    if (이름들("단색아님")) 말들.push(`배경이 한 가지 색이 아니라 덜 지워졌을 수 있어요: ${이름들("단색아님")}.`);
    크기알리기(말들.filter(Boolean).join(" "));
  });
}

const 실패글 = 수 => (수 ? ` · 실패 ${수}장` : "");

// 예: 10장 중 3장 완료. 도중에 목록에서 뺀 이미지는 세지 않는다
function 진행보이기(할일) {
  const 셀것 = 할일.filter(({ 이미지 }) => 목록.includes(이미지));
  const 끝난것 = 셀것.filter(({ 끝 }) => 끝);
  const 실패수 = 끝난것.filter(({ 이미지 }) => 이미지.상태 === "실패").length;
  찾기("progress").textContent = 셀것.length
    ? `${셀것.length}장 중 ${끝난것.length - 실패수}장 완료${실패글(실패수)}`
    : "";
  찾기("gauge").firstElementChild.style.width = (셀것.length ? 끝난것.length / 셀것.length * 100 : 0) + "%";
}

// 전체 합계. 성공한 이미지만 더한다. 처리하는 동안에는 숨긴다
function 합계맞추기() {
  const 된것 = 목록.filter(({ 결과 }) => 결과);
  const 실패수 = 목록.filter(({ 상태 }) => 상태 === "실패").length;
  const 더하기 = 크기 => 된것.reduce((합, 이미지) => 합 + 크기(이미지), 0);
  const 보일까 = !찾기("apply").disabled && 된것.length + 실패수 > 0;
  찾기("total").textContent = !보일까 ? "" : `전체 ${된것.length}장 완료`
    + (된것.length ? ` · ${용량변화(더하기(({ 파일 }) => 파일.size), 더하기(({ 결과 }) => 결과.파일.size))}` : "")
    + 실패글(실패수);
}

for (const { 이름, 가로 } of RULES.크기버튼) {
  const 버튼 = document.createElement("button");
  버튼.type = "button";
  버튼.className = "sub";
  버튼.dataset.가로 = 가로;
  const 숫자 = document.createElement("b");
  숫자.textContent = 가로;
  버튼.append(숫자, 글칸(이름, ""));
  버튼.setAttribute("aria-label", `${가로} (${이름})`);
  버튼.addEventListener("click", () => {
    찾기("width").value = 가로;
    기준 = "가로";
    크기맞추기();
  });
  찾기("presets").append(버튼);
}
찾기("width").value = RULES.크기버튼[0].가로;
for (const 쪽 of ["가로", "세로"]) {
  const { 칸, 최대 } = 크기칸[쪽];
  칸.max = 최대;
  칸.addEventListener("input", () => {
    기준 = 쪽;
    크기맞추기();
  });
}
찾기("keepRatio").addEventListener("change", 크기맞추기);
찾기("fitBox").addEventListener("change", 크기맞추기);
찾기("sizeForm").addEventListener("submit", 일 => {
  일.preventDefault();
  if (!찾기("apply").disabled) 적용하기();
});

for (const 형식 of [null, ...RULES.형식]) {
  const 버튼 = document.createElement("button");
  버튼.type = "button";
  버튼.className = "sub";
  버튼.dataset.형식 = 형식 ? 형식.이름 : "";
  버튼.textContent = 형식 ? 형식.이름 : "원본 그대로";
  버튼.addEventListener("click", () => {
    고른형식 = 형식;
    형식맞추기();
    품질맞추기();
  });
  찾기("formats").append(버튼);
}

찾기("quality").min = RULES.품질.최소;
찾기("quality").max = RULES.품질.최대;
찾기("quality").step = RULES.품질.간격;
찾기("quality").value = RULES.품질.처음;
찾기("qualityMin").textContent = RULES.품질.최소 + "%";
찾기("qualityMax").textContent = RULES.품질.최대 + "%";
찾기("quality").addEventListener("input", 품질맞추기);
찾기("cut").addEventListener("change", () => { 형식맞추기(); 품질맞추기(); });

// 이미지를 올리거나 빼서 장수가 달라지면 앞의 진행 글은 맞지 않으므로 지운다
let 앞장수 = 0;
document.addEventListener("목록바뀜", () => {
  크기맞추기();
  형식맞추기();
  품질맞추기();
  합계맞추기();
  if (목록.length !== 앞장수 && !찾기("apply").disabled) 찾기("progress").textContent = "";
  앞장수 = 목록.length;
});
크기맞추기();
형식맞추기();
품질맞추기();
그리기();   // 처음에는 빈 미리보기를 보여 준다

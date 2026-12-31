// 다운로드: 만들어진 결과를 내 PC에 저장한다. 결과가 없으면 버튼을 끈다.
// 한 장씩 받거나, 성공한 결과만 ZIP 하나로 묶어서 받는다. 묶는 일은 lib의 JSZip이 한다.
// 고른 값을 바꾸고 [모두 적용하기]를 누르지 않았으면 알려 준다.

// 예: 상품_머그컵.png → 상품_머그컵_1000x1000.jpg
function 저장이름({ 파일, 결과 }) {
  const 이름 = 파일.name.replace(/\.[^.]+$/, "");
  const { 확장자 } = RULES.형식.find(형식 => 형식.이름 === 결과.형식);
  return `${이름}_${결과.가로}x${결과.세로}.${확장자}`;
}

function 파일저장(파일, 이름) {
  // 저장하는 동안 목록에서 빼도 끊기지 않게 주소를 따로 만든다
  const 주소 = URL.createObjectURL(파일);
  const 링크 = document.createElement("a");
  링크.href = 주소;
  링크.download = 이름;
  document.body.append(링크);
  링크.click();
  링크.remove();
  setTimeout(() => URL.revokeObjectURL(주소), 60000);
}

function 다운로드(이미지) {
  if (이미지.결과) 파일저장(이미지.결과.파일, 저장이름(이미지));
}

let 모두저장중 = false;

async function 모두다운로드() {
  모두저장중 = true;
  다운로드맞추기();
  for (const 이미지 of 목록.filter(이미지 => 이미지.결과)) {
    다운로드(이미지);
    await new Promise(다음 => setTimeout(다음, RULES.다운로드간격));
  }
  모두저장중 = false;
  다운로드맞추기();
}

// 이름이 같은 파일이 있으면 모두 번호를 붙인다. 예: 머그컵_1000x1000_01.jpg, 머그컵_1000x1000_02.jpg
function 겹치지않는이름들(이미지들) {
  const 이름들 = 이미지들.map(이미지 => 저장이름(이미지).normalize("NFC"));
  // 윈도우와 맥은 대문자와 소문자만 다른 이름도 같은 파일로 본다
  const 비교할이름들 = 이름들.map(이름 => 이름.toLowerCase());
  const 센수 = new Map();
  return 이름들.map((이름, 자리) => {
    const 비교 = 비교할이름들[자리];
    if (비교할이름들.filter(다른 => 다른 === 비교).length === 1) return 이름;
    센수.set(비교, (센수.get(비교) || 0) + 1);
    return 이름.replace(/(\.[^.]+)$/, `_${String(센수.get(비교)).padStart(2, "0")}$1`);
  });
}

// 예: 이미지가공_2026-12-31_9장.zip. 날짜는 마지막으로 처리한 날이다
function ZIP파일이름(이미지들) {
  const 날 = new Date(Math.max(...이미지들.map(({ 결과 }) => 결과.파일.lastModified || Date.now())));
  const 두자리 = 수 => String(수).padStart(2, "0");
  return `${RULES.ZIP이름}_${날.getFullYear()}-${두자리(날.getMonth() + 1)}-${두자리(날.getDate())}_${이미지들.length}장.zip`;
}

// 예: 10장 중 9장 담았어요. 실패는 1장이에요.
function 담은글(전체수, 담은수, 실패수) {
  if (담은수 === 전체수) return `${전체수}장 모두 담았어요.`;
  const 안한수 = 전체수 - 담은수 - 실패수;
  return `${전체수}장 중 ${담은수}장 담았어요.`
    + (실패수 ? ` 실패는 ${실패수}장이에요.` : "")
    + (안한수 ? ` 아직 처리하지 않은 이미지는 ${안한수}장이에요.` : "");
}

let 묶는중 = false;
let 안내할때장수 = 0;

function ZIP알리기(글) {
  찾기("zipNote").textContent = 글;
  안내할때장수 = 목록.length;
}

async function ZIP으로받기() {
  // 묶는 중에 목록이 바뀌어도 섞이지 않게 지금 있는 결과를 정해 둔다
  const 담을것 = 목록.filter(이미지 => 이미지.결과);
  if (!담을것.length) return;
  const 글 = 담은글(목록.length, 담을것.length, 목록.filter(({ 상태 }) => 상태 === "실패").length);
  const 이름 = ZIP파일이름(담을것);
  const 버튼 = 찾기("saveZip");
  const 버튼글 = 버튼.textContent;
  묶는중 = true;
  ZIP알리기("");
  다운로드맞추기();
  버튼.textContent = "묶는 중…";
  try {
    const 묶음 = new JSZip();
    const 이름들 = 겹치지않는이름들(담을것);
    담을것.forEach(({ 결과 }, 자리) => {
      // JSZip은 시간을 세계 표준시로 적는다. 압축을 풀었을 때 우리 시간으로 보이게 맞춘다
      const 만든때 = new Date(결과.파일.lastModified || Date.now());
      const date = new Date(만든때.getTime() - 만든때.getTimezoneOffset() * 60000);
      묶음.file(이름들[자리], 결과.파일, { date });
    });
    // JPG, PNG, WebP는 이미 압축되어 있어서 다시 압축하지 않고 묶기만 한다
    const 파일 = await 묶음.generateAsync({ type: "blob", compression: "STORE" }, ({ percent }) => {
      버튼.textContent = `묶는 중… ${Math.floor(percent)}%`;
    });
    파일저장(파일, 이름);
    ZIP알리기(글);
  } catch {
    ZIP알리기("ZIP을 만들지 못했어요. 이미지 수를 줄여서 다시 하거나 [모두 다운로드]로 받아 주세요.");
  }
  묶는중 = false;
  버튼.textContent = 버튼글;
  다운로드맞추기();
}

function 알릴말() {
  if (!목록.length || 찾기("apply").disabled) return "";
  const 결과있음 = 목록.filter(이미지 => 이미지.결과);
  // 실패한 이미지는 목록에 이유가 나온다
  const 없는수 = 목록.filter(이미지 => !이미지.결과 && 이미지.상태 !== "실패").length;
  if (!결과있음.length && 없는수) return "[모두 적용하기]를 누르면 결과를 다운로드할 수 있어요.";
  if (결과있음.some(이미지 => 이미지.결과.설정 !== 지금설정(이미지))) {
    return "바꾼 내용이 아직 적용되지 않았어요. [모두 적용하기]를 눌러 주세요.";
  }
  return 없는수 ? `${없는수}장은 아직 결과가 없어요. [모두 적용하기]를 눌러 주세요.` : "";
}

// 버튼을 켜고 끄고, 알림을 맞춘다
function 다운로드맞추기() {
  const 적용중 = 찾기("apply").disabled;
  찾기("list").querySelectorAll(".save").forEach((버튼, 자리) => {
    버튼.disabled = 적용중 || !목록[자리].결과;
  });
  찾기("saveAll").disabled = 적용중 || 모두저장중 || 묶는중 || !목록.some(이미지 => 이미지.결과);
  찾기("saveZip").disabled = 찾기("saveAll").disabled;
  // 다시 처리하거나 장수가 달라지면 앞의 ZIP 안내는 맞지 않으므로 지운다
  if (적용중 || 목록.length !== 안내할때장수) 찾기("zipNote").textContent = "";
  const 말 = 알릴말();
  if (찾기("pending").textContent !== 말) 찾기("pending").textContent = 말;
}

찾기("saveAll").addEventListener("click", 모두다운로드);
찾기("saveZip").addEventListener("click", ZIP으로받기);
document.addEventListener("목록바뀜", 다운로드맞추기);
// 크기, 품질, 형식 칸에서 무엇이든 바뀌면 다시 확인한다
const 설정칸 = 찾기("sizeForm").closest("section");
for (const 일이름 of ["input", "change", "click", "submit"]) 설정칸.addEventListener(일이름, 다운로드맞추기);
다운로드맞추기();

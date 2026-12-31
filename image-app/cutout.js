// 배경 지우기: 흰색이나 단색 배경을 투명하게 만든다. 새 라이브러리 없이 브라우저 기능만 쓴다.
// 가장자리에서 가장 많은 색을 배경색으로 보고, 가장자리와 이어진 비슷한 색만 지운다.
// 그래서 상품 안쪽에 따로 있는 흰색은 남는다. 원본 파일은 그대로 둔다.

const 배경지우나 = () => 찾기("cut").checked;
const 지우는정도 = () => Number(찾기("cutLevel").value);

// 가장자리에서 가장 많은 색. 몫은 그 색과 비슷한 가장자리의 비율(0~1)이다
function 배경색찾기(점들, 가로, 세로, 정도) {
  const 가장자리 = [];
  for (let x = 0; x < 가로; x++) 가장자리.push(x, (세로 - 1) * 가로 + x);
  for (let y = 1; y < 세로 - 1; y++) 가장자리.push(y * 가로, y * 가로 + 가로 - 1);
  const 불투명 = 가장자리.filter(점 => 점들[점 * 4 + 3] >= 128);
  // 이미 배경이 투명한 이미지는 지울 것이 없다
  if (불투명.length < 가장자리.length / 2) return null;

  // 비슷한 색끼리 묶어서 가장 큰 묶음의 평균을 쓴다
  const 묶음들 = new Map();
  for (const 점 of 불투명) {
    const 색 = [점들[점 * 4], 점들[점 * 4 + 1], 점들[점 * 4 + 2]];
    const 이름 = 색.map(값 => 값 >> 4).join();
    const 묶음 = 묶음들.get(이름) || { 수: 0, 합: [0, 0, 0] };
    묶음.수++;
    색.forEach((값, 칸) => { 묶음.합[칸] += 값; });
    묶음들.set(이름, 묶음);
  }
  const 큰묶음 = [...묶음들.values()].reduce((가, 나) => (나.수 > 가.수 ? 나 : 가));
  const 색 = 큰묶음.합.map(값 => 값 / 큰묶음.수);
  const 비슷한수 = 불투명.filter(점 => 색차이(점들, 점, 색) <= 정도).length;
  return { 색, 몫: 비슷한수 / 불투명.length };
}

// 두 색의 차이 (0~255). 빨강, 초록, 파랑 중 가장 많이 다른 값
function 색차이(점들, 점, 색) {
  const 자리 = 점 * 4;
  return Math.max(Math.abs(점들[자리] - 색[0]), Math.abs(점들[자리 + 1] - 색[1]), Math.abs(점들[자리 + 2] - 색[2]));
}

// 배경을 지운 PNG와, 잘 안 됐을 수 있을 때의 알림을 돌려준다
async function 배경지우기(이미지, 정도) {
  const 그림 = await 열기(이미지.주소);
  const { 가로, 세로 } = 이미지;
  const 판 = document.createElement("canvas");
  판.width = 가로;
  판.height = 세로;
  const 붓 = 판.getContext("2d", { willReadFrequently: true });
  붓.drawImage(그림, 0, 0, 가로, 세로);
  const 화소 = 붓.getImageData(0, 0, 가로, 세로);
  const 점들 = 화소.data;
  const 배경 = 배경색찾기(점들, 가로, 세로, 정도);
  if (!배경) return { 파일: 이미지.파일, 알림: "" };

  // 가장자리에서 시작해 이어진 배경을 따라간다
  const 전체 = 가로 * 세로;
  const 지움 = new Uint8Array(전체);
  const 할곳 = new Int32Array(전체);
  let 수 = 0;
  const 살피기 = 점 => {
    if (지움[점] || (점들[점 * 4 + 3] >= 128 && 색차이(점들, 점, 배경.색) > 정도)) return;
    지움[점] = 1;
    할곳[수++] = 점;
  };
  const 이웃마다 = (점, 하기) => {
    const x = 점 % 가로;
    if (x > 0) 하기(점 - 1);
    if (x < 가로 - 1) 하기(점 + 1);
    if (점 >= 가로) 하기(점 - 가로);
    if (점 < 전체 - 가로) 하기(점 + 가로);
  };
  for (let x = 0; x < 가로; x++) { 살피기(x); 살피기(전체 - 가로 + x); }
  for (let y = 0; y < 세로; y++) { 살피기(y * 가로); 살피기(y * 가로 + 가로 - 1); }
  for (let 순서 = 0; 순서 < 수; 순서++) 이웃마다(할곳[순서], 살피기);

  경계다듬기(점들, 가로, 세로, 지움, 할곳.subarray(0, 수), 배경.색, 이웃마다);
  for (let 순서 = 0; 순서 < 수; 순서++) 점들[할곳[순서] * 4 + 3] = 0;
  붓.putImageData(화소, 0, 0);

  const 덩어리 = await new Promise(다음 => 판.toBlob(다음, "image/png"));
  if (!덩어리) throw new Error("배경을 지운 이미지를 만들지 못함");
  let 알림 = "";
  if (수 / 전체 > RULES.배경지우기.너무많이) 알림 = "많이지움";
  else if (배경.몫 < RULES.배경지우기.단색기준) 알림 = "단색아님";
  return { 파일: 덩어리, 알림 };
}

// 상품 경계의 두 점 너비에는 배경색이 섞여 있다. 섞인 만큼 투명하게 하고 배경색을 빼서 흰 테두리를 없앤다
function 경계다듬기(점들, 가로, 세로, 지움, 지운곳, 배경색, 이웃마다) {
  const 경계 = new Set();
  for (const 점 of 지운곳) 이웃마다(점, 옆 => { if (!지움[옆]) 경계.add(옆); });
  for (const 점 of [...경계]) 이웃마다(점, 옆 => { if (!지움[옆]) 경계.add(옆); });

  const 새값 = [];
  for (const 점 of 경계) {
    // 가까운 곳에서 배경과 가장 다른 색을 상품 색으로 본다
    const x = 점 % 가로, y = (점 - x) / 가로;
    let 상품점 = 점, 큰차이 = 0;
    for (let 옆y = Math.max(0, y - 2); 옆y <= Math.min(세로 - 1, y + 2); 옆y++) {
      for (let 옆x = Math.max(0, x - 2); 옆x <= Math.min(가로 - 1, x + 2); 옆x++) {
        const 옆 = 옆y * 가로 + 옆x;
        const 차이 = 지움[옆] ? 0 : 색차이(점들, 옆, 배경색);
        if (차이 > 큰차이) { 큰차이 = 차이; 상품점 = 옆; }
      }
    }
    let 위 = 0, 아래 = 0;
    for (let 칸 = 0; 칸 < 3; 칸++) {
      const 상품차이 = 점들[상품점 * 4 + 칸] - 배경색[칸];
      위 += (점들[점 * 4 + 칸] - 배경색[칸]) * 상품차이;
      아래 += 상품차이 * 상품차이;
    }
    const 진하기 = 아래 ? Math.min(1, Math.max(0, 위 / 아래)) : 1;
    if (진하기 < 0.95) 새값.push([점, 상품점, 진하기]);
  }
  // 모두 계산한 뒤에 바꾼다. 앞에서 바꾼 값이 뒤의 계산에 섞이지 않게 한다
  const 상품색들 = 새값.map(([, 상품점]) => [점들[상품점 * 4], 점들[상품점 * 4 + 1], 점들[상품점 * 4 + 2]]);
  새값.forEach(([점, , 진하기], 순서) => {
    상품색들[순서].forEach((값, 칸) => { 점들[점 * 4 + 칸] = 값; });
    점들[점 * 4 + 3] *= 진하기;
  });
}

// 체크했을 때만 막대를 보여 준다
function 배경칸맞추기() {
  찾기("cutBox").hidden = !배경지우나();
  찾기("cutText").textContent = 지우는정도();
}

찾기("cutLevel").min = RULES.배경지우기.최소;
찾기("cutLevel").max = RULES.배경지우기.최대;
찾기("cutLevel").step = RULES.배경지우기.간격;
찾기("cutLevel").value = RULES.배경지우기.처음;
찾기("cut").addEventListener("change", 배경칸맞추기);
찾기("cutLevel").addEventListener("input", 배경칸맞추기);
배경칸맞추기();

// JAJU 미니앱 공통 디자인: 배경, 앱 이동 독, 움직임
// 앱의 기능과 규칙 값은 건드리지 않는다. 앱 6개의 design 폴더에 같은 파일이 들어 있다.
(() => {
  // 독에 보일 앱. 폴더 이름을 바꾸면 여기도 고친다
  const 앱들 = [
    ["copy", "문구검사기", "문구검사기"],
    ["banner", "광고배너미리보기", "광고배너미리보기"],
    ["page", "상품 상세페이지 만들기", "상품 상세페이지 만들기"],
    ["review", "리뷰분석기", "리뷰분석기"],
    ["news", "뉴스레터 제작", "뉴스레터 제작"],
    ["image", "이미지제작", "image-app"]
  ];
  const 지금 = document.body.dataset.app;
  const 차분하게 = matchMedia("(prefers-reduced-motion:reduce)").matches;

  // 배경: 종이 위로 창빛과 잎 그림자가 비친다
  const 벽 = document.createElement("div");
  벽.id = "wall";
  벽.setAttribute("aria-hidden", "true");
  벽.innerHTML = `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice"><defs><filter id="wallB1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="26"/></filter><filter id="wallB2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="15"/></filter></defs>
    <g filter="url(#wallB1)" fill="#FFFDF6" opacity=".95"><path d="M620-60 910-60 470 470 150 470z"/><path d="M970-60 1260-60 850 470 530 470z"/><path d="M120 520 440 520 0 1060-330 1060z"/><path d="M500 520 820 520 390 1060 50 1060z"/></g>
    <g filter="url(#wallB2)" fill="#5F7552" opacity=".25"><path d="M1640 90C1440 110 1290 210 1210 370 1390 370 1560 270 1640 90z"/><path d="M1650 330C1470 320 1320 390 1220 530 1400 560 1570 480 1650 330z"/><path d="M1660 580C1500 540 1350 580 1240 690 1400 750 1570 710 1660 580z"/><path d="M1480-60C1360 10 1290 120 1280 250 1410 190 1490 80 1480-60z"/><path d="M1650 830C1510 760 1380 770 1270 840 1400 930 1550 930 1650 830z"/></g>
    <g filter="url(#wallB1)" fill="#B58758" opacity=".2"><path d="M-80 640C120 560 330 640 420 830S260 1100-80 1090z"/><path d="M640 900C860 800 1130 860 1260 1080H560z"/></g></svg>`;
  document.body.append(벽);

  // 독. 앱마다 탭을 하나씩 쓴다. 이미 열린 앱은 새로 읽지 않고 그 탭으로 가서, 하던 작업이 지워지지 않는다
  window.name = "jaju-" + 지금;
  const 독 = document.createElement("nav");
  독.id = "dock";
  독.className = "glass";
  독.setAttribute("aria-label", "앱 이동");
  for (const [표시, 이름, 폴더] of 앱들) {
    const 길 = document.createElement("a");
    길.href = `../${encodeURIComponent(폴더)}/index.html`;
    길.target = "jaju-" + 표시;
    길.setAttribute("aria-label", 이름);
    길.innerHTML = `<img src="design/icons/${표시}.png" alt="" draggable="false"><span>${이름}</span>`;
    if (표시 === 지금) 길.setAttribute("aria-current", "page");
    길.addEventListener("click", (일) => {
      if (표시 === 지금) { 일.preventDefault(); scrollTo({ top: 0, behavior: 차분하게 ? "auto" : "smooth" }); return; }
      if (일.metaKey || 일.ctrlKey || 일.shiftKey) return;
      const 창 = window.open("", 길.target);
      if (!창) return;                       // 막히면 보통 링크처럼 연다
      일.preventDefault();
      let 빈창 = false;
      try { 빈창 = 창.location.href === "about:blank"; } catch { /* 이미 열려 있는 앱 */ }
      if (빈창) 창.location.href = 길.href;
      창.focus();
    });
    독.append(길);
  }
  document.body.append(독);

  if (!차분하게 && matchMedia("(hover:hover)").matches) {
    const 길들 = [...독.children];
    독.addEventListener("pointermove", (일) => 길들.forEach((길) => {
      const 칸 = 길.getBoundingClientRect(), 거리 = Math.abs(일.clientX - (칸.left + 칸.width / 2));
      길.style.setProperty("--s", 1 + 0.4 * Math.max(0, 1 - 거리 / 120) ** 1.5);
    }));
    독.addEventListener("pointerleave", () => 길들.forEach((길) => 길.style.setProperty("--s", 1)));
  }

  // 위젯이 차례로 떠오른다
  const 유리들 = [...document.querySelectorAll(".glass")];
  유리들.forEach((칸, 순서) => 칸.style.setProperty("--n", Math.min(순서, 8)));

  // 유리 위의 빛이 손끝을 따라온다
  let 빛예약 = 0, 손끝;
  addEventListener("pointermove", (일) => {
    손끝 = 일;
    빛예약 ||= requestAnimationFrame(() => {
      빛예약 = 0;
      const 자리들 = 유리들.map((칸) => 칸.getBoundingClientRect());
      유리들.forEach((칸, 순서) => {
        if (!자리들[순서].width) return;
        칸.style.setProperty("--mx", 손끝.clientX - 자리들[순서].left + "px");
        칸.style.setProperty("--my", 손끝.clientY - 자리들[순서].top + "px");
      });
    });
  }, { passive: true });

  // 나눠 고르기의 손잡이와 막대의 채운 길이를 지금 상태에 맞춘다
  const 묶음들 = "#views,#presets,#formats,.views,.channels,#sizes";
  const 본 = new WeakSet();
  const 크기보기 = new ResizeObserver(() => 맞추기());
  function 값넣기(칸, 이름, 값) { if (칸.style.getPropertyValue(이름) !== 값) 칸.style.setProperty(이름, 값); }
  function 맞추기() {
    for (const 묶음 of document.querySelectorAll(묶음들)) {
      const 고른것 = 묶음.querySelector(":scope>[aria-pressed=true],:scope>:has(input:checked)");
      const 처음 = !본.has(묶음);
      if (처음) { 본.add(묶음); 크기보기.observe(묶음); }
      if (!고른것 || !고른것.offsetWidth) { 값넣기(묶음, "--to", "0"); continue; }
      const 숨었었나 = 처음 || 묶음.style.getPropertyValue("--to") !== "1";
      if (숨었었나) 묶음.classList.add("still");
      값넣기(묶음, "--tw", 고른것.offsetWidth + "px");
      값넣기(묶음, "--th", 고른것.offsetHeight + "px");
      값넣기(묶음, "--tx", 고른것.offsetLeft + "px");
      값넣기(묶음, "--ty", 고른것.offsetTop + "px");
      값넣기(묶음, "--to", "1");
      if (숨었었나) { 묶음.offsetWidth; 묶음.classList.remove("still"); }
    }
    for (const 막대 of document.querySelectorAll("main input[type=range]")) {
      const 끝 = Number(막대.max || 100), 시작 = Number(막대.min || 0);
      값넣기(막대, "--v", (막대.value - 시작) / (끝 - 시작) * 100 + "%");
    }
  }
  let 예약 = 0;
  const 곧맞추기 = () => { 예약 ||= requestAnimationFrame(() => { 예약 = 0; 맞추기(); }); };

  // 숫자가 차오른다. 끝나면 앱이 적은 글자 그대로 돌려놓는다
  const 센것 = new WeakSet();
  function 세기() {
    if (지금 !== "review" || 차분하게) return;
    for (const 칸 of document.querySelectorAll("#numbers dd")) {
      if (센것.has(칸)) continue;
      센것.add(칸);
      const 글 = 칸.textContent, 맞음 = 글.match(/^(\d+)(\.\d+)?(\D{0,4})$/);
      if (!맞음 || 칸.childElementCount) continue;
      const 끝값 = Number(맞음[1] + (맞음[2] || "")), 자리 = (맞음[2] || "").length - 1, 시작 = performance.now();
      requestAnimationFrame(function 다음(때) {
        const 만큼 = Math.min(1, Math.max(0, (때 - 시작) / 1000));
        칸.textContent = 만큼 < 1 ? (끝값 * (1 - (1 - 만큼) ** 4)).toFixed(Math.max(0, 자리)) + 맞음[3] : 글;
        if (만큼 < 1) requestAnimationFrame(다음);
      });
    }
  }

  const 시작하기 = () => {
    맞추기();
    new MutationObserver(() => { 곧맞추기(); 세기(); }).observe(document.querySelector("main"), {
      subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed", "hidden", "open", "disabled"]
    });
    for (const 때 of ["input", "change"]) document.addEventListener(때, 곧맞추기);
    document.fonts?.ready.then(곧맞추기);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", 시작하기); else 시작하기();
})();

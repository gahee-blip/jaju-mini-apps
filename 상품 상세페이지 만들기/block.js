// 상품 상세페이지 만들기: 블록 종류와 모양 [가상] 연습용
// 블록을 더하거나 모양을 바꿀 때는 이 파일을 고치세요.
// 규칙 값(가격 이름의 처음 값 등)은 rules.js에 있어요. index.html에서 rules.js를 먼저 불러야 해요.

// 넣은 글을 글자 그대로 보여 주기 (글에 섞인 코드는 실행되지 않아요)
function 글자그대로(글) {
  return String(글 ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
}

// 앞뒤 빈칸을 뺀 글
function 다듬기(글) {
  return String(글 ?? "").trim();
}

// "29900", "29,900" → "29,900원". 1 이상의 숫자가 아니면 ""
function 금액글(금액) {
  const 글 = 다듬기(금액);
  if (!/^(\d+|\d{1,3}(,\d{3})+)$/.test(글)) return "";
  const 수 = BigInt(글.replace(/,/g, ""));
  return 수 > 0n ? 수.toLocaleString("ko-KR") + "원" : "";
}

// http:// 또는 https://로 시작하는 주소만 돌려줘요. 아니면 ""
function 맞는주소(주소) {
  const 글 = 다듬기(주소);
  if (!/^https?:\/\//i.test(글)) return "";
  try { return new URL(글).href; } catch { return ""; }
}

// 블록 종류
// 입력칸의 종류: "이미지", "한줄", "여러줄", "금액", "주소", "표"
// 새내용: 블록을 추가했을 때의 처음 내용
// 모양: 상세페이지에 보일 HTML. 비어 있거나 잘못된 내용이면 ""을 돌려줘서 보이지 않아요.
const BLOCKS = [
  {
    종류: "image",
    이름: "상품 이미지",
    입력칸: [
      { 이름: "이미지", 종류: "이미지" },
      { 이름: "이미지 설명", 종류: "한줄" }
    ],
    새내용: () => ({ "이미지": "", "이미지 설명": "" }),
    모양(내용) {
      const 이미지 = 다듬기(내용["이미지"]);
      if (!이미지.startsWith("data:image/")) return "";
      return `<div class="b-image"><img src="${글자그대로(이미지)}" alt="${글자그대로(다듬기(내용["이미지 설명"]))}"></div>`;
    }
  },
  {
    종류: "price",
    이름: "가격",
    입력칸: [
      { 이름: "가격 이름", 종류: "한줄" },
      { 이름: "금액", 종류: "금액" }
    ],
    새내용: () => ({ "가격 이름": RULES.가격이름, "금액": "" }),
    모양(내용) {
      const 금액 = 금액글(내용["금액"]);
      if (!금액) return "";
      const 이름 = 다듬기(내용["가격 이름"]);
      return `<div class="b-price">${이름 && `<p>${글자그대로(이름)}</p>`}<strong>${금액}</strong></div>`;
    }
  },
  {
    종류: "table",
    이름: "상품 정보 표",
    입력칸: [
      { 이름: "제목", 종류: "한줄" },
      { 이름: "줄", 종류: "표", 칸: ["항목", "내용"] }
    ],
    새내용: () => ({ "제목": "", "줄": [{ "항목": "", "내용": "" }] }),
    모양(내용) {
      const 줄 = (내용["줄"] || []).filter(한줄 => 다듬기(한줄["항목"]) || 다듬기(한줄["내용"]));
      if (!줄.length) return "";
      const 제목 = 다듬기(내용["제목"]);
      return `<div class="b-table">${제목 && `<h2>${글자그대로(제목)}</h2>`}<table><tbody>${
        줄.map(한줄 => `<tr><th scope="row">${글자그대로(다듬기(한줄["항목"]))}</th><td>${글자그대로(다듬기(한줄["내용"]))}</td></tr>`).join("")
      }</tbody></table></div>`;
    }
  },
  {
    종류: "feature",
    이름: "특징",
    입력칸: [
      { 이름: "제목", 종류: "한줄" },
      { 이름: "설명", 종류: "여러줄" }
    ],
    새내용: () => ({ "제목": "", "설명": "" }),
    모양(내용) {
      const 제목 = 다듬기(내용["제목"]);
      const 설명 = 다듬기(내용["설명"]);
      if (!제목 && !설명) return "";
      return `<div class="b-feature">${제목 && `<h2>${글자그대로(제목)}</h2>`}${설명 && `<p>${글자그대로(설명)}</p>`}</div>`;
    }
  },
  {
    종류: "link",
    이름: "구매 링크",
    입력칸: [
      { 이름: "버튼 글자", 종류: "한줄" },
      { 이름: "주소", 종류: "주소" }
    ],
    새내용: () => ({ "버튼 글자": "", "주소": "" }),
    모양(내용) {
      const 글자 = 다듬기(내용["버튼 글자"]);
      const 주소 = 맞는주소(내용["주소"]);
      if (!글자 || !주소) return "";
      return `<div class="b-link"><a href="${글자그대로(주소)}" target="_blank" rel="noopener noreferrer">${글자그대로(글자)}</a></div>`;
    }
  }
];

// 블록의 색과 크기. 미리보기와 내려받는 HTML이 똑같이 써요.
// 블록들을 class="page"인 칸 안에 넣으면, 그 칸의 폭에 맞춰 크기가 바뀌어요. (cqw = 칸 폭의 1%)
const BLOCK_CSS = `
.page{container-type:inline-size;background:#fff;color:#23211E;font-family:"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;line-height:1.7;word-break:keep-all;overflow-wrap:anywhere}
.page *{box-sizing:border-box}
.page h2,.page p{margin:0}
.page h2{color:#23211E;font-size:clamp(19.8px,3.6cqw,30.6px);line-height:1.4;letter-spacing:-.02em}
.b-image img{display:block;width:100%;height:auto}
.b-price,.b-table,.b-feature,.b-link{padding:clamp(28px,6cqw,52px) clamp(20px,7cqw,60px)}
.b-price{text-align:center}
.b-price p{color:#6E6A64;font-size:clamp(14.4px,2.16cqw,18px)}
.b-price strong{display:block;color:#23211E;font-size:clamp(30.6px,5.85cqw,50.4px);line-height:1.3;letter-spacing:-.02em}
.b-table h2{margin-bottom:16px}
.b-table table{width:100%;border-collapse:collapse;table-layout:fixed;border-top:1px solid #23211E;font-size:clamp(14.4px,1.98cqw,17.1px)}
.b-table th,.b-table td{padding:14px clamp(12px,2.4cqw,20px);border-bottom:1px solid #E7E5E1;text-align:left;vertical-align:top}
.b-table th{width:32%;background:#F5F5F3;color:#23211E;font-weight:600}
.b-feature{text-align:center}
.b-feature h2+p{margin-top:14px}
.b-feature p{font-size:clamp(15.3px,2.16cqw,18.9px);white-space:pre-line}
.b-link{text-align:center}
.b-link a{display:inline-block;width:100%;max-width:420px;padding:17px 24px;border-radius:8px;background:#23211E;color:#fff;font-size:clamp(16.2px,2.34cqw,18.9px);font-weight:700;text-decoration:none}
.b-link a:hover{background:#403C37}
.b-link a:focus-visible{outline:3px solid #2B5DA8;outline-offset:3px}
`;

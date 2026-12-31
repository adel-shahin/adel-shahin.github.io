/* صفحة الامتحان — صقر اللغة العربية — الأستاذ عادل شاهين
   كل الإعدادات والأسئلة في data/exams.json. مفيش أي سؤال أو إجابة في الكود. */

const appEl = () => document.getElementById("app");
const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const LETTERS = ["أ", "ب", "ج", "د", "هـ", "و", "ز"];
const UNLOCK_KEY = "exam-unlocked-v1";

const S = { cfg: {}, exams: [], exam: null, answers: {}, order: [], idx: 0, tries: 0 };

/* ---------- أدوات ---------- */
function normCode(v) {
  return String(v == null ? "" : v)
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06f0-\u06f9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\s+/g, "")
    .toLowerCase();
}

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const hasCode = () => Boolean(S.cfg.passcode || S.cfg.passcodeSha256);

async function codeOk(v) {
  if (S.cfg.passcodeSha256) return (await sha256(v)) === String(S.cfg.passcodeSha256).trim().toLowerCase();
  return normCode(S.cfg.passcode) === v;
}

function examList() {
  return (S.exams || []).filter((x) => x && x.active !== false && Array.isArray(x.questions) && x.questions.length);
}

/* ---------- التحميل ---------- */
async function init() {
  let data;
  try {
    const res = await fetch("data/exams.json", { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    data = await res.json();
  } catch (e) {
    appEl().innerHTML = `<div class="exam-wrap"><div class="empty"><strong>مش قادر أحمّل الامتحان</strong>
      جرّب تحديث الصفحة. لو المشكلة فضلت، كلّم الأستاذ عادل على <b dir="ltr">01286736714</b>.</div></div>`;
    return;
  }
  S.cfg = data.settings || {};
  S.exams = examList();
  if (!S.exams.length) {
    appEl().innerHTML = `<div class="exam-wrap"><div class="empty"><strong>مفيش امتحان متاح دلوقتي</strong>
      الامتحانات بتظهر هنا أول ما الأستاذ يفتحها. اسأله لو المفروض يكون فيه امتحان.</div></div>`;
    return;
  }
  const unlocked = !hasCode() || sessionStorage.getItem(UNLOCK_KEY) === "1";
  if (unlocked) startFlow();
  else renderGate();
}

/* ---------- شاشة الرقم السري ---------- */
function renderGate() {
  const demo = S.cfg.demoNotice
    ? `<div class="notice">${esc(S.cfg.demoNotice)}</div>`
    : "";
  appEl().innerHTML = `<div class="exam-wrap">
    <div class="exam-card gate">
      <div class="gate-ico" aria-hidden="true">🔒</div>
      <h2>الامتحان محتاج رقم سري</h2>
      <p class="gate-sub">اكتب الرقم اللي خدته من الأستاذ عادل عشان تبدأ.</p>
      <form id="gate-form" novalidate>
        <label class="sr-only" for="code">الرقم السري</label>
        <input id="code" name="code" type="password" inputmode="numeric" dir="ltr" autocomplete="off"
               spellcheck="false" placeholder="••••" aria-describedby="gate-err">
        <button class="btn btn-gold gate-btn" type="submit">ادخل الامتحان</button>
      </form>
      <p class="err" id="gate-err" role="alert" aria-live="polite"></p>
      ${demo}
    </div>
  </div>`;

  const form = $("#gate-form");
  const input = $("#code");
  const err = $("#gate-err");
  input.focus();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = normCode(input.value);
    if (!v) { err.textContent = "اكتب الرقم السري الأول."; input.focus(); return; }
    let ok = false;
    try { ok = await codeOk(v); } catch { ok = false; }
    if (ok) {
      sessionStorage.setItem(UNLOCK_KEY, "1");
      startFlow();
      return;
    }
    S.tries += 1;
    err.textContent = S.tries >= 3
      ? "الرقم مش صح. لو الرقم مش معاك، كلّم الأستاذ عادل على 01286736714."
      : "الرقم السري مش صح. جرّب تاني.";
    input.classList.add("shake");
    setTimeout(() => input.classList.remove("shake"), 450);
    input.select();
  });
}

/* ---------- اختيار الامتحان ---------- */
function startFlow() {
  if (S.exams.length === 1) return startExam(S.exams[0]);
  appEl().innerHTML = `<div class="exam-wrap"><div class="exam-card">
    <h2>اختار الامتحان</h2>
    <p class="gate-sub">في أكتر من امتحان متاح. اختار اللي الأستاذ قال عليه.</p>
    <div class="exam-list">
      ${S.exams.map((x, i) => `<button type="button" class="exam-item" data-exam="${i}">
        <span class="exam-item-t"><b>${esc(x.title || "امتحان")}</b>
        <small>${[x.grade, x.topic].filter(Boolean).map(esc).join(" · ")}</small></span>
        <span class="exam-item-n">${x.questions.length} سؤال</span>
      </button>`).join("")}
    </div>
  </div></div>`;
  document.querySelectorAll("[data-exam]").forEach((b) =>
    b.addEventListener("click", () => startExam(S.exams[Number(b.dataset.exam)]))
  );
}

/* ---------- بدء الامتحان ---------- */
function startExam(exam) {
  S.exam = exam;
  S.answers = {};
  S.idx = 0;
  let order = exam.questions.map((q) => {
    let opts = (q.options || []).map((text, idx) => ({ text, idx }));
    if (S.cfg.shuffleOptions) opts = shuffle(opts);
    return { q: q.q, explain: q.explain || "", opts, answerPos: opts.findIndex((o) => o.idx === Number(q.answer)) };
  });
  if (S.cfg.shuffleQuestions) order = shuffle(order);
  S.order = order;
  renderQuiz();
}

function answeredCount() {
  return S.order.reduce((n, _, i) => n + (S.answers[i] !== undefined ? 1 : 0), 0);
}

/* ---------- شاشة الأسئلة ---------- */
function renderQuiz() {
  const e = S.exam;
  appEl().innerHTML = `<div class="exam-wrap">
    <div class="exam-head">
      <div>
        <h2>${esc(e.title || "امتحان")}</h2>
        <div class="tags">${e.grade ? `<span class="tag">${esc(e.grade)}</span>` : ""}${e.topic ? `<span class="tag">${esc(e.topic)}</span>` : ""}</div>
      </div>
      <button type="button" class="linkbtn" id="lock">اقفل</button>
    </div>
    <div class="bar" aria-hidden="true"><span id="bar-fill"></span></div>
    <div class="prog-txt"><span id="prog-count" aria-live="polite"></span><span id="qnum"></span></div>
    <div class="qcard" id="qbox"></div>
    <div class="qnav">
      <button type="button" class="btn btn-line" id="prev">السؤال اللي فات</button>
      <button type="button" class="btn btn-line" id="next">السؤال اللي بعده</button>
    </div>
    <div class="dots" id="dots"></div>
    <div class="submitbar" id="submitbar">
      <button type="button" class="btn btn-gold" id="submit">سلّم الامتحان</button>
      <span class="submit-hint">مش هتشوف الإجابات الصح غير بعد التسليم.</span>
    </div>
  </div>`;

  $("#lock").addEventListener("click", () => {
    sessionStorage.removeItem(UNLOCK_KEY);
    S.exam = null;
    renderGate();
  });
  $("#prev").addEventListener("click", () => go(S.idx - 1));
  $("#next").addEventListener("click", () => go(S.idx + 1));
  $("#submit").addEventListener("click", askSubmit);

  $("#qbox").addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-opt]");
    if (!btn) return;
    S.answers[S.idx] = Number(btn.dataset.opt);
    drawQuestion();
    updateProgress();
  });

  $("#dots").addEventListener("click", (ev) => {
    const d = ev.target.closest("[data-jump]");
    if (d) go(Number(d.dataset.jump));
  });

  drawQuestion();
  updateProgress();
}

function go(i) {
  if (i < 0 || i >= S.order.length) return;
  S.idx = i;
  drawQuestion();
  updateProgress();
  const box = $("#qbox");
  if (box) box.scrollIntoView({ behavior: "smooth", block: "start" });
}

function drawQuestion() {
  const q = S.order[S.idx];
  const chosen = S.answers[S.idx];
  $("#qbox").innerHTML = `
    <div class="q-num">سؤال ${S.idx + 1}</div>
    <p class="q-text">${esc(q.q)}</p>
    <div class="opts" role="group" aria-label="الاختيارات">
      ${q.opts.map((o, i) => `<button type="button" class="opt" data-opt="${i}" aria-pressed="${chosen === i}">
        <span class="opt-letter" aria-hidden="true">${LETTERS[i] || i + 1}</span>
        <span class="opt-txt">${esc(o.text)}</span>
      </button>`).join("")}
    </div>`;
}

function updateProgress() {
  const total = S.order.length;
  const done = answeredCount();
  const fill = $("#bar-fill");
  if (fill) fill.style.width = total ? `${(done / total) * 100}%` : "0";
  const pc = $("#prog-count");
  if (pc) pc.innerHTML = `جاوبت <b>${done}</b> من ${total}`;
  const qn = $("#qnum");
  if (qn) qn.textContent = `سؤال ${S.idx + 1} من ${total}`;
  const dots = $("#dots");
  if (dots) {
    dots.innerHTML = S.order.map((_, i) => {
      const cls = ["dot"];
      if (S.answers[i] !== undefined) cls.push("answered");
      if (i === S.idx) cls.push("now");
      return `<button type="button" class="${cls.join(" ")}" data-jump="${i}" aria-label="سؤال ${i + 1}" aria-current="${i === S.idx}">${i + 1}</button>`;
    }).join("");
  }
  const prev = $("#prev"), next = $("#next");
  if (prev) prev.disabled = S.idx === 0;
  if (next) next.disabled = S.idx === total - 1;
}

/* ---------- التسليم ---------- */
function askSubmit() {
  const missing = S.order.length - answeredCount();
  if (!missing) return finish();
  const bar = $("#submitbar");
  bar.innerHTML = `<div class="confirm">
    <p>لسه ${missing} سؤال مش جاوبت عليهم. تسلّم كده خلاص؟</p>
    <div class="btns">
      <button type="button" class="btn btn-gold" id="yes">أيوه، سلّم</button>
      <button type="button" class="btn btn-line" id="no">رجّعني أحلّهم</button>
    </div>
  </div>`;
  $("#yes").addEventListener("click", finish);
  $("#no").addEventListener("click", () => {
    const first = S.order.findIndex((_, i) => S.answers[i] === undefined);
    renderQuiz();
    if (first > -1) go(first);
  });
}

function finish() {
  const total = S.order.length;
  let correct = 0;
  const wrong = [];
  S.order.forEach((q, i) => {
    const a = S.answers[i];
    if (a !== undefined && a === q.answerPos) correct += 1;
    else wrong.push({ q, i, chosen: a });
  });
  const pct = total ? Math.round((correct / total) * 100) : 0;
  const band = pct >= 85 ? "ممتاز" : pct >= 70 ? "جيد جدًا" : pct >= 50 ? "مقبول" : "محتاج مراجعة";
  const note = pct >= 85
    ? "شغل نضيف. راجع الأخطاء البسيطة اللي فاتت عليك وخلاص."
    : pct >= 50
      ? "أساسك موجود، بس فيه نقط محتاجة مراجعة. بص على الأسئلة اللي تحت."
      : "متزعلش، دي بداية بس. اقرأ الإجابات الصح تحت وراجع الدرس تاني.";

  const review = wrong.length
    ? `<div class="review">
        <h3>الأسئلة اللي غلطت فيها (${wrong.length})</h3>
        <p class="review-sub">الإجابة الصح مكتوبة تحت كل سؤال.</p>
        ${wrong.map(({ q, i, chosen }) => `<div class="rev-item">
          <div class="rev-q"><span class="rev-n">${i + 1}</span>${esc(q.q)}</div>
          <div class="rev-line bad">إجابتك: ${chosen === undefined ? "مش جاوبت" : esc(q.opts[chosen] ? q.opts[chosen].text : "—")}</div>
          <div class="rev-line good">الصح: ${q.answerPos > -1 && q.opts[q.answerPos] ? esc(q.opts[q.answerPos].text) : "—"}</div>
          ${q.explain ? `<div class="rev-exp">${esc(q.explain)}</div>` : ""}
        </div>`).join("")}
      </div>`
    : `<div class="all-right" style="margin-top:20px">كل الإجابات صح. تمام يا بطل 👏</div>`;

  const another = S.exams.length > 1 ? `<button type="button" class="btn btn-line" id="other">امتحان تاني</button>` : "";

  appEl().innerHTML = `<div class="exam-wrap">
    <div class="exam-card">
      <div class="result-top">
        <h2>${esc(S.exam.title || "امتحان")}</h2>
        <div class="score">${correct}<small> / ${total}</small></div>
        <div class="score-of">درجتك ${correct} من ${total} — ${pct}%</div>
        <div class="band">${band}</div>
        <p class="result-note">${note}</p>
      </div>
      ${review}
      <div class="result-actions">
        <button type="button" class="btn btn-gold" id="again">أعد المحاولة</button>
        ${another}
        <a class="btn btn-line" href="index.html">رجوع للمنصة</a>
      </div>
    </div>
  </div>`;

  $("#again").addEventListener("click", () => startExam(S.exam));
  const o = $("#other");
  if (o) o.addEventListener("click", renderPickerReset);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderPickerReset() {
  S.exam = null;
  startFlow();
}

document.addEventListener("DOMContentLoaded", init);

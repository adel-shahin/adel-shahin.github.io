/* صفحة الامتحان — صقر اللغة العربية — الأستاذ عادل شاهين
   كل الإعدادات والأسئلة في data/exams.json. مفيش أي سؤال في الكود. */

const appEl = () => document.getElementById("app");
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const UNLOCK_KEY = "exam-unlocked-v1";
const DRAFT_KEY = "exam-draft-v1";
const WA_NUMBER = "201286736714";

const S = { cfg: {}, exams: [], exam: null, answers: {}, name: "", tries: 0, activeBranch: 0 };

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
const hasCode = () => Boolean(S.cfg.passcode || S.cfg.passcodeSha256);
async function codeOk(v) {
  if (S.cfg.passcodeSha256) return (await sha256(v)) === String(S.cfg.passcodeSha256).trim().toLowerCase();
  return normCode(S.cfg.passcode) === v;
}
const qKey = (b, l, q) => `${b}:${l}:${q}`;
const totalQuestions = () => (S.exam ? S.exam.branches.reduce((n, b) => n + b.lessons.reduce((m, l) => m + l.questions.length, 0), 0) : 0);
const answeredCount = () => Object.keys(S.answers).filter((k) => String(S.answers[k] || "").trim()).length;

function saveDraft() {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ examId: S.exam && S.exam.id, name: S.name, answers: S.answers, ts: Date.now() }));
  } catch (e) {}
}
function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
    if (d && d.examId && S.exam && d.examId === S.exam.id) return d;
  } catch (e) {}
  return null;
}
function clearDraft() { try { localStorage.removeItem(DRAFT_KEY); } catch (e) {} }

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
  S.exams = (data.exams || []).filter((x) => x && x.active !== false && Array.isArray(x.branches) && x.branches.length);
  if (!S.exams.length) {
    appEl().innerHTML = `<div class="exam-wrap"><div class="empty"><strong>مفيش امتحان متاح دلوقتي</strong>
      الامتحانات بتظهر هنا أول ما الأستاذ يفتحها.</div></div>`;
    return;
  }
  if (!hasCode() || sessionStorage.getItem(UNLOCK_KEY) === "1") startFlow();
  else renderGate();
}

/* ---------- الرقم السري ---------- */
function renderGate() {
  const demo = S.cfg.demoNotice ? `<div class="notice">${esc(S.cfg.demoNotice)}</div>` : "";
  appEl().innerHTML = `<div class="exam-wrap"><div class="exam-card gate">
      <div class="gate-ico" aria-hidden="true">🔒</div>
      <h2>الامتحان محتاج رقم سري</h2>
      <p class="gate-sub">اكتب اسمك والرقم اللي خدته من الأستاذ عادل عشان تبدأ.</p>
      <form id="gate-form" novalidate>
        <label class="field"><span>اسمك</span>
          <input id="student" type="text" autocomplete="name" placeholder="اكتب اسمك بالكامل"></label>
        <label class="field"><span>الرقم السري</span>
          <input id="code" type="password" inputmode="numeric" dir="ltr" autocomplete="off" spellcheck="false" placeholder="••••" aria-describedby="gate-err"></label>
        <button class="btn btn-gold gate-btn" type="submit">ادخل الامتحان</button>
      </form>
      <p class="err" id="gate-err" role="alert" aria-live="polite"></p>
      ${demo}
    </div></div>`;
  const input = $("#code"), nameIn = $("#student"), err = $("#gate-err");
  nameIn.focus();
  $("#gate-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = normCode(input.value);
    if (!v) { err.textContent = "اكتب الرقم السري الأول."; input.focus(); return; }
    let ok = false;
    try { ok = await codeOk(v); } catch { ok = false; }
    if (!ok) {
      S.tries += 1;
      err.textContent = S.tries >= 3
        ? "الرقم مش صح. لو الرقم مش معاك، كلّم الأستاذ عادل على 01286736714."
        : "الرقم السري مش صح. جرّب تاني.";
      input.classList.add("shake"); setTimeout(() => input.classList.remove("shake"), 450);
      input.select(); return;
    }
    S.name = nameIn.value.trim();
    sessionStorage.setItem(UNLOCK_KEY, "1");
    startFlow();
  });
}

/* ---------- اختيار الامتحان ---------- */
function startFlow() {
  if (S.exams.length === 1) return startExam(S.exams[0]);
  appEl().innerHTML = `<div class="exam-wrap"><div class="exam-card">
    <h2>اختار الامتحان</h2>
    <div class="exam-list" style="display:grid;gap:10px;margin-top:14px">
      ${S.exams.map((x, i) => `<button type="button" class="tab" data-exam="${i}" style="text-align:right;padding:14px 16px">
        <b>${esc(x.title || "امتحان")}</b> <span class="tcount">${x.branches.reduce((n, b) => n + b.lessons.reduce((m, l) => m + l.questions.length, 0), 0)} سؤال</span>
      </button>`).join("")}
    </div></div></div>`;
  document.querySelectorAll("[data-exam]").forEach((b) => b.addEventListener("click", () => startExam(S.exams[Number(b.dataset.exam)])));
}

function startExam(exam) {
  S.exam = exam;
  S.answers = {}; S.activeBranch = 0;
  const d = loadDraft();
  if (d) { S.answers = d.answers || {}; if (!S.name && d.name) S.name = d.name; }
  renderExam();
  if (d && Object.keys(S.answers).length) {
    const n = answeredCount();
    setTimeout(() => alert(`استكملت ${n} إجابة كنت كاتبها قبل كده على الجهاز ده.`), 100);
  }
}

/* ---------- شاشة الأسئلة ---------- */
function renderExam() {
  const e = S.exam;
  const tabs = e.branches.map((b, i) => {
    const n = b.lessons.reduce((m, l) => m + l.questions.length, 0);
    const done = b.lessons.reduce((m, l, li) => m + l.questions.filter((q, qi) => String(S.answers[qKey(i, li, qi)] || "").trim()).length, 0);
    return `<button type="button" class="tab" role="tab" aria-selected="${i === S.activeBranch}" data-branch="${i}">
      <b>${esc(b.name)}</b><span class="tcount">${done}/${n}</span></button>`;
  }).join("");

  appEl().innerHTML = `<div class="exam-wrap">
    <div class="exam-head">
      <div>
        <h2>${esc(e.title || "امتحان")}</h2>
        <div class="exam-meta">${esc(e.grade || "")}${S.name ? ` · ${esc(S.name)}` : ""}</div>
      </div>
      <button type="button" class="linkbtn" id="lock">اقفل</button>
    </div>
    <div class="tabs" role="tablist">${tabs}</div>
    <div id="branches"></div>
    <div class="progressbar"><div class="wrap pb-in">
      <div class="pb-txt">جاوبت <b id="pb-done">0</b> من <b id="pb-total">0</b></div>
      <div class="bar"><span id="pb-fill"></span></div>
      <button type="button" class="btn btn-gold" id="submit">سلّم الامتحان</button>
    </div></div>
  </div>`;

  $("#lock").addEventListener("click", () => { sessionStorage.removeItem(UNLOCK_KEY); S.exam = null; renderGate(); });
  $("#submit").addEventListener("click", askSubmit);
  document.querySelectorAll("[data-branch]").forEach((t) => t.addEventListener("click", () => {
    S.activeBranch = Number(t.dataset.branch); renderExam(); window.scrollTo({ top: 0, behavior: "smooth" });
  }));

  const box = $("#branches");
  const b = e.branches[S.activeBranch];
  box.innerHTML = b.lessons.map((l, li) => `
    <section class="lesson">
      <h3>${esc(l.title || "")}</h3>
      ${l.questions.map((q, qi) => {
        const k = qKey(S.activeBranch, li, qi);
        const val = S.answers[k] || "";
        return `<article class="q">
          <div class="q-top"><span class="q-n">${q.n != null ? esc(q.n) : qi + 1}</span>${q.week ? `<span class="q-week">${esc(q.week)}</span>` : ""}</div>
          <p class="q-text">${esc(q.text || "")}</p>
          ${q.passage ? `<div class="passage">${esc(q.passage)}</div>` : ""}
          ${q.table ? `<ul class="table-lines">${q.table.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>` : ""}
          ${q.options ? `<ul class="opts-list">${q.options.map((o) => `<li>${esc(o)}</li>`).join("")}</ul>` : ""}
          ${q.text2 ? `<p class="q-text">${esc(q.text2)}</p>` : ""}
          <textarea data-k="${k}" rows="3" placeholder="اكتب إجابتك هنا">${esc(val)}</textarea>
          ${q.unclear ? `<p class="q-unclear">* كلمات غير واضحة في الأصل: ${q.unclear.map(esc).join(" — ")}</p>` : ""}
        </article>`;
      }).join("")}
    </section>`).join("");

  box.querySelectorAll("textarea").forEach((ta) => {
    ta.addEventListener("input", () => {
      const k = ta.dataset.k;
      if (ta.value.trim()) S.answers[k] = ta.value; else delete S.answers[k];
      ta.classList.toggle("filled", Boolean(ta.value.trim()));
      saveDraft(); updateProgress();
    });
    if (ta.value.trim()) ta.classList.add("filled");
    ta.style.height = "auto";
    ta.style.height = Math.min(320, Math.max(88, ta.scrollHeight + 4)) + "px";
    ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = Math.min(320, Math.max(88, ta.scrollHeight + 4)) + "px"; });
  });
  updateProgress();
}

function updateProgress() {
  const total = totalQuestions(), done = answeredCount();
  const d = $("#pb-done"), t = $("#pb-total"), f = $("#pb-fill");
  if (d) d.textContent = done;
  if (t) t.textContent = total;
  if (f) f.style.width = total ? `${(done / total) * 100}%` : "0";
  if (S.exam) {
    document.querySelectorAll("[data-branch]").forEach((tab) => {
      const i = Number(tab.dataset.branch), b = S.exam.branches[i];
      const n = b.lessons.reduce((m, l) => m + l.questions.length, 0);
      const bd = b.lessons.reduce((m, l, li) => m + l.questions.filter((q, qi) => String(S.answers[qKey(i, li, qi)] || "").trim()).length, 0);
      const c = tab.querySelector(".tcount"); if (c) c.textContent = `${bd}/${n}`;
    });
  }
}

/* ---------- التسليم ---------- */
function askSubmit() {
  const missing = totalQuestions() - answeredCount();
  if (!missing) return renderReview();
  if (confirm(`لسه ${missing} سؤال مش جاوبت عليهم. تسلّم كده خلاص؟`)) renderReview();
}

function answersText() {
  const lines = [];
  const e = S.exam;
  lines.push(`إجابات امتحان: ${e.title || ""}`);
  if (e.grade) lines.push(e.grade);
  if (S.name) lines.push(`الاسم: ${S.name}`);
  lines.push(`التاريخ: ${new Date().toLocaleDateString("ar-EG")}`);
  lines.push("");
  e.branches.forEach((b, bi) => {
    const bn = b.lessons.reduce((m, l) => m + l.questions.length, 0);
    lines.push(`== ${b.name} (${bn} سؤال) ==`);
    b.lessons.forEach((l, li) => {
      lines.push(`-- ${l.title || ""} --`);
      l.questions.forEach((q, qi) => {
        const a = String(S.answers[qKey(bi, li, qi)] || "").trim();
        lines.push(`${q.n != null ? q.n : qi + 1}) ${String(q.text || "").replace(/\n/g, " ")}`);
        lines.push(`   الإجابة: ${a || "(لم يجب)"}`);
      });
    });
    lines.push("");
  });
  return lines.join("\n");
}

function answersTextCompact() {
  const e = S.exam, lines = [];
  e.branches.forEach((b, bi) => {
    b.lessons.forEach((l, li) => {
      l.questions.forEach((q, qi) => {
        const a = String(S.answers[qKey(bi, li, qi)] || "").trim();
        if (!a) return;
        const qt = String(q.text || "").replace(/\n/g, " ");
        lines.push(`${b.name} · ${q.n != null ? q.n : qi + 1}) ${qt.slice(0, 110)}`);
        lines.push(`   ${a}`);
      });
    });
  });
  return lines.join("\n");
}

function renderReview() {
  const e = S.exam, total = totalQuestions(), done = answeredCount();
  const branchBlocks = e.branches.map((b, bi) => {
    const bn = b.lessons.reduce((m, l) => m + l.questions.length, 0);
    const bd = b.lessons.reduce((m, l, li) => m + l.questions.filter((q, qi) => String(S.answers[qKey(bi, li, qi)] || "").trim()).length, 0);
    return `<div class="rev-branch">
      <h3>${esc(b.name)} — ${bd}/${bn}</h3>
      ${b.lessons.map((l, li) => l.questions.map((q, qi) => {
        const a = String(S.answers[qKey(bi, li, qi)] || "").trim();
        return `<div class="rev-item"><b>${esc(b.name)} · ${q.n != null ? esc(q.n) : qi + 1})</b> ${esc(String(q.text || "").slice(0, 120))}
          <div class="${a ? "ans" : "noans"}">${a ? esc(a) : "— لم تجب —"}</div></div>`;
      }).join("")).join("")}
    </div>`;
  }).join("");

  appEl().innerHTML = `<div class="exam-wrap"><div class="exam-card">
    <div class="rev-head">
      <h2>مراجعة إجاباتك قبل الإرسال</h2>
      <div class="exam-meta">${esc(e.title || "")}${S.name ? ` · ${esc(S.name)}` : ""}</div>
    </div>
    <div class="rev-stats">
      <div class="stat"><b>${done}</b><small>جاوبت</small></div>
      <div class="stat"><b>${total - done}</b><small>فاضل</small></div>
      <div class="stat"><b>${total}</b><small>إجمالي الأسئلة</small></div>
    </div>
    <div class="rev-note"><b>مهم:</b> إجاباتك مش بتتحفظ على الموقع. لازم تبعتهم للأستاذ على واتساب أو تنسخهم، قبل ما تقفل الصفحة.</div>
    ${branchBlocks}
    <div class="rev-actions">
      <button type="button" class="btn btn-gold" id="wa">ابعت إجاباتك على واتساب</button>
      <button type="button" class="btn btn-line" id="copy">انسخ الإجابات</button>
      <button type="button" class="btn btn-line" id="dl">نزّل الإجابات كملف</button>
      <button type="button" class="btn btn-line" id="back">رجّعني أعدّل</button>
    </div>
    <p class="copied" id="copied" aria-live="polite"></p>
  </div></div>`;

  $("#back").addEventListener("click", renderExam);
  $("#copy").addEventListener("click", async () => {
    const ok = await copyText(answersText());
    $("#copied").textContent = ok ? "الإجابات اتنسخت. الصقها في واتساب عند الأستاذ." : "المتصفح مش سامح بالنسخ — استخدم زرار التحميل.";
  });
  $("#dl").addEventListener("click", () => {
    const blob = new Blob([answersText()], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `إجابات-${(S.name || "طالب").replace(/\s+/g, "-")}.txt`;
    document.body.appendChild(a); a.click(); a.remove();
  });
  $("#wa").addEventListener("click", async () => {
    const body = answersTextCompact() || answersText();
    const head = `إجاباتي — ${e.title || "امتحان"}${S.name ? ` — ${S.name}` : ""} — جاوبت ${done} من ${total}.`;
    let url;
    if (encodeURIComponent(head + "\n\n" + body).length <= 1700) {
      url = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(head + "\n\n" + body)}`;
    } else {
      await copyText(answersText());
      url = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(head + "\n\n(الإجابات كلها اتنسخت على جهازك — اضغط لصق هنا وابعتهم.)")}`;
      $("#copied").textContent = "الإجابات اتنسخت كلها. الصقها في الشات اللي فتح دلوقتي وابعت.";
    }
    window.open(url, "_blank", "noopener");
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand("copy"); ta.remove(); return ok;
    } catch (e2) { return false; }
  }
}

window.addEventListener("beforeunload", (ev) => {
  if (S.exam && answeredCount() > 0) { ev.preventDefault(); ev.returnValue = ""; }
});

document.addEventListener("DOMContentLoaded", init);

/* منصة صقر اللغة العربية — عرض الفيديوهات
   كل البيانات في data/videos.json، وملفات الفيديو في مجلد videos/ */

const state = { data: null, filter: "all", q: "" };
const GRADE_ORDER = ["ثانية بكالوريا", "أولى ثانوي", "ثالثة إعدادي", "خامسة ابتدائي"];

const fmtDate = (iso) => {
  try {
    const d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  } catch { return iso; }
};

const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const byNewest = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

async function load() {
  const res = await fetch("data/videos.json", { cache: "no-store" });
  state.data = await res.json();
  return state.data;
}

// المشغّل: ملف mp4 مستضاف معانا في videos/ (أو أي رابط mp4 مباشر)
function playerHTML(v) {
  if (!v.file) return "";
  const poster = v.poster ? ` poster="${esc(v.poster)}"` : "";
  return `<video controls playsinline preload="metadata"${poster} src="${esc(v.file)}">المتصفح بتاعك مش بيدعم تشغيل الفيديو.</video>`;
}

function thumbHTML(v) {
  if (v.poster) return `<img src="${esc(v.poster)}" alt="" loading="lazy">`;
  return `<div class="thumb-ph"><img src="assets/logo-mark-white.png" alt=""><span>${esc(v.topic || "شرح")}</span></div>`;
}

function cardHTML(v) {
  return `<a class="card" href="video.html?v=${encodeURIComponent(v.id)}">
    <div class="thumb">${thumbHTML(v)}<span class="play">▶</span>${v.duration ? `<span class="dur">${esc(v.duration)}</span>` : ""}</div>
    <div class="body">
      <div class="tags">${v.grade ? `<span class="tag">${esc(v.grade)}</span>` : ""}${v.topic ? `<span class="tag">${esc(v.topic)}</span>` : ""}</div>
      <h3>${esc(v.title)}</h3>
      <div class="meta">${fmtDate(v.date)}</div>
    </div>
  </a>`;
}

const emptyHTML = `<div class="empty"><strong>لسه مفيش فيديوهات هنا</strong>
أول فيديو هيظهر في المكان ده أول ما يتم رفعه. تابعنا قريبًا.</div>`;

function renderToday(el, videos, headEl) {
  if (!el) return;
  const v = videos[0];
  const isToday = v && v.date === todayISO();
  if (headEl) headEl.textContent = !v ? "فيديو النهارده" : isToday ? "فيديو النهارده" : "آخر فيديو نزل";
  if (!v) {
    el.innerHTML = `<div class="today-grid"><div class="player empty-player">الفيديو هيظهر هنا</div>
      <div class="today-meta"><h3>فيديو النهارده</h3><p class="date">لسه مرفوع</p><p>كل يوم فيديو شرح جديد في النحو والبلاغة والنصوص والتعبير. أول ما ينزل هيبقى هنا على طول.</p></div></div>`;
    return;
  }
  el.innerHTML = `<div class="today-grid">
    <div class="player">${playerHTML(v)}</div>
    <div class="today-meta">
      <div class="tags">${v.grade ? `<span class="tag">${esc(v.grade)}</span>` : ""}${v.topic ? `<span class="tag">${esc(v.topic)}</span>` : ""}</div>
      <h3>${esc(v.title)}</h3>
      <p class="date">${fmtDate(v.date)}${v.duration ? ` · <span dir="ltr">${esc(v.duration)}</span>` : ""}</p>
      <p>${esc(v.summary || "")}</p>
      <a class="btn btn-line" href="video.html?v=${encodeURIComponent(v.id)}">صفحة الفيديو</a>
    </div>
  </div>`;
}

function renderList(el, videos, limit) {
  if (!el) return;
  const list = videos.slice(0, limit || videos.length);
  el.innerHTML = list.length ? list.map(cardHTML).join("") : emptyHTML;
}

function gradesOf(videos) {
  const set = new Set(videos.map((v) => v.grade).filter(Boolean));
  const ordered = GRADE_ORDER.filter((g) => set.has(g));
  const rest = [...set].filter((g) => !GRADE_ORDER.includes(g));
  return [...ordered, ...rest];
}

async function initPage() {
  const page = document.body.dataset.page;
  const data = await load();
  const videos = [...(data.videos || [])].sort(byNewest);

  document.querySelectorAll("[data-phone]").forEach((n) => (n.textContent = data.phone));
  document.querySelectorAll("[data-wa]").forEach((n) => (n.href = `https://wa.me/${data.whatsapp}`));
  document.querySelectorAll("[data-tel]").forEach((n) => (n.href = `tel:+${data.whatsapp}`));

  if (page === "home") {
    renderToday(document.getElementById("today"), videos, document.getElementById("today-head"));
    renderList(document.getElementById("latest"), videos.slice(1), 3);
    const latestWrap = document.getElementById("latest-wrap");
    if (latestWrap && videos.length < 2) latestWrap.hidden = true;
  }

  if (page === "library") {
    const grid = document.getElementById("grid");
    const search = document.getElementById("q");
    const chipsBox = document.getElementById("chips");
    const count = document.getElementById("count");
    const grades = gradesOf(videos);
    if (chipsBox) {
      chipsBox.innerHTML = [`<button class="chip" data-grade="all" aria-pressed="true">الكل</button>`]
        .concat(grades.map((g) => `<button class="chip" data-grade="${esc(g)}" aria-pressed="false">${esc(g)}</button>`))
        .join("");
    }
    const draw = () => {
      const q = state.q.trim();
      const out = videos.filter((v) => {
        const okGrade = state.filter === "all" || v.grade === state.filter;
        const hay = `${v.title} ${v.topic || ""} ${v.grade || ""} ${v.summary || ""}`;
        return okGrade && (!q || hay.includes(q));
      });
      renderList(grid, out);
      if (count) count.textContent = out.length ? `${out.length} فيديو` : "";
    };
    document.querySelectorAll(".chip").forEach((c) =>
      c.addEventListener("click", () => {
        document.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-pressed", "false"));
        c.setAttribute("aria-pressed", "true");
        state.filter = c.dataset.grade;
        draw();
      })
    );
    if (search) search.addEventListener("input", (e) => { state.q = e.target.value; draw(); });
    draw();
  }

  if (page === "video") {
    const id = new URLSearchParams(location.search).get("v");
    const idx = videos.findIndex((x) => x.id === id);
    const v = idx >= 0 ? videos[idx] : videos[0];
    const box = document.getElementById("single");
    if (!v) {
      box.innerHTML = emptyHTML;
    } else {
      document.title = `${v.title} | صقر اللغة العربية`;
      const link = location.href.split("#")[0];
      const share = `https://wa.me/?text=${encodeURIComponent(`${v.title} — صقر اللغة العربية\n${link}`)}`;
      const prev = videos[idx + 1]; // أقدم
      const next = idx > 0 ? videos[idx - 1] : null; // أحدث
      box.innerHTML = `<div class="player" style="margin-bottom:18px">${playerHTML(v)}</div>
        <div class="tags">${v.grade ? `<span class="tag">${esc(v.grade)}</span>` : ""}${v.topic ? `<span class="tag">${esc(v.topic)}</span>` : ""}</div>
        <h1 class="single-title">${esc(v.title)}</h1>
        <p class="date">${fmtDate(v.date)}${v.duration ? ` · <span dir="ltr">${esc(v.duration)}</span>` : ""}</p>
        <p class="single-sum">${esc(v.summary || "")}</p>
        <div class="actions">
          <a class="btn btn-line" href="${share}" target="_blank" rel="noopener">ابعته على واتساب</a>
          <button class="btn btn-line" id="copy" type="button">انسخ اللينك</button>
          <a class="btn btn-line" href="${esc(v.file)}" download>نزّل الفيديو</a>
        </div>
        <nav class="stepnav">
          ${next ? `<a href="video.html?v=${encodeURIComponent(next.id)}">→ الأحدث: ${esc(next.title)}</a>` : "<span></span>"}
          ${prev ? `<a href="video.html?v=${encodeURIComponent(prev.id)}">الأقدم: ${esc(prev.title)} ←</a>` : "<span></span>"}
        </nav>`;
      const copyBtn = document.getElementById("copy");
      if (copyBtn) copyBtn.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(link); copyBtn.textContent = "اتنسخ ✓"; }
        catch { copyBtn.textContent = "انسخه من شريط العنوان"; }
      });
      const more = document.getElementById("more");
      const others = videos.filter((x) => x.id !== v.id);
      renderList(more, others, 3);
      const moreSec = more && more.closest("section");
      if (moreSec && !others.length) moreSec.hidden = true;
    }
  }
}
document.addEventListener("DOMContentLoaded", initPage);

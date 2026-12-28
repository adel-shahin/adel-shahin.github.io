const state = { data: null, filter: "all", q: "" };

const fmtDate = (iso) => {
  try {
    const d = new Date(iso + "T00:00:00");
    return d.toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  } catch { return iso; }
};
const byNewest = (a, b) => (a.date < b.date ? 1 : -1);

async function load() {
  const res = await fetch("data/videos.json", { cache: "no-store" });
  state.data = await res.json();
  return state.data;
}

function embed(id) {
  return `https://www.youtube-nocookie.com/embed/${id}`;
}

// A video plays from YouTube when it has a youtube id, or straight from a
// hosted file (videos/<name>.mp4) when it has "file" instead.
function playerHTML(v) {
  if (v.youtube) {
    return `<iframe src="${embed(v.youtube)}" title="${v.title}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>`;
  }
  if (v.file) {
    return `<video controls playsinline preload="metadata"${v.thumb ? ` poster="${v.thumb}"` : ""} src="${v.file}"></video>`;
  }
  return "";
}

function cardHTML(v) {
  const thumb = v.thumb || (v.youtube ? `https://i.ytimg.com/vi/${v.youtube}/hqdefault.jpg` : "");
  return `<a class="card" href="video.html?v=${encodeURIComponent(v.id)}">
    <div class="thumb">${thumb ? `<img src="${thumb}" alt="" loading="lazy">` : ""}<span class="play">▶</span></div>
    <div class="body">
      <div class="tags">${v.grade ? `<span class="tag">${v.grade}</span>` : ""}${v.topic ? `<span class="tag">${v.topic}</span>` : ""}</div>
      <h3>${v.title}</h3>
      <div class="meta">${fmtDate(v.date)}</div>
    </div>
  </a>`;
}

const emptyHTML = `<div class="empty"><strong>لسه مفيش فيديوهات هنا</strong>
أول فيديو هيظهر في المكان ده أول ما يتم رفعه. تابعنا قريبًا.</div>`;

function renderToday(el, videos) {
  if (!el) return;
  const v = videos[0];
  if (!v) {
    el.innerHTML = `<div class="today-grid"><div class="player" style="display:grid;place-items:center;color:#9fb4ab;font-size:.95rem;background:#0d3b2e">الفيديو هيظهر هنا</div>
      <div class="today-meta"><h3>فيديو النهارده</h3><p class="date">لسه مرفوع</p><p>كل يوم فيديو شرح جديد في النحو والبلاغة والنصوص والتعبير. أول ما ينزل هيبقى هنا على طول.</p></div></div>`;
    return;
  }
  el.innerHTML = `<div class="today-grid">
    <div class="player">${playerHTML(v)}</div>
    <div class="today-meta">
      <div class="tags">${v.grade ? `<span class="tag">${v.grade}</span>` : ""}${v.topic ? `<span class="tag">${v.topic}</span>` : ""}</div>
      <h3>${v.title}</h3>
      <p class="date">${fmtDate(v.date)}</p>
      <p>${v.summary || ""}</p>
      <a class="btn btn-line" href="library.html">كل الفيديوهات</a>
    </div>
  </div>`;
}

function renderList(el, videos, limit) {
  if (!el) return;
  const list = videos.slice(0, limit || videos.length);
  el.innerHTML = list.length ? list.map(cardHTML).join("") : emptyHTML;
}

async function initPage() {
  const page = document.body.dataset.page;
  const data = await load();
  const videos = [...data.videos].sort(byNewest);

  // contact details everywhere
  document.querySelectorAll("[data-phone]").forEach((n) => (n.textContent = data.phone));
  document.querySelectorAll("[data-wa]").forEach((n) => (n.href = `https://wa.me/${data.whatsapp}`));

  if (page === "home") {
    renderToday(document.getElementById("today"), videos);
    renderList(document.getElementById("latest"), videos.slice(1), 3);
    const latestWrap = document.getElementById("latest-wrap");
    if (latestWrap && videos.length < 2) latestWrap.hidden = true;
  }

  if (page === "library") {
    const grid = document.getElementById("grid");
    const search = document.getElementById("q");
    const chips = document.querySelectorAll(".chip");
    const draw = () => {
      const q = state.q.trim();
      const out = videos.filter((v) => {
        const okGrade = state.filter === "all" || v.grade === state.filter;
        const hay = `${v.title} ${v.topic || ""} ${v.grade || ""} ${v.summary || ""}`;
        return okGrade && (!q || hay.includes(q));
      });
      renderList(grid, out);
      const count = document.getElementById("count");
      if (count) count.textContent = out.length ? `${out.length} فيديو` : "";
    };
    chips.forEach((c) => c.addEventListener("click", () => {
      chips.forEach((x) => x.setAttribute("aria-pressed", "false"));
      c.setAttribute("aria-pressed", "true");
      state.filter = c.dataset.grade;
      draw();
    }));
    if (search) search.addEventListener("input", (e) => { state.q = e.target.value; draw(); });
    draw();
  }

  if (page === "video") {
    const id = new URLSearchParams(location.search).get("v");
    const v = videos.find((x) => x.id === id) || videos[0];
    const box = document.getElementById("single");
    if (!v) {
      box.innerHTML = emptyHTML;
    } else {
      document.title = `${v.title} | صقر اللغة العربية`;
      box.innerHTML = `<div class="player" style="margin-bottom:18px">${playerHTML(v)}</div>
        <div class="tags">${v.grade ? `<span class="tag">${v.grade}</span>` : ""}${v.topic ? `<span class="tag">${v.topic}</span>` : ""}</div>
        <h1 style="font-size:clamp(1.5rem,3.4vw,2.1rem)">${v.title}</h1>
        <p class="date">${fmtDate(v.date)}</p>
        <p style="max-width:70ch">${v.summary || ""}</p>`;
      const more = document.getElementById("more");
      renderList(more, videos.filter((x) => x.id !== v.id), 3);
    }
  }
}
document.addEventListener("DOMContentLoaded", initPage);

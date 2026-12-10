(() => {
  const CATALOG = window.CATALOG;
  const VERDICTS = window.VERDICTS;
  const HOME_TITLE = "Каталог змов";

  const $view = document.getElementById("view");
  const $title = document.getElementById("title");
  const $crumbs = document.getElementById("crumbs");
  const $back = document.getElementById("back");
  const $theme = document.getElementById("theme");

  let liveTimer = null;

  // ---------- helpers ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));

  const allTheories = () =>
    CATALOG.flatMap((cat) =>
      cat.subs.flatMap((sub) => sub.theories.map((t) => ({ cat, sub, t })))
    );

  const INDEX = Object.fromEntries(allTheories().map((x) => [x.t.id, x]));

  const findPath = (catId, subId, thId) => {
    const cat = CATALOG.find((c) => c.id === catId);
    const sub = cat && subId ? cat.subs.find((s) => s.id === subId) : null;
    const t = sub && thId ? sub.theories.find((x) => x.id === thId) : null;
    return { cat, sub, t };
  };

  const plural = (n, one, few, many) => {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
    return many;
  };

  const setHeader = (title, crumbs, backHref) => {
    $title.textContent = title;
    $crumbs.innerHTML = crumbs
      .map((c) => `<a href="${c.href}">${esc(c.label)}</a>`)
      .join('<span class="sep">›</span>');
    $back.hidden = !backHref;
    $back.onclick = () => { location.hash = backHref; };
    document.title = title === HOME_TITLE ? HOME_TITLE : `${title} — ${HOME_TITLE}`;
  };

  const badge = (verdict, deep) => {
    const v = VERDICTS[verdict];
    return `<span class="badge">${v.emoji} ${v.label}${deep ? " · 🤓 багато тексту" : ""}</span>`;
  };

  const tile = ({ href, size = "normal", icon, label, sub, extra = "", cls = "", i = 0 }) => `
    <a class="tile ${size} ${cls}" href="${href}" style="--i:${i}">
      ${extra}
      ${icon ? `<div class="icon">${icon}</div>` : "<div></div>"}
      <div>
        <div class="label">${esc(label)}</div>
        ${sub ? `<div class="sub">${esc(sub)}</div>` : ""}
      </div>
    </a>`;

  const theoryTile = ({ cat, sub, t }, size, i) => tile({
    href: `#/${cat.id}/${sub.id}/${t.id}`,
    size,
    label: t.title,
    sub: t.short,
    cls: "theory",
    extra: badge(t.verdict, !!t.deep),
    i,
  });

  // ---------- theme ----------
  const applyThemeIcon = () => {
    const light = document.documentElement.dataset.theme === "light";
    $theme.textContent = light ? "🌙" : "☀️";
  };
  $theme.onclick = () => {
    // Темна — основна; data-theme="light" вмикає світлу
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("ct-theme", next); } catch (e) {}
    applyThemeIcon();
  };
  applyThemeIcon();

  // ---------- views ----------
  function renderHome() {
    setHeader(HOME_TITLE, [], null);
    const total = allTheories().length;

    const tiles = CATALOG.map((cat, i) => {
      const n = cat.subs.reduce((a, s) => a + s.theories.length, 0);
      return tile({
        href: `#/${cat.id}`,
        size: cat.size,
        icon: cat.icon,
        label: cat.title,
        sub: cat.size === "normal" ? null : cat.desc,
        extra: `<span class="count">${n}</span>`,
        i: i + 2,
      });
    });

    tiles.splice(1, 0, `
      <a class="tile wide live" id="live" href="#" style="--i:1">
        <div class="face"></div>
      </a>`);
    tiles.push(`
      <a class="tile wide stat" href="#/random" style="--i:${CATALOG.length + 2}">
        <div class="num">${total}</div>
        <div><div class="label">${plural(total, "теорія", "теорії", "теорій")}</div>
        <div class="sub">🎲 натисни — отримаєш випадкову</div></div>
      </a>`);

    $view.innerHTML = `<div class="grid">${tiles.join("")}</div>${legend()}
      <footer class="foot">
        <a href="https://github.com/kbdstorage002/conspiracytheories" target="_blank" rel="noopener">🐙 Проєкт на GitHub</a>
      </footer>`;
    startLive();
  }

  function startLive() {
    const el = document.getElementById("live");
    if (!el) return;
    const pool = allTheories();
    const show = (first) => {
      const { cat, sub, t } = pool[Math.floor(Math.random() * pool.length)];
      el.href = `#/${cat.id}/${sub.id}/${t.id}`;
      const face = document.createElement("div");
      face.className = "face" + (first ? "" : " next");
      face.innerHTML = `
        <div class="kicker">${cat.icon} Випадкова теорія · ${esc(cat.title)}</div>
        <div class="big">${esc(t.title)}</div>`;
      const old = el.querySelectorAll(".face");
      el.appendChild(face);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        face.classList.remove("next");
        old.forEach((o) => { o.classList.add("out"); setTimeout(() => o.remove(), 700); });
      }));
    };
    el.innerHTML = "";
    show(true);
    liveTimer = setInterval(() => show(false), 4000);
  }

  function renderCategory(cat) {
    setHeader(cat.title, [{ label: "Каталог", href: "#/" }], "#/");
    const tiles = cat.subs.map((sub, i) =>
      tile({
        href: `#/${cat.id}/${sub.id}`,
        size: i === 0 ? "large" : "wide",
        icon: sub.icon,
        label: sub.title,
        sub: sub.theories.map((t) => t.title).join(" · "),
        extra: `<span class="count">${sub.theories.length}</span>`,
        i,
      })
    );
    $view.innerHTML = `<div class="grid">${tiles.join("")}</div>`;
  }

  function renderSub(cat, sub) {
    setHeader(sub.title, [
      { label: "Каталог", href: "#/" },
      { label: cat.title, href: `#/${cat.id}` },
    ], `#/${cat.id}`);
    const tiles = sub.theories.map((t, i) =>
      theoryTile({ cat, sub, t }, i === 0 ? "large" : "wide", i));
    $view.innerHTML = `<div class="grid">${tiles.join("")}</div>`;
  }

  // Час читання: ~180 слів на хвилину
  function readMin(t) {
    const words = JSON.stringify([t.essence, t.origin, t.timeline, t.deep, t.claims, t.whyBelieve, t.verdictNote, t.facts])
      .split(/\s+/).length;
    return Math.max(1, Math.round(words / 180));
  }

  function renderTheory(cat, sub, t) {
    setHeader(t.title, [
      { label: "Каталог", href: "#/" },
      { label: cat.title, href: `#/${cat.id}` },
      { label: sub.title, href: `#/${cat.id}/${sub.id}` },
    ], `#/${cat.id}/${sub.id}`);

    const v = VERDICTS[t.verdict];
    const d = t; // розширені поля живуть прямо в теорії
    const idx = sub.theories.indexOf(t);
    const prev = sub.theories[idx - 1];
    const next = sub.theories[idx + 1];
    const facts = t.facts || [];

    // Схожі: з деталей, інакше — сусіди з того ж підрівня
    const related = (d.related || sub.theories.filter((x) => x !== t).map((x) => x.id))
      .map((id) => INDEX[id]).filter(Boolean).slice(0, 4);

    const section = (emoji, title, body) =>
      `<section class="sec"><h2><span class="em">${emoji}</span>${title}</h2>${body}</section>`;

    $view.innerHTML = `
      <article class="detail">
        <div class="hero">
          <div class="icon">${sub.icon}</div>
          <div>
            <p>${esc(t.short)}</p>
            <div class="verdict">Вердикт: <b>${v.emoji} ${v.label}</b>${t.deep ? ` · ${readMin(t)} хв читання` : ""}</div>
          </div>
        </div>

        ${d.essence ? section("🧭", "Суть", `<div class="prose">${d.essence.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`) : ""}

        ${d.origin ? section("🕰️", "Звідки взялася", `
          <div class="origin">
            <div class="year">${esc(d.origin.year)}</div>
            <p>${esc(d.origin.text)}</p>
          </div>`) : ""}

        ${d.timeline ? section("📅", "Хронологія", `
          <ol class="timeline">${d.timeline.map((e, i) => `
            <li style="--i:${i}"><div class="tl-year">${esc(e.year)}</div><p>${esc(e.text)}</p></li>`).join("")}
          </ol>`) : ""}

        ${d.deep ? section("🔬", "Розбір", d.deep.map((ch) => `
          <div class="chapter">
            <h3>${esc(ch.title)}</h3>
            <div class="prose">${ch.text.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
          </div>`).join("")) : ""}

        ${d.claims ? section("🗣️", "Кажуть — насправді", `
          <div class="claims">
            ${d.claims.map((c, i) => `
              <div class="claim" style="--i:${i}">
                <div class="say"><small>кажуть</small>${esc(c.claim)}</div>
                <div class="real"><small>насправді</small>${esc(c.answer)}</div>
              </div>`).join("")}
          </div>`) : ""}

        ${d.whyBelieve ? section("🧠", "Чому в це вірять", `
          <div class="prose">${d.whyBelieve.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`) : ""}

        ${d.verdictNote ? `
          <div class="verdict-box">
            <div class="vemoji">${v.emoji}</div>
            <div>
              <div class="vlabel">${v.label}</div>
              <p>${esc(d.verdictNote)}</p>
            </div>
          </div>` : ""}

        ${section("🔎", "Цікаві факти", `
          <div class="facts">
            ${facts.map((f, i) => `
              <div class="fact" style="--i:${i}"><b>${String(i + 1).padStart(2, "0")}</b>${esc(f)}</div>
            `).join("")}
          </div>`)}

        ${d.culture ? section("🎬", "У культурі", `
          <div class="chips">${d.culture.map((c) => `<div class="chip">${esc(c)}</div>`).join("")}</div>`) : ""}

        ${related.length ? section("🧵", "Схожі теорії", `
          <div class="grid">${related.map((r, i) => theoryTile(r, "wide", i)).join("")}</div>`) : ""}

        ${d.sources ? section("📚", "Джерела", `
          <ol class="sources">${d.sources.map((s) =>
            `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join("")}</ol>`) : ""}

        <div class="nav-row">
          ${prev ? `<a class="nav-btn" href="#/${cat.id}/${sub.id}/${prev.id}">← ${esc(prev.title)}</a>` : ""}
          ${next ? `<a class="nav-btn" href="#/${cat.id}/${sub.id}/${next.id}">${esc(next.title)} →</a>` : ""}
          <a class="nav-btn" href="#/random">🎲 Випадкова теорія</a>
        </div>
      </article>`;
  }

  function legend() {
    return `<div class="legend">${Object.values(VERDICTS)
      .map((v) => `<span>${v.emoji} ${v.label}</span>`).join("")}</div>`;
  }

  // ---------- router ----------
  function route() {
    clearInterval(liveTimer);
    const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);

    if (parts[0] === "random") {
      const pool = allTheories();
      const { cat, sub, t } = pool[Math.floor(Math.random() * pool.length)];
      location.replace(`#/${cat.id}/${sub.id}/${t.id}`);
      return;
    }

    const { cat, sub, t } = findPath(...parts);
    if (t) renderTheory(cat, sub, t);
    else if (sub) renderSub(cat, sub);
    else if (cat) renderCategory(cat);
    else renderHome();
    window.scrollTo(0, 0);
  }

  // Esc / Backspace — на рівень вгору
  document.addEventListener("keydown", (e) => {
    if ((e.key === "Escape" || e.key === "Backspace") && !$back.hidden) {
      e.preventDefault();
      $back.click();
    }
  });

  window.addEventListener("hashchange", route);
  route();
})();

(() => {
  const R = Render.create(window.CATALOG, window.VERDICTS);

  // База сайту — тека, з якої завантажено app.js (/conspiracytheories/ на хостингу, / локально)
  const BASE = new URL(".", document.currentScript.src).pathname;
  const href = (p) => BASE + p;

  const $view = document.getElementById("view");
  const $title = document.getElementById("title");
  const $crumbs = document.getElementById("crumbs");
  const $back = document.getElementById("back");
  const $theme = document.getElementById("theme");

  let liveTimer = null;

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

  // ---------- live tile ----------
  function startLive() {
    const el = document.getElementById("live");
    if (!el) return;
    const show = () => {
      const x = R.all[Math.floor(Math.random() * R.all.length)];
      el.href = href(R.paths.theory(x.t));
      const wrap = document.createElement("div");
      wrap.innerHTML = R.liveFace(x, null, " next");
      const face = wrap.firstElementChild;
      const old = el.querySelectorAll(".face");
      el.appendChild(face);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        face.classList.remove("next");
        old.forEach((o) => { o.classList.add("out"); setTimeout(() => o.remove(), 700); });
      }));
    };
    liveTimer = setInterval(show, 4000);
  }

  // ---------- router ----------
  const currentParts = () => decodeURIComponent(location.pathname)
    .slice(BASE.length).split("/").filter((s) => s && s !== "index.html");

  function goRandom(replace) {
    const x = R.all[Math.floor(Math.random() * R.all.length)];
    navigate(href(R.paths.theory(x.t)), replace);
  }

  function render(first) {
    clearInterval(liveTimer);
    const p = R.resolve(currentParts());
    const key = currentParts().map((s) => s + "/").join("");
    // Сторінку вже згенеровано на сервері — не перемальовуємо, лише оживляємо
    if (!(first && $view.dataset.route === key)) {
      const pg = R.page(p, href);
      $title.textContent = pg.title;
      $crumbs.innerHTML = R.crumbsHtml(pg.crumbs);
      $back.hidden = !pg.back;
      $back.dataset.href = pg.back || "";
      $view.innerHTML = pg.html;
      document.title = R.docTitle(p);
      if (!first) window.scrollTo(0, 0);
    }
    startLive();
  }

  // ---------- аналітика (GoatCounter через /analytics.js) ----------
  // count.js рахує лише перше завантаження, тож переходи всередині сайту рахуємо самі.
  const gc = (opts) => { try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count(opts); } catch (e) {} };

  function navigate(url, replace) {
    history[replace ? "replaceState" : "pushState"](null, "", url);
    render(false);
    if (!replace) gc({ path: location.pathname });
  }

  // Події: кліки по джерелах і по посиланнях з data-ev (власний атрибут, щоб count.js не рахував їх удруге)
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a) return;
    const ev = a.dataset.ev || (a.closest(".sources") ? "ext-source" : "");
    if (!ev) return;
    gc({ path: ev, title: a.href, event: true });
  }, true);

  $back.onclick = () => { if ($back.dataset.href) navigate($back.dataset.href); };

  // Внутрішні посилання — без перезавантаження
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target === "_blank" || a.origin !== location.origin || !a.pathname.startsWith(BASE)) return;
    e.preventDefault();
    if (a.dataset.random) goRandom(false);
    else navigate(a.pathname);
  });

  // Esc / Backspace — на рівень вгору
  document.addEventListener("keydown", (e) => {
    if ((e.key === "Escape" || e.key === "Backspace") && !$back.hidden
        && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      e.preventDefault();
      $back.click();
    }
  });

  window.addEventListener("popstate", () => render(false));

  // Старі адреси #/cat/sub/theory і #random → нові шляхи
  const hash = location.hash.replace(/^#\/?/, "");
  if (hash === "random") goRandom(true);
  else if (hash) {
    const parts = hash.split("/").filter(Boolean);
    const p = R.resolve(parts);
    const path = p.t ? R.paths.theory(p.t) : p.sub ? R.paths.sub(p.cat, p.sub) : p.cat ? R.paths.cat(p.cat) : "";
    navigate(href(path), true);
  } else render(true);
})();

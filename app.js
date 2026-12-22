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

  // ---------- theme ----------
  // Іконку сонця чи місяця показує CSS; тут — лише колір панелі браузера
  const applyThemeColor = () => {
    const light = document.documentElement.dataset.theme === "light";
    document.querySelector('meta[name="theme-color"]').content = light ? "#f0f0ee" : "#121212";
  };
  $theme.onclick = () => {
    // Темна — основна; data-theme="light" вмикає світлу
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("ct-theme", next); } catch (e) {}
    applyThemeColor();
  };
  applyThemeColor();

  // ---------- випадкові теорії на головній ----------
  // Стіна щозаходу нова: пам'ятаємо три останні, щоб теорії не повторювалися
  const WALL_KEY = "ct-wall";
  let recent = [];
  try { recent = [].concat(JSON.parse(localStorage.getItem(WALL_KEY)) || []); } catch (e) {}
  function setupWall() {
    const el = document.getElementById("wall");
    if (!el) return;
    const items = R.pickWall(recent);
    const ids = items.map((w) => w[0]);
    recent = [...ids, ...recent].slice(0, ids.length * 3);
    try { localStorage.setItem(WALL_KEY, JSON.stringify(recent)); } catch (e) {}
    el.outerHTML = R.wall(href, items);
    document.getElementById("wall").classList.add("ready");
  }

  function setupLive() {
    setupWall();
    const el = document.getElementById("live");
    if (!el) return;
    const rest = R.all.filter((r) => !recent.includes(r.t.id));   // не те, що вже на стіні
    const x = rest[Math.floor(Math.random() * rest.length)];
    el.href = href(R.paths.theory(x.t));
    el.innerHTML = R.liveFace(x);
  }

  // ---------- зміст і прогрес читання ----------
  // Підсвічуємо розділ, який зараз читають (його заголовок вище 30% екрана), і рухаємо смужку прогресу
  let reading = null;
  function setupReading() {
    const toc = $view.querySelector(".toc");
    const bar = $view.querySelector(".read-progress span");
    const article = $view.querySelector(".detail");
    if (!toc || !article) { reading = null; return; }
    const links = [...toc.querySelectorAll('a[href^="#"]')];
    reading = { links, targets: links.map((a) => document.getElementById(a.hash.slice(1))), bar, article };
    updateReading();
  }
  function updateReading() {
    if (!reading) return;
    const { links, targets, bar, article } = reading;
    if (bar) {
      const r = article.getBoundingClientRect();
      const total = r.height - innerHeight;
      bar.style.setProperty("--p", total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1);
    }
    const line = innerHeight * 0.3;
    let on = 0;
    // Докрутили до низу — останні розділи вже не дійдуть до лінії: беремо останній видимий
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    targets.forEach((t, i) => { if (t && t.getBoundingClientRect().top <= (atEnd ? innerHeight - 40 : line)) on = i; });
    links.forEach((a, i) => {
      a.classList.toggle("on", i === on);
      if (i === on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
  }
  let readingFrame = 0;
  const onScroll = () => {
    if (!readingFrame) readingFrame = requestAnimationFrame(() => { readingFrame = 0; updateReading(); });
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);

  // ---------- router ----------
  const currentParts = () => decodeURIComponent(location.pathname)
    .slice(BASE.length).split("/").filter((s) => s && s !== "index.html");

  function goRandom(replace) {
    const x = R.all[Math.floor(Math.random() * R.all.length)];
    navigate(href(R.paths.theory(x.t)), replace);
  }

  // Зібрані сторінки (tools/build.js) мають data-route і несуть лише легкий каталог без повного тексту:
  // інші сторінки підвантажуємо готовим HTML. Без збірки (index.html напряму) — малюємо з повних даних.
  const PRERENDERED = $view.dataset.route !== undefined;
  const pageCache = new Map();
  let renderSeq = 0;

  function fetchPage(url) {
    const key = new URL(url, location.href).pathname;
    if (!pageCache.has(key)) {
      const pr = fetch(key, { credentials: "same-origin" })
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then((text) => new DOMParser().parseFromString(text, "text/html"));
      pr.catch(() => pageCache.delete(key));
      pageCache.set(key, pr);
    }
    return pageCache.get(key);
  }

  function showPage(pg, docTitle, scrollTop) {
    const swap = () => {
      $title.textContent = pg.title;
      $crumbs.innerHTML = pg.crumbs;
      $back.hidden = !pg.back;
      $back.dataset.href = pg.back || "";
      $view.innerHTML = pg.html;
      document.title = docTitle;
      if (scrollTop) window.scrollTo(0, 0);
      setupReading();
      setupLive();
    };
    // М'який перехід між сторінками, де браузер його вміє
    if (scrollTop && document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.startViewTransition(swap);
    } else swap();
  }

  async function render(first) {
    const seq = ++renderSeq;
    const key = currentParts().map((s) => s + "/").join("");
    // Сторінку вже згенеровано на сервері — не перемальовуємо, лише оживляємо
    if (first && $view.dataset.route === key) { setupReading(); return setupLive(); }
    if (!PRERENDERED) {
      const p = R.resolve(currentParts());
      const pg = R.page(p, href);
      return showPage({ ...pg, crumbs: R.crumbsHtml(pg.crumbs) }, R.docTitle(p), !first);
    }
    const url = location.pathname;
    let doc;
    try { doc = await fetchPage(url); }
    catch (e) { location.reload(); return; }        // мережа чи 404 — хай браузер завантажить сторінку сам
    if (seq !== renderSeq) return;                   // поки вантажилося, користувач пішов далі
    const back = doc.getElementById("back");
    showPage({
      title: doc.getElementById("title").textContent,
      crumbs: doc.getElementById("crumbs").innerHTML,
      back: back && !back.hidden ? back.dataset.href : "",
      html: doc.getElementById("view").innerHTML,
    }, doc.title, true);
    $view.dataset.route = key;
  }

  // Підвантажуємо сторінку заздалегідь, щойно курсор чи палець торкнувся посилання
  const prefetch = (e) => {
    if (!PRERENDERED) return;
    const a = e.target.closest && e.target.closest("a");
    if (a && !a.dataset.random && a.target !== "_blank" && a.origin === location.origin && a.pathname.startsWith(BASE)) {
      fetchPage(a.pathname).catch(() => {});
    }
  };
  document.addEventListener("pointerover", prefetch, { passive: true });
  document.addEventListener("touchstart", prefetch, { passive: true });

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

  document.getElementById("brand").href = href("");
  document.getElementById("about-link").href = href(R.paths.about());

  // Випадкова теорія у шапці: без JS веде на головну з #random
  const $random = document.getElementById("random-btn");
  if ($random) $random.href = href("") + "#random";

  // ---------- фільтр за вердиктом на головній ----------
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".vf");
    if (!btn) return;
    const $res = document.getElementById("vf-results");
    if (!$res) return;
    const on = btn.getAttribute("aria-pressed") !== "true";
    document.querySelectorAll(".vf").forEach((b) => b.setAttribute("aria-pressed", "false"));
    if (on) {
      btn.setAttribute("aria-pressed", "true");
      $res.innerHTML = R.verdictList(btn.dataset.verdict, href);
      $res.hidden = false;
      gc({ path: "filter-" + btn.dataset.verdict, title: window.VERDICTS[btn.dataset.verdict].label, event: true });
    } else {
      $res.hidden = true;
      $res.innerHTML = "";
    }
  });

  // ---------- поділитися ----------
  // На телефоні — системне меню, на десктопі — копіюємо посилання
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-share]");
    if (!btn) return;
    const url = location.origin + location.pathname;
    const title = $title.textContent;
    const touch = matchMedia("(pointer: coarse)").matches;
    if (touch && navigator.share) {
      try { await navigator.share({ title, url }); gc({ path: "share", title: url, event: true }); } catch (err) {}
      return;
    }
    let ok = false;
    try { await navigator.clipboard.writeText(url); ok = true; }
    catch (err) {
      // Старі браузери і сторінки без дозволу на буфер обміну
      const ta = Object.assign(document.createElement("textarea"), { value: url });
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand("copy"); } catch (e2) {}
      ta.remove();
    }
    if (!btn.dataset.label) btn.dataset.label = btn.textContent;
    btn.textContent = ok ? "✅ Посилання скопійовано" : "Не вдалося скопіювати";
    clearTimeout(btn._t);
    btn._t = setTimeout(() => { btn.textContent = btn.dataset.label; }, 2000);
    if (ok) gc({ path: "share-copy", title: url, event: true });
  });

  // Внутрішні посилання — без перезавантаження
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    // Якорі змісту: прокручуємо самі, без #… в адресі (хеш у нас — старі адреси й #random)
    if ((a.getAttribute("href") || "").startsWith("#")) {
      const t = document.getElementById(a.hash.slice(1));
      if (!t) return;
      e.preventDefault();
      t.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }
    if (a.target === "_blank" || a.origin !== location.origin || !a.pathname.startsWith(BASE)) return;
    e.preventDefault();
    if (a.dataset.random) goRandom(false);
    else navigate(a.pathname);
  });

  // ---------- пошук ----------
  // Нормалізація: регістр, апостроф у будь-якому написанні, ї/є/ґ і латинські двійники кириличних літер
  const LAT = { a: "а", c: "с", e: "е", i: "і", o: "о", p: "р", x: "х", y: "у" };
  const norm = (s) => s.toLowerCase().replace(/['’ʼ`´"«»]/g, "")
    .replace(/ї/g, "і").replace(/є/g, "е").replace(/ґ/g, "г")
    .replace(/[aceiopxy]/g, (ch) => LAT[ch])          // і в даних, і в запиті: «мiсяць» з латинською i теж знайдеться
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const searchIndex = R.all.map((x) => ({
    x, title: " " + norm(x.t.title), rest: " " + norm([x.t.short, x.sub.title, x.cat.title].join(" ")),
  }));

  // Грубе відкидання закінчень, щоб «місяць» знаходив «Місяця», а «вакцина» — «вакцини»
  const stem = (w) => {
    const st = w.replace(/(ами|ями|ові|еві|ого|ому|ий|ій|ої|ою|ею|ам|ям|ах|ях|ів|[аеиіоуюяьй])$/, "");
    return st.length >= 4 && st !== w ? st : "";
  };
  const wordScore = (e, w) => !w ? 0
    : e.title.includes(" " + w) ? 10                     // початок слова в назві
    : e.title.includes(w) ? 6
    : e.rest.includes(" " + w) ? 3
    : e.rest.includes(w) ? 1 : 0;

  function search(q) {
    const words = norm(q).split(" ").filter(Boolean);
    if (!words.length) return [];
    const scored = [];
    for (const e of searchIndex) {
      let score = 0;
      for (const w of words) {
        const sc = wordScore(e, w) || wordScore(e, stem(w)) * 0.8;
        if (!sc) { score = 0; break; }                   // кожне слово запиту має знайтися
        score += sc;
      }
      if (score) scored.push([score + (e.title.startsWith(" " + words[0]) ? 5 : 0), e.x]);
    }
    return scored.sort((a, b) => b[0] - a[0]).slice(0, 30).map((s) => s[1]);
  }

  const $searchBtn = document.getElementById("search-btn");
  let $search = null, $input = null, $results = null, searchTimer = null;

  function buildSearch() {
    $search = document.createElement("div");
    $search.className = "search";
    $search.hidden = true;
    $search.setAttribute("role", "dialog");
    $search.setAttribute("aria-modal", "true");
    $search.setAttribute("aria-label", "Пошук теорій");
    $search.innerHTML = `
      <div class="search-box">
        <div class="search-field">
          <svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>
          <input type="search" id="search-input" placeholder="Пошук серед ${R.all.length} теорій…" autocomplete="off" spellcheck="false"
            aria-label="Пошук теорій" aria-controls="search-results">
          <button class="search-close" type="button" aria-label="Закрити пошук">✕</button>
        </div>
        <div class="search-results" id="search-results" role="listbox"></div>
      </div>`;
    document.body.appendChild($search);
    $input = $search.querySelector("input");
    $results = $search.querySelector(".search-results");
    $search.querySelector(".search-close").onclick = closeSearch;
    $search.addEventListener("click", (e) => {
      if (e.target === $search) closeSearch();
      if (e.target.closest("a")) closeSearch();
    });
    $input.addEventListener("input", () => {
      showResults();
      clearTimeout(searchTimer);
      const q = $input.value.trim();
      if (q.length >= 3) searchTimer = setTimeout(() => gc({ path: "search", title: q, event: true }), 1500);
    });
    $input.addEventListener("keydown", (e) => {
      const links = [...$results.querySelectorAll("a")];
      const i = links.indexOf(document.activeElement);
      if (e.key === "ArrowDown" && links.length) { e.preventDefault(); links[0].focus(); }
      if (e.key === "Enter" && links.length) { e.preventDefault(); links[0].click(); }
      if (i < 0 && e.key === "Escape") { e.preventDefault(); closeSearch(); }
    });
    $results.addEventListener("keydown", (e) => {
      const links = [...$results.querySelectorAll("a")];
      const i = links.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); (links[i + 1] || links[i]).focus(); }
      if (e.key === "ArrowUp") { e.preventDefault(); (i > 0 ? links[i - 1] : $input).focus(); }
      if (e.key === "Escape") { e.preventDefault(); closeSearch(); }
    });
  }

  function showResults() {
    const q = $input.value.trim();
    if (!q) { $results.innerHTML = ""; return; }
    const found = search(q);
    $results.innerHTML = found.length ? found.map(({ cat, sub, t }) => {
      const v = window.VERDICTS[t.verdict];
      return `<a class="search-item" role="option" href="${href(R.paths.theory(t))}">
        <i class="s v-${t.verdict}"></i>
        <span class="search-title">${R.esc(t.title)}</span>
        <span class="search-meta">${v.label} · ${cat.icon} ${R.esc(cat.title)} › ${R.esc(sub.title)}</span>
      </a>`;
    }).join("") : `<p class="search-empty">Нічого не знайшлося. Спробуйте інше слово — або <a href="${href("")}#random" data-random="1">🎲 випадкову теорію</a>.</p>`;
  }

  function openSearch() {
    if (!$search) buildSearch();
    $search.hidden = false;
    document.documentElement.classList.add("search-open");
    $input.focus();
    $input.select();
    if ($input.value) showResults();
  }
  function closeSearch() {
    if (!$search || $search.hidden) return;
    $search.hidden = true;
    document.documentElement.classList.remove("search-open");
    $searchBtn.focus({ preventScroll: true });
  }
  $searchBtn.onclick = openSearch;

  // «/» або Ctrl/⌘+K — відкрити пошук
  document.addEventListener("keydown", (e) => {
    if (/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) {
      e.preventDefault();
      openSearch();
    }
  });

  // Esc / Backspace — на рівень вгору
  document.addEventListener("keydown", (e) => {
    if ((e.key === "Escape" || e.key === "Backspace") && !$back.hidden && !($search && !$search.hidden)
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

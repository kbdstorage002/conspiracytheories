// Спільний рендер сторінок: його використовують і браузер (app.js), і генератор статичних сторінок (tools/build.js).
// Кожна функція повертає { title, crumbs, back, html } — без звернень до DOM.
// Адреси: головна "", напрямок "<cat>/", підрівень "<cat>/<sub>/", теорія "<theoryId>/".
(function (root) {
  const HOME_TITLE = "Каталог змов";

  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));

  const plural = (n, one, few, many) => {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
    return many;
  };

  const paths = {
    home: () => "",
    cat: (cat) => `${cat.id}/`,
    sub: (cat, sub) => `${cat.id}/${sub.id}/`,
    theory: (t) => `${t.id}/`,
    about: () => "about/",
  };

  // Адреси, які не можна брати як id теорії чи напрямку (перевіряє tools/validate.js)
  const RESERVED = ["about"];
  const REPO = "https://github.com/kbdstorage002/conspiracytheories";
  const ISSUE = REPO + "/issues/new";
  // Банка monobank для донатів; порожній рядок ховає всі плашки
  const DONATE = "https://send.monobank.ua/jar/6ckCcTLtdX";
  const donateLink = (text, cls = "") =>
    `<a${cls ? ` class="${cls}"` : ""} href="${DONATE}" target="_blank" rel="noopener" data-ev="ext-donate">${text}</a>`;

  function create(CATALOG, VERDICTS) {
    const all = CATALOG.flatMap((cat) =>
      cat.subs.flatMap((sub) => sub.theories.map((t) => ({ cat, sub, t }))));
    const INDEX = Object.fromEntries(all.map((x) => [x.t.id, x]));
    const CATS = Object.fromEntries(CATALOG.map((c) => [c.id, c]));

    // Розбір шляху (сегменти після бази) у сторінку
    function resolve(parts) {
      if (parts.length === 1 && parts[0] === "about") return { about: true };
      if (parts.length === 1 && CATS[parts[0]]) return { cat: CATS[parts[0]] };
      if (parts.length === 1 && INDEX[parts[0]]) return INDEX[parts[0]];
      if (parts.length === 2 && CATS[parts[0]]) {
        const sub = CATS[parts[0]].subs.find((s) => s.id === parts[1]);
        if (sub) return { cat: CATS[parts[0]], sub };
      }
      // Старі адреси #/cat/sub/theory
      if (parts.length === 3 && INDEX[parts[2]]) return INDEX[parts[2]];
      return {};
    }

    const badge = (verdict, min) => {
      const v = VERDICTS[verdict];
      return `<span class="badge v-${verdict}">${v.emoji} <span class="stamp">${v.label}</span>${min ? ` · ${min} хв` : ""}</span>`;
    };

    const tile = ({ href, size = "normal", icon, label, sub, peek = null, extra = "", cls = "", i = 0, attrs = "" }) => `
    <a class="tile ${size} ${cls}" href="${href}" style="--i:${i}"${attrs}>
      ${extra}
      ${icon ? `<div class="icon">${icon}</div>` : "<div></div>"}
      ${peek ? `<ul class="peek">${peek.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
      <div>
        <div class="label">${esc(label)}</div>
        ${sub ? `<div class="sub">${esc(sub)}</div>` : ""}
      </div>
    </a>`;

    // Головна сторінка в стрічці «Випадкова теорія» показує цю, доки не підхопить JS
    const liveFace = ({ cat, t }, href, extraCls = "") => `
        <div class="face${extraCls}">
          <div class="kicker">${cat.icon} Випадкова теорія · ${esc(cat.title)}</div>
          <div class="big">${esc(t.title)}</div>
        </div>`;

    // Легенда вердиктів — водночас фільтр: кнопка показує всі теорії з цим вердиктом (оживляє app.js)
    const legend = () => {
      const n = {};
      all.forEach(({ t }) => { n[t.verdict] = (n[t.verdict] || 0) + 1; });
      return `<div class="legend" role="group" aria-label="Теорії за вердиктом">${Object.entries(VERDICTS)
        .map(([k, v]) => `<button type="button" class="vf" data-verdict="${k}" aria-pressed="false" aria-controls="vf-results">${v.emoji} ${v.label}<span>${n[k] || 0}</span></button>`).join("")}</div>
      <div class="vf-results" id="vf-results" hidden></div>`;
    };

    // Усі теорії з одним вердиктом — для фільтра на головній
    const verdictList = (verdict, href) => {
      const v = VERDICTS[verdict];
      const list = all.filter(({ t }) => t.verdict === verdict);
      return `<h2>${v.emoji} ${v.label}: ${list.length} ${plural(list.length, "теорія", "теорії", "теорій")}</h2>
        <div class="grid">${list.map((x, i) => theoryTile(x, href, "wide", Math.min(i, 12))).join("")}</div>`;
    };

    // Підвал на кожній сторінці: усі напрямки — для навігації і для пошукових роботів
    const footer = (href) => `
      <footer class="foot">
        <nav class="foot-cats" aria-label="Напрямки">${CATALOG.map((c) =>
          `<a href="${href(paths.cat(c))}">${c.icon} ${esc(c.title)}</a>`).join("")}</nav>
        <div class="foot-links">
          ${DONATE ? donateLink("🤝 Підтримати проєкт") : ""}
          <a href="${href(paths.about())}">ℹ️ Про проєкт і методологія</a>
          <a href="${ISSUE}" target="_blank" rel="noopener" data-ev="ext-report-error">✍️ Повідомити про помилку</a>
          <a href="${REPO}" target="_blank" rel="noopener">🐙 Проєкт на GitHub</a>
        </div>
      </footer>`;

    // Час читання: ~180 слів на хвилину
    // У легкому catalog.js готове число лежить у t.min
    function readMin(t) {
      if (t.min) return t.min;
      const words = JSON.stringify([t.essence, t.origin, t.timeline, t.deep, t.claims, t.whyBelieve, t.verdictNote, t.facts])
        .split(/\s+/).length;
      return Math.max(1, Math.round(words / 180));
    }

    const theoryTile = ({ t }, href, size, i) => tile({
      href: href(paths.theory(t)),
      size,
      label: t.title,
      sub: t.short,
      cls: "theory",
      extra: badge(t.verdict, t.deep || t.min ? readMin(t) : 0),
      i,
    });

    const randomAttrs = ' data-random="1"';

    function home(href, liveIdx = 0) {
      const total = all.length;
      const tiles = CATALOG.map((cat, i) => {
        const n = cat.subs.reduce((a, s) => a + s.theories.length, 0);
        return tile({
          href: href(paths.cat(cat)),
          size: cat.size,
          icon: cat.icon,
          label: cat.title,
          sub: cat.size === "normal" ? null : cat.desc,
          // Велика плитка не порожня: кілька теорій напрямку — по одній з перших підрівнів
          peek: cat.size === "large" ? cat.subs.slice(0, 3).map((s) => s.theories[0] && s.theories[0].title).filter(Boolean) : null,
          extra: `<span class="count">${n}</span>`,
          i: i + 2,
        });
      });
      const live = all[liveIdx % all.length];
      tiles.splice(1, 0, `
      <a class="tile wide live" id="live" href="${href(paths.theory(live.t))}" style="--i:1">${liveFace(live)}
      </a>`);
      tiles.push(`
      <a class="tile wide stat" href="${href("")}#random"${randomAttrs} style="--i:${CATALOG.length + 2}">
        <div class="num">${total}</div>
        <div><div class="label">${plural(total, "теорія", "теорії", "теорій")}</div>
        <div class="sub">🎲 натисни — отримаєш випадкову</div></div>
      </a>`);

      return {
        title: HOME_TITLE,
        crumbs: [],
        back: null,
        html: `<div class="grid">${tiles.join("")}</div>${legend()}
      <section class="about">
        <h2>Про каталог</h2>
        <p>${total} теорій змов українською — від висадки на Місяць до біолабораторій. Для кожної: що стверджують прихильники, звідки взялася, хронологія, розбір аргументів «кажуть — насправді», чому в це вірять і чесний вердикт із джерелами.</p>
        <p class="more"><a href="${href(paths.about())}">Як ми перевіряємо і хто робить каталог →</a></p>
      </section>${footer(href)}`,
      };
    }

    function category(cat, href) {
      const tiles = cat.subs.map((sub, i) =>
        tile({
          href: href(paths.sub(cat, sub)),
          size: i === 0 ? "large" : "wide",
          icon: sub.icon,
          label: sub.title,
          sub: sub.theories.map((t) => t.title).join(" · "),
          extra: `<span class="count">${sub.theories.length}</span>`,
          i,
        }));
      return {
        title: cat.title,
        crumbs: [{ label: "Каталог", href: href("") }],
        back: href(""),
        html: `<div class="grid">${tiles.join("")}</div>${footer(href)}`,
      };
    }

    function sub(cat, sub, href) {
      const tiles = sub.theories.map((t, i) =>
        theoryTile({ t }, href, i === 0 ? "large" : "wide", i));
      return {
        title: sub.title,
        crumbs: [
          { label: "Каталог", href: href("") },
          { label: cat.title, href: href(paths.cat(cat)) },
        ],
        back: href(paths.cat(cat)),
        html: `<div class="grid">${tiles.join("")}</div>${footer(href)}`,
      };
    }

    function theory(cat, sub, t, href) {
      const v = VERDICTS[t.verdict];
      const d = t; // розширені поля живуть прямо в теорії
      const idx = sub.theories.indexOf(t);
      const prev = sub.theories[idx - 1];
      const next = sub.theories[idx + 1];
      const facts = t.facts || [];

      // Схожі: з деталей, інакше — сусіди з того ж підрівня
      const related = (d.related || sub.theories.filter((x) => x !== t).map((x) => x.id))
        .map((id) => INDEX[id]).filter(Boolean).slice(0, 4);

      // Розділи з якорями: з них же складається липкий зміст праворуч
      const toc = [];
      const section = (emoji, title, body, id, short) => {
        if (id) toc.push({ id, label: short || title });
        return `<section class="sec"${id ? ` id="${id}"` : ""}><h2><span class="em">${emoji}</span>${title}</h2>${body}</section>`;
      };

      const body = `
        <div class="hero">
          <div class="icon">${sub.icon}</div>
          <div>
            <p>${esc(t.short)}</p>
            ${t.deep ? `<div class="verdict">${readMin(t)} хв читання</div>` : ""}
          </div>
        </div>

        <div class="verdict-box verdict-top v-${t.verdict}" id="verdict">
          <div class="vemoji">${v.emoji}</div>
          <div>
            <div class="vkicker">Вердикт</div>
            <div class="vlabel">${v.label}</div>
            ${d.verdictNote ? `<p>${esc(d.verdictNote)}</p>` : ""}
          </div>
        </div>

        ${d.essence ? section("🧭", "Суть", `<div class="prose">${d.essence.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`, "essence") : ""}

        ${d.origin ? section("🕰️", "Звідки взялася", `
          <div class="origin">
            <div class="year">${esc(d.origin.year)}</div>
            <p>${esc(d.origin.text)}</p>
          </div>`, "origin", "Звідки") : ""}

        ${d.timeline ? section("📅", "Хронологія", `
          <ol class="timeline">${d.timeline.map((e, i) => `
            <li style="--i:${i}"><div class="tl-year">${esc(e.year)}</div><p>${esc(e.text)}</p></li>`).join("")}
          </ol>`, "timeline") : ""}

        ${d.deep ? section("🔬", "Розбір", d.deep.map((ch) => `
          <div class="chapter">
            <h3>${esc(ch.title)}</h3>
            <div class="prose">${ch.text.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
          </div>`).join(""), "deep") : ""}

        ${d.claims ? section("🗣️", "Кажуть — насправді", `
          <div class="claims">
            ${d.claims.map((c, i) => `
              <div class="claim" style="--i:${i}">
                <div class="say"><small>кажуть</small>${esc(c.claim)}</div>
                <div class="real"><small>насправді</small>${esc(c.answer)}</div>
              </div>`).join("")}
          </div>`, "claims") : ""}

        ${d.whyBelieve ? section("🧠", "Чому в це вірять", `
          <div class="prose">${d.whyBelieve.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`, "why", "Чому вірять") : ""}

        ${d.verdictNote ? `
          <div class="verdict-box v-${t.verdict}">
            <div class="vemoji">${v.emoji}</div>
            <div>
              <div class="vkicker">Підсумок</div>
              <div class="vlabel">${v.label}</div>
              <p>${esc(d.verdictNote)}</p>
            </div>
          </div>` : ""}

        ${section("🔎", "Цікаві факти", `
          <div class="facts">
            ${facts.map((f, i) => `
              <div class="fact" style="--i:${i}"><b>${String(i + 1).padStart(2, "0")}</b>${esc(f)}</div>
            `).join("")}
          </div>`, "facts")}

        ${d.culture ? section("🎬", "У культурі", `
          <div class="chips">${d.culture.map((c) => `<div class="chip">${esc(c)}</div>`).join("")}</div>`, "culture") : ""}

        ${related.length ? section("🧵", "Схожі теорії", `
          <div class="grid">${related.map((r, i) => theoryTile(r, href, "wide", i)).join("")}</div>`) : ""}

        ${d.sources ? section("📚", "Джерела", `
          <ol class="sources">${d.sources.map((s) =>
            `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join("")}</ol>`, "sources") : ""}

        ${DONATE ? `
          <aside class="donate">
            <div class="donate-em">🤝</div>
            <div>
              <p><b>Сподобався розбір?</b> Каталог робиться без реклами і спонсорів. Донат на банку допоможе додавати нові статті й зробити англійську версію.</p>
              ${donateLink("Підтримати на monobank →", "donate-btn")}
            </div>
          </aside>` : ""}

        <p class="made-by">Людина придумала, ШІ написав, людина перевірила. 👌</p>

        <div class="nav-row">
          ${prev ? `<a class="nav-btn" href="${href(paths.theory(prev))}">← ${esc(prev.title)}</a>` : ""}
          ${next ? `<a class="nav-btn" href="${href(paths.theory(next))}">${esc(next.title)} →</a>` : ""}
          <a class="nav-btn" href="${href("")}#random"${randomAttrs}>🎲 Випадкова теорія</a>
          <button class="nav-btn share-btn" type="button" data-share>🔗 Поділитися</button>
        </div>`;

      // Зміст і смужка прогресу оживають у app.js; без JS зміст — звичайні якорі
      const html = `
      <div class="read-progress" aria-hidden="true"><span></span></div>
      <div class="reading">
        <article class="detail">${body}
        </article>
        <nav class="toc" aria-label="Зміст статті">
          <div class="toc-title">Зміст</div>
          <ol>
            <li><a href="#verdict">${v.emoji} Вердикт</a></li>
            ${toc.map((x) => `<li><a href="#${x.id}">${esc(x.label)}</a></li>`).join("")}
          </ol>
        </nav>
      </div>${footer(href)}`;

      return {
        title: t.title,
        crumbs: [
          { label: "Каталог", href: href("") },
          { label: cat.title, href: href(paths.cat(cat)) },
          { label: sub.title, href: href(paths.sub(cat, sub)) },
        ],
        back: href(paths.sub(cat, sub)),
        html,
      };
    }

    function about(href) {
      const count = (v) => all.filter((x) => x.t.verdict === v).length;
      const deep = all.filter((x) => x.t.deep).length;
      const sources = all.reduce((a, x) => a + (x.t.sources || []).length, 0);
      const section = (emoji, title, body) =>
        `<section class="sec"><h2><span class="em">${emoji}</span>${title}</h2>${body}</section>`;
      const verdictDefs = {
        myth: "Спростовано доказами: експертизами, документами, науковими даними.",
        unproven: "Ні доведено, ні спростовано, або докази суперечливі. Чесно кажемо «невідомо».",
        partial: "Реальне ядро є, але теорія його сильно перебільшує або перекручує.",
        true: "Змова справді була й задокументована: розслідуваннями, судами, розсекреченими архівами.",
      };
      const html = `
      <article class="detail page-about">
        <div class="hero">
          <div class="icon">🔍</div>
          <div>
            <p>«Каталог змов» — некомерційний просвітницький проєкт українською. Ми розбираємо теорії змов спокійно і з джерелами: що стверджують прихильники, звідки це взялося і що кажуть факти.</p>
          </div>
        </div>

        <div class="stats">
          <div><b>${all.length}</b><span>${plural(all.length, "теорія", "теорії", "теорій")}</span></div>
          <div><b>${CATALOG.length}</b><span>напрямків</span></div>
          <div><b>${deep}</b><span>поглиблених статей</span></div>
          <div><b>${sources}</b><span>посилань на джерела</span></div>
        </div>

        ${section("🎯", "Навіщо", `<div class="prose">
          <p>Теорії змов — не лише курйоз. Частина з них — інструмент пропаганди: заперечення Голодомору, вигадки про «біолабораторії», брехня про Бучу і MH17 роками просуваються, щоб виправдати війну проти України. Інші підривають довіру до медицини, науки й інституцій.</p>
          <p>Ми не глузуємо з людей, які в це вірять. Ми викладаємо аргументи прихильників у найсильнішій формі і відповідаємо фактами — так, щоб читач міг перевірити кожне твердження сам.</p>
        </div>`)}

        ${section("⚖️", "Як ми ставимо вердикт", `
          <div class="claims">${Object.entries(VERDICTS).map(([k, v], i) => `
            <div class="claim" style="--i:${i}">
              <div class="say"><small>вердикт</small>${v.emoji} ${esc(v.label)} · ${count(k)}</div>
              <div class="real"><small>що означає</small>${esc(verdictDefs[k] || "")}</div>
            </div>`).join("")}
          </div>
          <div class="prose"><p>Вердикт — про головне твердження теорії, а не про окремі деталі. Ми не боїмося вердиктів «правда» і «частково правда»: справжні змови (як-от <a href="${href(paths.theory({ id: "tuskegee" }))}">Таскігізький експеримент</a> чи <a href="${href(paths.theory({ id: "mk-ultra" }))}">МК-Ультра</a>) теж є в каталозі. Під кожним вердиктом — коротке пояснення, чому саме такий.</p></div>`)}

        ${section("📚", "Джерела", `<div class="prose">
          <p>Кожен факт має бути перевірюваним. Спираємося на офіційні документи, судові рішення, наукові публікації, авторитетні медіа й енциклопедії. Посилання — внизу кожної повної статті.</p>
          <p>Ми принципово не використовуємо російські джерела, сервіси і продукти. Якщо цифра чи дата сумнівна — пом'якшуємо формулювання («близько», «за оцінками») або прибираємо її.</p>
        </div>`)}

        ${section("🛠️", "Виправлення", `<div class="prose">
          <p>Помиляються всі. Якщо ви знайшли неточність, застаріле посилання чи маєте краще джерело — <a href="${ISSUE}" target="_blank" rel="noopener" data-ev="ext-report-error">напишіть нам на GitHub</a>. Ми перевіряємо кожне повідомлення і виправляємо текст. Уся історія змін відкрита в <a href="${REPO}/commits/main" target="_blank" rel="noopener">публічному репозиторії</a>.</p>
        </div>`)}

        ${DONATE ? section("🤝", "Підтримати", `<div class="prose">
          <p>Каталог існує на ентузіазмі автора. Донати йдуть на нові статті, перевірку фактів, англійську версію і матеріали для вчителів.</p>
          <p>${donateLink("Підтримати на monobank →", "donate-btn")}</p>
        </div>`) : ""}

        ${section("👥", "Хто робить", `<div class="prose">
          <p>Каталог — частина незалежного проєкту <a href="https://calmnessuniverse.art/">Calmness Universe</a>. Він не має реклами, політичних чи корпоративних спонсорів і не збирає персональних даних: статистика відвідувань анонімна, без cookies.</p>
          <p>Зв'язок, пропозиції співпраці й виправлення — через <a href="${ISSUE}" target="_blank" rel="noopener" data-ev="ext-report-error">GitHub</a>.</p>
        </div>`)}
      </article>${footer(href)}`;
      return {
        title: "Про проєкт",
        crumbs: [{ label: "Каталог", href: href("") }],
        back: href(""),
        html,
      };
    }

    function page(p, href, opts = {}) {
      if (p.about) return about(href);
      if (p.t) return theory(p.cat, p.sub, p.t, href);
      if (p.sub) return sub(p.cat, p.sub, href);
      if (p.cat) return category(p.cat, href);
      return home(href, opts.liveIdx);
    }

    // Заголовок вкладки / <title>
    function docTitle(p) {
      if (p.about) return `Про проєкт і методологія | ${HOME_TITLE}`;
      if (p.t) return `${p.t.title} — розбір теорії змови | ${HOME_TITLE}`;
      if (p.sub) return `${p.sub.title}: теорії змов | ${HOME_TITLE}`;
      if (p.cat) return `${p.cat.title}: теорії змов | ${HOME_TITLE}`;
      return `${HOME_TITLE}: ${all.length} теорій змов українською — правда чи міф`;
    }

    const crumbsHtml = (crumbs) => crumbs
      .map((c) => `<a href="${c.href}">${esc(c.label)}</a>`)
      .join('<span class="sep">›</span>');

    return { all, INDEX, resolve, page, docTitle, crumbsHtml, liveFace, readMin, verdictList, esc, paths, HOME_TITLE };
  }

  const api = { create, esc, paths, HOME_TITLE, RESERVED };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Render = api;
})(this);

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

  // Пояснення вердикту до цієї довжини потрапляють у легкий catalog.js — для випадкової стіни на головній
  const NOTE_MAX = 170;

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

    // Фігура = вердикт: трикутник — міф, чверть кола — не доведено, пів кола — частково, коло — правда.
    const shape = (verdict) => `<i class="s v-${verdict}"></i>`;

    // Підсумок набору: скільки теорій отримали кожен вердикт
    const tally = (theories) => {
      const n = Object.keys(VERDICTS).map((k) => [k, theories.filter((t) => t.verdict === k).length]).filter((x) => x[1]);
      return `<div class="tally" role="img" aria-label="${n.map(([k, c]) => `${VERDICTS[k].label}: ${c}`).join(", ")}">${
        n.map(([k, c]) => `<span>${shape(k)}${c}</span>`).join("")}</div>`;
    };

    // Картка напрямку чи підрівня: теорії всередині названі, фігура біля назви — вердикт
    const card = ({ href, icon, label, sub, theories, list }) => `
    <a class="card" href="${href}">
      <div class="card-top"><span class="icon">${icon}</span><div class="label">${esc(label)}</div></div>
      ${sub ? `<div class="sub">${esc(sub)}</div>` : ""}
      <ul class="peek">${list.map((t) => `<li>${shape(t.verdict)}<span>${esc(t.title)}</span></li>`).join("")}</ul>
      <div class="card-foot"><span>${theories.length} ${plural(theories.length, "теорія", "теорії", "теорій")}</span>${tally(theories)}</div>
    </a>`;

    // Випадкова теорія на головній: зібрана сторінка показує першу, app.js одразу підставляє іншу
    const liveFace = ({ cat, t }) => `
        <div class="live-text">
          <div class="kicker">Випадкова теорія · ${esc(cat.title)}</div>
          <div class="big">${esc(t.title)}</div>
          <p>${esc(t.short)}</p>
          <div class="ask">Правда чи міф?</div>
        </div>
        <div class="live-art" aria-hidden="true">${Object.entries(VERDICTS).map(([k, v]) => `<div>${shape(k)}<span>${v.label}</span></div>`).join("")}</div>`;

    // Стіна на головній: що кажуть і що насправді. Колір і фігура — вердикт.
    // Цей набір іде у зібрану сторінку (для пошуковиків і без JS); app.js щозаходу підставляє випадкові теорії через pickWall
    const WALL = [
      ["moon-landing", "Висадки на Місяць не було", "На Землю привезли 382 кг місячного ґрунту, і його вивчали лабораторії по всьому світу. А СРСР, який стежив за місіями, обману так і не викрив.", "big"],
      ["mk-ultra", "ЦРУ вчилося керувати свідомістю", "Програму «МК-Ультра» визнали і ЦРУ, і Конгрес США."],
      ["area51", "У Зоні 51 ховають прибульців", "База справді береже секрети — але військові."],
      ["wow-signal", "Сигнал «Вау!» надіслали прибульці", "Його досі не пояснили, але він жодного разу не повторився."],
      ["vaccines-autism", "Вакцини викликають аутизм", "Статтю Вейкфілда визнано шахрайством і відкликано."],
      ["chornobyl-cover", "Жертв Чорнобиля приховали", "У 1986 році — справді: СРСР офіційно визнав 31 загиблого. Нині дані відкриті, а оцінки різняться через методики.", "wide"],
      ["sugar", "Провину цукру звалили на жири", "Цукрова індустрія заплатила гарвардським науковцям за потрібний їй огляд."],
      ["jfk", "Кеннеді вбив не одинак", "Розслідування вказують на Освальда, але суперечка триває досі."],
    ];
    // Випадкова стіна: ті самі плитки, що й у WALL, тож по дві теорії кожного вердикту і однакові кольори не злипаються.
    // Беремо лише теорії, чий текст влізе у плитку; skip — id, яких не показувати (нещодавно показані)
    const FIT = { // найдовша назва, найдовше слово в ній, найдовше пояснення
      big: [26, 11, NOTE_MAX], wide: [34, 14, NOTE_MAX], "": [36, 12, 120],
    };
    const shuffle = (list) => {
      const a = [...list];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const pickWall = (skip = []) => {
      const kinds = Object.keys(VERDICTS);
      const mixed = shuffle(kinds);
      const pool = shuffle(all.map((x) => x.t));
      const used = new Set(skip);
      return WALL.filter((w) => INDEX[w[0]]).map((slot) => {
        const size = slot[3] || "";
        const verdict = mixed[kinds.indexOf(INDEX[slot[0]].t.verdict)];
        const [title, word, note] = FIT[size];
        const t = pool.find((x) => x.verdict === verdict && !used.has(x.id)
          && x.verdictNote && x.verdictNote.length <= note && x.title.length <= title
          && x.title.split(/[\s-]+/).every((w) => w.length <= word));
        if (!t) return slot;
        used.add(t.id);
        return [t.id, t.title, t.verdictNote, size];
      });
    };
    const wall = (href, items = WALL) => `<div class="wall" id="wall">${items.filter((w) => INDEX[w[0]]).map(([id, say, real, size = ""]) => {
      const { t } = INDEX[id];
      return `
      <a class="brick ${size} v-${t.verdict}" href="${href(paths.theory(t))}">
        <span class="brick-v">${shape(t.verdict)}${VERDICTS[t.verdict].label}</span>
        <strong>${esc(say)}</strong>
        <span class="brick-real">${esc(real)}</span>
      </a>`;
    }).join("")}</div>`;

    const MEANING = {
      myth: "Спростовано доказами",
      unproven: "Ні доведено, ні спростовано",
      partial: "Є реальне ядро, але його перебільшують",
      true: "Змова була, і це задокументовано",
    };

    // Легенда вердиктів — водночас фільтр: кнопка показує всі теорії з цим вердиктом (оживляє app.js)
    const legend = () => `<div class="legend" role="group" aria-label="Теорії за вердиктом">${Object.entries(VERDICTS)
        .map(([k, v]) => `<button type="button" class="vf v-${k}" data-verdict="${k}" aria-pressed="false" aria-controls="vf-results">${shape(k)}<b>${all.filter((x) => x.t.verdict === k).length}</b><span>${v.label}</span><small>${MEANING[k] || ""}</small></button>`).join("")}</div>
      <div class="vf-results" id="vf-results" hidden></div>`;

    // Усі теорії з одним вердиктом — для фільтра на головній
    const verdictList = (verdict, href) => {
      const v = VERDICTS[verdict];
      const list = all.filter(({ t }) => t.verdict === verdict);
      return `<h2>${v.label}: ${list.length} ${plural(list.length, "теорія", "теорії", "теорій")}</h2>
        <div class="rows">${list.map((x) => theoryRow(x, href)).join("")}</div>`;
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

    // Теорія в списку — рядок на всю ширину
    const theoryRow = ({ t }, href) => {
      const min = t.deep || t.min ? readMin(t) : 0;
      return `
    <a class="row v-${t.verdict}" href="${href(paths.theory(t))}">
      ${shape(t.verdict)}
      <span class="row-title">${esc(t.title)}</span>
      <span class="row-sub">${esc(t.short)}</span>
      <span class="row-meta"><span>${VERDICTS[t.verdict].label}</span>${min ? `<span>${min} хв</span>` : ""}</span>
    </a>`;
    };

    const randomAttrs = ' data-random="1"';

    function home(href, liveIdx = 0) {
      const total = all.length;
      const cards = CATALOG.map((cat) => {
        const theories = cat.subs.flatMap((s) => s.theories);
        // По одній теорії з перших чотирьох підрівнів — щоб було видно, про що напрямок
        return card({
          href: href(paths.cat(cat)), icon: cat.icon, label: cat.title, sub: cat.desc, theories,
          list: cat.subs.slice(0, 4).map((s) => s.theories[0]).filter(Boolean),
        });
      });
      const live = all[liveIdx % all.length];

      return {
        title: HOME_TITLE,
        crumbs: [],
        back: null,
        html: `<p class="lead">${total} ${plural(total, "теорія", "теорії", "теорій")} змов українською: що стверджують, звідки це взялося і що кажуть факти.</p>
      ${wall(href)}
      ${legend()}
      <div class="cards">${cards.join("")}</div>
      <a class="live" id="live" href="${href(paths.theory(live.t))}">${liveFace(live)}
      </a>
      <section class="about">
        <h2>Про каталог</h2>
        <p>${total} теорій змов українською — від висадки на Місяць до біолабораторій. Для кожної: що стверджують прихильники, звідки взялася, хронологія, розбір аргументів «кажуть — насправді», чому в це вірять і чесний вердикт із джерелами.</p>
        <p class="more"><a href="${href(paths.about())}">Як ми перевіряємо і хто робить каталог →</a></p>
      </section>${footer(href)}`,
      };
    }

    function category(cat, href) {
      const cards = cat.subs.map((sub) => card({
        href: href(paths.sub(cat, sub)), icon: sub.icon, label: sub.title, theories: sub.theories, list: sub.theories,
      }));
      return {
        title: cat.title,
        crumbs: [{ label: "Каталог", href: href("") }],
        back: href(""),
        html: `<div class="cards subs">${cards.join("")}</div>${footer(href)}`,
      };
    }

    function sub(cat, sub, href) {
      return {
        title: sub.title,
        crumbs: [
          { label: "Каталог", href: href("") },
          { label: cat.title, href: href(paths.cat(cat)) },
        ],
        back: href(paths.cat(cat)),
        html: `<div class="rows">${sub.theories.map((t) => theoryRow({ t }, href)).join("")}</div>${footer(href)}`,
      };
    }

    // Фото з Вікісховища: пряме посилання на upload.wikimedia.org, під ним — автор і ліцензія (цього вимагають CC)
    // Якщо файл зник із Вікісховища, onerror прибирає весь блок
    const photo = (p) => {
      if (!p) return "";
      const by = [p.author, p.license].filter(Boolean).map(esc);
      if (p.licenseUrl && p.license) by[by.length - 1] = `<a href="${esc(p.licenseUrl)}" target="_blank" rel="noopener">${esc(p.license)}</a>`;
      // Вікімедіа віддає лише стандартні ширини мініатюр; для телефона досить 500
      const small = p.src.includes("/960px-") ? ` srcset="${esc(p.src.replace("/960px-", "/500px-"))} 500w, ${esc(p.src)} 960w" sizes="(min-width: 784px) 720px, calc(100vw - 32px)"` : "";
      return `
        <figure class="photo">
          <img src="${esc(p.src)}"${small} width="${p.w}" height="${p.h}" alt="${esc(p.caption)}" decoding="async" onerror="this.parentNode.remove()">
          <figcaption>${esc(p.caption)} <span>Фото: ${by.join(", ")}, <a href="${esc(p.page)}" target="_blank" rel="noopener">Вікісховище</a></span></figcaption>
        </figure>`;
    };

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
      const section = (title, body, id, short) => {
        if (id) toc.push({ id, label: short || title });
        return `<section class="sec"${id ? ` id="${id}"` : ""}><h2>${title}</h2>${body}</section>`;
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
          <div class="vpanel">
            <div class="vkicker">Вердикт</div>
            <div class="vlabel">${v.label}</div>
            ${shape(t.verdict)}
          </div>
          ${d.verdictNote ? `<p>${esc(d.verdictNote)}</p>` : ""}
        </div>

        ${photo(d.photo)}

        ${d.essence ? section("Суть", `<div class="prose">${d.essence.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`, "essence") : ""}

        ${d.origin ? section("Звідки взялася", `
          <div class="origin">
            <div class="year">${esc(d.origin.year)}</div>
            <p>${esc(d.origin.text)}</p>
          </div>`, "origin", "Звідки") : ""}

        ${d.timeline ? section("Хронологія", `
          <ol class="timeline">${d.timeline.map((e) => `
            <li><div class="tl-year">${esc(e.year)}</div><p>${esc(e.text)}</p></li>`).join("")}
          </ol>`, "timeline") : ""}

        ${d.deep ? section("Розбір", d.deep.map((ch) => `
          <div class="chapter">
            <h3>${esc(ch.title)}</h3>
            <div class="prose">${ch.text.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
          </div>`).join(""), "deep") : ""}

        ${d.claims ? section("Кажуть — насправді", `
          <div class="claims">
            ${d.claims.map((c) => `
              <div class="claim">
                <div class="say"><small>кажуть</small>${esc(c.claim)}</div>
                <div class="real"><small>насправді</small>${esc(c.answer)}</div>
              </div>`).join("")}
          </div>`, "claims") : ""}

        ${d.whyBelieve ? section("Чому в це вірять", `
          <div class="prose">${d.whyBelieve.map((p) => `<p>${esc(p)}</p>`).join("")}</div>`, "why", "Чому вірять") : ""}

        ${d.verdictNote ? `
          <div class="verdict-box v-${t.verdict}">
            <div class="vpanel">
            <div class="vkicker">Підсумок</div>
            <div class="vlabel">${v.label}</div>
            ${shape(t.verdict)}
          </div>
          ${d.verdictNote ? `<p>${esc(d.verdictNote)}</p>` : ""}
        </div>` : ""}

        ${section("Цікаві факти", `
          <div class="facts">
            ${facts.map((f) => `
              <div class="fact">${esc(f)}</div>
            `).join("")}
          </div>`, "facts")}

        ${d.culture ? section("У культурі", `
          <div class="chips">${d.culture.map((c) => `<div class="chip">${esc(c)}</div>`).join("")}</div>`, "culture") : ""}

        ${related.length ? section("Схожі теорії", `
          <div class="rows compact">${related.map((r) => theoryRow(r, href)).join("")}</div>`) : ""}

        ${d.sources ? section("Джерела", `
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
            <li><a href="#verdict">Вердикт</a></li>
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
      const section = (title, body) =>
        `<section class="sec"><h2>${title}</h2>${body}</section>`;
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

        ${section("Навіщо", `<div class="prose">
          <p>Теорії змов — не лише курйоз. Частина з них — інструмент пропаганди: заперечення Голодомору, вигадки про «біолабораторії», брехня про Бучу і MH17 роками просуваються, щоб виправдати війну проти України. Інші підривають довіру до медицини, науки й інституцій.</p>
          <p>Ми не глузуємо з людей, які в це вірять. Ми викладаємо аргументи прихильників у найсильнішій формі і відповідаємо фактами — так, щоб читач міг перевірити кожне твердження сам.</p>
        </div>`)}

        ${section("Як ми ставимо вердикт", `
          <div class="claims">${Object.entries(VERDICTS).map(([k, v]) => `
            <div class="claim">
              <div class="say"><small>вердикт</small>${esc(v.label)} · ${count(k)}</div>
              <div class="real"><small>що означає</small>${esc(verdictDefs[k] || "")}</div>
            </div>`).join("")}
          </div>
          <div class="prose"><p>Вердикт — про головне твердження теорії, а не про окремі деталі. Ми не боїмося вердиктів «правда» і «частково правда»: справжні змови (як-от <a href="${href(paths.theory({ id: "tuskegee" }))}">Таскігізький експеримент</a> чи <a href="${href(paths.theory({ id: "mk-ultra" }))}">МК-Ультра</a>) теж є в каталозі. Під кожним вердиктом — коротке пояснення, чому саме такий.</p></div>`)}

        ${section("Джерела", `<div class="prose">
          <p>Кожен факт має бути перевірюваним. Спираємося на офіційні документи, судові рішення, наукові публікації, авторитетні медіа й енциклопедії. Посилання — внизу кожної повної статті.</p>
          <p>Ми принципово не використовуємо російські джерела, сервіси і продукти. Якщо цифра чи дата сумнівна — пом'якшуємо формулювання («близько», «за оцінками») або прибираємо її.</p>
        </div>`)}

        ${section("Виправлення", `<div class="prose">
          <p>Помиляються всі. Якщо ви знайшли неточність, застаріле посилання чи маєте краще джерело — <a href="${ISSUE}" target="_blank" rel="noopener" data-ev="ext-report-error">напишіть нам на GitHub</a>. Ми перевіряємо кожне повідомлення і виправляємо текст. Уся історія змін відкрита в <a href="${REPO}/commits/main" target="_blank" rel="noopener">публічному репозиторії</a>.</p>
        </div>`)}

        ${DONATE ? section("Підтримати", `<div class="prose">
          <p>Каталог існує на ентузіазмі автора. Донати йдуть на нові статті, перевірку фактів, англійську версію і матеріали для вчителів.</p>
          <p>${donateLink("Підтримати на monobank →", "donate-btn")}</p>
        </div>`) : ""}

        ${section("Хто робить", `<div class="prose">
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

    return { all, INDEX, resolve, page, docTitle, crumbsHtml, liveFace, wall, pickWall, readMin, verdictList, esc, paths, HOME_TITLE };
  }

  const api = { create, esc, paths, HOME_TITLE, RESERVED, NOTE_MAX };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Render = api;
})(this);

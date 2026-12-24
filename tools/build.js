// Збирає сайт у dist/: окрема статична сторінка для кожного напрямку, підрівня і теорії
// (з повним текстом, мета-тегами і JSON-LD), плюс sitemap.xml.
//   node tools/build.js            → dist/
//   node tools/build.js --out site → site/
// Пошуковики не індексують адреси після «#», тому без цього кроку Google бачить лише головну.
const vm = require("vm"), fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const Render = require("../render.js");

const SITE = "https://calmnessuniverse.art/conspiracytheories/";
const OG_IMAGE = SITE + "og.png";
const ROOT_SITE = "https://calmnessuniverse.art/";
const ORG_ID = ROOT_SITE + "#organization";
const SITE_ID = SITE + "#website";
const ORG = {
  "@type": "Organization", "@id": ORG_ID, name: "Calmness Universe", url: ROOT_SITE,
  logo: { "@type": "ImageObject", url: ROOT_SITE + "favicon.svg" },
  sameAs: ["https://github.com/kbdstorage002/conspiracytheories"],
};
const ORG_REF = { "@id": ORG_ID };
const SITE_REF = { "@id": SITE_ID };
const IMAGE = { "@type": "ImageObject", url: OG_IMAGE, width: 1200, height: 630 };
// Шкала для ClaimReview: 1 — неправда, 5 — правда. «Не доведено» лишається без числа, лише з назвою.
const RATING = { myth: 1, partial: 3, true: 5 };
const BASE_KEYWORDS = ["теорії змов", "теорія змови", "конспірологія", "фактчекінг", "правда чи міф"];

const root = path.join(__dirname, "..");
const outArg = process.argv.indexOf("--out");
const OUT = path.resolve(root, outArg > -1 ? process.argv[outArg + 1] : "dist");

const template = fs.readFileSync(path.join(root, "index.html"), "utf8");
const dataFiles = [...template.matchAll(/src="(data\/[^"?]+)/g)].map((m) => m[1]);

// ---------- дані ----------
const ctx = { window: {} }; vm.createContext(ctx);
const fileOf = {}; // id напрямку → файл даних (для дат із git)
for (const f of dataFiles) {
  const before = (ctx.window.CATALOG || []).length;
  vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f });
  for (const c of (ctx.window.CATALOG || []).slice(before)) fileOf[c.id] = f;
}
const { CATALOG, VERDICTS } = ctx.window;
const R = Render.create(CATALOG, VERDICTS);
const { esc } = Render;

// ---------- легкий індекс для браузера ----------
// Зібрані сторінки вже містять повний текст, тож браузеру потрібна лише структура каталогу:
// для навігації, пошуку, випадкової теорії і старих адрес #/…. Повні дані (~3 МБ) лишаються у збірці.
const light = CATALOG.map((c) => ({
  id: c.id, title: c.title, icon: c.icon, size: c.size, desc: c.desc,
  subs: c.subs.map((s) => ({
    id: s.id, title: s.title, icon: s.icon,
    theories: s.theories.map((t) => ({ id: t.id, title: t.title, verdict: t.verdict, short: t.short, ...((t.verdictNote || "").length <= Render.NOTE_MAX ? { verdictNote: t.verdictNote } : {}), ...(t.deep ? { min: R.readMin(t) } : {}) })),
  })),
}));
const catalogJs = `// Згенеровано tools/build.js з data/*.js — не редагувати\nwindow.CATALOG=${JSON.stringify(light)};\nwindow.VERDICTS=${JSON.stringify(VERDICTS)};\n`;
const catalogVer = require("crypto").createHash("sha1").update(catalogJs).digest("hex").slice(0, 8);
// У шаблоні сторінок замість окремих файлів даних — один catalog.js
let firstData = true;
const pageTemplate = template.replace(/[ \t]*<script src="data\/[^"]+"><\/script>\n/g, (m) => {
  if (!firstData) return "";
  firstData = false;
  return m.replace(/data\/[^"]+/, `catalog.js?v=${catalogVer}`);
}).replace(/<!-- Дані:[^>]*-->/, "<!-- Легкий каталог без повного тексту: сторінки вже зібрані -->")
  // Версія кожного файлу — хеш його вмісту: змінився файл → браузер бере новий, не змінився → бере з кешу.
  // Вручну ?v= ніде писати не треба.
  .replace(/(src|href)="((?:styles\.css|app\.js|render\.js))(?:\?v=[^"]*)?"/g, (m, attr, f) => {
    const ver = require("crypto").createHash("sha1").update(fs.readFileSync(path.join(root, f))).digest("hex").slice(0, 8);
    return `${attr}="${f}?v=${ver}"`;
  });

// ---------- дати з git ----------
const gitDate = (args) => {
  try { return execSync(`git log --format=%cI ${args}`, { cwd: root, encoding: "utf8" }).trim().split("\n").filter(Boolean); }
  catch (e) { return []; }
};
const NOW = new Date().toISOString();
const dates = {};
for (const [catId, f] of Object.entries(fileOf)) {
  const log = gitDate(`-- ${f}`);
  dates[catId] = { modified: log[0] || NOW, published: log[log.length - 1] || NOW };
}
const siteModified = Object.values(dates).map((d) => d.modified).sort().pop() || NOW;

// ---------- допоміжне ----------
const clip = (s, n = 160) => {
  s = s.replace(/\s+/g, " ").trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,.;:—–-]+$/, "") + "…";
};
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;
const breadcrumbs = (url, items) => ({
  "@type": "BreadcrumbList", "@id": url + "#breadcrumbs",
  itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
});
const itemList = (url, items) => ({
  "@type": "ItemList", "@id": url + "#list", numberOfItems: items.length,
  itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, url: it.url })),
});
const uniq = (arr) => [...new Map(arr.filter(Boolean).map((k) => [k.toLowerCase(), k])).values()];
// Усі слова тексту теорії (без службових полів) — для wordCount
const words = (v, key) => {
  if (["id", "verdict", "related", "sources", "photo"].includes(key)) return 0;
  if (typeof v === "string") return v.split(/\s+/).filter(Boolean).length;
  if (Array.isArray(v)) return v.reduce((a, x) => a + words(x), 0);
  if (v && typeof v === "object") return Object.entries(v).reduce((a, [k, x]) => a + words(x, k), 0);
  return 0;
};
const website = (description) => ({
  "@type": "WebSite", "@id": SITE_ID, name: R.HOME_TITLE, alternateName: "Каталог теорій змов",
  url: SITE, inLanguage: "uk", description, publisher: ORG_REF,
});
const webPage = (type, url, name, description, extra = {}) => ({
  "@type": type, "@id": url + "#webpage", url, name, description, inLanguage: "uk",
  isPartOf: SITE_REF, primaryImageOfPage: IMAGE, ...extra,
});
const graph = (...nodes) => ({ "@context": "https://schema.org", "@graph": [ORG, ...nodes] });

// ---------- сторінки ----------
const pages = [];
pages.push({ rel: "", p: {}, desc: null, type: "website", modified: siteModified });
pages.push({ rel: R.paths.about(), p: { about: true }, modified: siteModified });
for (const cat of CATALOG) {
  pages.push({ rel: R.paths.cat(cat), p: { cat }, modified: dates[cat.id].modified });
  for (const sub of cat.subs) {
    pages.push({ rel: R.paths.sub(cat, sub), p: { cat, sub }, modified: dates[cat.id].modified });
    for (const t of sub.theories) pages.push({ rel: R.paths.theory(t), p: { cat, sub, t }, modified: dates[cat.id].modified });
  }
}

function meta({ rel, p, modified }) {
  const url = SITE + rel;
  const crumbItems = [{ name: R.HOME_TITLE, url: SITE }];
  if (p.cat) crumbItems.push({ name: p.cat.title, url: SITE + R.paths.cat(p.cat) });
  if (p.sub) crumbItems.push({ name: p.sub.title, url: SITE + R.paths.sub(p.cat, p.sub) });
  if (p.t) crumbItems.push({ name: p.t.title, url });
  const homeDescription = `Каталог теорій змов українською: що стверджують, звідки взялося, що кажуть факти — і чесний вердикт. ${R.all.length} теорій у ${CATALOG.length} напрямках.`;

  if (p.about) {
    const description = "Хто і як робить «Каталог змов»: методологія вердиктів, вимоги до джерел, політика виправлень і незалежність проєкту.";
    return { title: R.docTitle(p), ogTitle: `Про проєкт — ${R.HOME_TITLE}`, description, url, type: "website",
      keywords: [...BASE_KEYWORDS, "методологія фактчекінгу", "як перевіряти факти", "Calmness Universe"],
      ld: graph(website(homeDescription),
        webPage("AboutPage", url, "Про проєкт і методологія", description, { about: ORG_REF, mainEntity: ORG_REF, dateModified: modified, breadcrumb: { "@id": url + "#breadcrumbs" } }),
        breadcrumbs(url, [{ name: R.HOME_TITLE, url: SITE }, { name: "Про проєкт", url }])) };
  }
  if (p.t) {
    const t = p.t, v = VERDICTS[t.verdict];
    const description = clip(`${t.short} Вердикт: ${v.label}. ${t.verdictNote || ""}`);
    const d = dates[p.cat.id];
    // Розділи поглибленої статті — теж ключові слова: за ними шукають конкретні аспекти теорії
    const chapters = (t.deep || []).map((ch) => ch.title);
    const keywords = uniq([t.title, `${t.title} — правда чи міф`, t.timeline ? `${t.title}: хронологія` : null, p.sub.title, p.cat.title, ...chapters, ...BASE_KEYWORDS, `вердикт: ${v.label.toLowerCase()}`]);
    const sources = (t.sources || []).map((s) => ({ "@type": "CreativeWork", name: s.title, url: s.url }));
    const rating = { "@type": "Rating", alternateName: v.label, bestRating: 5, worstRating: 1 };
    if (RATING[t.verdict]) rating.ratingValue = RATING[t.verdict];
    return {
      title: R.docTitle(p), ogTitle: `${t.title} — ${v.emoji} ${v.label}`, description, url, type: "article",
      keywords, section: p.cat.title, published: d.published, modified: d.modified,
      ld: graph(website(homeDescription),
        webPage("WebPage", url, R.docTitle(p), description, { breadcrumb: { "@id": url + "#breadcrumbs" }, datePublished: d.published, dateModified: d.modified }),
        {
          "@type": "Article", "@id": url + "#article",
          headline: t.title.slice(0, 110),
          alternativeHeadline: `${t.title}: правда чи міф? Розбір теорії змови`,
          description, abstract: t.short,
          inLanguage: "uk", url, mainEntityOfPage: { "@id": url + "#webpage" },
          image: IMAGE, thumbnailUrl: OG_IMAGE,
          datePublished: d.published, dateModified: d.modified,
          author: ORG_REF, publisher: ORG_REF, copyrightHolder: ORG_REF,
          articleSection: [p.cat.title, p.sub.title],
          genre: "Фактчекінг",
          keywords: keywords.join(", "),
          about: { "@type": "Thing", name: t.title, description: t.short },
          wordCount: words(t), timeRequired: `PT${R.readMin(t)}M`,
          hasPart: chapters.length ? chapters.map((name, i) => ({ "@type": "WebPageElement", name, position: i + 1, isPartOf: { "@id": url + "#article" } })) : undefined,
          isAccessibleForFree: true,
          citation: sources.length ? sources : undefined,
          isPartOf: SITE_REF,
        },
        {
          "@type": "ClaimReview", "@id": url + "#claimreview",
          url, inLanguage: "uk",
          claimReviewed: t.title,
          itemReviewed: { "@type": "Claim", name: t.title, description: t.short },
          reviewRating: rating,
          reviewBody: t.verdictNote || undefined,
          author: ORG_REF, publisher: ORG_REF,
          datePublished: d.published, dateModified: d.modified,
        },
        breadcrumbs(url, crumbItems)),
    };
  }
  if (p.sub) {
    const description = clip(`${p.sub.title} — теорії змов українською: ${p.sub.theories.map((t) => t.title).join(", ")}. Що кажуть факти і вердикт.`);
    return { title: R.docTitle(p), ogTitle: `${p.sub.title} · ${p.cat.title}`, description, url, type: "website",
      keywords: uniq([p.sub.title, `${p.sub.title} теорії змов`, p.cat.title, ...p.sub.theories.slice(0, 5).map((t) => t.title), ...BASE_KEYWORDS]),
      ld: graph(website(homeDescription),
        webPage("CollectionPage", url, `${p.sub.title}: теорії змов`, description, {
          breadcrumb: { "@id": url + "#breadcrumbs" }, dateModified: modified, mainEntity: { "@id": url + "#list" } }),
        itemList(url, p.sub.theories.map((t) => ({ name: t.title, url: SITE + R.paths.theory(t) }))),
        breadcrumbs(url, crumbItems)) };
  }
  if (p.cat) {
    const n = p.cat.subs.reduce((a, s) => a + s.theories.length, 0);
    const description = clip(`${p.cat.desc ? p.cat.desc + " " : ""}${n} теорій змов у напрямку «${p.cat.title}»: ${p.cat.subs.map((s) => s.title).join(", ")}.`);
    return { title: R.docTitle(p), ogTitle: `${p.cat.icon} ${p.cat.title} — Каталог змов`, description, url, type: "website",
      keywords: uniq([p.cat.title, `${p.cat.title} теорії змов`, ...p.cat.subs.map((s) => s.title), ...BASE_KEYWORDS]),
      ld: graph(website(homeDescription),
        webPage("CollectionPage", url, `${p.cat.title}: теорії змов`, description, {
          breadcrumb: { "@id": url + "#breadcrumbs" }, dateModified: modified, mainEntity: { "@id": url + "#list" } }),
        itemList(url, p.cat.subs.map((s) => ({ name: s.title, url: SITE + R.paths.sub(p.cat, s) }))),
        breadcrumbs(url, crumbItems)) };
  }
  return { title: R.docTitle(p), ogTitle: R.HOME_TITLE, description: homeDescription, url: SITE, type: "website",
    keywords: uniq([...BASE_KEYWORDS, "конспірологічні теорії", "розвінчання міфів", "критичне мислення", "дезінформація", "медіаграмотність", ...CATALOG.map((c) => c.title)]),
    ld: graph(website(homeDescription),
      webPage("CollectionPage", SITE, R.docTitle(p), homeDescription, { about: SITE_REF, dateModified: modified, mainEntity: { "@id": SITE + "#list" } }),
      itemList(SITE, CATALOG.map((c) => ({ name: c.title, url: SITE + R.paths.cat(c) })))) };
}

function setMeta(html, attr, key, value) {
  const re = new RegExp(`(<meta ${attr}="${key}" content=")[^"]*(")`);
  if (!re.test(html)) throw new Error(`немає <meta ${attr}="${key}"> у index.html`);
  return html.replace(re, `$1${esc(value)}$2`);
}

function renderPage(pg) {
  const depth = pg.rel.split("/").filter(Boolean).length;
  const up = "../".repeat(depth);
  const href = (p) => (up + p) || "./";
  const view = R.page(pg.p, href);
  const m = meta(pg);

  let html = pageTemplate
    // відносні шляхи до файлів сайту — з урахуванням глибини сторінки
    .replace(/(href|src)="(?!https?:|\/|#|data:)([^"]+)"/g, (_, a, u) => `${a}="${up}${u}"`)
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(m.title)}</title>`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${m.url}$2`);
  html = setMeta(html, "name", "description", m.description);
  html = setMeta(html, "property", "og:url", m.url);
  html = setMeta(html, "property", "og:title", m.ogTitle);
  html = setMeta(html, "property", "og:description", m.description);
  html = setMeta(html, "property", "og:type", m.type);
  html = setMeta(html, "property", "og:image:alt", m.ogTitle);
  html = setMeta(html, "name", "twitter:title", m.ogTitle);
  html = setMeta(html, "name", "twitter:description", m.description);
  html = setMeta(html, "name", "twitter:image:alt", m.ogTitle);
  html = setMeta(html, "name", "keywords", m.keywords.join(", "));
  html = html.replace(/(<link rel="alternate" hreflang="[^"]+" href=")[^"]*(")/g, `$1${m.url}$2`);
  const article = m.type === "article" ? [
    `<meta property="article:published_time" content="${m.published}">`,
    `<meta property="article:modified_time" content="${m.modified}">`,
    `<meta property="og:updated_time" content="${m.modified}">`,
    `<meta property="article:author" content="${ROOT_SITE}">`,
    `<meta property="article:section" content="${esc(m.section)}">`,
    ...m.keywords.slice(0, 6).map((k) => `<meta property="article:tag" content="${esc(k)}">`),
  ].join("\n  ") + "\n  " : "";
  html = html.replace("<!--seo-->", article + jsonLd(m.ld))
    .replace(/<button class="back" id="back"([^>]*?) hidden>/, view.back ? `<button class="back" id="back"$1 data-href="${view.back}">` : "$&")
    .replace('<div class="crumbs" id="crumbs"></div>', `<div class="crumbs" id="crumbs">${R.crumbsHtml(view.crumbs)}</div>`)
    .replace(/<h1 id="title">[^<]*<\/h1>/, `<h1 id="title">${esc(view.title)}</h1>`)
    .replace('<main id="view"></main>', `<main id="view" data-route="${pg.rel}">${view.html}</main>`);
  return html;
}

// ---------- запис ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const f of ["styles.css", "app.js", "render.js", "og.png"]) {
  if (fs.existsSync(path.join(root, f))) fs.copyFileSync(path.join(root, f), path.join(OUT, f));
}
fs.writeFileSync(path.join(OUT, "catalog.js"), catalogJs);

for (const pg of pages) {
  const dir = path.join(OUT, pg.rel);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), renderPage(pg));
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((pg) => `  <url><loc>${SITE}${pg.rel}</loc><lastmod>${pg.modified.slice(0, 10)}</lastmod></url>`).join("\n")}
</urlset>
`;
fs.writeFileSync(path.join(OUT, "sitemap.xml"), sitemap);

console.log(`✓ ${pages.length} сторінок і sitemap.xml → ${path.relative(root, OUT) || "."}/`);

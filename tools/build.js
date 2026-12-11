// Збирає сайт у dist/: окрема статична сторінка для кожного напрямку, підрівня і теорії
// (з повним текстом, мета-тегами і JSON-LD), плюс sitemap.xml.
//   node tools/build.js            → dist/
//   node tools/build.js --out site → site/
// Пошуковики не індексують адреси після «#», тому без цього кроку Google бачить лише головну.
const vm = require("vm"), fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const Render = require("../render.js");

const SITE = "https://calmnessuniverse.art/conspiracytheories/";
const OG_IMAGE = SITE + "og.png";
const ORG = { "@type": "Organization", name: "Calmness Universe", url: "https://calmnessuniverse.art/" };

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
const breadcrumbs = (items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: it.url })),
});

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

function meta({ rel, p }) {
  const url = SITE + rel;
  const crumbItems = [{ name: R.HOME_TITLE, url: SITE }];
  if (p.cat) crumbItems.push({ name: p.cat.title, url: SITE + R.paths.cat(p.cat) });
  if (p.sub) crumbItems.push({ name: p.sub.title, url: SITE + R.paths.sub(p.cat, p.sub) });
  if (p.t) crumbItems.push({ name: p.t.title, url });

  if (p.about) {
    const description = "Хто і як робить «Каталог змов»: методологія вердиктів, вимоги до джерел, політика виправлень і незалежність проєкту.";
    return { title: R.docTitle(p), ogTitle: `Про проєкт — ${R.HOME_TITLE}`, description, url, type: "website",
      ld: { "@context": "https://schema.org", "@graph": [{
        "@type": "AboutPage", name: "Про проєкт", description, url, inLanguage: "uk",
        isPartOf: { "@type": "WebSite", name: R.HOME_TITLE, url: SITE }, publisher: ORG,
      }, breadcrumbs([{ name: R.HOME_TITLE, url: SITE }, { name: "Про проєкт", url }])] } };
  }
  if (p.t) {
    const t = p.t, v = VERDICTS[t.verdict];
    const description = clip(`${t.short} Вердикт: ${v.label}. ${t.verdictNote || ""}`);
    const d = dates[p.cat.id];
    return {
      title: R.docTitle(p), ogTitle: `${t.title} — ${v.emoji} ${v.label}`, description, url, type: "article",
      ld: { "@context": "https://schema.org", "@graph": [{
        "@type": "Article",
        headline: t.title.slice(0, 110),
        description,
        inLanguage: "uk",
        url, mainEntityOfPage: url,
        image: OG_IMAGE,
        datePublished: d.published, dateModified: d.modified,
        author: ORG, publisher: ORG,
        articleSection: p.cat.title,
        wordCount: R.readMin(t) * 180,
        isPartOf: { "@type": "WebSite", name: R.HOME_TITLE, url: SITE },
      }, breadcrumbs(crumbItems)] },
    };
  }
  if (p.sub) {
    const description = clip(`${p.sub.title} — теорії змов українською: ${p.sub.theories.map((t) => t.title).join(", ")}. Що кажуть факти і вердикт.`);
    return { title: R.docTitle(p), ogTitle: `${p.sub.title} · ${p.cat.title}`, description, url, type: "website",
      ld: { "@context": "https://schema.org", "@graph": [{
        "@type": "CollectionPage", name: p.sub.title, description, url, inLanguage: "uk",
        hasPart: p.sub.theories.map((t) => ({ "@type": "Article", headline: t.title, url: SITE + R.paths.theory(t) })),
      }, breadcrumbs(crumbItems)] } };
  }
  if (p.cat) {
    const n = p.cat.subs.reduce((a, s) => a + s.theories.length, 0);
    const description = clip(`${p.cat.desc ? p.cat.desc + " " : ""}${n} теорій змов у напрямку «${p.cat.title}»: ${p.cat.subs.map((s) => s.title).join(", ")}.`);
    return { title: R.docTitle(p), ogTitle: `${p.cat.icon} ${p.cat.title} — Каталог змов`, description, url, type: "website",
      ld: { "@context": "https://schema.org", "@graph": [{
        "@type": "CollectionPage", name: p.cat.title, description, url, inLanguage: "uk",
      }, breadcrumbs(crumbItems)] } };
  }
  const description = `Каталог теорій змов українською: що стверджують, звідки взялося, що кажуть факти — і чесний вердикт. ${R.all.length} теорій у ${CATALOG.length} напрямках.`;
  return { title: R.docTitle(p), ogTitle: R.HOME_TITLE, description, url: SITE, type: "website",
    ld: { "@context": "https://schema.org", "@type": "WebSite", name: R.HOME_TITLE, url: SITE, inLanguage: "uk", description, publisher: ORG } };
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

  let html = template
    // відносні шляхи до файлів сайту — з урахуванням глибини сторінки
    .replace(/(href|src)="(?!https?:|\/|#|data:)([^"]+)"/g, (_, a, u) => `${a}="${up}${u}"`)
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(m.title)}</title>`)
    .replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${m.url}$2`);
  html = setMeta(html, "name", "description", m.description);
  html = setMeta(html, "property", "og:url", m.url);
  html = setMeta(html, "property", "og:title", m.ogTitle);
  html = setMeta(html, "property", "og:description", m.description);
  html = setMeta(html, "property", "og:type", m.type);
  html = html.replace("<!--seo-->", jsonLd(m.ld))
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
fs.cpSync(path.join(root, "data"), path.join(OUT, "data"), { recursive: true });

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

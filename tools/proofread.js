// Вичитка каталогу: node tools/proofread.js [--facts]
// 1) Мовний лінт усіх теорій: латиниця всередині кириличних слів, прямі лапки, подвійні пробіли,
//    факти без крапки в кінці, short без «нібито».
// 2) --facts: для повних сторінок завантажує джерела з Вікіпедії і перевіряє, що кожен рік (1000–2099)
//    з тексту статті трапляється хоча б в одному джерелі. Неспівпадіння — кандидати на ручну перевірку.
const vm = require("vm"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const ctx = { window: {} }; vm.createContext(ctx);
for (const m of html.matchAll(/src="(data\/[^"?]+)/g)) vm.runInContext(fs.readFileSync(path.join(root, m[1]), "utf8"), ctx);
const all = ctx.window.CATALOG.flatMap((c) => c.subs.flatMap((s) => s.theories.map((t) => ({ c, s, t }))));

const textOf = (t) => [t.title, t.short, ...(t.facts || []), ...(t.essence || []), t.origin && t.origin.text,
  ...(t.claims || []).flatMap((c) => [c.claim, c.answer]), t.verdictNote, ...(t.culture || []),
  ...(t.timeline || []).map((e) => e.text), ...(t.deep || []).flatMap((c) => [c.title, ...c.text]), ...(t.whyBelieve || [])].filter(Boolean);

// ---------- 1. Лінт ----------
let issues = 0;
const mixed = /[а-яіїєґА-ЯІЇЄҐ][a-zA-Z]|[a-zA-Z][а-яіїєґА-ЯІЇЄҐ]/;
for (const { t } of all) {
  const where = t.id;
  for (const s of textOf(t)) {
    if (mixed.test(s)) { issues++; console.log(`🔤 ${where}: змішані алфавіти — «${s.match(/\S*(?:[а-яіїєґА-ЯІЇЄҐ][a-zA-Z]|[a-zA-Z][а-яіїєґА-ЯІЇЄҐ])\S*/)[0]}»`); }
    if (/"/.test(s)) { issues++; console.log(`❝ ${where}: прямі лапки — ${s.slice(0, 60)}`); }
    if (/  /.test(s)) { issues++; console.log(`␣ ${where}: подвійний пробіл`); }
  }
  for (const f of t.facts || []) if (!/[.!?»)]$/.test(f.trim())) { issues++; console.log(`. ${where}: факт без крапки — ${f.slice(-40)}`); }
  if (!/нібито/i.test(t.short) && t.verdict !== "true") { issues++; console.log(`~ ${where}: short без «нібито»`); }
}
console.log(`\nЛінт: ${issues} зауважень на ${all.length} теорій.`);

// ---------- 2. Звірка років з джерелами ----------
if (process.argv.includes("--facts")) {
  (async () => {
    const cache = path.join(__dirname, ".cache");
    fs.mkdirSync(cache, { recursive: true });
    const fetchWiki = async (url) => {
      const m = url.match(/https:\/\/(\w+)\.wikipedia\.org\/wiki\/(.+)$/);
      if (!m) return "";
      const title = decodeURIComponent(m[2]);
      const file = path.join(cache, (m[1] + "_" + title).replace(/[^\w.-]/g, "_") + ".txt");
      if (fs.existsSync(file)) return fs.readFileSync(file, "utf8");
      const api = `https://${m[1]}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&titles=${encodeURIComponent(title)}`;
      let j;
      for (let attempt = 0; attempt < 5 && !j; attempt++) {
        await new Promise((r) => setTimeout(r, 1500 + attempt * 5000));
        const res = await fetch(api, { headers: { "User-Agent": "catalog-factcheck/1.0" } });
        try { j = JSON.parse(await res.text()); } catch { /* ліміт запитів — чекаємо і пробуємо ще */ }
      }
      if (!j) { console.log(`⏳ не вдалося завантажити: ${url}`); return ""; }
      const page = Object.values(j.query.pages)[0];
      const text = page.extract || "";
      if (!text) console.log(`🔗 джерело порожнє або не існує: ${url}`);
      if (text) fs.writeFileSync(file, text); // порожнє не кешуємо: на macOS назви файлів нечутливі до регістру
      return text;
    };
    let flagged = 0, checked = 0;
    for (const { t } of all) {
      if (!t.sources || !t.essence) continue;
      checked++;
      let src = ""; for (const s of t.sources) src += (await fetchWiki(s.url)) + "\n";
      const years = new Set(textOf(t).join(" ").match(/\b(1[0-9]{3}|20[0-9]{2})\b/g) || []);
      const missing = [...years].filter((y) => !src.includes(y));
      if (missing.length) { flagged++; console.log(`📅 ${t.id}: роки не знайдено в джерелах — ${missing.join(", ")}`); }
    }
    console.log(`\nЗвірка: ${checked} повних сторінок, ${flagged} з роками для ручної перевірки.`);
  })();
}

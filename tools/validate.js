// Перевірка даних каталогу: node tools/validate.js
// Ловить: дублікати id, невідомі вердикти, биті related, напрямки, не підключені в index.html.
const vm = require("vm"), fs = require("fs"), path = require("path");
const { RESERVED } = require("../render.js");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const files = [...html.matchAll(/src="(data\/[^"?]+)/g)].map((m) => m[1]);
const onDisk = fs.readdirSync(path.join(root, "data")).filter((f) => f.endsWith(".js")).map((f) => "data/" + f);
const errors = [], warns = [];
for (const f of onDisk) if (!files.includes(f)) errors.push(`${f} не підключено в index.html`);

const ctx = { window: {} }; vm.createContext(ctx);
for (const f of files) vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f });
const { CATALOG, VERDICTS } = ctx.window;

const ids = new Map();
let theories = 0, full = 0;
const seen = (kind, id, where) => {
  const key = kind + ":" + id;
  if (ids.has(key)) errors.push(`дубль ${kind} id "${id}" (${where} і ${ids.get(key)})`);
  ids.set(key, where);
};
for (const cat of CATALOG) {
  seen("cat", cat.id, cat.id);
  if (RESERVED.includes(cat.id)) errors.push(`напрямок "${cat.id}": id зайнятий службовою сторінкою`);
  for (const sub of cat.subs) {
    seen("sub", `${cat.id}/${sub.id}`, cat.id);
    for (const t of sub.theories) {
      theories++;
      const where = `${cat.id}/${sub.id}/${t.id}`;
      seen("theory", t.id, where);
      if (RESERVED.includes(t.id)) errors.push(`${where}: id "${t.id}" зайнятий службовою сторінкою`);
      if (!VERDICTS[t.verdict]) errors.push(`${where}: невідомий вердикт "${t.verdict}"`);
      if (!t.short) errors.push(`${where}: немає short`);
      if (!t.facts || !t.facts.length) errors.push(`${where}: немає facts`);
      if (t.photo) {
        const p = t.photo;
        for (const k of ["src", "page", "w", "h", "caption", "author", "license"]) if (!p[k]) errors.push(`${where}: photo без ${k}`);
        if (!/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//.test(p.src || "")) errors.push(`${where}: photo.src не з Вікісховища`);
      }
      const isFull = t.essence && t.origin && t.claims && t.verdictNote && t.sources;
      if (isFull) full++;
      else if (t.essence || t.claims) warns.push(`${where}: розширена сторінка неповна`);
    }
  }
}
const theoryIds = new Set([...ids.keys()].filter((k) => k.startsWith("theory:")).map((k) => k.slice(7)));
for (const cat of CATALOG) for (const sub of cat.subs) for (const t of sub.theories)
  for (const r of t.related || []) if (!theoryIds.has(r)) errors.push(`${t.id}: related "${r}" не існує`);

warns.forEach((w) => console.log("⚠️ ", w));
errors.forEach((e) => console.log("❌", e));
console.log(`\nНапрямків: ${CATALOG.length} · теорій: ${theories} · повних сторінок: ${full}`);
process.exit(errors.length ? 1 : 0);

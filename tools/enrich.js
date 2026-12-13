// Дописує розширені поля в існуючі теорії: node tools/enrich.js <patch.js>
// patch.js: module.exports = { "theory-id": { essence, origin, claims, verdictNote, facts?, culture?, related?, sources } }
// Шукає теорію в усіх напрямках, зливає поля (наявні поля перезаписуються). Переписує лише змінені файли.
// Ключ із «+» на початку (напр. "+claims", "+sources") дописує елементи в кінець наявного масиву;
// для джерел дублікати за url пропускаються.
const vm = require("vm"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const patch = require(path.resolve(process.argv[2]));
const left = new Set(Object.keys(patch));

for (const f of fs.readdirSync(path.join(root, "data"))) {
  if (!f.endsWith(".js") || f.startsWith("_")) continue;
  const file = path.join(root, "data", f);
  const src = fs.readFileSync(file, "utf8");
  const ctx = { window: { CATALOG: [] } }; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  const cat = ctx.window.CATALOG[0];
  let changed = 0;
  for (const sub of cat.subs) for (const t of sub.theories) {
    if (!patch[t.id]) continue;
    for (const [k, v] of Object.entries(patch[t.id])) {
      if (!k.startsWith("+")) { t[k] = v; continue; }
      const key = k.slice(1), cur = t[key] || [];
      const seen = new Set(cur.map((x) => x && x.url).filter(Boolean));
      t[key] = [...cur, ...v.filter((x) => !(x && x.url && seen.has(x.url)))];
    }
    left.delete(t.id); changed++;
  }
  if (changed) {
    fs.writeFileSync(file, `${src.split("\n")[0]}\nwindow.CATALOG.push(${JSON.stringify(cat, null, 2)});\n`);
    console.log(`${cat.id}: оновлено ${changed}`);
  }
}
if (left.size) { console.log("❌ не знайдено:", [...left].join(", ")); process.exit(1); }

// Додає теорії в напрямок: node tools/add-theories.js <patch.js>
// patch.js: module.exports = { category: "space", subs: [{ id, title?, icon?, theories: [...] }] }
//           або масив таких об'єктів — по одному на напрямок.
// Існуючий підрівень (за id) — теорії дописуються в кінець; новий — створюється (потрібні title та icon).
// Теорії з уже наявним id пропускаються. Файл напрямку переписується у тому ж форматі.
const vm = require("vm"), fs = require("fs"), path = require("path");

const loaded = require(path.resolve(process.argv[2]));
for (const patch of Array.isArray(loaded) ? loaded : [loaded]) apply(patch);

function apply(patch) {
const file = path.join(__dirname, "..", "data", patch.category + ".js");
const src = fs.readFileSync(file, "utf8");
const ctx = { window: { CATALOG: [] } }; vm.createContext(ctx);
vm.runInContext(src, ctx);
const cat = ctx.window.CATALOG[0];

let added = 0, skipped = 0;
const existing = new Set(cat.subs.flatMap((s) => s.theories.map((t) => t.id)));
for (const ps of patch.subs) {
  let sub = cat.subs.find((s) => s.id === ps.id);
  if (!sub) {
    if (!ps.title || !ps.icon) throw new Error(`Новий підрівень ${ps.id}: потрібні title та icon`);
    sub = { id: ps.id, title: ps.title, icon: ps.icon, theories: [] };
    cat.subs.push(sub);
  }
  for (const t of ps.theories) {
    if (existing.has(t.id)) { skipped++; continue; }
    sub.theories.push(t); existing.add(t.id); added++;
  }
}

const header = src.split("\n")[0];
fs.writeFileSync(file, `${header}\nwindow.CATALOG.push(${JSON.stringify(cat, null, 2)});\n`);
console.log(`${patch.category}: додано ${added}, пропущено ${skipped}, всього теорій ${[...existing].length}`);
}

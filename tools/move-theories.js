// Переносить теорії між підрівнями (у межах напрямку): node tools/move-theories.js <moves.js>
// moves.js: module.exports = [{ category, to: { id, title?, icon? }, ids: ["theory-id", ...] }]
// Підрівень `to` створюється, якщо його немає (тоді потрібні title та icon). Порожні підрівні видаляються.
const vm = require("vm"), fs = require("fs"), path = require("path");

const moves = require(path.resolve(process.argv[2]));
for (const m of moves) {
  const file = path.join(__dirname, "..", "data", m.category + ".js");
  const src = fs.readFileSync(file, "utf8");
  const ctx = { window: { CATALOG: [] } }; vm.createContext(ctx);
  vm.runInContext(src, ctx);
  const cat = ctx.window.CATALOG[0];

  let target = cat.subs.find((s) => s.id === m.to.id);
  if (!target) {
    if (!m.to.title || !m.to.icon) throw new Error(`Новий підрівень ${m.to.id}: потрібні title та icon`);
    target = { id: m.to.id, title: m.to.title, icon: m.to.icon, theories: [] };
    cat.subs.push(target);
  }
  for (const id of m.ids) {
    const from = cat.subs.find((s) => s.theories.some((t) => t.id === id));
    if (!from) throw new Error(`${m.category}: теорію ${id} не знайдено`);
    const t = from.theories.splice(from.theories.findIndex((x) => x.id === id), 1)[0];
    target.theories.push(t);
  }
  cat.subs = cat.subs.filter((s) => s.theories.length);

  const header = src.split("\n")[0];
  fs.writeFileSync(file, `${header}\nwindow.CATALOG.push(${JSON.stringify(cat, null, 2)});\n`);
  console.log(`${m.category}: → ${target.id} (${target.theories.length})`);
}

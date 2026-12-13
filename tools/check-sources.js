// Перевіряє, що посилання-джерела з патча відкриваються: node tools/check-sources.js <patch.js>
const path = require("path");
const patch = require(path.resolve(process.argv[2]));
(async () => {
  const urls = [...new Set(Object.values(patch).flatMap((t) => [...(t.sources || []), ...(t["+sources"] || [])].map((s) => s.url)))];
  let bad = 0;
  for (const u of urls) {
    let code = 0;
    for (let i = 0; i < 3 && (!code || code === 429); i++) {
      await new Promise((r) => setTimeout(r, 400 + i * 3000));
      code = (await fetch(u, { method: "HEAD", redirect: "follow", headers: { "User-Agent": "catalog-linkcheck/1.0" } })).status;
    }
    if (code !== 200) { bad++; console.log(`❌ ${code} ${u}`); }
  }
  console.log(`Джерел: ${urls.length}, битих: ${bad}`);
  process.exit(bad ? 1 : 0);
})();

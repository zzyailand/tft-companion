// 应用中英映射到本地 JSON：保留 id/cost/traits/items/breakpoints，覆盖名称与文本
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const traitMap = require("./trait-zh.js");
const champMap = require("./champ-zh.js");

function readJson(p) { return JSON.parse(fs.readFileSync(p, "utf8")); }
function writeJson(p, obj) { fs.writeFileSync(p, JSON.stringify(obj, null, 2) + "\n", "utf8"); }

const traitFile = path.join(ROOT, "data/traits.json");
const champFiles = [path.join(ROOT, "data/champions.1.json"), path.join(ROOT, "data/champions.2.json")];

const traits = readJson(traitFile);
const champs = [...readJson(champFiles[0]), ...readJson(champFiles[1])];

// 覆盖率检查
const missingTraits = traits.filter(t => !traitMap[t.id]).map(t => t.id);
const missingChamps = champs.filter(c => !champMap[c.id]).map(c => c.id);
if (missingTraits.length) { console.error("未映射羁绊:", missingTraits); process.exit(1); }
if (missingChamps.length) { console.error("未映射棋子:", missingChamps); process.exit(1); }

// 应用羁绊
traits.forEach(t => {
  const m = traitMap[t.id];
  t.name = m.name;
  t.desc = m.desc;
});

// 应用棋子
champs.forEach(c => {
  const m = champMap[c.id];
  c.name = m.name;
  if (c.ability && m.ability) {
    c.ability.n = m.ability.n;
    c.ability.d = m.ability.d;
  }
});

writeJson(traitFile, traits);
writeJson(champFiles[0], champs.slice(0, champs.length / 2));
writeJson(champFiles[1], champs.slice(champs.length / 2));

console.log(`完成：羁绊 ${traits.length} 条，棋子 ${champs.length} 条已译为中文。`);
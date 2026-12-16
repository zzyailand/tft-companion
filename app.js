/* 云顶抓棋辅助 · TFT Companion Set 19 */
const STORE_KEY = "tft19_picked";

let CHAMPS = [];
let TRAITS = [];
let PROB = null;
let ITEMS = {};
let traitById = {};

let costFilter = "all";
let traitFilter = "";
let picked = new Set();

const $ = (sel) => document.querySelector(sel);

async function loadJSON(path) {
  const sep = path.includes("?") ? "&" : "?";
  const res = await fetch(path + sep + "v=3");
  if (!res.ok) throw new Error("加载失败: " + path);
  return res.json();
}

function costClass(cost) {
  return "c" + cost;
}

function traitName(id) {
  return traitById[id] ? traitById[id].name : id;
}

function itemName(id) {
  const key = id.replace(/^DA_/, "");
  const item = ITEMS[key];
  return item ? item.name : key;
}

/* ---------- 标签页切换 ---------- */
function initTabs() {
  const tabs = $("#tabs");
  tabs.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    tabs.querySelectorAll("button").forEach((b) => b.classList.remove("on"));
    btn.classList.add("on");
    document.querySelectorAll(".page").forEach((p) => p.classList.remove("on"));
    $("#" + btn.dataset.p).classList.add("on");
  });
}

/* ---------- 棋子图鉴 ---------- */
function champCardHTML(c, pickedFlag) {
  const traits = c.traits.map((t) => `<span class="trait-tag">${traitName(t)}</span>`).join("");
  const items = c.items.map((i) => `<span class="item-tag">${itemName(i)}</span>`).join("");
  const ab = c.ability || {};
  return `
    <div class="champ ${pickedFlag ? "picked" : ""}" data-id="${c.id}">
      <div class="head">
        <span class="cost ${costClass(c.cost)}">${c.cost}</span>
        <span class="cname">${c.name}</span>
      </div>
      <div class="traits">${traits}</div>
      <div class="ability"><span class="aname">${ab.n || "—"}</span>　${ab.d || ""}</div>
      ${items ? `<div class="items">${items}</div>` : ""}
    </div>`;
}

function filteredChamps() {
  return CHAMPS.filter((c) => {
    if (costFilter !== "all" && String(c.cost) !== costFilter) return false;
    if (traitFilter && !c.traits.includes(traitFilter)) return false;
    return true;
  });
}

function renderChamps() {
  const grid = $("#champGrid");
  const list = filteredChamps();
  grid.innerHTML = list.length
    ? list.map((c) => champCardHTML(c, false)).join("")
    : `<div class="empty">没有符合条件的棋子</div>`;
}

function initCostSeg() {
  const seg = $("#costSeg");
  const costs = ["all", "1", "2", "3", "4", "5", "7"];
  const labels = { all: "全部", 1: "1费", 2: "2费", 3: "3费", 4: "4费", 5: "5费", 7: "7费" };
  seg.innerHTML = costs
    .map((c) => `<button data-c="${c}" class="${c === costFilter ? "on" : ""}">${labels[c]}</button>`)
    .join("");
  seg.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    costFilter = btn.dataset.c;
    seg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === btn));
    renderChamps();
  });
}

function initTraitFilter() {
  const sel = $("#traitFilter");
  sel.innerHTML = `<option value="">全部羁绊</option>` +
    TRAITS.map((t) => `<option value="${t.id}">${t.name}</option>`).join("");
  sel.addEventListener("change", () => {
    traitFilter = sel.value;
    renderChamps();
  });
}

/* ---------- 抓棋记录 ---------- */
function savePicked() {
  localStorage.setItem(STORE_KEY, JSON.stringify([...picked]));
}

function loadPicked() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) picked = new Set(JSON.parse(raw));
  } catch (e) {
    picked = new Set();
  }
}

function renderPicker() {
  const grid = $("#trackerPicker");
  const list = filteredChamps();
  grid.innerHTML = list.length
    ? list.map((c) => champCardHTML(c, picked.has(c.id))).join("")
    : `<div class="empty">没有符合条件的棋子</div>`;
  grid.querySelectorAll(".champ").forEach((card) => {
    card.addEventListener("click", () => {
      const id = card.dataset.id;
      picked.has(id) ? picked.delete(id) : picked.add(id);
      savePicked();
      renderPicker();
      renderSummary();
    });
  });
}

function renderSummary() {
  const summary = $("#trackerSummary");
  const ob = $("#costBreakdown");
  const tp = $("#traitProgress");

  const byCost = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 7: 0 };
  const traitCount = {};
  CHAMPS.forEach((c) => {
    if (!picked.has(c.id)) return;
    byCost[c.cost] = (byCost[c.cost] || 0) + 1;
    c.traits.forEach((t) => {
      traitCount[t] = (traitCount[t] || 0) + 1;
    });
  });

  const total = picked.size;
  summary.textContent = total ? `本局共持有 ${total} 枚棋子` : "尚未添加棋子";

  ob.innerHTML = Object.keys(byCost)
    .map((k) => `<div class="ob"><div class="oc">${k}费</div><div class="on">${byCost[k]}</div></div>`)
    .join("");

  const rows = Object.entries(traitCount)
    .map(([tid, count]) => {
      const trait = traitById[tid];
      if (!trait) return "";
      const bps = trait.breakpoints || [];
      const bpHTML = bps
        .map(([n, style]) => `<span class="bp ${n <= count ? "active" : ""}">${n}</span>`)
        .join("");
      return `<div class="trait-row">
        <div class="tr-top">
          <span class="tr-name">${trait.name}</span>
          <span class="tr-count">持有 ${count}</span>
        </div>
        <div class="tr-bp">${bpHTML}</div>
      </div>`;
    })
    .join("");
  tp.innerHTML = rows || `<div class="empty">激活的羁绊会显示在这里</div>`;
}

function initTracker() {
  $("#clearTracker").addEventListener("click", () => {
    picked.clear();
    savePicked();
    renderPicker();
    renderSummary();
  });
}

/* ---------- 构思本 ---------- */
const BUILDS_KEY = "tft19_builds";
let builds = [];
let activeBuildId = null;
let builderCostFilter = "all";
let builderTraitFilter = "";
let champById = {};

function uid() {
  return "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function loadBuilds() {
  try {
    builds = JSON.parse(localStorage.getItem(BUILDS_KEY)) || [];
  } catch (e) {
    builds = [];
  }
  if (!builds.length) {
    builds = [{ id: uid(), name: "未命名阵容", note: "", units: [] }];
  }
  activeBuildId = builds[0].id;
}

function saveBuilds() {
  localStorage.setItem(BUILDS_KEY, JSON.stringify(builds));
}

function activeBuild() {
  return builds.find((b) => b.id === activeBuildId) || null;
}

/* 汇总一套阵容的羁绊计数、已达断点与下一断点缺口 */
function calcBuilderTraits(units) {
  const count = {};
  units.forEach((u) => {
    const c = champById[u.champId];
    if (!c) return;
    c.traits.forEach((t) => (count[t] = (count[t] || 0) + 1));
  });
  return Object.entries(count)
    .map(([tid, n]) => {
      const tr = traitById[tid];
      if (!tr) return null;
      const bps = tr.breakpoints.map((b) => b[0]);
      const reached = bps.filter((x) => x <= n);
      const tier = reached.length ? Math.max(...reached) : 0;
      const next = bps.find((x) => x > n);
      return { tr, count: n, tier, next, gap: next ? next - n : 0 };
    })
    .filter(Boolean)
    .sort((a, b) => b.tier - a.tier || b.count - a.count);
}

function buildPoolChamps() {
  return CHAMPS.filter((c) => {
    if (builderCostFilter !== "all" && String(c.cost) !== builderCostFilter) return false;
    if (builderTraitFilter && !c.traits.includes(builderTraitFilter)) return false;
    return true;
  });
}

function renderBuildList() {
  const box = $("#buildList");
  box.innerHTML = builds
    .map((b, i) => `<button class="build-chip ${b.id === activeBuildId ? "on" : ""}" data-id="${b.id}">${i + 1}. ${b.name || "未命名"}</button>`)
    .join("") || `<div class="empty">还没有阵容</div>`;
  box.querySelectorAll(".build-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      activeBuildId = chip.dataset.id;
      renderBuilderAll();
    });
  });
}

function renderBuilderMeta() {
  const b = activeBuild();
  if (!b) return;
  $("#buildName").value = b.name;
  $("#buildNote").value = b.note;
}

function renderBuilderTraits() {
  const b = activeBuild();
  const box = $("#builderTraits");
  const note = $("#builderTraitNote");
  if (!b || !b.units.length) {
    note.textContent = "先从下方棋子库加入棋子";
    box.innerHTML = `<div class="empty">当前阵容还没有棋子</div>`;
    return;
  }
  const traits = calcBuilderTraits(b.units);
  note.textContent = `共 ${b.units.length} 枚棋子 · ${traits.filter((t) => t.tier > 0).length} 条羁绊已激活`;
  box.innerHTML = traits
    .map(({ tr, count, tier, next, gap }) => {
      const bpHTML = tr.breakpoints
        .map(([n, style]) => `<span class="bp ${n <= count ? "active" : ""}">${n}</span>`)
        .join("");
      const status = tier > 0 ? "已激活" : next ? `差 ${gap} 张到 ${next}` : "未激活";
      return `<div class="trait-row ${tier > 0 ? "" : "off"}">
        <div class="tr-top">
          <span class="tr-name">${tr.name}</span>
          <span class="tr-count">持有 ${count} · ${status}</span>
        </div>
        <div class="tr-bp">${bpHTML}</div>
      </div>`;
    })
    .join("");
}

function itemOptions(selected) {
  const keys = Object.keys(ITEMS).filter((k) => ITEMS[k].type !== "component");
  const opts = [`<option value="">添加出装…</option>`].concat(
    keys.map((k) => `<option value="${k}" ${selected.includes(k) ? "disabled" : ""}>${ITEMS[k].name}</option>`)
  );
  return opts.join("");
}

function renderBuilderUnits() {
  const b = activeBuild();
  const box = $("#builderUnits");
  if (!b || !b.units.length) {
    box.innerHTML = `<div class="empty">阵容棋子会列在这里，点击下方棋子库添加</div>`;
    return;
  }
  const roleLabel = { main: "主C", sub: "副C", "": "挂件" };
  box.innerHTML = b.units
    .map((u) => {
      const c = champById[u.champId];
      if (!c) return "";
      const items = u.items
        .map((i) => `<span class="item-tag">${itemName(i)}<button class="tag-x" data-item="${i}">×</button></span>`)
        .join("");
      return `<div class="bunit" data-id="${u.champId}">
        <div class="bu-head">
          <span class="cost ${costClass(c.cost)}">${c.cost}</span>
          <span class="bu-name">${c.name}</span>
          <button class="bu-role ${u.role}" data-role="${u.role}">${roleLabel[u.role]}</button>
          <button class="bu-remove" title="移除">×</button>
        </div>
        <div class="bu-items">
          <select class="bu-item-sel">${itemOptions(u.items)}</select>
          ${items}
        </div>
      </div>`;
    })
    .join("");

  box.querySelectorAll(".bunit").forEach((row) => {
    const champId = row.dataset.id;
    const unit = b.units.find((u) => u.champId === champId);
    row.querySelector(".bu-remove").addEventListener("click", () => {
      b.units = b.units.filter((u) => u.champId !== champId);
      saveBuilds();
      renderBuilderAll();
    });
    row.querySelector(".bu-role").addEventListener("click", () => {
      const order = ["", "main", "sub"];
      const next = order[(order.indexOf(unit.role) + 1) % order.length];
      unit.role = next;
      saveBuilds();
      renderBuilderUnits();
    });
    row.querySelector(".bu-item-sel").addEventListener("change", (e) => {
      const v = e.target.value;
      if (v && !unit.items.includes(v)) unit.items.push(v);
      saveBuilds();
      renderBuilderUnits();
    });
    row.querySelectorAll(".tag-x").forEach((x) => {
      x.addEventListener("click", () => {
        unit.items = unit.items.filter((i) => i !== x.dataset.item);
        saveBuilds();
        renderBuilderUnits();
      });
    });
  });
}

function renderBuilderPool() {
  const b = activeBuild();
  const inBuild = new Set((b ? b.units : []).map((u) => u.champId));
  const list = buildPoolChamps();
  const grid = $("#builderPool");
  grid.innerHTML = list.length
    ? list.map((c) => champCardHTML(c, inBuild.has(c.id))).join("")
    : `<div class="empty">没有符合条件的棋子</div>`;
  grid.querySelectorAll(".champ").forEach((card) => {
    card.addEventListener("click", () => {
      const id = card.dataset.id;
      if (!b) return;
      if (b.units.some((u) => u.champId === id)) return;
      b.units.push({ champId: id, role: "", items: [] });
      saveBuilds();
      renderBuilderAll();
    });
  });
}

function renderBuilderAll() {
  renderBuildList();
  renderBuilderMeta();
  renderBuilderTraits();
  renderBuilderUnits();
  renderBuilderPool();
}

function initBuilder() {
  $("#newBuild").addEventListener("click", () => {
    const nb = { id: uid(), name: `阵容 ${builds.length + 1}`, note: "", units: [] };
    builds.push(nb);
    activeBuildId = nb.id;
    saveBuilds();
    renderBuilderAll();
  });
  $("#deleteBuild").addEventListener("click", () => {
    if (builds.length <= 1) {
      builds = [{ id: uid(), name: "未命名阵容", note: "", units: [] }];
    } else {
      builds = builds.filter((b) => b.id !== activeBuildId);
    }
    activeBuildId = builds[0].id;
    saveBuilds();
    renderBuilderAll();
  });
  $("#buildName").addEventListener("input", (e) => {
    const b = activeBuild();
    if (!b) return;
    b.name = e.target.value;
    saveBuilds();
    renderBuildList();
  });
  $("#buildNote").addEventListener("input", (e) => {
    const b = activeBuild();
    if (!b) return;
    b.note = e.target.value;
    saveBuilds();
  });

  const seg = $("#builderCostSeg");
  const costs = ["all", "1", "2", "3", "4", "5", "7"];
  const labels = { all: "全部", 1: "1费", 2: "2费", 3: "3费", 4: "4费", 5: "5费", 7: "7费" };
  seg.innerHTML = costs
    .map((c) => `<button data-c="${c}" class="${c === builderCostFilter ? "on" : ""}">${labels[c]}</button>`)
    .join("");
  seg.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    builderCostFilter = btn.dataset.c;
    seg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === btn));
    renderBuilderPool();
  });

  const sel = $("#builderTraitFilter");
  sel.innerHTML = `<option value="">全部羁绊</option>` +
    TRAITS.map((t) => `<option value="${t.id}">${t.name}</option>`).join("");
  sel.addEventListener("change", () => {
    builderTraitFilter = sel.value;
    renderBuilderPool();
  });
}

/* ---------- 概率表 ---------- */
function renderOdds() {
  $("#oddsNote").textContent = PROB.note;
  const costs = ["1", "2", "3", "4", "5"];
  let html = `<thead><tr><th>等级</th>${costs.map((c) => `<th>${c}费</th>`).join("")}</tr></thead><tbody>`;
  PROB.levels.forEach((lv) => {
    const cells = costs.map((c) => {
      const v = lv.odds[c] || 0;
      const cls = v === 0 ? "zero" : v >= 25 ? "hi" : "";
      return `<td class="${cls}">${v}%</td>`;
    });
    html += `<tr><td class="lv">${lv.level}</td>${cells.join("")}</tr>`;
  });
  html += "</tbody>";
  $("#oddsTable").innerHTML = html;
}

/* ---------- 装备速查 ---------- */
function renderItems() {
  const groups = [
    ["component", "基础组件"],
    ["item", "标准成装"],
    ["artifact", "神器"],
    ["unique", "专属装备"],
    ["emblem", "纹章"],
  ];
  const box = $("#itemList");
  box.innerHTML = groups
    .map(([type, title]) => {
      const entries = Object.entries(ITEMS).filter(([, v]) => v.type === type);
      if (!entries.length) return "";
      const cells = entries
        .map(([key, v]) => `<div class="item-cell"><div class="iname">${v.name}</div><div class="iid">${key}</div></div>`)
        .join("");
      return `<div class="item-group"><h3>${title}（${entries.length}）</h3><div class="item-grid">${cells}</div></div>`;
    })
    .join("");
}

/* ---------- 启动 ---------- */
async function init() {
  const [c1, c2, t, p, i] = await Promise.all([
    loadJSON("data/champions.1.json"),
    loadJSON("data/champions.2.json"),
    loadJSON("data/traits.json"),
    loadJSON("data/probability.json"),
    loadJSON("data/items.json"),
  ]);
  CHAMPS = [...c1, ...c2];
  TRAITS = t;
  PROB = p;
  ITEMS = i;
  traitById = Object.fromEntries(TRAITS.map((t) => [t.id, t]));
  champById = Object.fromEntries(CHAMPS.map((c) => [c.id, c]));

  initTabs();
  initCostSeg();
  initTraitFilter();
  initTracker();
  loadPicked();
  loadBuilds();
  initBuilder();
  renderChamps();
  renderPicker();
  renderSummary();
  renderOdds();
  renderItems();
  renderBuilderAll();
}

init().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML("beforeend", `<div class="empty">数据加载失败，请检查网络后刷新。</div>`);
});

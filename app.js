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
  const res = await fetch(path);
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

  initTabs();
  initCostSeg();
  initTraitFilter();
  initTracker();
  loadPicked();
  renderChamps();
  renderPicker();
  renderSummary();
  renderOdds();
  renderItems();
}

init().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML("beforeend", `<div class="empty">数据加载失败，请检查网络后刷新。</div>`);
});

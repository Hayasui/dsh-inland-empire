/**
 * 内陆帝国（Inland Empire）纯函数计算层。
 *
 * 约定：
 * - 所有读数从传入的骨架对象现算（layers / groups / nodes / edges / roadmap / short），不读取 DOM、Node 全局或外部库，不写盘。
 * - 口径沿用 v7 终稿原型（inland_empire_prototype_v7_final.html）。
 * - 不修改传入的 skeleton / state；状态类函数一律返回新对象。
 */

export const TYPE_ORDER = ["delegate", "read", "write", "constrain", "paisley"];

const allTrueFilters = () => ({ delegate: true, read: true, write: true, constrain: true, paisley: true });

const nodeIds = skeleton => Object.keys(skeleton.nodes);

/** 节点 id → 所属组键（按 skeleton.groups 的键序展开 ids）。 */
function groupIndex(skeleton) {
  const groupOf = {};
  for (const g of Object.keys(skeleton.groups)) {
    for (const id of skeleton.groups[g].ids) groupOf[id] = g;
  }
  return groupOf;
}

/** 角色网节点 id：groups.roles.ids 再接 paisley（cRoles 只在夹具保存）。 */
export function cRoles(skeleton) {
  return skeleton.groups.roles.ids.concat(["paisley"]);
}

/**
 * counts(skeleton) → {
 *   nodes, edges,
 *   edgeTypes: { delegate, read, write, constrain, paisley },
 *   layerNodes: { [层 id]: 节点数 },
 *   groupNodes: { [组键]: 节点数 },
 *   cNodes, cEdges
 * }
 */
export function counts(skeleton) {
  const ids = nodeIds(skeleton);
  const edges = skeleton.edges;
  const edgeTypes = {};
  for (const t of TYPE_ORDER) edgeTypes[t] = 0;
  for (const e of edges) edgeTypes[e.type] = (edgeTypes[e.type] || 0) + 1;
  const layerNodes = {};
  for (const l of skeleton.layers) layerNodes[l.id] = 0;
  for (const id of ids) {
    const layer = skeleton.nodes[id].layer;
    layerNodes[layer] = (layerNodes[layer] || 0) + 1;
  }
  const groupNodes = {};
  for (const g of Object.keys(skeleton.groups)) groupNodes[g] = skeleton.groups[g].ids.length;
  const cSet = new Set(cRoles(skeleton));
  const cEdges = edges.filter(e => cSet.has(e.s) && cSet.has(e.t)).length;
  return { nodes: ids.length, edges: edges.length, edgeTypes, layerNodes, groupNodes, cNodes: cSet.size, cEdges };
}

/**
 * cycles(skeleton) → {
 *   list: [[节点 id...]...]，每个环以原始 NODES 顺序最靠前的节点为起点，保留方向；
 *   count: 环总数；
 *   byLength: { [环长度]: 个数 }
 * }
 * 顺序沿用 v7：按长度升序，同长保持枚举时的原始顺序（ES 排序稳定）。
 */
export function cycles(skeleton) {
  const ids = nodeIds(skeleton);
  const order = new Map(ids.map((id, i) => [id, i]));
  const arcs = new Map(ids.map(id => [id, new Set()]));
  for (const { s, t } of skeleton.edges) {
    if (!arcs.has(s) || !arcs.has(t)) throw new Error(`边端点不在 nodes 中：${s} → ${t}`);
    arcs.get(s).add(t);
  }
  const list = [];
  ids.forEach((start, k) => {
    const walk = path => {
      for (const next of arcs.get(path[path.length - 1])) {
        if (next === start) list.push(path);
        else if (order.get(next) > k && !path.includes(next)) walk([...path, next]);
      }
    };
    walk([start]);
  });
  list.sort((a, b) => a.length - b.length);
  const byLength = {};
  for (const c of list) byLength[c.length] = (byLength[c.length] || 0) + 1;
  return { list, count: list.length, byLength };
}

/**
 * scc(skeleton) → {
 *   components: [{ nodes: [节点 id...]（NODES 顺序）, edgeCount: 分量内部原始边数 }...]（仅非平凡分量：节点数 > 1 或带自环）；
 *   nodeCount: 非平凡分量节点总数（去重）；
 *   edgeCount: 非平凡分量内部边总数
 * }
 */
export function scc(skeleton) {
  const ids = nodeIds(skeleton);
  const order = new Map(ids.map((id, i) => [id, i]));
  const out = new Map(ids.map(id => [id, []]));
  const back = new Map(ids.map(id => [id, []]));
  for (const { s, t } of skeleton.edges) {
    if (!out.has(s) || !out.has(t)) throw new Error(`边端点不在 nodes 中：${s} → ${t}`);
    out.get(s).push(t);
    back.get(t).push(s);
  }
  const mark = new Set();
  const finish = [];
  for (const id of ids) {
    if (mark.has(id)) continue;
    mark.add(id);
    const stack = [{ v: id, i: 0 }];
    while (stack.length) {
      const top = stack[stack.length - 1];
      const nexts = out.get(top.v);
      if (top.i < nexts.length) {
        const w = nexts[top.i++];
        if (!mark.has(w)) { mark.add(w); stack.push({ v: w, i: 0 }); }
      } else {
        finish.push(top.v);
        stack.pop();
      }
    }
  }

  const seen = new Set();
  const components = [];
  for (let k = finish.length - 1; k >= 0; k--) {
    const root = finish[k];
    if (seen.has(root)) continue;
    const comp = [];
    const stack = [root];
    seen.add(root);
    while (stack.length) {
      const v = stack.pop();
      comp.push(v);
      for (const w of back.get(v)) if (!seen.has(w)) { seen.add(w); stack.push(w); }
    }
    const compSet = new Set(comp);
    const selfLoop = skeleton.edges.some(e => e.s === e.t && e.s === comp[0]);
    if (comp.length < 2 && !selfLoop) continue;
    comp.sort((a, b) => order.get(a) - order.get(b));
    const edgeCount = skeleton.edges.filter(e => compSet.has(e.s) && compSet.has(e.t)).length;
    components.push({ nodes: comp, edgeCount });
  }
  components.sort((a, b) => order.get(a.nodes[0]) - order.get(b.nodes[0]));
  return {
    components,
    nodeCount: components.reduce((n, c) => n + c.nodes.length, 0),
    edgeCount: components.reduce((n, c) => n + c.edgeCount, 0)
  };
}

/**
 * linkage(skeleton, root, state?) → 二阶牵动 / 联动核对（口径同 v7 linkage()）
 * {
 *   root,
 *   neighbors: [一跳邻居 id...]（双向取，排除中心；按边序首次出现）,
 *   groups: [{ target, sources: [不同来源 id...]（边序，长度 ≥ 2）, rows: [原始边下标...] }...]
 *           按来源数降序，同数按 NODES 顺序,
 *   singles: [仅 1 个来源指向的目标的原始边下标...],
 *   total: groups 内边总数,
 *   count: state.filters 下 groups 内可见边数（不传 state 时等于 total；过滤不改变分组与 total）,
 *   label: "联动 N 组 · 共 M 条"
 * }
 */
export function linkage(skeleton, root, state) {
  const ids = nodeIds(skeleton);
  const edges = skeleton.edges;
  const neighbors = new Set();
  edges.forEach(({ s, t }) => {
    if (s === root) neighbors.add(t);
    if (t === root) neighbors.add(s);
  });
  neighbors.delete(root);
  const byTarget = new Map();
  edges.forEach(({ s, t }, i) => {
    if (!neighbors.has(s) || !neighbors.has(t)) return;
    if (!byTarget.has(t)) byTarget.set(t, { target: t, sources: new Set(), rows: [] });
    const g = byTarget.get(t);
    g.sources.add(s);
    g.rows.push(i);
  });
  const rawGroups = [];
  const singles = [];
  for (const id of ids) {
    const g = byTarget.get(id);
    if (!g) continue;
    if (g.sources.size >= 2) rawGroups.push(g);
    else singles.push(...g.rows);
  }
  rawGroups.sort((a, b) => b.sources.size - a.sources.size);
  const groups = rawGroups.map(g => ({ target: g.target, sources: Array.from(g.sources), rows: g.rows.slice() }));
  const rows = groups.flatMap(g => g.rows);
  const filters = (state && state.filters) || allTrueFilters();
  const count = rows.filter(i => filters[edges[i].type]).length;
  const label = "联动 " + groups.length + " 组 · 共 " + rows.length + " 条";
  return { root, neighbors: Array.from(neighbors), groups, singles, total: rows.length, count, label };
}

const assertVariant = variant => {
  if (!["A", "B", "C"].includes(variant)) throw new RangeError(`未知视图：${variant}`);
  return variant;
};
const defaultMode = variant => (variant === "A" ? "overview" : "network");

/** 初始状态：A→overview，B/C→network；五类过滤全开，showLoops=true。 */
export function initialState(variant = "A") {
  const v = assertVariant(variant);
  return {
    variant: v,
    mode: defaultMode(v),
    layer: null,
    node: null,
    expanded: false,
    filters: allTrueFilters(),
    showLoops: true,
    roadmap: false,
    addition: "line",
    hook: null,
    preRoad: null,
    allEdges: false,
    collapsed: {},
    hoverNode: null
  };
}

/** 切换视图（同 v7 switchVariant）：清折叠、选中、展开、明细与路标，过滤与回路标注保持不变。 */
export function switchVariant(state, variant) {
  const v = assertVariant(variant);
  return {
    ...state,
    variant: v,
    mode: defaultMode(v),
    layer: null,
    node: null,
    expanded: false,
    allEdges: false,
    collapsed: {},
    roadmap: false,
    preRoad: null,
    hook: null,
    hoverNode: null
  };
}

/** 复位（同 v7 resetView）：过滤全开、showLoops=true、清折叠/选中/展开/明细/路标，回当前视图默认首屏。 */
export function resetState(state) {
  const variant = state && state.variant ? assertVariant(state.variant) : "A";
  return initialState(variant);
}

/** 折叠 / 展开一个组（同 v7 toggleGroup）；返回新状态。 */
export function toggleCollapse(state, group) {
  const collapsed = { ...(state.collapsed || {}) };
  if (collapsed[group]) delete collapsed[group];
  else collapsed[group] = true;
  return { ...state, collapsed };
}

/** 设置或翻转一类关系的图例过滤（同 v7 legend change）；on 省略时翻转；返回新状态。 */
export function toggleFilter(state, type, on) {
  if (!TYPE_ORDER.includes(type)) throw new RangeError(`未知关系类别：${type}`);
  const filters = { ...(state.filters || allTrueFilters()) };
  filters[type] = on === undefined ? !filters[type] : Boolean(on);
  return { ...state, filters };
}

/**
 * 可见图（同 v7 visibleGraph）：
 * - 折叠映射：折叠组内节点映射为 "cluster:<组键>"，其余节点映射为自身；
 * - 过滤：按 state.filters 去掉关闭类别；
 * - 去重：端点 s / t / type 联合去重（保留首次出现的原边下标 orig）；集群内部边（s === t）排除；
 * - 节点顺序：未折叠节点按 NODES 顺序，随后折叠出来的集群按 GROUPS 键序。
 * 返回 { nodes: [{id, kind:"node"} | {id:"cluster:<g>", kind:"cluster", g}], edges: [{s,t,type,orig}], map: Map<节点id, 映射后id> }。
 */
export function visibleGraph(skeleton, state) {
  const groupOf = groupIndex(skeleton);
  const collapsed = (state && state.collapsed) || {};
  const filters = (state && state.filters) || allTrueFilters();
  const ids = nodeIds(skeleton);
  const map = new Map();
  for (const id of ids) {
    const g = groupOf[id];
    map.set(id, collapsed[g] ? "cluster:" + g : id);
  }
  const nodes = [];
  for (const id of ids) if (map.get(id) === id) nodes.push({ id, kind: "node" });
  for (const g of Object.keys(skeleton.groups)) if (collapsed[g]) nodes.push({ id: "cluster:" + g, kind: "cluster", g });
  const edges = [];
  const seen = new Set();
  skeleton.edges.forEach((e, i) => {
    if (!filters[e.type]) return;
    const s = map.get(e.s);
    const t = map.get(e.t);
    if (s === t) return;
    const key = s + ">" + t + ">" + e.type;
    if (seen.has(key)) return;
    seen.add(key);
    edges.push({ s, t, type: e.type, orig: i });
  });
  return { nodes, edges, map };
}

/**
 * 组间流向（同 v7 flowData）：聚合口径，按原始边逐条归入「来源组 → 目标组」，不合并平行边，组内边单独计数。
 * full=true 时忽略图例过滤（全量口径）。
 * 返回 { rows: [{s, t, n, types:{[类别]:条数}}...]（按 n 降序，同数按原始跨组总数降序）, cross, crossShown, internal, internalShown }。
 */
export function flowData(skeleton, state, full = false) {
  const groupOf = groupIndex(skeleton);
  const filters = (state && state.filters) || allTrueFilters();
  const rowsMap = new Map();
  const rawMap = new Map();
  let internal = 0, internalShown = 0, cross = 0, crossShown = 0;
  for (const e of skeleton.edges) {
    const s = groupOf[e.s];
    const t = groupOf[e.t];
    if (s === t) {
      internal++;
      if (full || filters[e.type]) internalShown++;
      continue;
    }
    cross++;
    const key = s + ">" + t;
    rawMap.set(key, (rawMap.get(key) || 0) + 1);
    if (!full && !filters[e.type]) continue;
    crossShown++;
    if (!rowsMap.has(key)) rowsMap.set(key, { s, t, n: 0, types: {} });
    const row = rowsMap.get(key);
    row.n++;
    row.types[e.type] = (row.types[e.type] || 0) + 1;
  }
  const rows = Array.from(rowsMap.values()).sort((a, b) => b.n - a.n || (rawMap.get(b.s + ">" + b.t) || 0) - (rawMap.get(a.s + ">" + a.t) || 0));
  return { rows, cross, crossShown, internal, internalShown };
}

/** 当前图例过滤后保留的原始边条数（同 v7 visibleEdgesCount）。 */
export function filteredEdgeCount(skeleton, state) {
  const filters = (state && state.filters) || allTrueFilters();
  return skeleton.edges.filter(e => filters[e.type]).length;
}

/**
 * 折叠集群在可见图中的邻居（同 v7 bindNeighbors 中 "集群邻居 adj.size" 口径）：
 * 取 visibleGraph(skeleton, state) 中与集群节点相连的可见边的另一端，去重，按可见边顺序返回 id 数组。
 * group 传组键（如 "govern"），也接受 "cluster:govern"；该组未折叠时返回 []。
 */
export function clusterNeighbors(skeleton, state, group) {
  const clusterId = String(group).startsWith("cluster:") ? String(group) : "cluster:" + group;
  const vg = visibleGraph(skeleton, state);
  if (!vg.nodes.some(n => n.id === clusterId)) return [];
  const out = [];
  const seen = new Set();
  for (const { s, t } of vg.edges) {
    let other;
    if (s === clusterId) other = t;
    else if (t === clusterId) other = s;
    else continue;
    if (other === clusterId || seen.has(other)) continue;
    seen.add(other);
    out.push(other);
  }
  return out;
}

/** clusterNeighbors(...).length 的数值形式（同 v7 "集群邻居 N 个" 的 N）。 */
export function clusterNeighborCount(skeleton, state, group) {
  return clusterNeighbors(skeleton, state, group).length;
}

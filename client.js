window.__ModuleLoader__.load({
  id: '@local/inland-empire',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useEffect, useLayoutEffect, useRef, useState } = React;

    const NS = 'inland-empire';
    const TOPOLOGY_URL = '/inland-empire/topology.json';
    const LIVE_SOURCE_PATH = 'C:\\Agent\\UR\\_工作台\\说明\\小助理卡.md';
    const TYPE_ORDER = ['delegate', 'read', 'write', 'constrain', 'paisley'];
    const TYPE_META = {
      delegate: { name: '委托/调用', color: '#2f6feb' },
      read: { name: '读取', color: '#0e8a8a' },
      write: { name: '回写/产出', color: '#2f8f4e' },
      constrain: { name: '约束与中间节点', color: '#6b5bd2' },
      paisley: { name: '佩斯利受控路线', color: '#c23b5a' },
    };
    const SHORT_KIND = { delegate: '委托', read: '读取', write: '回写', constrain: '约束', paisley: '佩斯利' };
    const LOOP_STEP = {
      delegate: { char: '委', color: '#2159bd' },
      read: { char: '读', color: '#006d6d' },
      write: { char: '写', color: '#216939' },
      constrain: { char: '约', color: '#5743b8' },
      paisley: { char: '佩', color: '#a32a48' },
    };
    const KIND = {
      role: { name: '角色', color: '#1d4ed8' },
      aux: { name: '附属', color: '#0f766e' },
      external: { name: '外部受控路线', color: '#be123c' },
      doc: { name: '治理 / 路由文件', color: '#475569' },
      card: { name: '卡与工序卡', color: '#7c3aed' },
      exec: { name: '执行通道 / 技能库', color: '#0369a1' },
      product: { name: '回写产物', color: '#15803d' },
    };
    const KIND_COLOR = { role: '#2f6feb', aux: '#0e8a8a', external: '#c23b5a', doc: '#64748b', card: '#6b5bd2', exec: '#3a7ca5', product: '#2f8f4e' };
    const GROUP_COLOR = { govern: '#64748b', cards: '#6b5bd2', roles: '#2f6feb', exec: '#0e8a8a', product: '#2f8f4e' };
    const B_VIRTUAL_W = 1200;
    const B_VIRTUAL_H = 720;
    const bRect = (l, u, w, h) => ({ l, u, w, h, r: l + w, b: u + h, x: l + w / 2, y: u + h / 2 });
    const B_PANEL_RECTS = {
      roles: bRect(16, 12, 1168, 160),
      govern: bRect(16, 212, 360, 270),
      cards: bRect(420, 212, 360, 270),
      product: bRect(824, 212, 360, 270),
      exec: bRect(16, 540, 1168, 168),
    };
    const IMP_CATS = [['gov', '治理与规则文件'], ['card', '工序卡 · 卡与说明'], ['index', '索引与路由说明'], ['tool', '技能 · 预设 · 测试载体']];
    const FLOW_CAPTIONS = [
      '治理文件派生：工作线枚举、模型路由表、运行开关与操作单',
      '工作线与路由决定：派谁、用哪张卡、按什么档位',
      '角色执行时依卡行事：卡里写着各站产出与中间节点',
      '卡与规则约束执行通道和外部受控路线：硬闸与人工签字',
      '执行的结果回写为：交接件、待办、账本、回执与报告',
    ];
    const LIVE_CARD_NODES = { butler: '管家小助理', reviewer: '审核员小助理', analyst: '数据分析小助理' };
    const LIVE_AUX_NODES = { writer: '报告写手小助理', editor: '编辑小助理', executor: '执行小助理' };
    const LIVE_NODE_IDS = ['butler', 'reviewer', 'analyst', 'cards', 'writer', 'editor', 'executor'];
    const LIVE_FIELD_LABELS = [
      ['name', '名称'], ['id', '代号'], ['preset', '预设'], ['role', '角色'], ['mode', '模式'],
      ['dispatch', '派谁'], ['dispatcher', '由谁派'], ['limits', '边界'], ['tools', '工具'], ['source', '来源'], ['rules', '规则'],
    ];
    const REASON_TEXT = { missing: '文件缺失', unreadable: '读取失败', empty: '内容为空或未解析出小助理卡' };

    const STR = {
      zh: { panel: '内陆帝国', title: '内陆帝国', subtitle: 'Inland Empire · DSH 工作流协作架构' },
      en: { panel: 'Inland Empire', title: 'Inland Empire', subtitle: 'Inland Empire · DSH Workflow Collaboration Architecture' },
    };
    let boundTranslate = null;
    const t = (key) => {
      if (boundTranslate) {
        try {
          const value = boundTranslate(key);
          if (typeof value === 'string' && value) return value;
        } catch (error) { /* 退回内置中文 */ }
      }
      return STR.zh[key] || key;
    };

    /** 展示时转换快照措辞，原始字段保持不变（与 v7 productText 一致）。 */
    const productText = (value) => String(value ?? '')
      .replaceAll('本原型快照未读取 _工作台脚本paisleypolicy.py', '当前快照未读取 _工作台\\脚本\\paisley\\policy.py')
      .replaceAll('本原型快照', '当前快照').replaceAll('本原型', '当前版本')
      .replaceAll('原型只表结构', '本面板只表结构').replaceAll('原型不读', '当前版本不读取');
    const pt = productText;

    /* ===================== 纯函数计算层（与 lib/compute.mjs 同口径） ===================== */
    const allTrueFilters = () => ({ delegate: true, read: true, write: true, constrain: true, paisley: true });
    const nodeIdsOf = (skeleton) => Object.keys(skeleton.nodes);

    function groupIndex(skeleton) {
      const groupOf = {};
      for (const g of Object.keys(skeleton.groups)) for (const id of skeleton.groups[g].ids) groupOf[id] = g;
      return groupOf;
    }

    function counts(skeleton) {
      const ids = nodeIdsOf(skeleton);
      const edges = skeleton.edges;
      const edgeTypes = {};
      for (const type of TYPE_ORDER) edgeTypes[type] = 0;
      for (const e of edges) edgeTypes[e.type] = (edgeTypes[e.type] || 0) + 1;
      const layerNodes = {};
      for (const l of skeleton.layers) layerNodes[l.id] = 0;
      for (const id of ids) {
        const layer = skeleton.nodes[id].layer;
        layerNodes[layer] = (layerNodes[layer] || 0) + 1;
      }
      const groupNodes = {};
      for (const g of Object.keys(skeleton.groups)) groupNodes[g] = skeleton.groups[g].ids.length;
      const cRoles = skeleton.groups.roles.ids.concat(['paisley']);
      const cSet = new Set(cRoles);
      const cEdges = edges.filter((e) => cSet.has(e.s) && cSet.has(e.t)).length;
      return { nodes: ids.length, edges: edges.length, edgeTypes, layerNodes, groupNodes, cNodes: cSet.size, cEdges };
    }

    function cycles(skeleton) {
      const ids = nodeIdsOf(skeleton);
      const order = new Map(ids.map((id, i) => [id, i]));
      const arcs = new Map(ids.map((id) => [id, new Set()]));
      for (const { s, t } of skeleton.edges) {
        if (!arcs.has(s) || !arcs.has(t)) throw new Error('边端点不在 nodes 中：' + s + ' → ' + t);
        arcs.get(s).add(t);
      }
      const list = [];
      ids.forEach((start, k) => {
        const walk = (path) => {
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

    function scc(skeleton) {
      const ids = nodeIdsOf(skeleton);
      const order = new Map(ids.map((id, i) => [id, i]));
      const out = new Map(ids.map((id) => [id, []]));
      const back = new Map(ids.map((id) => [id, []]));
      for (const { s, t } of skeleton.edges) {
        if (!out.has(s) || !out.has(t)) throw new Error('边端点不在 nodes 中：' + s + ' → ' + t);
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
        const selfLoop = skeleton.edges.some((e) => e.s === e.t && e.s === comp[0]);
        if (comp.length < 2 && !selfLoop) continue;
        comp.sort((a, b) => order.get(a) - order.get(b));
        const edgeCount = skeleton.edges.filter((e) => compSet.has(e.s) && compSet.has(e.t)).length;
        components.push({ nodes: comp, edgeCount });
      }
      components.sort((a, b) => order.get(a.nodes[0]) - order.get(b.nodes[0]));
      return { components, nodeCount: components.reduce((n, c) => n + c.nodes.length, 0), edgeCount: components.reduce((n, c) => n + c.edgeCount, 0) };
    }

    function linkage(skeleton, root, state) {
      const ids = nodeIdsOf(skeleton);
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
      const groups = rawGroups.map((g) => ({ target: g.target, sources: Array.from(g.sources), rows: g.rows.slice() }));
      const rows = groups.flatMap((g) => g.rows);
      const filters = (state && state.filters) || allTrueFilters();
      const count = rows.filter((i) => filters[edges[i].type]).length;
      const label = '联动 ' + groups.length + ' 组 · 共 ' + rows.length + ' 条';
      return { root, neighbors: Array.from(neighbors), groups, singles, total: rows.length, count, label };
    }

    function visibleGraph(skeleton, state) {
      const groupOf = groupIndex(skeleton);
      const collapsed = (state && state.collapsed) || {};
      const filters = (state && state.filters) || allTrueFilters();
      const ids = nodeIdsOf(skeleton);
      const map = new Map();
      for (const id of ids) {
        const g = groupOf[id];
        map.set(id, collapsed[g] ? 'cluster:' + g : id);
      }
      const nodes = [];
      for (const id of ids) if (map.get(id) === id) nodes.push({ id, kind: 'node' });
      for (const g of Object.keys(skeleton.groups)) if (collapsed[g]) nodes.push({ id: 'cluster:' + g, kind: 'cluster', g });
      const edges = [];
      const seen = new Set();
      skeleton.edges.forEach((e, i) => {
        if (!filters[e.type]) return;
        const s = map.get(e.s);
        const t = map.get(e.t);
        if (s === t) return;
        const key = s + '>' + t + '>' + e.type;
        if (seen.has(key)) return;
        seen.add(key);
        edges.push({ s, t, type: e.type, orig: i });
      });
      return { nodes, edges, map };
    }

    function flowData(skeleton, state, full = false) {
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
        const key = s + '>' + t;
        rawMap.set(key, (rawMap.get(key) || 0) + 1);
        if (!full && !filters[e.type]) continue;
        crossShown++;
        if (!rowsMap.has(key)) rowsMap.set(key, { s, t, n: 0, types: {} });
        const row = rowsMap.get(key);
        row.n++;
        row.types[e.type] = (row.types[e.type] || 0) + 1;
      }
      const rows = Array.from(rowsMap.values()).sort((a, b) => b.n - a.n || (rawMap.get(b.s + '>' + b.t) || 0) - (rawMap.get(a.s + '>' + a.t) || 0));
      return { rows, cross, crossShown, internal, internalShown };
    }

    function filteredEdgeCount(skeleton, state) {
      const filters = (state && state.filters) || allTrueFilters();
      return skeleton.edges.filter((e) => filters[e.type]).length;
    }

    function clusterNeighbors(skeleton, state, group) {
      const clusterId = String(group).startsWith('cluster:') ? String(group) : 'cluster:' + group;
      const vg = visibleGraph(skeleton, state);
      if (!vg.nodes.some((n) => n.id === clusterId)) return [];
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
    const clusterNeighborCount = (skeleton, state, group) => clusterNeighbors(skeleton, state, group).length;

    function assertVariant(variant) {
      if (!['A', 'B', 'C'].includes(variant)) throw new RangeError('未知视图：' + variant);
      return variant;
    }
    const defaultMode = (variant) => (variant === 'A' ? 'overview' : 'network');

    function initialState(variant = 'A') {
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
        addition: 'line',
        hook: null,
        preRoad: null,
        allEdges: false,
        collapsed: {},
        hoverNode: null,
        loopDialogOpen: false,
        loopDialogRoot: null,
        revealInner: false,
      };
    }

    function switchVariant(state, variant) {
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
        hoverNode: null,
        loopDialogOpen: false,
        loopDialogRoot: null,
        revealInner: false,
      };
    }

    function resetState(state) {
      const variant = state && state.variant ? assertVariant(state.variant) : 'A';
      return initialState(variant);
    }

    function toggleCollapse(state, group) {
      const collapsed = { ...(state.collapsed || {}) };
      if (collapsed[group]) delete collapsed[group];
      else collapsed[group] = true;
      return { ...state, collapsed, hoverNode: null };
    }

    function toggleFilter(state, type, on) {
      if (!TYPE_ORDER.includes(type)) throw new RangeError('未知关系类别：' + type);
      const filters = { ...(state.filters || allTrueFilters()) };
      filters[type] = on === undefined ? !filters[type] : Boolean(on);
      return { ...state, filters };
    }

    const setShowLoops = (state, on) => ({ ...state, showLoops: Boolean(on) });
    const openLoops = (state, root = null) => ({ ...state, loopDialogOpen: true, loopDialogRoot: root || null });
    const closeLoops = (state) => ({ ...state, loopDialogOpen: false, loopDialogRoot: null });
    const enterLayer = (state, layerId) => ({ ...state, layer: layerId, mode: 'layer', node: null, expanded: false, revealInner: false });
    const selectNode = (state, id) => ({ ...state, node: id, expanded: false, revealInner: false, mode: state.variant === 'C' ? 'zoom' : 'focus' });
    const boardDrill = (state, id) => ({ ...state, node: id, expanded: false, revealInner: false, ...(state.variant !== 'C' ? { mode: 'focus' } : {}) });
    function toggleExpanded(state) {
      if (state.variant === 'C') {
        const expanded = !state.expanded;
        return { ...state, expanded, revealInner: expanded };
      }
      const mode = state.mode === 'sub' ? 'focus' : 'sub';
      const expanded = mode === 'sub';
      return { ...state, mode, expanded, revealInner: expanded };
    }
    /** 消费展开定位标志：定位滚动完成后把 revealInner 复位为 false（不改原对象；未置位时原样返回）。 */
    function consumeRevealInner(state) {
      if (!state || !state.revealInner) return state;
      return { ...state, revealInner: false };
    }
    /**
     * 一次性把关系板画布滚到二阶牵动区（同 v7 revealInnerNext：scrollTop = Math.max(0, target.offsetTop - 8)）。
     * 无布局尺寸（伪 DOM 无 ref / 无 offsetTop）时安全 no-op 返回 null；返回实际目标 scrollTop。
     */
    function scrollInnerIntoView(scroller, target, pad = 8) {
      if (!scroller || !target) return null;
      const raw = target.offsetTop;
      const offset = typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
      const padPx = typeof pad === 'number' && Number.isFinite(pad) ? pad : 8;
      const top = Math.max(0, offset - padPx);
      try {
        if (typeof scroller.scrollTo === 'function') scroller.scrollTo({ top, behavior: 'auto' });
        else scroller.scrollTop = top;
      } catch (error) {
        return null;
      }
      return top;
    }
    function cancelSelection(state) {
      const next = { ...state, node: null, expanded: false, revealInner: false };
      if (state.variant === 'A') next.mode = state.layer ? 'layer' : 'overview';
      else next.mode = 'network';
      return next;
    }
    function handleCrumb(state, action) {
      const next = { ...state, revealInner: false };
      if (action === 'A:overview') { next.mode = 'overview'; next.layer = null; next.node = null; next.expanded = false; }
      else if (action === 'A:layer') { next.mode = 'layer'; next.node = null; next.expanded = false; }
      else if (action === 'A:focus') { next.mode = 'focus'; next.expanded = false; }
      else if (action === 'B:network') { next.mode = 'network'; next.node = null; next.expanded = false; }
      else if (action === 'B:focus') { next.mode = 'focus'; next.expanded = false; }
      else if (action === 'C:network') { next.mode = 'network'; next.node = null; next.expanded = false; }
      else if (action === 'C:zoom') { next.expanded = false; }
      return next;
    }

    function setAllEdges(state, on) {
      return { ...state, allEdges: Boolean(on), hoverNode: null };
    }

    function pairsBy(skeleton, groupOf) {
      const flows = new Map();
      for (const { s, t } of skeleton.edges) {
        const a = groupOf(s);
        const b = groupOf(t);
        if (a !== b) flows.set(a + ':' + b, (flows.get(a + ':' + b) || 0) + 1);
      }
      return Array.from(flows.entries()).flatMap(([key, n]) => {
        const [a, b] = key.split(':');
        const m = flows.get(b + ':' + a);
        return a < b && m ? [{ a, b, n, m }] : [];
      });
    }

    function boardCounts(skeleton, state, root) {
      if (!root) return { inc: 0, shown: 0, nb: 0, subNodes: 0, subTotal: 0 };
      const inc = skeleton.edges.filter((e) => e.s === root || e.t === root);
      const filters = (state && state.filters) || allTrueFilters();
      const shown = inc.filter((e) => filters[e.type]).length;
      const nbSet = new Set();
      inc.forEach((e) => nbSet.add(e.s === root ? e.t : e.s));
      const subNodes = new Set([root, ...nbSet]);
      const subTotal = skeleton.edges.filter((e) => subNodes.has(e.s) && subNodes.has(e.t)).length;
      return { inc: inc.length, shown, nb: nbSet.size, subNodes: subNodes.size, subTotal };
    }

    const loopsAt = (skeleton, id, cyc) => (cyc ? cyc.list : cycles(skeleton).list).filter((c) => c.includes(id));
    const roleCycles = (skeleton) => {
      const set = new Set(skeleton.groups.roles.ids.concat(['paisley']));
      return cycles(skeleton).list.filter((c) => c.every((id) => set.has(id)));
    };

    /** B 网络顶栏与悬停预览共用的可见口径（同 v7 visibleLabel）。 */
    function visibleLabel(skeleton, state) {
      const vg = visibleGraph(skeleton, state);
      const clusterCount = Object.keys((state && state.collapsed) || {}).length;
      return '可见 ' + vg.nodes.length + ' 节点（含 ' + clusterCount + ' 个集群）· ' + vg.edges.length + ' 条可见关系';
    }

    /**
     * B 视图一跳预览（同 v7 bindNeighbors 的 visible / adj / mutual 口径）：
     * 返回 { id, isCluster, name, num, neighbors, mutualCount, totalMutual, badgeText, info, sample, sampleNormal, sampleCluster, directions, perNode }。
     * perNode 对每个可见节点给出 { linked, mutual, way }；mutual 只在显示回路标注且双向边均可见时成立。
     */
    function bPreview(skeleton, state, sourceId) {
      const vg = visibleGraph(skeleton, state);
      const source = vg.nodes.find((n) => n.id === sourceId);
      if (!source) return null;
      const id = sourceId;
      const isCluster = id.startsWith('cluster:');
      const collapsed = (state && state.collapsed) || {};
      const adj = new Map();
      for (const e of vg.edges) {
        if (e.s === e.t) continue;
        if (e.s !== id && e.t !== id) continue;
        const other = e.s === id ? e.t : e.s;
        if (!adj.has(other)) adj.set(other, []);
        adj.get(other).push({ i: e.orig, out: e.s === id, type: e.type });
      }
      const hasArc = (a, b) => skeleton.edges.some((e) => e.s === a && e.t === b);
      const showLoops = !state || state.showLoops !== false;
      const perNode = {};
      let mutualCount = 0;
      for (const n of vg.nodes) {
        if (n.id === id) continue;
        const list = adj.get(n.id);
        if (!list) {
          perNode[n.id] = { linked: false, mutual: false, way: null };
          continue;
        }
        const hasOut = list.some((e) => e.out);
        const hasIn = list.some((e) => !e.out);
        const mutual = showLoops && hasArc(id, n.id) && hasArc(n.id, id) && hasOut && hasIn;
        if (mutual) mutualCount++;
        const way = list.every((e) => e.out) ? '→' : list.every((e) => !e.out) ? '←' : '↔';
        perNode[n.id] = { linked: true, mutual, way };
      }
      const totalMutual = mutualCount > 0 && !isCluster ? loopsAt(skeleton, id).filter((c) => c.length === 2).length : 0;
      let num = 0;
      const directions = [];
      const shorts = [];
      for (const [other, list] of adj) {
        num += list.length;
        for (const out of [true, false]) {
          const sub = list.filter((e) => e.out === out);
          if (!sub.length) continue;
          directions.push({ other, out, count: sub.length, type: sub[0].type });
          sub.forEach((x) => shorts.push((x.out ? '→ ' : '← ') + shortOf(skeleton, x.i)));
        }
      }
      const tally = new Map();
      shorts.forEach((label) => tally.set(label, (tally.get(label) || 0) + 1));
      const summary = Array.from(tally, ([label, n]) => label + (n > 1 ? ' × ' + n : ''));
      const sampleNormal = summary.slice(0, 4).join('　') + (summary.length > 4 ? '　·　点击查看全部' : '');
      const sampleCluster = summary.slice(0, 2).join('　');
      const name = isCluster
        ? ((skeleton.groups[id.slice('cluster:'.length)] || {}).name || id.slice('cluster:'.length)) + ' · 集群'
        : pt(skeleton.nodes[id].label);
      const info = isCluster
        ? visibleLabel(skeleton, state) + ' · 集群邻居 ' + adj.size + ' 个'
        : (num ? num + ' 条关系 · ' + adj.size + ' 个邻居' : '当前无可见的一跳关系');
      const badgeText = mutualCount > 0
        ? '直接互指 ' + mutualCount + ' 个' + (mutualCount < totalMutual ? '（全图 ' + totalMutual + '）' : '')
        : null;
      return {
        id, isCluster, name, num, neighbors: adj.size, mutualCount, totalMutual, badgeText, info,
        sample: isCluster ? sampleCluster : sampleNormal, sampleNormal, sampleCluster, summary, shorts,
        directions, perNode, visibleNodes: vg.nodes.length, visibleEdges: vg.edges.length,
        clusterCount: Object.keys(collapsed).length,
      };
    }

    /** B 网络上可见节点／集群的虚拟坐标（用于一跳预览本地连线；与 B_PANEL_RECTS 同坐标系）。 */
    function bNodePositions(skeleton, state) {
      const vg = visibleGraph(skeleton, state);
      const collapsed = (state && state.collapsed) || {};
      const pos = {};
      for (const g of Object.keys(skeleton.groups)) {
        const rect = B_PANEL_RECTS[g];
        if (!rect) continue;
        if (collapsed[g]) {
          pos['cluster:' + g] = { x: rect.x, y: rect.u + rect.h * 0.58 };
          continue;
        }
        const ids = skeleton.groups[g].ids.filter((id) => vg.map.get(id) === id);
        if (!ids.length) continue;
        if (g === 'roles') {
          ids.forEach((id, i) => { pos[id] = { x: rect.l + rect.w * (i + 0.5) / ids.length, y: rect.u + rect.h * 0.68 }; });
        } else if (g === 'exec') {
          const bodyTop = rect.u + 10;
          const bodyH = rect.h - 48;
          ids.forEach((id, i) => { pos[id] = { x: rect.l + rect.w * (i + 0.5) / ids.length, y: bodyTop + bodyH * 0.5 }; });
        } else {
          const cols = 2;
          const rows = Math.ceil(ids.length / cols);
          const bodyTop = rect.u + 46;
          const bodyH = rect.h - 56;
          ids.forEach((id, i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            pos[id] = { x: rect.l + rect.w * (col + 0.5) / cols, y: bodyTop + bodyH * (row + 0.5) / rows };
          });
        }
      }
      return pos;
    }

    /** 与 B_PANEL_RECTS 同形状的矩形框：{ l, u, w, h, r, b, x, y }。 */
    const bBoxOf = (l, u, w, h) => ({ l, u, w, h, r: l + w, b: u + h, x: l + w / 2, y: u + h / 2 });

    /**
     * 无布局实测时的确定性节点框回退（伪 DOM 测试桩用）：以 bNodePositions 的中心配估算宽高。
     * 真实浏览器里由 measureBNodeBoxes 读 DOM 实测取代。
     */
    function bFallbackBoxes(skeleton, state) {
      const centers = bNodePositions(skeleton, state);
      const groupOf = groupIndex(skeleton);
      const boxes = {};
      for (const id of Object.keys(centers)) {
        const c = centers[id];
        let w = 96;
        let h = 38;
        if (id.indexOf('cluster:') === 0) {
          const rect = B_PANEL_RECTS[id.slice('cluster:'.length)];
          if (rect) { w = rect.w * 0.9; h = Math.min(rect.h - 56, 48); }
        } else {
          const rect = B_PANEL_RECTS[groupOf[id]];
          if (rect) {
            if (groupOf[id] === 'roles') w = (rect.w - 24 - 6 * 8) / 7;
            else if (groupOf[id] === 'exec') w = (rect.w - 24 - 2 * 8) / 3;
            else w = (rect.w - 24 - 8) / 2;
          }
        }
        boxes[id] = bBoxOf(c.x - w / 2, c.y - h / 2, w, h);
      }
      return boxes;
    }

    /**
     * 真实浏览器里实测 .inl-b-grid 内每个可见节点/集群按钮的框，换算到 1200×720 虚拟坐标系。
     * 无布局（伪 DOM、未挂载、零尺寸）返回 null，由调用方回退 bFallbackBoxes。
     */
    function measureBNodeBoxes(gridEl) {
      if (!gridEl || typeof gridEl.getBoundingClientRect !== 'function' || typeof gridEl.querySelectorAll !== 'function') return null;
      const g = gridEl.getBoundingClientRect();
      if (!g || !(g.width > 0) || !(g.height > 0)) return null;
      const sx = B_VIRTUAL_W / g.width;
      const sy = B_VIRTUAL_H / g.height;
      const boxes = {};
      let count = 0;
      const nodes = gridEl.querySelectorAll('.inl-bn');
      for (let i = 0; i < nodes.length; i += 1) {
        const el = nodes[i];
        const id = el && el.dataset ? el.dataset.node : null;
        if (!id || typeof el.getBoundingClientRect !== 'function') continue;
        const r = el.getBoundingClientRect();
        if (!r || !(r.width > 0) || !(r.height > 0)) continue;
        boxes[id] = bBoxOf((r.left - g.left) * sx, (r.top - g.top) * sy, r.width * sx, r.height * sy);
        count += 1;
      }
      if (!count) return null;
      const sig = Object.keys(boxes).sort().map((id) => {
        const b = boxes[id];
        return id + ':' + [b.l, b.u, b.w, b.h].map((v) => v.toFixed(2)).join(',');
      }).join('|') + '@' + g.width.toFixed(1) + 'x' + g.height.toFixed(1);
      return { boxes, sig };
    }

    /**
     * B 视图一跳预览走线（移植 v7 bindNeighbors）：每个方向一条，按节点框把线从节点外缘引出，
     * 沿角色行下方 bus、执行行上方 base、中列之间 lane 与面板外侧走道绕行，不穿过节点框与文字。
     * 返回 [{ key, s, t, other, out, count, type, points, gate }]。
     * boxes 缺省用 bFallbackBoxes；真实浏览器由实测框传入。
     */
    function bHopRoutes(skeleton, state, preview, boxes) {
      if (!preview || !Array.isArray(preview.directions) || !preview.directions.length) return [];
      const rect = B_PANEL_RECTS;
      const groupOf = groupIndex(skeleton);
      const box = boxes || bFallbackBoxes(skeleton, state);
      const group = (id) => (String(id).indexOf('cluster:') === 0 ? String(id).slice('cluster:'.length) : groupOf[id]);
      const a = box[preview.id];
      if (!a) return [];
      const g = group(preview.id);
      const R = rect.roles;
      const E = rect.exec;
      const hi = R.b;
      const lo = E.u;
      const north = Math.min(rect.govern.u, rect.cards.u, rect.product.u);
      const south = Math.max(rect.govern.b, rect.cards.b, rect.product.b);
      const bus = (hi + north) / 2;
      const base = (lo + south) / 2;
      const lane = (rect.cards.r + rect.product.l) / 2;
      function arm(r, k, y, off) {
        if (k === 'roles') return [[r.x + off, r.b + 2], [r.x + off, y]];
        if (k === 'exec') return [[r.x + off, r.u - 2], [r.x + off, y]];
        const side = r.x < rect[k].x ? -1 : 1;
        const x = side < 0 ? rect[k].l - 7 : rect[k].r + 7;
        return [[side < 0 ? r.l - 2 : r.r + 2, r.y + off], [x + off, r.y + off], [x + off, y]];
      }
      const routes = [];
      preview.directions.forEach((dir, idx) => {
        const b = box[dir.other];
        if (!b) return;
        const k = group(dir.other);
        if (!g || !k || !rect[k]) return;
        const out = dir.out;
        const off = out ? -4 : 4;
        const internal = g === k;
        const crossExec = g === 'exec' || k === 'exec';
        const long = crossExec && (g === 'roles' || k === 'roles');
        const y = internal
          ? hi + 10 + (Math.abs(a.x - b.x) > R.w * 0.32 ? 12 : 0)
          : crossExec ? base : bus;
        const points = arm(a, g, (long && g === 'roles' ? bus : y) + off, off);
        if (long) points.push([lane + off, (g === 'roles' ? bus : base) + off], [lane + off, (k === 'roles' ? bus : base) + off]);
        points.push(...arm(b, k, (long && k === 'roles' ? bus : y) + off, off).reverse());
        if (!out) points.reverse();
        const gate = dir.type === 'constrain' && long ? { x: lane + off, y: (bus + base) / 2 } : null;
        routes.push({
          key: 'hop-' + idx, s: out ? preview.id : dir.other, t: out ? dir.other : preview.id,
          other: dir.other, out, count: dir.count, type: dir.type, points, gate,
        });
      });
      return routes;
    }

    /** C 角色网节点：groups.roles.ids + paisley（8 个）。 */
    const cRolesList = (skeleton) => skeleton.groups.roles.ids.concat(['paisley']);

    /** C 角色网内的原始边（未过滤；返回 [{ e, i }...]，i 为原始边下标）。 */
    function cEdges(skeleton) {
      const set = new Set(cRolesList(skeleton));
      return skeleton.edges.map((e, i) => ({ e, i })).filter((x) => set.has(x.e.s) && set.has(x.e.t));
    }

    /**
     * C 悬停/聚焦强调（同 v7 emphasize 口径）：
     * 返回 { id, peers, dimEdges, nodesDim, nodesPeer, loopsDim }。
     * 仅与中心节点直接相连的边/标签保亮，其余 dim；节点除中心与 peer 外 dim；
     * 角色回路徽章仅当回路含中心或其邻居时保留，否则 dim。
     */
    function cEmphasis(skeleton, id) {
      const list = cRolesList(skeleton);
      const cycleList = roleCycles(skeleton);
      const peers = new Set();
      const ce = cEdges(skeleton);
      if (id) {
        for (const { e } of ce) {
          if (e.s === id || e.t === id) peers.add(e.s === id ? e.t : e.s);
        }
      }
      const dimEdges = new Set();
      if (id) for (const { e, i } of ce) if (e.s !== id && e.t !== id) dimEdges.add(i);
      const nodesDim = new Set();
      const nodesPeer = new Set();
      for (const n of list) {
        if (id && n !== id) {
          if (peers.has(n)) nodesPeer.add(n);
          else nodesDim.add(n);
        }
      }
      const loopsDim = cycleList.map((c) => Boolean(id) && !c.some((v) => v === id || peers.has(v)));
      return { id: id || null, peers, dimEdges, nodesDim, nodesPeer, loopsDim };
    }

    /** C 角色网虚拟画布（1200×640）坐标与 11 条边路由（同 v7 renderCNetwork 公式，纯函数）。 */
    function cLayout(skeleton, opts = {}) {
      const W = 1200, H = 640, X = 600, Y = 320;
      const dx = 12 * Math.floor((X - 140) / 15);
      const dy = 8 * Math.floor((Y - 64) / 8);
      const top = Y - dy, bottom = Y + dy, left = X - dx, right = X + dx;
      const seats = { user: [0, -1], butler: [-12, 0], reviewer: [0, 0], analyst: [12, 0], paisley: [-15, 1], executor: [-5, 1], writer: [5, 1], editor: [15, 1] };
      const pos = {};
      for (const id of cRolesList(skeleton)) {
        const seat = seats[id] || [0, 0];
        pos[id] = { x: X + seat[0] * dx / 12, y: Y + seat[1] * dy };
      }
      const half = opts.half || 92;
      const h = 26;
      const rail = 24;
      const fork = top + Math.round(dy * 0.34);
      const branch = Y + Math.round(dy * 0.34);
      const up = top + Math.round(dy * 0.63);
      const down = Y + Math.round(dy * 0.58);
      const routes = {};
      const put = (s, t, points, x, y) => { routes[s + ':' + t] = { points, x, y }; };
      for (const id of ['butler', 'reviewer', 'analyst']) {
        const x = pos[id].x;
        const a = X + Math.sign(x - X) * 48;
        put('user', id, [[a, top + h], [a, fork], [x, fork], [x, Y - h - 2]], x, up);
      }
      put('user', 'paisley', [[X - half, top], [rail, top], [rail, bottom], [pos.paisley.x - half - 2, bottom]], left, top);
      put('butler', 'paisley', [[left - 32, Y + h], [left - 32, branch], [pos.paisley.x, branch], [pos.paisley.x, bottom - h - 2]], pos.paisley.x, down);
      const ex = pos.executor.x;
      for (const [id, sign] of [['butler', -1], ['reviewer', 1]]) {
        const x = pos[id].x - sign * 58;
        const end = ex + sign * 38;
        const turn = Y + Math.round(dy * 0.74);
        put(id, 'executor', [[x, Y + h], [x, turn], [end, turn], [end, bottom - h - 2]], x, down);
      }
      for (const [id, offset] of [['writer', 0], ['editor', 48]]) {
        const x = pos[id].x;
        const y = id === 'writer' ? branch + 14 : branch;
        put('reviewer', id, [[X + offset, Y + h], [X + offset, y], [x, y], [x, bottom - h - 2]], x, down);
      }
      for (const sign of [-1, 1]) {
        const f = sign === -1;
        const a = X + half;
        const b = right - half;
        const y = Y + sign * 38;
        const p = [[a, Y + sign * 10], [a + 16, Y + sign * 10], [a + 16, y], [b - 16, y], [b - 16, Y + sign * 10], [b, Y + sign * 10]];
        if (!f) p.reverse();
        p[p.length - 1][0] += sign * 2;
        put(f ? 'reviewer' : 'analyst', f ? 'analyst' : 'reviewer', p, (X + right) / 2, y);
      }
      return { W, H, X, Y, pos, routes, rail };
    }

    /** 路标当前高亮目标节点：已选挂接点取该卡片 t；否则取当前类别全部挂接点 t 并集（保持首次出现顺序）。 */
    function roadmapTargets(skeleton, state) {
      const add = skeleton.roadmap.find((r) => r.id === state.addition) || skeleton.roadmap[0];
      if (!add) return [];
      if (state.hook != null && add.hooks[state.hook]) return add.hooks[state.hook].t.slice();
      const set = new Set();
      add.hooks.forEach((h) => h.t.forEach((id) => set.add(id)));
      return Array.from(set);
    }
    const setRoadmapAddition = (state, id) => ({ ...state, addition: id, hook: null });
    const setRoadmapHook = (state, index) => ({ ...state, hook: state.hook === index ? null : index });
    const toggleRoadmapHook = (state, index) => setRoadmapHook(state, index);
    function enterRoadmap(state) {
      if (state.roadmap) return state;
      return {
        ...state,
        preRoad: { variant: state.variant, mode: state.mode, layer: state.layer, node: state.node, expanded: state.expanded, allEdges: state.allEdges },
        roadmap: true, variant: 'A', mode: 'overview', layer: null, node: null, expanded: false,
        addition: 'line', hook: null, hoverNode: null, revealInner: false,
      };
    }
    function exitRoadmap(state) {
      if (!state.roadmap) return state;
      const p = state.preRoad || { variant: 'A', mode: 'overview', layer: null, node: null, expanded: false, allEdges: false };
      const next = {
        ...state, roadmap: false, preRoad: null, hook: null,
        variant: p.variant || 'A', mode: p.mode, layer: p.layer, node: p.node,
        expanded: Boolean(p.expanded), allEdges: Boolean(p.allEdges), revealInner: Boolean(p.expanded), hoverNode: null,
      };
      if (next.variant === 'A' && next.mode === 'overview') { next.layer = null; next.node = null; }
      return next;
    }
    const toggleRoadmap = (state) => (state.roadmap ? exitRoadmap(state) : enterRoadmap(state));

    /* ===================== 展示辅助 ===================== */
    const pad2 = (n) => String(n).padStart(2, '0');
    const isLiveReady = (data) => !!(data && data.live && Array.isArray(data.live.assistants) && (!Array.isArray(data.degraded) || data.degraded.length === 0));
    const liveSourceOf = (data) => pt((data && data.source) || LIVE_SOURCE_PATH);
    function liveReasonText(data) {
      const d = data && Array.isArray(data.degraded) ? data.degraded[0] : null;
      return d ? (REASON_TEXT[d.reason] || String(d.reason || '不可用')) : '现行源不可用';
    }
    function liveFile(data) {
      const d = data && Array.isArray(data.degraded) ? data.degraded[0] : null;
      return d && d.file ? d.file : '小助理卡.md';
    }

    function nodeTip(skeleton, id) {
      const n = skeleton.nodes[id];
      return pt(n.full) + '｜' + pt(n.one);
    }
    function shortOf(skeleton, i) {
      const e = skeleton.edges[i];
      return pt(skeleton.short[e.s + '>' + e.t + '>' + e.type] || TYPE_META[e.type].name);
    }
    function tipOf(skeleton, i) {
      const e = skeleton.edges[i];
      return pt('类别：' + TYPE_META[e.type].name + ' · ' + skeleton.nodes[e.s].label + ' → ' + skeleton.nodes[e.t].label + ' · ' + e.l.replace(/^◆\s*/, ''));
    }

    function dotFor(skeleton, id) {
      const kind = skeleton.nodes[id] && skeleton.nodes[id].kind;
      return h('span', { className: 'inl-dot', style: { background: KIND_COLOR[kind] || '#94a3b8' }, 'aria-hidden': 'true' });
    }

    function loopIcon() {
      return h('span', { className: 'inl-loop-icon', 'aria-hidden': 'true' }, '↺');
    }
    function loopTag(text, key, style) {
      return h('span', { key, className: 'inl-loop-tag', style: style || undefined }, loopIcon(), text);
    }

    function lineSampleSVG(type, w) {
      const m = TYPE_META[type];
      const c = m.color;
      const W = w || 42;
      let shapes;
      if (type === 'delegate') {
        shapes = [
          h('line', { key: 'l', x1: 2, y1: 6, x2: 34, y2: 6, stroke: c, strokeWidth: 1.8 }),
          h('path', { key: 'p', d: 'M34 2.6L39.5 6L34 9.4z', fill: c }),
        ];
      } else if (type === 'read') {
        shapes = [
          h('line', { key: 'l', x1: 2, y1: 6, x2: 35, y2: 6, stroke: c, strokeWidth: 1.8 }),
          h('path', { key: 'p', d: 'M34.6 2.4L39.4 6L34.6 9.6', fill: 'none', stroke: c, strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }),
        ];
      } else if (type === 'write') {
        shapes = [
          h('line', { key: 'l', x1: 2, y1: 6, x2: 34, y2: 6, stroke: c, strokeWidth: 1.8, strokeDasharray: '5 3' }),
          h('path', { key: 'p', d: 'M34 2.6L39.5 6L34 9.4z', fill: c }),
        ];
      } else if (type === 'constrain') {
        shapes = [
          h('line', { key: 'l', x1: 2, y1: 6, x2: 38, y2: 6, stroke: c, strokeWidth: 1.8, strokeDasharray: '1.2 4', strokeLinecap: 'round' }),
          h('path', { key: 'p', d: 'M18.5 1.8L22.7 6L18.5 10.2L14.3 6z', fill: '#ffffff', stroke: c, strokeWidth: 1.5 }),
        ];
      } else {
        shapes = [
          h('line', { key: 'l1', x1: 2, y1: 4.3, x2: 33, y2: 4.3, stroke: c, strokeWidth: 1.4 }),
          h('line', { key: 'l2', x1: 2, y1: 7.7, x2: 33, y2: 7.7, stroke: c, strokeWidth: 1.4 }),
          h('path', { key: 'p', d: 'M33 2.2L39 6L33 9.8z', fill: c }),
        ];
      }
      return h('svg', { className: 'inl-line-sample', viewBox: '0 0 42 12', width: W, height: 12, 'aria-hidden': 'true' }, shapes);
    }

    /* ---------- B 协作网络几何与 SVG 辅助（路径 d 字符串由纯函数生成后交给 React 元素） ---------- */
    function bEdgeAttrs(type) {
      const m = TYPE_META[type] || TYPE_META.delegate;
      const attrs = { stroke: m.color };
      if (type === 'delegate') { attrs.strokeWidth = 1.9; attrs.markerEnd = 'url(#inl-mk-delegate)'; }
      else if (type === 'read') { attrs.strokeWidth = 1.8; attrs.markerEnd = 'url(#inl-mk-read)'; }
      else if (type === 'write') { attrs.strokeWidth = 1.9; attrs.strokeDasharray = '6 4'; attrs.markerEnd = 'url(#inl-mk-write)'; }
      else if (type === 'constrain') { attrs.strokeWidth = 1.8; attrs.strokeDasharray = '1.2 4.2'; attrs.markerEnd = 'url(#inl-mk-constrain)'; }
      else { attrs.strokeWidth = 1.5; attrs.markerEnd = 'url(#inl-mk-paisley)'; }
      return attrs;
    }
    function elbow(points, r = 10) {
      const a = points.filter(([x, y], i) => !i || x !== points[i - 1][0] || y !== points[i - 1][1]);
      if (a.length === 1) return 'M' + a[0].join(' ');
      let d = 'M' + a[0].join(' ');
      for (let i = 1; i < a.length - 1; i += 1) {
        const [x, y] = a[i], [u, v] = a[i - 1], [p, q] = a[i + 1];
        const k = Math.min(r, Math.hypot(u - x, v - y) / 2, Math.hypot(p - x, q - y) / 2);
        d += ' L' + (x + Math.sign(u - x) * k) + ' ' + (y + Math.sign(v - y) * k) + ' Q' + x + ' ' + y + ' ' + (x + Math.sign(p - x) * k) + ' ' + (y + Math.sign(q - y) * k);
      }
      return d + ' L' + a[a.length - 1].join(' ');
    }
    function networkPathElements(points, type, keyPrefix) {
      const d = elbow(points);
      if (type === 'paisley') {
        return [
          h('path', { key: keyPrefix + 'a', className: 'inl-edge-path', d, stroke: '#c23b5a', strokeWidth: 5 }),
          h('path', { key: keyPrefix + 'b', className: 'inl-edge-path', d, stroke: '#ffffff', strokeWidth: 2, markerEnd: 'url(#inl-mk-paisley)' }),
        ];
      }
      return [h('path', { key: keyPrefix, className: 'inl-edge-path', d, ...bEdgeAttrs(type) })];
    }
    const diamondPath = (x, y) => 'M' + x + ' ' + (y - 5) + 'l5 5 -5 5 -5 -5Z';
    function bMarkerDefs() {
      const defs = [
        ['delegate', 'M0.6 0.8L9.4 5L0.6 9.2z', { fill: '#2f6feb' }, 8.6],
        ['read', 'M1.2 1.4L8.8 5L1.2 8.6', { fill: 'none', stroke: '#0e8a8a', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }, 8.4],
        ['write', 'M0.6 0.8L9.4 5L0.6 9.2z', { fill: '#2f8f4e' }, 8.6],
        ['constrain', 'M1 1.2L8.6 5L1 8.8z', { fill: '#6b5bd2' }, 8.4],
        ['paisley', 'M0.6 0.8L9.4 5L0.6 9.2z', { fill: '#c23b5a' }, 8.6],
      ];
      return h('defs', null, defs.map(([type, d, attrs, refX]) => h('marker', {
        key: type, id: 'inl-mk-' + type, viewBox: '0 0 10 10', refX, refY: 5, markerWidth: 11, markerHeight: 11, markerUnits: 'userSpaceOnUse', orient: 'auto',
      }, h('path', { d, ...attrs }))));
    }
    function tokenIcon(kind) {
      const shape = {
        role: [['circle', { cx: 8, cy: 5, r: 3 }], ['path', { d: 'M2 14c0-6 12-6 12 0' }]],
        aux: [['circle', { cx: 7, cy: 5, r: 2.8 }], ['path', { d: 'M2 14c0-6 10-6 10 0M13 5v4m-2-2h4' }]],
        card: [['rect', { x: 2, y: 2, width: 12, height: 12, rx: 2 }], ['path', { d: 'M5 6h6M5 10h4' }]],
        exec: [['path', { d: 'm5 4-4 4 4 4m6-8 4 4-4 4M9 2 7 14' }]],
        external: [['path', { d: 'M7 3H2v11h11V9M9 2h5v5m0-5L7 9' }]],
        product: [['path', { d: 'M2 7h12v7H2zM8 1v9M5 7l3 3 3-3' }]],
      }[kind] || [['path', { d: 'M3 1h6l4 4v10H3zM9 1v4h4M6 8h4m-4 3h3' }]];
      return h('svg', {
        className: 'inl-token-icon', viewBox: '0 0 16 16', 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', style: { color: KIND_COLOR[kind] || '#64748b' },
      }, shape.map(([tag, attrs], i) => h(tag, { key: i, ...attrs })));
    }

    const chevronProps = { viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' };
    const roadmapIcon = () => h('svg', chevronProps,
      h('path', { key: 'p1', d: 'M3 2.5v3a2 2 0 0 0 2 2h3a2 2 0 0 1 2 2v3' }),
      h('circle', { key: 'c1', cx: 3, cy: 2.5, r: 1.1, fill: 'currentColor', stroke: 'none' }),
      h('circle', { key: 'c2', cx: 10, cy: 12.5, r: 1.1, fill: 'currentColor', stroke: 'none' }),
      h('path', { key: 'p2', d: 'M11 2.5h2.5V5M9.5 9.5L13.5 13.5' })
    );
    const resetIcon = () => h('svg', chevronProps,
      h('path', { key: 'p1', d: 'M2.8 8a5.2 5.2 0 1 0 1.6-3.8' }),
      h('path', { key: 'p2', d: 'M2.4 2.6v3h3' })
    );

    /* ===================== 样式（单标签注入；全部类名 inl- 前缀） ===================== */
    const CSS = `
.inl-root{
  --inl-bg-base:var(--dsw-alias-bg-base,#ffffff);
  --inl-bg-layer-1:var(--dsw-alias-bg-layer-1,#ffffff);
  --inl-bg-layer-2:var(--dsw-alias-bg-layer-2,#f6f8fb);
  --inl-bg-overlay:var(--dsw-alias-bg-overlay,#ffffff);
  --inl-border-l1:var(--dsw-alias-border-l1,#dbe2ec);
  --inl-border-l2:var(--dsw-alias-border-l2,#eef0f3);
  --inl-label-primary:var(--dsw-alias-label-primary,#1f2328);
  --inl-label-secondary:var(--dsw-alias-label-secondary,#475467);
  --inl-brand:var(--dsw-alias-brand-primary,#2f6feb);
  --inl-state-warn:var(--dsw-alias-state-warn-primary,#8a5a00);
  --inl-state-error:var(--dsw-alias-state-error-primary,#b42318);
  --inl-state-success:var(--dsw-alias-state-success-primary,#15803d);
  --inl-sidebar-fill:var(--dsw-specific-sidebar-fill,#f9fbfc);
  --inl-ink:var(--dsw-alias-label-primary,#1f2328); --inl-ink2:var(--dsw-alias-label-secondary,#344054); --inl-quiet:var(--dsw-alias-label-secondary,#516076); --inl-blue:var(--dsw-alias-brand-primary,#1b50a7);
  --inl-paper:var(--dsw-alias-bg-layer-2,#f6f8fb);
  --inl-stroke:var(--dsw-alias-border-l1,#dbe2ec);
  --inl-line:var(--dsw-alias-border-l1,#e1e5ea);
  --inl-line2:var(--dsw-alias-border-l2,#eef0f3);
  --inl-tint:color-mix(in srgb,var(--dsw-alias-brand-primary,#2f6feb) 8%,var(--dsw-alias-bg-layer-1,#ffffff));
  --inl-body:14px; --inl-meta:13px; --inl-section:16px; --inl-radius:12px; --inl-small:8px;
  --inl-gutter:clamp(16px,1.5vw,24px); --inl-speed:170ms;
  --inl-lift:0 2px 5px #2038590a,0 1px 2px #20385908;
  --inl-mono:Consolas,"Cascadia Mono","Microsoft YaHei UI",monospace;
  --inl-sans:-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei UI","Microsoft YaHei","PingFang SC","Hiragino Sans GB",sans-serif;
  --inl-delegate:#2f6feb; --inl-read:#0e8a8a; --inl-write:#2f8f4e; --inl-constrain:#6b5bd2; --inl-paisley:#c23b5a;
}
.inl-root,.inl-root *{box-sizing:border-box}
.inl-root{height:100%;min-height:0;display:flex;flex-direction:column;background:var(--dsw-alias-bg-base,var(--inl-bg-base));color:var(--dsw-alias-label-primary,var(--inl-ink));font-family:var(--inl-sans);font-size:14px;line-height:1.6;-webkit-font-smoothing:antialiased;overflow:hidden;font-variant-numeric:tabular-nums;position:relative}
.inl-root button{font-family:inherit}
.inl-root [hidden]{display:none !important}
.inl-root ::selection{background:#dbe7ff}
.inl-root button,.inl-root input,.inl-root [role=button]{transition-duration:var(--inl-speed)}
.inl-root :is(button,input,[role=button]):focus-visible,.inl-root .inl-lg-item input:focus-visible+.inl-lg-box{outline:2px solid var(--inl-brand);outline-offset:2px}
.inl-root button:active:not(:disabled),.inl-root .inl-band:active{box-shadow:inset 0 0 0 2px #628bca}
.inl-state-root{align-items:stretch;justify-content:flex-start}
.inl-state-card{margin:auto;max-width:560px;padding:22px 26px;border:1px solid var(--inl-stroke);border-radius:14px;background:var(--inl-bg-layer-1);box-shadow:var(--inl-lift);display:flex;flex-direction:column;gap:10px}
.inl-state-card h2{margin:0;font-size:18px;font-weight:600;color:var(--inl-label-primary)}
.inl-state-card p{margin:0;font-size:14px;line-height:1.7;color:var(--inl-label-secondary);overflow-wrap:anywhere}
.inl-state-actions{display:flex;gap:8px;justify-content:flex-start}
.inl-loading{color:var(--inl-label-secondary)}
.inl-error-msg{color:var(--inl-state-error)}
.inl-page-head{display:flex;align-items:center;justify-content:space-between;gap:12px 16px;padding:14px 24px 10px;flex:none;flex-wrap:wrap;background:var(--inl-bg-layer-1)}
.inl-ph-title{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;min-width:0}
.inl-page-head h1{font-size:22px;font-weight:600;line-height:1.35;margin:0;color:var(--inl-label-primary);letter-spacing:.02em;white-space:nowrap}
.inl-ph-sub{font-size:13px;color:var(--inl-label-secondary);white-space:nowrap}
.inl-ph-actions{display:flex;align-items:center;gap:8px;flex:none}
.inl-btn{height:32px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 12px;border:1px solid var(--inl-border-l1);border-radius:8px;background:var(--inl-bg-layer-1);color:var(--inl-label-secondary);font-size:13px;font-weight:500;cursor:pointer;white-space:nowrap;transition:background var(--inl-speed),border-color var(--inl-speed),color var(--inl-speed);line-height:1;box-shadow:var(--inl-lift)}
.inl-btn:hover{background:var(--inl-bg-layer-2);border-color:var(--inl-border-l2);color:var(--inl-label-primary)}
.inl-btn:disabled{opacity:.45;cursor:default;box-shadow:none}
.inl-btn svg{width:16px;height:16px;flex:none}
.inl-btn-primary{background:var(--inl-ink);border-color:var(--inl-ink);color:#ffffff}
.inl-btn-primary:hover{background:#111827;border-color:#111827;color:#ffffff}
.inl-btn:focus-visible{outline:2px solid var(--inl-brand);outline-offset:2px}
.inl-viewbar{display:flex;align-items:center;gap:4px;padding:0 24px 8px;flex:none;flex-wrap:wrap;background:var(--inl-bg-layer-1)}
.inl-view-btn{height:30px;padding:0 14px;border:1px solid var(--inl-border-l1);border-radius:8px;background:var(--inl-bg-layer-2);color:var(--inl-label-secondary);font:inherit;font-size:13px;font-weight:500;cursor:pointer;white-space:nowrap;line-height:1.5}
.inl-view-btn:hover:not(:disabled){color:var(--inl-label-primary);border-color:var(--inl-brand)}
.inl-view-btn.inl-active{background:var(--inl-ink);border-color:var(--inl-ink);color:#ffffff;font-weight:600;box-shadow:var(--inl-lift)}
.inl-view-btn:disabled{opacity:.55;cursor:default}
.inl-degrade-banner{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;margin:0 24px 8px;padding:7px 11px;border:1px solid color-mix(in srgb,var(--inl-state-warn) 45%,var(--inl-border-l1));border-radius:9px;background:color-mix(in srgb,var(--inl-state-warn) 8%,var(--inl-bg-layer-1));font-size:13px;line-height:1.6;color:var(--inl-label-primary);flex:none}
.inl-status-text{color:var(--inl-label-secondary)}
.inl-loop-tools{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--inl-label-secondary);flex-wrap:wrap}
.inl-loop-tools input{accent-color:#a25a00}
.inl-edge-toggle{display:inline-flex;align-items:center;gap:6px;cursor:pointer;color:var(--inl-label-primary);font-size:13px;user-select:none;line-height:1.6}
.inl-edge-toggle input{width:14px;height:14px;margin:0;accent-color:#344054;cursor:pointer}
.inl-loop-note{line-height:16px}
.inl-loop-note .inl-loop-icon{line-height:12px;vertical-align:middle}
.inl-loop-tag,.inl-loop-open{gap:5px;color:#834300;background:#fff5d9;border:1px solid #eac477;border-radius:7px;padding:2px 8px;white-space:nowrap;font-family:inherit;font-size:13px;line-height:20px;font-weight:600;display:inline-flex;align-items:center}
.inl-loop-open{cursor:pointer;justify-content:center;padding-block:4px}
.inl-loop-open:hover{background:#ffe7a6;border-color:#bb790d}
.inl-loop-open:focus-visible{outline:2px solid var(--inl-brand);outline-offset:2px}
.inl-loop-icon{font:700 17px/18px "Segoe UI Symbol",sans-serif;color:#a05800;flex:none}
.inl-loop-tag{pointer-events:none}
.inl-band-nodes .inl-loop-tag{margin-left:auto}
.inl-loop-local{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
.inl-loop-local .inl-loop-tag{margin:0}
.inl-loop-parts{font-size:13px;line-height:1.55;color:#754810;text-align:center}
.inl-rel-dir .inl-loop-icon{display:block;line-height:19px;background:#fff3d1;border-radius:5px;pointer-events:none}
.inl-nb-root-card .inl-loop-open{margin-top:5px}
.inl-legend{display:flex;align-items:center;flex-wrap:wrap;gap:6px 16px;padding:0 24px 10px;font-size:13px;color:var(--inl-label-secondary);border-bottom:1px solid var(--inl-line2);flex:none;min-height:42px;background:var(--inl-bg-layer-1)}
.inl-lg-title{color:var(--inl-label-secondary);font-size:13px;font-weight:500;margin-right:2px;line-height:1.5}
.inl-lg-item{display:inline-flex;align-items:center;gap:7px;cursor:pointer;user-select:none;white-space:nowrap;line-height:1.5}
.inl-lg-item input{position:absolute;left:0;top:0;width:16px;height:16px;margin:0;opacity:0;cursor:pointer;z-index:1}
.inl-lg-check{position:relative;width:16px;height:16px;flex:none;display:inline-block}
.inl-lg-box{position:absolute;inset:0;border:1.5px solid #9aa5b4;border-radius:4px;background:var(--inl-bg-layer-1);display:grid;place-items:center;transition:background var(--inl-speed),border-color var(--inl-speed)}
.inl-lg-box svg{width:11px;height:11px;opacity:0;color:#ffffff;display:block}
.inl-lg-item input:checked+.inl-lg-box{background:var(--inl-ink);border-color:var(--inl-ink)}
.inl-lg-item input:checked+.inl-lg-box svg{opacity:1}
.inl-lg-item input:focus-visible+.inl-lg-box{outline:2px solid var(--inl-brand);outline-offset:2px}
.inl-lg-item.inl-off .inl-lg-box{background:var(--inl-bg-layer-2);border-color:#c3cbd5}
.inl-line-sample{width:42px;height:12px;flex:none;display:block}
.inl-lg-name{font-size:14px;color:var(--inl-label-primary);font-weight:500}
.inl-lg-count{color:var(--inl-label-secondary);font-size:13px;background:var(--inl-bg-layer-2);padding:0 5px;border-radius:5px;font-weight:600}
.inl-lg-item.inl-off .inl-lg-name,.inl-lg-item.inl-off .inl-lg-count{color:var(--inl-label-secondary)}
.inl-lg-item.inl-off .inl-lg-name{text-decoration:line-through}
.inl-lg-item.inl-off .inl-line-sample{opacity:.35}
.inl-lg-item:hover .inl-lg-name{color:var(--inl-blue)}
.inl-workspace{flex:1;display:flex;min-height:0;min-width:0;position:relative;overflow:hidden}
.inl-stage-col{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;background:var(--inl-bg-layer-1)}
.inl-canvas-bar{flex:none;min-height:38px;display:flex;align-items:center;justify-content:space-between;gap:6px 14px;padding:6px 24px 4px;flex-wrap:wrap;background:var(--inl-bg-layer-2);border-bottom:1px solid var(--inl-line2)}
.inl-crumbs{display:flex;align-items:center;flex-wrap:wrap;gap:1px;font-size:14px;color:var(--inl-label-secondary);min-width:0}
.inl-crumb{border:0;background:transparent;padding:2px 6px;border-radius:6px;color:var(--inl-label-secondary);font-size:14px;cursor:pointer;white-space:nowrap;line-height:1.5}
.inl-crumb:hover{background:var(--inl-bg-layer-2);color:var(--inl-label-primary)}
.inl-crumb:focus-visible{outline:2px solid var(--inl-brand);outline-offset:1px}
.inl-crumb.inl-cur{color:var(--inl-label-primary);font-weight:600;cursor:default}
.inl-crumb.inl-cur:hover{background:transparent}
.inl-crumb-sep{color:#546682;font-size:13px;user-select:none;padding:0 1px}
.inl-bar-right{display:flex;align-items:center;gap:6px 14px;font-size:13px;color:var(--inl-label-secondary);white-space:normal;flex-wrap:wrap}
.inl-bar-stat{font-variant-numeric:tabular-nums;line-height:1.6;color:var(--inl-label-secondary)}
.inl-bar-stat b{color:var(--inl-label-primary);font-weight:600;font-size:14px}
.inl-bar-stat .inl-dim{color:var(--inl-label-secondary)}
.inl-stage{flex:1;min-height:0;min-width:0;position:relative;overflow:hidden;background:var(--inl-bg-layer-1)}
.inl-placeholder{position:absolute;inset:0;display:grid;place-items:center;font-size:14px;color:var(--inl-label-secondary);padding:24px;text-align:center}
.inl-node{display:inline-flex;align-items:center;gap:7px;padding:7px 12px;border:1px solid var(--inl-border-l1);border-radius:9px;background:var(--inl-bg-layer-1);font-size:13.5px;font-weight:600;color:var(--inl-label-primary);line-height:1.4;cursor:pointer;white-space:nowrap;box-shadow:0 1px 1px rgba(16,24,40,.04);transition:border-color var(--inl-speed),box-shadow var(--inl-speed),background var(--inl-speed),opacity var(--inl-speed),color var(--inl-speed);font-family:inherit}
.inl-node:hover{border-color:var(--inl-brand);background:var(--inl-bg-layer-2)}
.inl-node:focus-visible{outline:2px solid var(--inl-brand);outline-offset:2px}
.inl-dot{width:8px;height:8px;border-radius:50%;display:inline-block;flex:none;background:#94a3b8}
.inl-node.inl-ov-chip{font-size:14px;padding:7px 11px;background:var(--inl-bg-layer-2);border-color:var(--inl-border-l1);box-shadow:none;font-weight:500;cursor:default}
.inl-ov-scroll{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;padding:6px 24px 10px;display:flex;flex-direction:column}
.inl-ov-list{margin:auto 0;width:100%;display:flex;flex-direction:column}
.inl-band{display:flex;align-items:center;gap:20px;padding:clamp(4px,calc(4vh - 28px),12px) 16px;border:1px solid var(--inl-stroke);border-radius:var(--inl-radius);background:var(--inl-bg-layer-1);cursor:pointer;transition:border-color var(--inl-speed),background var(--inl-speed),box-shadow var(--inl-speed);min-height:0;flex:none;box-shadow:var(--inl-lift)}
.inl-band:hover{background:var(--inl-bg-layer-2);border-color:#90b1e2;box-shadow:0 1px 3px rgba(16,24,40,.06)}
.inl-band:hover .inl-band-idx{background:var(--inl-blue);color:#ffffff}
.inl-band:hover .inl-ov-chip{background:var(--inl-bg-layer-1)}
.inl-band:focus-visible{outline:2px solid var(--inl-brand);outline-offset:2px}
.inl-band-info{flex:none;width:252px;padding-right:14px;min-width:0;border-right:1px solid var(--inl-line)}
.inl-band-top{display:flex;align-items:center;gap:9px;flex-wrap:wrap;line-height:1.4}
.inl-band-idx{font:600 14px/24px var(--inl-mono);color:var(--inl-blue);background:var(--inl-tint);text-align:center;width:28px;border-radius:6px;flex:none}
.inl-band-name{font-size:16px;font-weight:600;color:var(--inl-label-primary);white-space:nowrap}
.inl-band-count{font-size:13px;color:var(--inl-label-secondary);white-space:nowrap;margin-left:auto}
.inl-band-desc{font-size:13px;line-height:1.5;color:var(--inl-label-secondary);text-wrap:balance;margin-top:4px}
.inl-band-nodes{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:8px;align-items:center;align-content:center}
.inl-flow{height:clamp(17px,calc(5vh - 22px),28px);display:flex;align-items:center;gap:12px;padding-left:24px;color:var(--inl-label-secondary);font-size:13px;line-height:1.2;flex:none;min-width:0}
.inl-flow svg{width:11px;height:16px;flex:none;color:#446aa3}
.inl-flow-text{color:#405572;overflow:visible;white-space:normal;min-width:0}
.inl-lv-scroll{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;padding:4px 24px 14px;display:flex;flex-direction:column}
.inl-lv-wrap{margin:auto 0;width:100%;max-width:1060px;align-self:center;display:flex;flex-direction:column;gap:24px}
.inl-lv-head{display:flex;flex-direction:column;gap:8px;align-items:center;text-align:center}
.inl-lv-title{font-size:22px;font-weight:600;color:var(--inl-label-primary);margin:0;line-height:1.4}
.inl-lv-desc{font-size:14px;color:var(--inl-label-secondary);margin:0;line-height:1.65}
.inl-lv-meta{font-size:14px;color:var(--inl-label-secondary);line-height:1.6}
.inl-lv-meta b{color:var(--inl-label-primary);font-weight:600}
.inl-lv-grid{display:grid;gap:14px;justify-content:center}
.inl-lnode{display:flex;flex-direction:column;gap:8px;align-items:flex-start;text-align:left;padding:18px;border:1px solid var(--inl-border-l1);border-radius:12px;background:var(--inl-bg-layer-1);box-shadow:var(--inl-lift);cursor:pointer;transition:border-color var(--inl-speed),box-shadow var(--inl-speed),transform var(--inl-speed);min-height:88px;font-family:inherit;position:relative}
.inl-lnode:hover{border-color:#9db4d8;box-shadow:0 4px 14px rgba(16,24,40,.08);transform:translateY(-1px)}
.inl-lnode:focus-visible{outline:2px solid var(--inl-brand);outline-offset:2px}
.inl-lnode::after{content:"";width:6px;height:6px;border:solid #637790;border-width:1.5px 1.5px 0 0;transform:rotate(45deg);position:absolute;right:16px;top:26px}
.inl-ln-top{display:flex;align-items:center;gap:7px;font-size:16px;font-weight:600;color:var(--inl-label-primary);line-height:1.4;padding-right:12px}
.inl-ln-kind{font-size:13px;color:var(--inl-label-secondary);line-height:1.5;padding-left:15px}
.inl-ln-io{display:flex;gap:4px 10px;flex-wrap:wrap;justify-content:space-between;align-items:baseline;font-size:13px;color:var(--inl-label-secondary);line-height:1.5;margin-top:auto;width:100%;padding-top:10px;border-top:1px solid var(--inl-line)}
.inl-ln-io b{color:#243d65;font-weight:600;font-size:18px}
.inl-lv-hint{font-size:14px;color:var(--inl-label-secondary);text-align:center;line-height:1.65}
.inl-nb-scroll{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;padding:10px var(--inl-gutter) 16px;display:flex;flex-direction:column}
.inl-nb-wrap{margin:auto 0;width:100%;display:flex;flex-direction:column;gap:10px;flex:none}
.inl-nb-summary{display:flex;align-items:center;flex-wrap:wrap;gap:4px 14px;font-size:13.5px;color:var(--inl-label-secondary);line-height:1.6}
.inl-nb-summary b{color:var(--inl-label-primary);font-weight:600}
.inl-nb-expanded-flag{display:inline-flex;align-items:center;padding:1px 10px;border-radius:999px;background:var(--inl-tint);border:1px solid #cfe0fb;color:#123a8a;font-size:13px;font-weight:600;line-height:1.65}
.inl-nb-faded{display:flex;align-items:center;flex-wrap:wrap;gap:5px 6px;font-size:13px;color:var(--inl-label-secondary);line-height:1.6}
.inl-nb-faded .inl-fchip{display:inline-flex;align-items:center;gap:6px;padding:3px 8px;border:1px solid var(--inl-border-l1);border-radius:8px;background:var(--inl-bg-layer-2);font-size:13.5px;font-weight:500;color:var(--inl-label-secondary);cursor:pointer;font-family:inherit;line-height:1.5;transition:border-color var(--inl-speed),background var(--inl-speed),color var(--inl-speed)}
.inl-nb-faded .inl-fchip:hover{border-color:var(--inl-brand);background:var(--inl-tint);color:#123a8a}
.inl-nb-faded .inl-fchip:focus-visible{outline:2px solid var(--inl-brand);outline-offset:2px}
.inl-nb-grid{display:flex;gap:10px;align-items:flex-start}
.inl-nb-root{flex:0 0 212px;min-width:0}
.inl-nb-root-card{border:1px solid #c8d9ef;border-radius:var(--inl-radius);background:var(--inl-tint);padding:12px 14px;display:flex;flex-direction:column;gap:4px}
.inl-nb-root-kicker{font-size:13px;color:var(--inl-blue);line-height:1.5;font-weight:600}
.inl-nb-root-name{display:flex;align-items:center;gap:8px;font-size:17px;font-weight:600;color:var(--inl-label-primary);line-height:1.45}
.inl-nb-root-kind{font-size:13px;color:var(--inl-label-secondary);line-height:1.5}
.inl-nb-root-io{font-size:13px;color:var(--inl-label-secondary);line-height:1.5}
.inl-nb-root-io b{color:var(--inl-label-primary);font-weight:600}
.inl-nb-root-desc{font-size:14px;line-height:1.65;color:var(--inl-label-secondary);margin:4px 0 0;padding-top:8px;border-top:1px solid var(--inl-line2);text-wrap:pretty}
.inl-nb-cats{flex:1;min-width:0;display:flex;gap:10px;align-items:flex-start}
.inl-nb-stack{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px}
.inl-nb-stack .inl-nb-root{flex:none}
.inl-nb-stack .inl-nb-col{flex:none}
.inl-nb-col{border:1px solid var(--inl-stroke);border-radius:12px;background:var(--inl-bg-layer-1);overflow:hidden;min-width:0}
.inl-nb-col[data-type=delegate]{--inl-wash:#edf4ff}
.inl-nb-col[data-type=read]{--inl-wash:#eaf7f6}
.inl-nb-col[data-type=write]{--inl-wash:#edf7f1}
.inl-nb-col[data-type=constrain]{--inl-wash:#f4f2fd}
.inl-nb-col[data-type=paisley]{--inl-wash:#fff1f4}
.inl-nb-col-h{display:flex;align-items:center;gap:7px;padding:8px 10px;background:var(--inl-wash,var(--inl-bg-layer-2));border-bottom:1px solid var(--inl-line2);font-size:14px;font-weight:600;color:var(--inl-label-primary);line-height:1.45;white-space:nowrap;flex-wrap:wrap}
.inl-nb-col-h .inl-line-sample{width:34px;height:10px;flex:none}
.inl-nb-col-h .inl-ccount{margin-left:auto;font-weight:600;color:var(--inl-label-secondary);font-size:13px}
.inl-nb-col-b{padding:0 6px;display:flex;flex-direction:column;gap:0}
.inl-rel-item{padding:6px;border-radius:0;border:0;display:grid;flex-direction:column;gap:2px 6px;transition:background var(--inl-speed),border-color var(--inl-speed);grid-template-columns:48px minmax(0,1fr);align-items:center}
.inl-rel-item+.inl-rel-item{border-top:1px solid var(--inl-line2)}
.inl-rel-item:hover{background:var(--inl-bg-layer-2)}
.inl-rel-top{display:contents;align-items:baseline;gap:6px;min-width:0}
.inl-rel-dir{font-size:13px;color:#175396;grid-row:1/3;align-self:start;text-align:center;background:#edf4ff;border-radius:5px;flex:none;line-height:1.5;font-variant-numeric:tabular-nums}
.inl-rel-dir b{font-weight:600}
.inl-rel-item[data-dir=in] .inl-rel-dir{color:#5b438d;background:#f2effc}
.inl-rel-short{font-size:14px;font-weight:500;color:#253750;line-height:1.4;overflow-wrap:anywhere}
.inl-nb-chip{display:inline-flex;align-items:center;gap:5px;padding:1px 7px;border:1px solid var(--inl-border-l1);border-radius:6px;background:var(--inl-bg-layer-2);font-size:14px;font-weight:600;color:var(--inl-label-primary);cursor:pointer;line-height:1.4;text-align:left;max-width:100%;font-family:inherit;justify-self:start;transition:border-color var(--inl-speed),background var(--inl-speed)}
.inl-nb-chip:hover{border-color:var(--inl-brand);background:var(--inl-tint)}
.inl-nb-chip:focus-visible{outline:2px solid var(--inl-brand);outline-offset:2px}
.inl-nb-chip::after{content:"›";color:#526885;margin-left:3px}
.inl-nb-chip span{overflow-wrap:anywhere}
.inl-nb-empty{border:1px dashed var(--inl-border-l1);border-radius:12px;padding:20px 18px;font-size:14px;line-height:1.7;color:var(--inl-label-secondary);background:var(--inl-bg-layer-2);flex:1;min-width:0}
.inl-nb-inner{border:1px solid #c4d5ef;border-radius:12px;background:var(--inl-tint);padding:12px 14px;font-size:14px;color:#34445e;line-height:1.55;animation:inlReveal 200ms ease-out}
.inl-nb-inner.inl-reveal{animation:inlReveal 200ms ease-out}
@keyframes inlReveal{0%{box-shadow:0 0 0 3px rgba(47,111,235,.34);background:#eef4ff;border-color:#2f6feb}100%{box-shadow:0 0 0 0 rgba(47,111,235,0);background:var(--inl-tint);border-color:#c4d5ef}}
.inl-nb-inner h4{margin:0 0 8px;font-size:15px;font-weight:600;color:var(--inl-label-primary);display:flex;align-items:center;gap:8px;flex-wrap:wrap;line-height:1.5}
.inl-nb-inner h4 .inl-pill{display:inline-flex;align-items:center;padding:0 8px;border-radius:999px;background:#e8f1ff;color:#123a8a;border:1px solid #cfe0fb;font-size:13px;font-weight:600;line-height:1.7;white-space:normal}
.inl-nb-inner p{margin:0 0 10px}
.inl-joint{background:var(--inl-bg-layer-1);border:1px solid #d4dfed;border-radius:9px;margin-top:8px}
.inl-joint h5{margin:0;padding:8px 12px;display:flex;align-items:center;gap:4px 8px;flex-wrap:wrap;color:#172c4a;font-size:15px;font-weight:600}
.inl-joint h5 span{font-size:13px;font-weight:500;color:#445672;margin-left:auto}
.inl-joint-row{display:grid;grid-template-columns:minmax(0,1fr) 32px minmax(0,1.45fr) 16px minmax(0,1.1fr);align-items:center;gap:8px;padding:6px 12px;border-top:1px solid #e5ebf3;overflow-wrap:anywhere;font-size:13.5px}
.inl-joint-row:hover{background:#edf5ff}
.inl-joint-row span:nth-of-type(2){font-size:13px;color:#364d6f}
.inl-joint-empty{color:#714600}
.inl-nb-inner summary{cursor:pointer;color:#2a4c79;padding:10px 0 0;font-weight:600}
.inl-nb-inner details[open] summary{padding-bottom:8px}
.inl-detail-dock{width:412px;flex:none;background:var(--inl-bg-layer-1);border-left:1px solid var(--inl-line);display:flex;flex-direction:column;min-height:0;overflow:hidden}
.inl-dt-scroll{flex:1;overflow-y:auto;padding:0 20px 18px;min-height:0;overscroll-behavior:contain;scroll-padding-top:110px}
.inl-dt-scroll:focus-visible{outline:2px solid var(--inl-brand);outline-offset:-2px}
.inl-dt-sticky{position:sticky;top:0;z-index:6;background:var(--inl-bg-layer-2);margin:0 -20px 10px;padding:12px 20px 9px;border-bottom:1px solid var(--inl-line);border-color:var(--inl-stroke)}
.inl-dt-kicker{font-size:13px;color:var(--inl-label-secondary);margin-bottom:1px;letter-spacing:.03em;line-height:1.5}
.inl-dt-title-row{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 10px}
.inl-dt-title{font-size:19px;font-weight:600;line-height:1.4;margin:0;color:var(--inl-label-primary);overflow-wrap:anywhere}
.inl-dt-id{font:13px/1.5 var(--inl-mono);color:#3e5471;margin-bottom:0;white-space:nowrap}
.inl-dt-sec{border-top:1px solid var(--inl-line2);padding-top:13px;margin-top:14px}
.inl-dt-sec-1{border-top:0;padding-top:1px;margin-top:1px}
.inl-dt-h{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 10px;font-size:16px;font-weight:600;color:var(--inl-label-primary);line-height:1.5}
.inl-dt-h .inl-num{display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#244873;color:#ffffff;font-size:13px;font-weight:600;flex:none}
.inl-dt-pill{display:inline-flex;align-items:center;padding:0 9px;border-radius:6px;background:var(--inl-bg-layer-2);color:var(--inl-label-secondary);font-size:13px;font-weight:500;line-height:1.8}
.inl-dt-one{font-size:14.5px;line-height:1.7;color:var(--inl-label-primary);margin:0 0 11px;text-wrap:pretty}
.inl-dt-meta{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:12px 14px;background:var(--inl-paper);border-radius:10px;margin-bottom:10px}
.inl-dt-meta .inl-m-k{font-size:13px;color:var(--inl-label-secondary);line-height:1.5}
.inl-dt-meta .inl-m-v{font-size:15px;color:var(--inl-label-primary);font-weight:600;line-height:1.5}
.inl-dt-src-note{font-size:13px;color:var(--inl-label-secondary);line-height:1.65;margin:0;text-wrap:pretty}
.inl-dt-subnote{font-size:13px;color:var(--inl-label-secondary);line-height:1.65;margin:0 0 6px;text-wrap:pretty}
.inl-field{padding:13px 0;border-top:1px solid #e8edf3}
.inl-field:first-of-type{border-top:0;padding-top:4px}
.inl-f-k{font-size:13.5px;color:#324d70;margin-bottom:4px;font-weight:600;line-height:1.5}
.inl-f-v{font-size:14.5px;line-height:1.7;color:var(--inl-label-primary);overflow-wrap:anywhere;text-wrap:pretty}
.inl-f-s{font:13px/1.55 var(--inl-mono);color:var(--inl-label-secondary);margin-top:5px;padding-left:9px;border-left:2px solid #cdd9e9;overflow-wrap:anywhere;text-wrap:pretty}
.inl-f-note{font-size:14px;line-height:1.65;color:var(--inl-label-secondary);margin-top:4px;text-wrap:pretty}
.inl-badge-missing,.inl-badge-degraded{display:inline-flex;align-items:center;gap:5px;border-radius:6px;padding:1px 8px;font-size:13.5px;font-weight:600;line-height:1.65;white-space:nowrap}
.inl-badge-missing{background:#fff8eb;border:1px solid #f1d59b;color:#8a5a00}
.inl-badge-degraded{background:#f4f5f7;border:1px solid #dce1e7;color:#475467}
.inl-live-block{border:1px solid var(--inl-border-l1);border-radius:10px;background:var(--inl-bg-layer-2);padding:10px 12px;margin:4px 0 10px;display:flex;flex-direction:column;gap:6px}
.inl-live-head{font-size:13.5px;font-weight:600;color:var(--inl-label-primary);line-height:1.5}
.inl-live-source{font:13px/1.55 var(--inl-mono);color:var(--inl-label-secondary);overflow-wrap:anywhere}
.inl-live-badges{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.inl-live-note{font-size:13px;line-height:1.65;color:var(--inl-label-secondary);overflow-wrap:anywhere}
.inl-live-fields{display:flex;flex-direction:column;gap:6px}
.inl-live-field{display:grid;grid-template-columns:72px minmax(0,1fr);gap:8px;align-items:baseline}
.inl-live-k{font-size:13px;color:var(--inl-label-secondary);font-weight:600;line-height:1.6}
.inl-live-v{font-size:13.5px;line-height:1.6;color:var(--inl-label-primary);overflow-wrap:anywhere}
.inl-live-rules{display:flex;flex-direction:column;gap:4px}
.inl-live-rule{padding-left:9px;border-left:2px solid var(--inl-border-l1);line-height:1.6}
.inl-live-sub{font-size:13px;font-weight:600;color:var(--inl-label-primary);line-height:1.5;margin-top:4px}
.inl-live-list{display:flex;flex-direction:column;gap:4px}
.inl-live-item{font-size:13.5px;line-height:1.6;color:var(--inl-label-primary);overflow-wrap:anywhere}
.inl-live-static{background:var(--inl-bg-layer-2)}
.inl-snap-label{font-size:13px;font-weight:600;color:var(--inl-label-secondary);line-height:1.5;margin:6px 0 2px;padding-top:8px;border-top:1px solid var(--inl-line2)}
.inl-imp-intro{font-size:14px;line-height:1.65;color:var(--inl-label-secondary);margin:2px 0 4px}
.inl-imp-intro b{color:var(--inl-label-primary);font-weight:600}
.inl-imp-cat{margin-top:16px}
.inl-imp-cat-h{font-size:14px;font-weight:600;color:#244873;display:flex;align-items:center;gap:6px;margin-bottom:7px;line-height:1.6;border-bottom:1px solid var(--inl-line);padding-bottom:6px}
.inl-imp-cat-h .inl-n{font-weight:500;color:var(--inl-label-secondary);font-size:13px;margin-left:auto}
.inl-imp-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}
.inl-imp-list li{position:relative;padding-left:14px;font-size:14px;line-height:1.66;color:var(--inl-label-primary);overflow-wrap:anywhere}
.inl-imp-list li::before{content:"";position:absolute;left:2px;top:.68em;width:5px;height:5px;border-radius:50%;background:#5778a5}
.inl-dt-foot{flex:none;border-top:1px solid var(--inl-stroke);padding:10px 20px 12px;display:flex;gap:8px;background:var(--inl-bg-layer-1)}
.inl-dt-foot .inl-btn{flex:1;height:36px;font-size:14px}
.inl-dialog-backdrop{position:absolute;inset:0;z-index:200;background:rgba(18,39,73,.32);display:flex;align-items:center;justify-content:center;padding:20px}
.inl-dialog{border:1px solid var(--inl-border-l1);border-radius:16px;background:var(--inl-bg-overlay);color:var(--inl-label-primary);width:min(800px,92vw);max-height:90vh;padding:22px 28px;box-shadow:0 18px 60px rgba(16,32,59,.19);overflow-y:auto;display:flex;flex-direction:column;gap:6px;outline:none}
.inl-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:18px}
.inl-dialog-title{font-size:18px;font-weight:700;line-height:1.5}
.inl-dialog-note{font-size:13px;color:var(--inl-label-secondary);margin:6px 0 10px;line-height:1.65}
.inl-dialog-body{display:flex;flex-direction:column}
.inl-loop-group-title{font-size:14px;color:#834300;margin:14px 0 4px;background:#fff6df;border-radius:5px;padding:5px 10px;line-height:1.5}
.inl-loop-line{display:flex;align-items:center;font-size:14px;gap:6px;line-height:21px;padding:6px 10px;border-bottom:1px solid var(--inl-line2);flex-wrap:wrap}
.inl-loop-line b{font-size:14px;font-weight:700;white-space:nowrap}
.inl-toolbar-samples{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
@media (max-width:1500px){.inl-detail-dock{width:392px}.inl-nb-scroll{padding:6px 14px 10px}.inl-nb-wrap,.inl-nb-cats,.inl-nb-stack{gap:8px}.inl-rel-item{padding:4px 2px;column-gap:4px}.inl-nb-col-h{gap:5px;padding:7px}.inl-nb-col-h .inl-line-sample{width:26px}.inl-nb-root-card{padding:10px}.inl-nb-faded .inl-fchip{padding-inline:6px}}
@media (max-width:1360px){.inl-detail-dock{width:364px}.inl-page-head{padding:12px 18px 8px}.inl-legend{padding:0 18px 9px;gap:6px 13px}.inl-canvas-bar{padding:6px 18px 4px}.inl-ov-scroll,.inl-lv-scroll,.inl-nb-scroll{padding-left:18px;padding-right:18px}.inl-band-info{width:212px}.inl-band-top{gap:5px}.inl-band{padding-inline:10px;gap:10px}.inl-ov-chip{padding:5px 6px;gap:5px}.inl-lg-item{gap:5px}.inl-lg-item .inl-line-sample{width:36px}.inl-nb-scroll{padding-inline:10px}.inl-nb-faded{gap:4px}.inl-nb-faded .inl-fchip{gap:4px;padding:2px 4px}.inl-nb-chip{padding-inline:4px;gap:4px}.inl-nb-chip::after{display:none}.inl-nb-root{flex-basis:190px}.inl-joint-row{padding:6px 8px;gap:4px;font-size:13px}}
@media (max-height:860px){.inl-flow{height:18px}.inl-band{padding-block:4px}.inl-band-desc{margin-top:2px;line-height:1.4}.inl-page-head{padding-top:10px;padding-bottom:8px}}
@media (max-height:760px){.inl-page-head{padding-top:8px;padding-bottom:6px}.inl-legend{padding-bottom:7px;min-height:38px}.inl-canvas-bar{min-height:34px;padding-top:4px;padding-bottom:2px}.inl-band{padding-block:2px}.inl-band-info{width:176px}.inl-band-desc{line-height:1.32}.inl-flow{height:16px}.inl-ov-scroll{padding-block:4px}.inl-dialog{padding-block:16px}.inl-loop-group-title{margin-top:9px}.inl-loop-line{padding-block:4px}}
/* ---------- B 协作网络＋单据 ---------- */
.inl-b-scroll{position:absolute;inset:0;overflow:auto;padding:8px 24px 12px;display:flex;flex-direction:column}
.inl-b-wrap{margin:auto 0;width:100%;height:100%;min-height:540px;max-height:800px;display:flex;flex-direction:column;gap:8px}
.inl-b-grid{position:relative;flex:1;min-height:0;width:100%}
.inl-b-panel{position:absolute;border:1px solid var(--inl-stroke);border-radius:13px;background:var(--inl-bg-layer-1);display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden;box-shadow:var(--inl-lift);z-index:1}
.inl-b-panel.inl-g-roles{border-color:#b8cfef}
.inl-b-panel.inl-g-exec{flex-direction:column-reverse}
.inl-b-panel-h{display:flex;align-items:center;gap:7px;padding:9px 12px;border-bottom:1px solid var(--inl-line2);background:var(--inl-bg-layer-2);flex:none;flex-wrap:wrap;position:relative;z-index:4}
.inl-b-panel.inl-g-roles .inl-b-panel-h{background:#eff5ff}
.inl-b-panel.inl-g-exec .inl-b-panel-h{border-radius:0 0 12px 12px;border-top:1px solid var(--inl-line2);border-bottom:none}
.inl-b-panel.inl-collapsed .inl-b-panel-h{background:var(--inl-bg-layer-1);border-bottom-color:transparent}
.inl-b-panel-h h3{margin:0;font-size:15px;font-weight:600;color:var(--inl-label-primary);line-height:1.5;white-space:nowrap}
.inl-gp-dot{width:8px;height:8px;border-radius:50%;flex:none;margin-inline:4px;box-shadow:0 0 0 4px color-mix(in srgb,currentColor 7%,transparent)}
.inl-gp-count{font-size:13px;color:var(--inl-label-secondary);white-space:nowrap;line-height:1.5}
.inl-b-preview{color:#275693;font-size:13px;font-weight:500;margin-left:2px}
.inl-b-collapse{margin-left:auto;border:1px solid var(--inl-border-l1);background:var(--inl-bg-layer-1);color:var(--inl-label-secondary);border-radius:7px;padding:2px 10px;font-size:13px;line-height:1.6;cursor:pointer;white-space:nowrap}
.inl-b-collapse:hover{background:var(--inl-bg-layer-2)}
.inl-b-collapse:focus-visible{outline:2px solid var(--inl-brand);outline-offset:1px}
.inl-b-collapse::after{content:"−";margin-left:6px}
.inl-b-panel.inl-collapsed .inl-b-collapse::after{content:"+"}
.inl-b-panel-b{flex:1;min-height:0;overflow:auto;padding:12px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-content:center;border-radius:0 0 13px 13px}
.inl-b-panel.inl-g-roles .inl-b-panel-b{grid-template-columns:repeat(7,minmax(0,1fr));padding:10px 12px}
.inl-b-panel.inl-g-exec .inl-b-panel-b{grid-template-columns:repeat(3,minmax(0,1fr));padding:10px 12px}
.inl-b-panel.inl-collapsed .inl-b-panel-b{display:flex;padding:10px 12px;align-items:center}
.inl-bn{position:relative;z-index:4;padding:6px 4px;min-height:38px;justify-content:center;gap:6px;white-space:normal;text-align:center;overflow-wrap:anywhere;line-height:1.4;background:var(--inl-bg-layer-2);font-size:13.5px;font-weight:500;box-shadow:none}
.inl-bn:hover{background:var(--inl-tint);box-shadow:var(--inl-lift)}
.inl-bn.inl-origin{color:#ffffff;background:#214e92;border-color:#214e92;box-shadow:0 0 0 3px #dbe9ff}
.inl-bn.inl-linked{background:#f3f8ff;border-color:#789cd1;font-weight:600}
.inl-bn.inl-linked .inl-token-icon{display:none}
.inl-bn.inl-linked::before{content:attr(data-way);font-size:15px;color:#174a98;font-weight:600}
.inl-bn.inl-quiet{color:var(--inl-label-secondary);background:var(--inl-bg-layer-1);border-color:var(--inl-border-l2);box-shadow:none}
.inl-bn .inl-token-icon{width:16px;height:16px;flex:none}
.inl-bn .inl-loop-icon{width:16px;flex:none}
.inl-bn.inl-origin .inl-token-icon{color:#ffffff !important}
.inl-bn.inl-cluster{grid-column:1/-1;border-style:dashed;border-color:#738fb7;background:var(--inl-tint);flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:center;gap:4px 12px;width:100%;padding:12px 14px;white-space:normal;text-align:left}
.inl-bn.inl-cluster b{font-size:13.5px;font-weight:600}
.inl-bn.inl-cluster small{font-size:13px;font-weight:400;color:var(--inl-label-secondary);line-height:1.5}
.inl-b-panel.inl-collapsed .inl-bn.inl-cluster{grid-column:auto}
.inl-b-wire{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:5}
.inl-edge-path{fill:none;stroke-linecap:round;stroke-linejoin:round;pointer-events:none;opacity:.68}
.inl-edge-hit{fill:none;stroke:transparent;stroke-width:12;pointer-events:stroke;cursor:pointer}
.inl-gate{pointer-events:none}
.inl-b-route{pointer-events:none}
.inl-b-grid.inl-inspect .inl-aggregate,.inl-b-grid.inl-inspect .inl-flow-tag{opacity:0;pointer-events:none}
.inl-b-grid.inl-inspect .inl-aggregate .inl-edge-hit{pointer-events:none}
.inl-b-grid.inl-inspect .inl-loop-pair{display:none}
.inl-flow-tag{position:absolute;transform:translate(-50%,-50%);z-index:6;display:flex;align-items:center;justify-content:center;gap:4px;background:var(--inl-bg-layer-1);border:1px solid #cad6e6;border-radius:7px;padding:2px 6px;box-shadow:var(--inl-lift);font-size:13px;line-height:20px;white-space:nowrap;color:#20344f;cursor:help}
.inl-flow-tag b{font-weight:700}
.inl-flow-tag:focus-visible,.inl-flow-tag:hover{outline:2px solid var(--inl-brand);outline-offset:1px}
.inl-loop-pair{position:absolute;transform:translate(-50%,-50%);z-index:7}
.inl-b-key{flex:none;font-size:13px;color:#3f536f;display:flex;align-items:center;justify-content:center;gap:4px 12px;flex-wrap:wrap;line-height:20px;min-height:30px;background:var(--inl-bg-layer-2);border-radius:8px;padding:4px 10px}
.inl-b-key strong{color:#20467e}
.inl-bf-scroll{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;padding:6px 24px 14px;display:flex;flex-direction:column}
.inl-bf-wrap{margin:auto 0;width:100%;max-width:1160px;align-self:center}
.inl-bf-head{display:flex;align-items:baseline;justify-content:space-between;gap:6px 18px;flex-wrap:wrap;margin-bottom:10px}
.inl-bf-title{font-size:17px;font-weight:600;color:var(--inl-label-primary);line-height:1.5}
.inl-bf-sub{font-size:13px;color:var(--inl-label-secondary);line-height:1.6}
.inl-bf-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch}
.inl-bf-row{border:1px solid var(--inl-stroke);border-radius:12px;background:var(--inl-bg-layer-1);padding:12px 16px;display:flex;flex-direction:column;gap:8px;box-shadow:var(--inl-lift);transition:border-color var(--inl-speed),background var(--inl-speed),box-shadow var(--inl-speed)}
.inl-bf-row:hover{border-color:#c3d0e2;background:var(--inl-bg-layer-2)}
.inl-bf-row-t{display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:15px;font-weight:600;color:var(--inl-label-primary);line-height:1.5}
.inl-bf-g{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.inl-bf-arrow{color:#496387;font-weight:600;font-size:18px}
.inl-bf-n{margin-left:auto;font-size:14px;font-weight:600;color:#43546c;white-space:nowrap;font-variant-numeric:tabular-nums}
.inl-bf-n strong{font-size:21px;color:#182d4b;line-height:1}
.inl-bf-bar{display:flex;height:6px;border-radius:3px;overflow:hidden;background:var(--inl-bg-layer-2);gap:2px}
.inl-bf-seg{height:100%;min-width:3px;display:block}
.inl-bf-types{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:13px;color:var(--inl-label-secondary);line-height:1.55}
.inl-bf-type{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.inl-bf-type i{width:9px;height:9px;border-radius:2px;display:inline-block;flex:none}
.inl-bf-type b{font-weight:600;color:var(--inl-label-primary)}
.inl-bf-note{margin-top:10px;display:flex;flex-direction:column;gap:3px;font-size:13px;color:var(--inl-label-secondary);line-height:1.65}
.inl-bf-note b{color:var(--inl-label-secondary);font-weight:600}
@media (max-width:1120px){.inl-bf-grid{grid-template-columns:1fr}}
@media (max-width:1360px){.inl-b-scroll,.inl-bf-scroll{padding-left:18px;padding-right:18px}.inl-b-panel-b{padding:9px}.inl-b-panel-h{padding:7px 9px}.inl-bn{min-height:34px;padding:4px 2px;font-size:13px}}
@media (max-height:760px){.inl-b-wrap{min-height:480px}.inl-bf-row{padding:8px 12px;gap:5px}.inl-b-panel-b{padding:8px;gap:6px}}
/* ---------- C 纯角色协作网 ---------- */
.inl-c-wrap{position:absolute;left:24px;right:24px;top:2px;bottom:14px}
.inl-c-edge-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;z-index:1;pointer-events:none}
.inl-c-edge-svg .inl-edge-path{opacity:1}
.inl-edge{transition:opacity var(--inl-speed)}
.inl-edge.inl-dim{opacity:.18}
.inl-c-elabel{position:absolute;z-index:3;transform:translate(-50%,-50%);background:var(--inl-bg-layer-1);border:1px solid var(--inl-border-l1);border-radius:6px;padding:2px 8px;font-size:13px;line-height:20px;font-weight:500;color:var(--inl-label-primary);white-space:nowrap;pointer-events:none;box-shadow:0 1px 2px rgba(16,24,40,.05);transition:opacity var(--inl-speed)}
.inl-c-elabel.inl-dim{opacity:.16}
.inl-cn{position:absolute;transform:translate(-50%,-50%);z-index:2;width:clamp(180px,14vw,212px);height:52px;justify-content:center;padding:0 6px;border-radius:11px;font-size:15px;border-color:var(--inl-border-l1);box-shadow:0 3px 9px #263e5f10,0 1px 2px #263e5f0a;white-space:nowrap}
.inl-cn:hover,.inl-cn:focus-visible{border-color:var(--inl-brand);background:var(--inl-tint);box-shadow:0 0 0 4px #e1ecff}
.inl-cn.inl-peer{border-color:#98b6e6;box-shadow:0 0 0 2px #edf4ff}
.inl-cn.inl-dim{opacity:.28;color:var(--inl-label-secondary);background:var(--inl-bg-layer-1);border-color:var(--inl-border-l2);box-shadow:none}
.inl-cn[data-node=user]{background:#eef5ff;border-color:#8fadde;color:#173c76}
.inl-cn.inl-kind-external{border:1.5px dashed #b94a66;background:#fff6f8;color:#80213d}
.inl-c-loop{pointer-events:none}
.inl-c-loop.inl-dim{opacity:.2}
/* ---------- 接入路标（加法层） ---------- */
.inl-btn.inl-btn-dark{background:var(--inl-ink);border-color:var(--inl-ink);color:#ffffff}
.inl-btn.inl-btn-dark:hover{background:#111827;border-color:#111827;color:#ffffff}
.inl-ov-chip.inl-hl{border-color:#6490db;background:#eaf2ff;color:#123a8a;box-shadow:inset 3px 0 #2864bc;font-weight:600}
.inl-ov-chip.inl-dim{opacity:1;color:var(--inl-label-secondary);border-color:transparent;background:transparent;box-shadow:none}
.inl-roadmap-dock{width:clamp(360px,45vw,760px);flex:none;background:var(--inl-bg-layer-2);border-right:1px solid var(--inl-line);display:flex;flex-direction:column;min-height:0;overflow:hidden}
.inl-rm-head{padding:12px 16px;border-bottom:1px solid var(--inl-line2);flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;background:var(--inl-bg-layer-1);border-color:var(--inl-stroke)}
.inl-rm-title{display:flex;align-items:center;gap:8px;font-size:18px;font-weight:600;color:var(--inl-label-primary);margin:0;line-height:1.45}
.inl-rm-sub{font-size:13px;color:var(--inl-label-secondary);line-height:1.55;margin:0}
.inl-rm-stats{margin:4px 0 0;background:var(--inl-tint);border:1px solid #d6e2f5;border-radius:9px;padding:7px 12px;font-size:14px;line-height:1.7;color:#1e3a6e;display:flex;gap:8px 24px;width:100%;flex-wrap:wrap}
.inl-rm-stats div{display:flex;justify-content:space-between;gap:4px;flex-wrap:wrap;flex:auto;align-items:center}
.inl-rm-stats b{font-weight:600;color:#123a8a;font-variant-numeric:tabular-nums}
.inl-rm-body{flex:1;overflow-y:auto;padding:10px 16px 12px;min-height:0;overflow-wrap:anywhere}
.inl-rm-tabs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.inl-rm-tab{border:1px solid var(--inl-border-l1);background:var(--inl-bg-layer-1);color:var(--inl-label-secondary);border-radius:8px;padding:4px 10px;font-size:13.5px;font-weight:500;cursor:pointer;line-height:1.6;white-space:nowrap;font-family:inherit}
.inl-rm-tab:hover{background:var(--inl-bg-layer-2)}
.inl-rm-tab.inl-active{background:#234974;border-color:#234974;color:#ffffff;font-weight:600}
.inl-rm-tab:focus-visible{outline:2px solid var(--inl-brand);outline-offset:2px}
.inl-rm-hint{font-size:13px;color:var(--inl-label-secondary);line-height:1.65;margin:0 0 10px}
.inl-rm-cards{display:grid;gap:10px;grid-template-columns:repeat(2,minmax(0,1fr))}
.inl-rm-card{width:100%;text-align:left;display:flex;flex-direction:column;gap:4px;padding:9px 12px;border:1px solid var(--inl-border-l1);border-radius:11px;background:var(--inl-bg-layer-1);cursor:pointer;box-shadow:var(--inl-lift);transition:border-color var(--inl-speed),box-shadow var(--inl-speed),background var(--inl-speed),opacity var(--inl-speed)}
.inl-rm-card:hover{border-color:#9db4d8;box-shadow:0 2px 8px rgba(16,24,40,.06)}
.inl-rm-card:focus-visible{outline:2px solid var(--inl-brand);outline-offset:2px}
.inl-rm-card.inl-active{border-color:#477fce;background:#f5f9ff;box-shadow:inset 3px 0 var(--inl-brand)}
.inl-rm-card.inl-off{opacity:1;background:#fafbfd;box-shadow:none}
.inl-rm-card-t{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;color:var(--inl-label-primary);line-height:1.5}
.inl-rm-num{font:600 13px/22px var(--inl-mono);color:var(--inl-blue);background:var(--inl-tint);padding:0 5px;border-radius:5px;flex:none}
.inl-rm-card.inl-active .inl-rm-num{background:#214b86;color:#ffffff}
.inl-rm-w{font-size:13px;color:var(--inl-label-secondary);line-height:1.62;overflow-wrap:anywhere}
.inl-rm-n{font-size:14px;line-height:1.6;color:var(--inl-label-primary);margin:0;overflow-wrap:anywhere;text-wrap:pretty}
.inl-rm-t{font-size:13px;color:var(--inl-label-secondary);line-height:1.62;margin-top:auto}
.inl-rm-t b{font-weight:500;color:#244873}
@media (max-width:1399px){.inl-roadmap-dock{width:368px}.inl-rm-cards{grid-template-columns:minmax(0,1fr)}}
@media (min-width:1550px){.inl-roadmap-dock{width:744px}}
@media (prefers-reduced-motion: reduce){.inl-root *,.inl-root *::before,.inl-root *::after{transition:none !important;animation:none !important;scroll-behavior:auto !important}}
`;

    /* ===================== 图标与局部渲染 ===================== */
    function InlandIcon({ size = 18, active } = {}) {
      return h('svg', {
        className: 'inl-icon',
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: active ? 1.7 : 1.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
      },
        h('path', { key: 'a', d: 'M8 1.8 14.2 5 8 8.2 1.8 5Z' }),
        h('path', { key: 'b', d: 'M2.2 8.3 8 11.4l5.8-3.1' }),
        h('path', { key: 'c', d: 'M2.2 11.3 8 14.4l5.8-3.1' }),
        h('circle', { key: 'd', cx: 8, cy: 5, r: 1.05, fill: 'currentColor', stroke: 'none' })
      );
    }

    function renderStaticField(f, index) {
      const key = 'f-' + index;
      const k = pt(f.k);
      if (f.st === 'missing') {
        return h('div', { key, className: 'inl-field inl-f-missing' },
          h('div', { className: 'inl-f-k' }, k),
          h('div', { className: 'inl-f-v' }, h('span', { className: 'inl-badge-missing' }, '未知 · 字段缺失')),
          f.note ? h('div', { className: 'inl-f-note' }, pt(f.note)) : null,
          f.s ? h('div', { className: 'inl-f-s' }, pt(f.s)) : null
        );
      }
      if (f.st === 'degraded') {
        return h('div', { key, className: 'inl-field inl-f-degraded' },
          h('div', { className: 'inl-f-k' }, k),
          h('div', { className: 'inl-f-v' }, h('span', { className: 'inl-badge-degraded' }, '降级指针 · 待核')),
          f.note ? h('div', { className: 'inl-f-note' }, pt(f.note)) : null,
          f.s ? h('div', { className: 'inl-f-s' }, pt(f.s)) : null
        );
      }
      return h('div', { key, className: 'inl-field' },
        h('div', { className: 'inl-f-k' }, k),
        h('div', { className: 'inl-f-v' }, pt(f.v)),
        f.s ? h('div', { className: 'inl-f-s' }, pt(f.s)) : null
      );
    }

    function renderLiveUnavailable(data) {
      const file = liveFile(data);
      const reasonText = liveReasonText(data);
      const detail = data && data.error ? ' · ' + pt(data.error) : '';
      return h('div', { className: 'inl-live-block inl-live-degraded', 'data-live-state': 'degraded' },
        h('div', { className: 'inl-live-head' }, '运行时读取现行源 · 不可用'),
        h('div', { className: 'inl-live-badges' },
          h('span', { className: 'inl-badge-missing' }, '未知 · 字段缺失'),
          h('span', { className: 'inl-badge-degraded' }, '降级指针 · 待核')
        ),
        h('div', { className: 'inl-live-note' }, pt(file + '：' + reasonText + detail))
      );
    }

    function renderLiveFields(card) {
      const rows = [];
      for (const [key, label] of LIVE_FIELD_LABELS) {
        const value = card[key];
        if (key === 'rules' && Array.isArray(value)) {
          if (!value.length) continue;
          rows.push(h('div', { key, className: 'inl-live-field' },
            h('div', { className: 'inl-live-k' }, label),
            h('div', { className: 'inl-live-v inl-live-rules' }, value.map((rule, i) => h('div', { key: i, className: 'inl-live-rule' }, pt(rule))))
          ));
          continue;
        }
        if (value === undefined || value === null || value === '' || (Array.isArray(value) && !value.length)) continue;
        const shown = Array.isArray(value) ? value.map((v) => pt(v)).join('、') : pt(String(value));
        rows.push(h('div', { key, className: 'inl-live-field' },
          h('div', { className: 'inl-live-k' }, label),
          h('div', { className: 'inl-live-v' }, shown)
        ));
      }
      return h('div', { className: 'inl-live-fields' }, rows);
    }

    function renderLiveEdgeList(edges) {
      if (!edges.length) return h('div', { className: 'inl-live-note' }, '当前 live.edges 中没有相关链路');
      return h('div', { className: 'inl-live-list' }, edges.map((e, i) => {
        const external = e.noteExternal ? '｜外部上级：' + pt(e.noteExternal) : '';
        return h('div', { key: i, className: 'inl-live-item' }, pt(e.from) + ' → ' + pt(e.to) + '：' + pt(e.note || '') + external);
      }));
    }

    function renderLiveBlock(id, data) {
      if (!LIVE_NODE_IDS.includes(id)) return null;
      if (!isLiveReady(data)) return renderLiveUnavailable(data);
      const source = liveSourceOf(data);
      const live = data.live;
      if (Object.prototype.hasOwnProperty.call(LIVE_CARD_NODES, id)) {
        const wanted = LIVE_CARD_NODES[id];
        const card = live.assistants.find((item) => item && item.name === wanted);
        if (!card) {
          return h('div', { className: 'inl-live-block inl-live-degraded', 'data-live-state': 'degraded' },
            h('div', { className: 'inl-live-head' }, '运行时读取现行源 · 当前源未解析出该卡片'),
            h('div', { className: 'inl-live-badges' },
              h('span', { className: 'inl-badge-missing' }, '未知 · 字段缺失'),
              h('span', { className: 'inl-badge-degraded' }, '降级指针 · 待核')
            ),
            h('div', { className: 'inl-live-note' }, '小助理卡.md 中未找到「' + wanted + '」')
          );
        }
        return h('div', { className: 'inl-live-block', 'data-live-node': id, 'data-live-state': 'ready' },
          h('div', { className: 'inl-live-head' }, '运行时读取现行源 · 实时字段'),
          h('div', { className: 'inl-live-source' }, '源：' + source),
          h('div', { className: 'inl-live-sub' }, pt(wanted) + ' · 实时字段'),
          renderLiveFields(card)
        );
      }
      if (id === 'cards') {
        const edges = Array.isArray(live.edges) ? live.edges : [];
        const cardNames = new Set(live.assistants.map((a) => a && a.name).filter(Boolean));
        const aux = Array.from(new Set(edges.map((e) => e.to).filter((name) => name && !cardNames.has(name))));
        return h('div', { className: 'inl-live-block', 'data-live-node': 'cards', 'data-live-state': 'ready' },
          h('div', { className: 'inl-live-head' }, '运行时读取现行源 · 实时链路与附属'),
          h('div', { className: 'inl-live-source' }, '源：' + source),
          h('div', { className: 'inl-live-sub' }, '实时链路（' + edges.length + ' 条）'),
          renderLiveEdgeList(edges),
          h('div', { className: 'inl-live-sub' }, '附属（' + aux.length + ' 个）'),
          aux.length ? h('div', { className: 'inl-live-list' }, aux.map((name, i) => h('div', { key: i, className: 'inl-live-item' }, pt(name)))) : h('div', { className: 'inl-live-note' }, '当前链路中没有卡片区之外的附属')
        );
      }
      const label = LIVE_AUX_NODES[id];
      const edges = Array.isArray(live.edges) ? live.edges : [];
      const related = edges.filter((e) => e.to === label || e.from === label);
      return h('div', { className: 'inl-live-block', 'data-live-node': id, 'data-live-state': 'ready' },
        h('div', { className: 'inl-live-head' }, '运行时读取现行源 · 相关实时链路'),
        h('div', { className: 'inl-live-source' }, '源：' + source),
        h('div', { className: 'inl-live-sub' }, pt(label) + ' · 相关实时链路（' + related.length + ' 条）'),
        renderLiveEdgeList(related)
      );
    }

    /**
     * 关系板列分配（同 v7 distributeBoardCols 口径，纯函数）：
     * 中心卡也参与排版。按实际列宽测得的各组高度，从高到低贪心放进当前最矮的 stack；
     * stack 数 = Math.min(列数 + 1, 容器宽 >= 606 ? 3 : 2)；中心卡固定占第一栈顶部并计入其初始高度。
     * 同高时保持传入列序（稳定排序）；返回 [[列下标...]...]，中心卡不在返回值里。
     */
    function boardStackPlan({ width = 0, rootHeight = 0, cols = [], gap = 10 } = {}) {
      const list = Array.isArray(cols) ? cols : [];
      const n = list.length;
      if (!n) return [];
      const safeGap = Number.isFinite(Number(gap)) ? Number(gap) : 10;
      const wide = Number(width) >= 606;
      const count = Math.min(n + 1, wide ? 3 : 2);
      const entries = list.map((c, i) => ({
        i,
        h: c && Number.isFinite(Number(c.height)) ? Number(c.height) : 0,
      }));
      entries.sort((a, b) => (b.h - a.h) || (a.i - b.i));
      const stacks = Array.from({ length: count }, () => []);
      const rootH = Number.isFinite(Number(rootHeight)) ? Number(rootHeight) : 0;
      const totals = stacks.map((_, i) => (i === 0 ? rootH + safeGap : 0));
      for (const item of entries) {
        let best = 0;
        for (let k = 1; k < count; k += 1) if (totals[k] < totals[best]) best = k;
        stacks[best].push(item.i);
        totals[best] += item.h + safeGap;
      }
      return stacks;
    }

    /**
     * 面包屑条目（纯函数，同 v7 各视图文案与点击行为）：
     * 返回 [{ key, index, kind:'button'|'sep'|'current', label, action? }...]；
     * key 按最终位置连续编号（crumb-<index>-<kind>）保证唯一且稳定，避免同 action 按钮或同批 push 的分隔符撞 key。
     */
    function breadcrumbItems(skeleton, state) {
      const items = [];
      const add = (kind, label, action) => {
        const index = items.length;
        const item = { key: 'crumb-' + index + '-' + kind, index, kind, label };
        if (action) item.action = action;
        items.push(item);
      };
      const sep = () => add('sep', '›');
      const btn = (label, action) => add('button', label, action);
      const cur = (label) => add('current', label);
      if (state.roadmap) {
        cur('接入路标 · 基础图（分层全景）');
      } else if (state.variant === 'A') {
        const layer = state.layer ? skeleton.layers.find((l) => l.id === state.layer) : null;
        const layerName = pt(layer ? layer.name : '');
        const nodeName = pt(skeleton.nodes[state.node] ? skeleton.nodes[state.node].label : '');
        if (state.mode === 'overview') cur('全图层');
        else if (state.mode === 'layer') {
          btn('全图层', 'A:overview'); sep(); cur(layerName);
        } else if (state.mode === 'focus') {
          btn('全图层', 'A:overview'); sep(); btn(layerName, 'A:layer'); sep(); cur(nodeName);
        } else if (state.mode === 'sub') {
          btn('全图层', 'A:overview'); sep(); btn(layerName, 'A:layer'); sep(); btn(nodeName, 'A:focus'); sep(); cur('二阶牵动');
        }
      } else if (state.variant === 'B') {
        if (state.mode === 'network') cur('协作网络');
        else if (state.mode === 'focus' && state.node) {
          const groupName = groupIndex(skeleton)[state.node];
          const group = skeleton.groups[groupName];
          btn('协作网络', 'B:network'); sep(); btn(group ? pt(group.name) : '', 'B:network'); sep(); cur(pt(skeleton.nodes[state.node].label));
        } else if (state.mode === 'sub' && state.node) {
          const groupName = groupIndex(skeleton)[state.node];
          const group = skeleton.groups[groupName];
          btn('协作网络', 'B:network'); sep(); btn(group ? pt(group.name) : '', 'B:network'); sep(); btn(pt(skeleton.nodes[state.node].label), 'B:focus'); sep(); cur('二阶牵动');
        } else btn('协作网络', 'B:network');
      } else if (state.variant === 'C') {
        if (state.mode === 'network') cur('角色网');
        else if (state.node) {
          btn('角色网', 'C:network'); sep();
          if (state.expanded) {
            btn(pt(skeleton.nodes[state.node].label), 'C:zoom'); sep(); cur('二阶牵动');
          } else cur(pt(skeleton.nodes[state.node].label));
        } else btn('角色网', 'C:network');
      } else {
        btn('角色网', 'C:network');
      }
      return items;
    }

    /**
     * 关系板网格：.inl-nb-grid > .inl-nb-cats > 2–3 个 .inl-nb-stack，第一栈顶部放中心卡（.inl-nb-root），
     * 各分类列（.inl-nb-col）按 boardStackPlan 分配进栈。
     * 真实浏览器里用 useLayoutEffect 读 DOM 实测（容器 clientWidth、根卡与各列 offsetHeight）重排，并在窗口尺寸变化时重算；
     * 无布局尺寸的环境（如伪 DOM 测试桩）保留确定性回退：按宽容器、等高列分配。
     */
    function BoardStacks({ root, columns }) {
      const list = columns || [];
      const signature = list.map((c) => c.type + ':' + c.count).join('|');
      const catsRef = useRef(null);
      const rootRef = useRef(null);
      const colRefs = useRef({});
      const fallbackPlan = boardStackPlan({
        width: 960,
        rootHeight: 1,
        cols: list.map((c) => ({ key: c.type, height: 1 })),
        gap: 10,
      });
      const [measured, setMeasured] = useState(() => ({ signature: '', plan: null }));
      const plan = measured.signature === signature && Array.isArray(measured.plan) ? measured.plan : fallbackPlan;

      useLayoutEffect(() => {
        const measureAndSet = () => {
          const cats = catsRef.current;
          const parent = cats && cats.parentElement;
          const width = parent && typeof parent.clientWidth === 'number' ? parent.clientWidth : 0;
          const rootEl = rootRef.current;
          const rootHeight = rootEl && typeof rootEl.offsetHeight === 'number' ? rootEl.offsetHeight : 0;
          if (!cats || !(width > 0) || !(rootHeight > 0)) return;
          const heights = [];
          for (const c of list) {
            const el = colRefs.current ? colRefs.current[c.type] : null;
            const h = el && typeof el.offsetHeight === 'number' ? el.offsetHeight : 0;
            if (!(h > 0)) return;
            heights.push(h);
          }
          const next = boardStackPlan({
            width,
            rootHeight,
            cols: list.map((c, i) => ({ key: c.type, height: heights[i] })),
            gap: 10,
          });
          setMeasured((prev) => {
            if (prev.signature === signature && JSON.stringify(prev.plan) === JSON.stringify(next)) return prev;
            return { signature, plan: next };
          });
        };
        measureAndSet();
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
          window.addEventListener('resize', measureAndSet);
          return () => window.removeEventListener('resize', measureAndSet);
        }
        return undefined;
      });

      const stacks = plan.map((indices, si) => {
        const children = [];
        if (si === 0) {
          children.push(h('div', { key: 'root', ref: rootRef, className: 'inl-nb-root' },
            h('div', { className: 'inl-nb-root-card' }, root)));
        }
        indices.forEach((ci) => {
          const column = list[ci];
          if (!column) return;
          children.push(h('div', {
            key: 'col-' + column.type,
            ref: (el) => { colRefs.current[column.type] = el; },
            className: 'inl-nb-col',
            'data-type': column.type,
            'data-stack': si,
          }, column.content));
        });
        return h('div', { key: 'stack-' + si, className: 'inl-nb-stack', 'data-stack': si }, children);
      });
      return h('div', { className: 'inl-nb-grid' },
        h('div', { className: 'inl-nb-cats', ref: catsRef }, stacks));
    }

    /* ===================== 页面组件 ===================== */
    function InlandPage() {
      const [state, setState] = useState(() => initialState('A'));
      const [load, setLoad] = useState({ status: 'loading', data: null, error: null });
      const [reloadKey, setReloadKey] = useState(0);
      const triggerRef = useRef(null);
      const closeBtnRef = useRef(null);
      const dialogRef = useRef(null);
      const nbScrollRef = useRef(null);
      const nbInnerRef = useRef(null);
      const bGridRef = useRef(null);
      const [flowInfo, setFlowInfo] = useState(null);
      const [bBoxes, setBBoxes] = useState(null);

      useEffect(() => {
        let active = true;
        (async () => {
          try {
            const res = await fetch(TOPOLOGY_URL, { headers: { accept: 'application/json' }, cache: 'no-store' });
            if (!res || res.ok === false) throw new Error('拓扑请求失败' + (res && res.status ? '：HTTP ' + res.status : ''));
            const data = await res.json();
            if (!data || !data.skeleton) throw new Error('拓扑返回缺少骨架数据');
            if (active) setLoad({ status: 'ready', data, error: null });
          } catch (error) {
            if (active) setLoad({ status: 'error', data: null, error: String(error && error.message ? error.message : error) });
          }
        })();
        return () => { active = false; };
      }, [reloadKey]);

      useEffect(() => {
        if (!state.loopDialogOpen) return undefined;
        if (closeBtnRef.current && typeof closeBtnRef.current.focus === 'function') closeBtnRef.current.focus();
        const onKeyDown = (event) => {
          if (event && event.key === 'Escape') {
            if (typeof event.preventDefault === 'function') event.preventDefault();
            if (typeof event.stopPropagation === 'function') event.stopPropagation();
            setState((prev) => closeLoops(prev));
          }
        };
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
          document.addEventListener('keydown', onKeyDown);
        }
        return () => {
          if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
            document.removeEventListener('keydown', onKeyDown);
          }
          const trigger = triggerRef.current;
          if (trigger && typeof trigger.focus === 'function') trigger.focus();
        };
      }, [state.loopDialogOpen]);

      useEffect(() => {
        const onKeyDown = (event) => {
          if (!event || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
          const target = event.target;
          if (target && ((target.tagName === 'INPUT' && target.type !== 'checkbox') || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          if (typeof event.preventDefault === 'function') event.preventDefault();
          setFlowInfo(null);
          setState((prev) => {
            const order = ['A', 'B', 'C'];
            const cur = order.indexOf(prev.variant);
            if (cur < 0) return prev;
            const next = event.key === 'ArrowRight' ? order[(cur + 1) % 3] : order[(cur + 2) % 3];
            return switchVariant(prev, next);
          });
        };
        if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
          document.addEventListener('keydown', onKeyDown);
        }
        return () => {
          if (typeof document !== 'undefined' && typeof document.removeEventListener === 'function') {
            document.removeEventListener('keydown', onKeyDown);
          }
        };
      }, []);

      // 展开二阶牵动（A/B mode:'sub' 与 C expanded 两条路径）或从路标退出恢复已展开态后：
      // 一次性地把 .inl-nb-scroll 滚到 #inl-nb-inner 顶部 - 8（同 v7 revealInnerNext），随即消费 revealInner，
      // 保证后续筛选/悬停/重渲染不会再次强制滚动。伪 DOM 无布局尺寸时 scrollInnerIntoView 安全 no-op。
      useLayoutEffect(() => {
        if (!state.revealInner) return undefined;
        scrollInnerIntoView(nbScrollRef.current, nbInnerRef.current);
        setState((prev) => consumeRevealInner(prev));
        return undefined;
      }, [state.revealInner, state.variant, state.mode, state.expanded, state.node]);

      // B 协作网络：每次提交后实测 .inl-bn 按钮的相对框（换到虚拟坐标系），供一跳预览按 v7 走线。
      // 伪 DOM 无布局尺寸时 bGridRef.current 为空，安全跳过，渲染层回退 bFallbackBoxes。
      useLayoutEffect(() => {
        const gridEl = bGridRef.current;
        if (!gridEl || state.variant !== 'B' || state.mode === 'focus' || state.mode === 'sub') return undefined;
        const measure = () => {
          const next = measureBNodeBoxes(bGridRef.current);
          if (!next) return;
          setBBoxes((prev) => (prev && prev.sig === next.sig ? prev : next));
        };
        measure();
        if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
          window.addEventListener('resize', measure);
          return () => window.removeEventListener('resize', measure);
        }
        return undefined;
      });

      const retry = () => {
        setLoad({ status: 'loading', data: null, error: null });
        setReloadKey((k) => k + 1);
      };

      function renderHeaderShell(...extra) {
        return h('header', { className: 'inl-page-head' },
          h('div', { className: 'inl-ph-title' },
            h('h1', null, t('title')),
            h('span', { className: 'inl-ph-sub' }, t('subtitle'))
          ),
          ...extra
        );
      }

      if (load.status === 'loading') {
        return h('div', { className: 'inl-root inl-state-root', 'data-state': 'loading' },
          renderHeaderShell(),
          h('div', { className: 'inl-state-card', role: 'status' }, h('p', { className: 'inl-loading' }, '正在加载内陆帝国拓扑…'))
        );
      }
      if (load.status === 'error') {
        return h('div', { className: 'inl-root inl-state-root', 'data-state': 'error' },
          renderHeaderShell(),
          h('div', { className: 'inl-state-card', role: 'alert' },
            h('h2', null, '拓扑加载失败'),
            h('p', { className: 'inl-error-msg' }, pt(load.error || '未知错误')),
            h('div', { className: 'inl-state-actions' },
              h('button', { type: 'button', className: 'inl-btn inl-btn-primary inl-retry', onClick: retry }, '重试')
            )
          )
        );
      }

      const data = load.data;
      const skeleton = data.skeleton;
      const info = counts(skeleton);
      const totalNodes = info.nodes;
      const totalEdges = info.edges;
      const cycleInfo = cycles(skeleton);
      const liveReady = isLiveReady(data);
      const degraded = Array.isArray(data.degraded) && data.degraded.length > 0;
      const noteIds = nodeIdsOf(skeleton);
      const groupOf = groupIndex(skeleton);
      const snapshotDate = data.snapshotDate || '2026-12-16';
      const filteredCount = filteredEdgeCount(skeleton, state);

      const setAnd = (fn) => setState((prev) => fn(prev));

      const loopAnnotations = {};
      if (state.showLoops && !state.roadmap) {
        const layerPairs = pairsBy(skeleton, (id) => skeleton.nodes[id].layer);
        const layerIndex = (id) => skeleton.layers.findIndex((l) => l.id === id);
        layerPairs.forEach((pair, idx) => {
          const from = pair.a === 'roles';
          const other = from ? pair.b : pair.a;
          const reading = from ? pair.n : pair.m;
          const constraining = from ? pair.m : pair.n;
          const text = '回路 ' + pad2(layerIndex('roles') + 1) + ' ↔ ' + pad2(layerIndex(other) + 1) + '　读取 ' + reading + ' · 约束 ' + constraining;
          (loopAnnotations[other] = loopAnnotations[other] || []).push(loopTag(text, 'pair-' + idx));
        });
        for (const layer of skeleton.layers) {
          const local = cycleInfo.list.filter((c) => c.length === 2 && c.every((id) => skeleton.nodes[id].layer === layer.id));
          if (!local.length) continue;
          const names = local.map((c) => c.map((id) => String(skeleton.nodes[id].label).replace(/小助理$/, '')).join(' ↔ ')).join('、');
          (loopAnnotations[layer.id] = loopAnnotations[layer.id] || []).push(
            h('div', { key: 'local-' + layer.id, className: 'inl-loop-local' }, loopTag('层内 ' + local.length + ' 个双向回路（' + pt(names) + '）', 'local-tag-' + layer.id))
          );
        }
      }

      const crumbs = breadcrumbItems(skeleton, state).map((item) => {
        if (item.kind === 'sep') return h('span', { key: item.key, className: 'inl-crumb-sep', 'aria-hidden': 'true' }, item.label);
        if (item.kind === 'button') {
          return h('button', {
            key: item.key, type: 'button', className: 'inl-crumb', 'data-crumb': item.action,
            onClick: () => { setFlowInfo(null); setAnd((prev) => handleCrumb(prev, item.action)); },
          }, item.label);
        }
        return h('span', { key: item.key, className: 'inl-crumb inl-cur', 'aria-current': 'page' }, item.label);
      });

      let barRight = null;
      if (state.roadmap) {
        barRight = h('span', { className: 'inl-bar-stat' }, '基础图 ', h('b', null, String(totalNodes)), ' 节点 · ', h('b', null, String(totalEdges)), ' 边（未变）',
          filteredCount !== totalEdges ? h('span', { className: 'inl-dim' }, ' · 图例过滤后 ' + filteredCount + ' 条') : null);
      } else if (state.variant === 'A') {
        if (state.mode === 'overview') {
          barRight = h('span', { className: 'inl-bar-stat' }, '骨架 ', h('b', null, String(totalNodes)), ' 节点 · ', h('b', null, String(totalEdges)), ' 条关系',
            filteredCount !== totalEdges ? h('span', { className: 'inl-dim' }, ' · 过滤后 ', h('b', null, String(filteredCount)), ' 条') : null);
        } else if (state.mode === 'layer') {
          const own = new Set(noteIds.filter((id) => skeleton.nodes[id].layer === state.layer));
          let rel = 0, relShown = 0;
          skeleton.edges.forEach((e) => { if (own.has(e.s) || own.has(e.t)) { rel++; if (state.filters[e.type]) relShown++; } });
          barRight = h('span', { className: 'inl-bar-stat' }, '本层 ', h('b', null, String(own.size)), ' 节点 · 相关关系 ', h('b', null, String(rel)), ' 条',
            relShown !== rel ? h('span', { className: 'inl-dim' }, ' · 过滤后 ', h('b', null, String(relShown)), ' 条') : null);
        } else {
          const b = boardCounts(skeleton, state, state.node);
          const links = linkage(skeleton, state.node, state);
          barRight = h('span', { className: 'inl-bar-stat' }, '相关关系 ', h('b', null, String(b.shown)), ' / ' + b.inc + ' 条 · 一跳邻居 ', h('b', null, String(b.nb)), state.expanded ? ' · ' + links.label : '');
        }
      } else if (state.variant === 'B') {
        if (state.mode === 'network') {
          const vgB = visibleGraph(skeleton, state);
          const summary = flowData(skeleton, state);
          const full = flowData(skeleton, state, true);
          const nClusters = vgB.nodes.filter((n) => n.kind === 'cluster').length;
          const toggle = h('label', { key: 'flows-toggle', className: 'inl-edge-toggle' },
            h('input', {
              type: 'checkbox', className: 'inl-flows-toggle', checked: !!state.allEdges, 'aria-label': '显示组间流向明细',
              onChange: (ev) => { setFlowInfo(null); setAnd((prev) => setAllEdges(prev, ev.target.checked)); },
            }),
            h('span', null, '显示组间流向明细')
          );
          let stat;
          if (state.allEdges) {
            const fl = flowData(skeleton, state);
            stat = h('span', { key: 'flows-stat', className: 'inl-bar-stat' }, '总量 ', h('b', null, String(totalNodes)), ' 节点 · ', h('b', null, String(totalEdges)), ' 条关系 → 已画 ', h('b', null, String(fl.rows.length)), ' 条组间流向（覆盖跨组边 ', h('b', null, String(fl.crossShown)), ' / ' + fl.cross + ' 条，组内边 ', h('b', null, String(fl.internalShown)), ' / ' + fl.internal + ' 条）');
          } else if (nClusters) {
            stat = h('span', { key: 'flows-stat', className: 'inl-bar-stat' }, visibleLabel(skeleton, state) + ' ｜ 全图 ' + totalEdges + ' 条边 · ' + full.rows.length + ' 条流向（跨组 ' + summary.cross + ' / 组内 ' + summary.internal + '），不随折叠变化');
          } else {
            stat = h('span', { key: 'flows-stat', className: 'inl-bar-stat' }, '可见 ', h('b', null, String(vgB.nodes.length)), ' 节点 · ', h('b', null, String(vgB.edges.length)), ' 条关系 · ', h('b', null, String(summary.rows.length)), ' 条流向 · 跨组 ', h('b', null, String(summary.crossShown)), ' / ' + full.cross + ' · 组内 ', h('b', null, String(summary.internalShown)), ' / ' + full.internal);
          }
          barRight = [toggle, stat];
        } else {
          const b = boardCounts(skeleton, state, state.node);
          const links = linkage(skeleton, state.node, state);
          barRight = h('span', { className: 'inl-bar-stat' }, '相关关系 ', h('b', null, String(b.shown)), ' / ' + b.inc + ' 条 · 一跳邻居 ', h('b', null, String(b.nb)), state.expanded ? ' · ' + links.label : '');
        }
      } else if (state.variant === 'C') {
        if (state.mode === 'network') {
          const ceList = cEdges(skeleton);
          const total = ceList.length;
          const drawn = ceList.filter(({ e }) => state.filters[e.type]).length;
          const cList = cRolesList(skeleton);
          const roleCount = skeleton.groups.roles.ids.length;
          const extCount = cList.length - roleCount;
          const stat = h('span', { key: 'c-stat', className: 'inl-bar-stat' },
            '节点 ', h('b', null, String(cList.length)), ' 个（角色 ' + roleCount + ' · 外部路线 ' + extCount + '，含佩斯利受控路线）· 关系 ',
            h('b', null, String(drawn)), ' / ' + total + ' 条',
            drawn !== total ? h('span', { className: 'inl-dim' }, ' · 已按图例过滤') : null
          );
          barRight = state.showLoops
            ? [stat, h('span', { key: 'c-loop-part', className: 'inl-loop-parts' }, '· 回路 ' + roleCycles(skeleton).length + ' 处')]
            : stat;
        } else {
          const b = boardCounts(skeleton, state, state.node);
          const links = linkage(skeleton, state.node, state);
          barRight = h('span', { className: 'inl-bar-stat' }, '相关关系 ', h('b', null, String(b.shown)), ' / ' + b.inc + ' 条 · 一跳邻居 ', h('b', null, String(b.nb)), state.expanded ? ' · ' + links.label : '');
        }
      } else {
        barRight = h('span', { className: 'inl-bar-stat' }, '视图占位');
      }

      const switchView = (variant) => {
        setFlowInfo(null);
        setAnd((prev) => switchVariant(prev, variant));
      };

      const headerActions = h('div', { className: 'inl-ph-actions' },
        h('button', {
          type: 'button',
          className: 'inl-btn inl-roadmap-toggle' + (state.roadmap ? ' inl-btn-dark' : ''),
          'aria-pressed': state.roadmap ? 'true' : 'false',
          onClick: () => { setFlowInfo(null); setAnd((prev) => toggleRoadmap(prev)); },
        }, roadmapIcon(), h('span', null, state.roadmap ? '退出路标' : '接入路标')),
        h('button', { type: 'button', className: 'inl-btn inl-reset', onClick: () => { setFlowInfo(null); setAnd((prev) => resetState(prev)); } },
          resetIcon(), h('span', null, '复位视图'))
      );
      const loopTools = h('div', { className: 'inl-loop-tools' },
        h('span', { className: 'inl-loop-note' }, loopIcon(), ' 回路：两个节点互指，或沿有向边可回到起点'),
        h('label', { className: 'inl-edge-toggle' },
          h('input', { type: 'checkbox', className: 'inl-show-loops', checked: !!state.showLoops, 'aria-label': '显示回路标注', onChange: (ev) => setAnd((prev) => setShowLoops(prev, ev.target.checked)) }),
          '显示回路标注'
        ),
        h('button', {
          type: 'button',
          className: 'inl-loop-open inl-all-loops',
          'aria-haspopup': 'dialog',
          onClick: (ev) => {
            triggerRef.current = ev && ev.currentTarget ? ev.currentTarget : null;
            setAnd((prev) => openLoops(prev, null));
          },
        }, loopIcon(), '回路 ' + cycleInfo.count)
      );

      const legend = h('div', { className: 'inl-legend', role: 'group', 'aria-label': '关系类型过滤与图例' },
        h('span', { className: 'inl-lg-title' }, '关系图例与过滤'),
        TYPE_ORDER.map((type) => h('label', { key: type, className: 'inl-lg-item' + (state.filters[type] ? '' : ' inl-off'), 'data-type': type },
          h('span', { className: 'inl-lg-check' },
            h('input', {
              type: 'checkbox',
              'data-type': type,
              checked: !!state.filters[type],
              'aria-label': '显示' + TYPE_META[type].name + '关系',
              onChange: (ev) => setAnd((prev) => toggleFilter(prev, type, ev.target.checked)),
            }),
            h('span', { className: 'inl-lg-box', 'aria-hidden': 'true' },
              h('svg', { viewBox: '0 0 12 12', fill: 'none' }, h('path', { d: 'M2.2 6.3l2.4 2.4 5.2-5.4', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' })))
          ),
          lineSampleSVG(type),
          h('span', { className: 'inl-lg-name' }, TYPE_META[type].name),
          h('span', { className: 'inl-lg-count' }, String(info.edgeTypes[type] || 0))
        ))
      );

      const degradeBanner = !liveReady ? h('div', { className: 'inl-degrade-banner', role: 'status' },
        h('span', { className: 'inl-badge-missing' }, '未知 · 字段缺失'),
        h('span', { className: 'inl-badge-degraded' }, '降级指针 · 待核'),
        h('span', { className: 'inl-status-text' }, pt(liveFile(data) + '：' + liveReasonText(data) + (data.error ? ' · ' + data.error : '') + '；骨架仍可读。'))
      ) : null;

      /* ---------- A 全景 ---------- */
      function renderOverview() {
        const roadTargets = state.roadmap ? new Set(roadmapTargets(skeleton, state)) : null;
        return h('div', { className: 'inl-ov-scroll' },
          h('div', { className: 'inl-ov-list' },
            skeleton.layers.map((layer, li) => {
              const ids = noteIds.filter((id) => skeleton.nodes[id].layer === layer.id);
              const bandProps = {
                key: layer.id,
                className: 'inl-band',
                'data-layer': layer.id,
              };
              if (!state.roadmap) {
                bandProps.role = 'button';
                bandProps.tabIndex = 0;
                bandProps['aria-label'] = '进入图层：' + pt(layer.name) + '，' + ids.length + ' 个节点';
                bandProps.onClick = () => setAnd((prev) => enterLayer(prev, layer.id));
                bandProps.onKeyDown = (ev) => {
                  if (ev && (ev.key === 'Enter' || ev.key === ' ')) {
                    if (typeof ev.preventDefault === 'function') ev.preventDefault();
                    setAnd((prev) => enterLayer(prev, layer.id));
                  }
                };
              }
              const band = h('div', bandProps,
                h('div', { className: 'inl-band-info' },
                  h('div', { className: 'inl-band-top' },
                    h('span', { className: 'inl-band-idx' }, pad2(li + 1)),
                    h('span', { className: 'inl-band-name' }, pt(layer.name)),
                    h('span', { className: 'inl-band-count' }, ids.length + ' 节点')
                  ),
                  h('div', { className: 'inl-band-desc' }, pt(layer.desc))
                ),
                h('div', { className: 'inl-band-nodes' },
                  ids.map((id) => h('span', {
                    key: id,
                    className: 'inl-node inl-ov-chip' + (roadTargets ? (roadTargets.has(id) ? ' inl-hl' : ' inl-dim') : ''),
                    'data-node': id, tabIndex: -1, title: nodeTip(skeleton, id),
                  }, dotFor(skeleton, id), h('span', null, pt(skeleton.nodes[id].label)))),
                  ...(loopAnnotations[layer.id] || [])
                )
              );
              const flow = li < skeleton.layers.length - 1 ? h('div', { key: 'flow-' + layer.id, className: 'inl-flow', 'aria-hidden': 'true' },
                h('svg', { viewBox: '0 0 11 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' },
                  h('path', { d: 'M5.5 1v11' }), h('path', { d: 'M1.8 8.9L5.5 12.6L9.2 8.9' })),
                h('span', { className: 'inl-flow-text' }, FLOW_CAPTIONS[li] || '')
              ) : null;
              return [band, flow];
            })
          )
        );
      }

      /* ---------- A 层内 ---------- */
      function renderLayer() {
        const layer = skeleton.layers.find((l) => l.id === state.layer) || skeleton.layers[0];
        const own = noteIds.filter((id) => skeleton.nodes[id].layer === layer.id);
        const ownSet = new Set(own);
        let internal = 0, external = 0;
        skeleton.edges.forEach((e) => {
          const a = ownSet.has(e.s), b = ownSet.has(e.t);
          if (a && b) internal++;
          else if (a || b) external++;
        });
        const n = own.length;
        const cols = n <= 4 ? n : (n <= 6 ? 3 : 4);
        return h('div', { className: 'inl-lv-scroll' },
          h('div', { className: 'inl-lv-wrap' },
            h('div', { className: 'inl-lv-head' },
              h('h2', { className: 'inl-lv-title' }, pt(layer.name)),
              h('p', { className: 'inl-lv-desc' }, pt(layer.desc)),
              h('div', { className: 'inl-lv-meta' }, '本层 ', h('b', null, String(n)), ' 节点 · 层内关系 ', h('b', null, String(internal)), ' 条 · 连向其他层 ', h('b', null, String(external)), ' 条')
            ),
            h('div', { className: 'inl-lv-grid', style: { gridTemplateColumns: 'repeat(' + cols + ',minmax(0,246px))' } },
              own.map((id) => {
                const inC = skeleton.edges.filter((e) => e.t === id).length;
                const outC = skeleton.edges.filter((e) => e.s === id).length;
                return h('button', { key: id, type: 'button', className: 'inl-lnode', 'data-node': id, title: nodeTip(skeleton, id), onClick: () => setAnd((prev) => selectNode(prev, id)) },
                  h('div', { className: 'inl-ln-top' }, dotFor(skeleton, id), h('span', null, pt(skeleton.nodes[id].label))),
                  h('div', { className: 'inl-ln-kind' }, (KIND[skeleton.nodes[id].kind] || { name: skeleton.nodes[id].kind }).name),
                  h('div', { className: 'inl-ln-io' },
                    h('span', null, '接入 ', h('b', null, String(inC)), ' 条'),
                    h('span', null, '发出 ', h('b', null, String(outC)), ' 条'),
                    inC + outC === 0 ? h('span', null, '暂无登记关系') : null
                  )
                );
              })
            ),
            h('div', { className: 'inl-lv-hint' }, '点任一节点：右侧停靠详情与牵连清单，主画布切到它在本层与上下游的分栏关系板（只画与它相关的边）')
          )
        );
      }

      /* ---------- 关系板（A 聚焦 / 二阶牵动） ---------- */
      function renderJointRow(edgeIndex) {
        const e = skeleton.edges[edgeIndex];
        return h('div', { key: 'jr-' + edgeIndex, className: 'inl-joint-row', 'data-edge': edgeIndex, 'data-type': e.type, title: tipOf(skeleton, edgeIndex) },
          h('span', null, pt(skeleton.nodes[e.s].label)),
          lineSampleSVG(e.type, 32),
          h('span', null, SHORT_KIND[e.type] + ' · ' + shortOf(skeleton, edgeIndex)),
          h('span', { 'aria-hidden': 'true' }, '→'),
          h('span', null, pt(skeleton.nodes[e.t].label))
        );
      }

      function renderBoard() {
        const root = state.node;
        const node = skeleton.nodes[root];
        const layer = skeleton.layers.find((l) => l.id === node.layer) || skeleton.layers[0];
        const incAll = skeleton.edges.map((e, i) => ({ e, i })).filter((x) => x.e.s === root || x.e.t === root);
        const nbSet = new Set();
        incAll.forEach(({ e }) => nbSet.add(e.s === root ? e.t : e.s));
        const subNodes = new Set([root, ...nbSet]);
        const subAll = skeleton.edges.map((e, i) => ({ e, i })).filter((x) => subNodes.has(x.e.s) && subNodes.has(x.e.t));
        const innerAll = subAll.filter((x) => x.e.s !== root && x.e.t !== root);
        const shown = incAll.filter((x) => state.filters[x.e.type]);
        const expanded = state.variant === 'C' ? state.expanded : state.mode === 'sub';
        const innerShown = expanded ? innerAll.filter((x) => state.filters[x.e.type]) : [];
        const fadedIds = noteIds.filter((id) => skeleton.nodes[id].layer === layer.id && !subNodes.has(id));
        const outC = incAll.filter((x) => x.e.s === root).length;
        const inC = incAll.length - outC;
        const links = linkage(skeleton, root, state);
        const rootLoops = loopsAt(skeleton, root, cycleInfo);
        const filteredOut = incAll.length - shown.length;

        const summary = h('div', { className: 'inl-nb-summary' },
          h('span', null, '中心：', h('b', null, pt(node.label))),
          h('span', null, '一跳邻居 ', h('b', null, String(nbSet.size))),
          h('span', null, '相关关系 ', h('b', null, String(incAll.length)), ' 条', filteredOut ? '（图例过滤后显示 ' + shown.length + ' 条）' : ''),
          h('span', null, '完整邻域 ', h('b', null, String(subNodes.size)), ' 节点 · ', h('b', null, String(subAll.length)), ' 边', expanded ? '（已展开）' : ''),
          expanded ? h('span', { className: 'inl-nb-expanded-flag' }, links.label + ' · 当前显示 ' + links.count + ' 条') : null,
          state.variant === 'B' && Object.keys(state.collapsed || {}).length ? h('span', null, '网络视图 · ' + visibleLabel(skeleton, state)) : null
        );

        const faded = fadedIds.length ? h('div', { className: 'inl-nb-faded' },
          h('span', null, '本层其余节点（点按切换）：'),
          fadedIds.map((id) => h('button', { key: id, type: 'button', className: 'inl-fchip', 'data-faded-node': id, title: '切换查看：' + nodeTip(skeleton, id), onClick: () => setAnd((prev) => boardDrill(prev, id)) },
            dotFor(skeleton, id), pt(skeleton.nodes[id].label)))
        ) : null;

        const loopParts = rootLoops.length ? (() => {
          const groups = [];
          for (const c of rootLoops) {
            const len = c.length;
            const found = groups.find((g) => g.len === len);
            if (found) found.n++; else groups.push({ len, n: 1 });
          }
          return groups.map((g) => (g.len === 2 ? '双向' : g.len + ' 节点') + ' ' + g.n).join(' · ');
        })() : '';

        const rootContent = [
          h('div', { key: 'kicker', className: 'inl-nb-root-kicker' }, '中心节点'),
          h('div', { key: 'name', className: 'inl-nb-root-name' }, dotFor(skeleton, root), h('span', null, pt(node.label))),
          h('div', { key: 'kind', className: 'inl-nb-root-kind' }, (KIND[node.kind] || { name: node.kind }).name + ' · ' + pt(layer.name)),
          h('div', { key: 'io', className: 'inl-nb-root-io' }, '发出 ', h('b', null, String(outC)), ' 条 · 接入 ', h('b', null, String(inC)), ' 条'),
          h('p', { key: 'desc', className: 'inl-nb-root-desc' }, pt(node.one)),
          state.showLoops ? (rootLoops.length
            ? [h('button', {
                key: 'root-loops',
                type: 'button',
                className: 'inl-loop-open inl-board-loops',
                'aria-haspopup': 'dialog',
                onClick: (ev) => { triggerRef.current = ev && ev.currentTarget ? ev.currentTarget : null; setAnd((prev) => openLoops(prev, root)); },
              }, loopIcon(), '所在回路 ' + rootLoops.length + ' 个 ›'),
              h('div', { key: 'loop-parts', className: 'inl-loop-parts' }, loopParts)]
            : h('div', { key: 'loop-parts', className: 'inl-loop-parts' }, '所在回路 0 个'))
          : null,
        ];
        const rootCard = h('div', { className: 'inl-nb-root' },
          h('div', { className: 'inl-nb-root-card' }, rootContent));

        let body;
        if (shown.length) {
          const columns = [];
          TYPE_ORDER.forEach((type) => {
            const items = shown.filter((x) => x.e.type === type);
            if (!items.length) return;
            items.sort((a, b) => (a.e.s === root ? 0 : 1) - (b.e.s === root ? 0 : 1));
            const rows = items.map(({ e, i }) => {
              const out = e.s === root;
              const other = out ? e.t : e.s;
              const mutual = skeleton.edges.some((x) => x.s === other && x.t === root) && skeleton.edges.some((x) => x.s === root && x.t === other);
              return h('div', { key: 'rel-' + i, className: 'inl-rel-item', 'data-edge': i, 'data-type': type, 'data-dir': out ? 'out' : 'in', title: tipOf(skeleton, i) },
                h('div', { className: 'inl-rel-top' },
                  h('span', { className: 'inl-rel-dir' }, out ? h('b', null, '→') : h('b', null, '←'), out ? ' 发出' : ' 接入', (state.showLoops && mutual) ? loopIcon() : null),
                  h('span', { className: 'inl-rel-short' }, type === 'constrain' ? h('span', { 'aria-hidden': 'true', style: { color: '#6b5bd2' } }, '◆ ') : null, shortOf(skeleton, i))
                ),
                h('button', { type: 'button', className: 'inl-nb-chip', 'data-nb-node': other, title: nodeTip(skeleton, other), onClick: () => setAnd((prev) => boardDrill(prev, other)) },
                  dotFor(skeleton, other), h('span', null, pt(skeleton.nodes[other].label)))
              );
            });
            columns.push({
              type,
              count: items.length,
              content: [
                h('div', { key: 'head', className: 'inl-nb-col-h' }, lineSampleSVG(type, 34), h('span', null, TYPE_META[type].name), h('span', { key: 'count', className: 'inl-ccount' }, items.length + ' 条')),
                h('div', { key: 'body', className: 'inl-nb-col-b' }, rows),
              ],
            });
          });
          body = h(BoardStacks, { root: rootContent, columns });
        } else if (incAll.length === 0) {
          body = h('div', { className: 'inl-nb-grid' }, rootCard, h('div', { className: 'inl-nb-empty' }, '图上没有登记与它直接相连的关系，所以没有可高亮的边。右侧详情仍可查看现行源快照与改动牵连清单。'));
        } else {
          body = h('div', { className: 'inl-nb-grid' }, rootCard, h('div', { className: 'inl-nb-empty' }, '当前图例过滤条件下，与它相关的 ' + incAll.length + ' 条关系全部被隐藏了。勾选上方图例即可恢复显示。'));
        }

        let inner = null;
        if (expanded && links.groups.length) {
          const cards = links.groups.map((g) => {
            const shownRows = g.rows.filter((i) => state.filters[skeleton.edges[i].type]);
            const target = skeleton.nodes[g.target];
            return h('section', { key: 'joint-' + g.target, className: 'inl-joint' },
              h('h5', null,
                dotFor(skeleton, g.target),
                pt(target.label),
                h('span', null, g.sources.length + ' 个邻居共同指向 · ' + g.rows.length + ' 条关系' + (shownRows.length === g.rows.length ? '' : ' · 当前显示 ' + shownRows.length + ' 条'))
              ),
              shownRows.map((i) => renderJointRow(i))
            );
          });
          const rest = links.singles.filter((i) => state.filters[skeleton.edges[i].type]);
          inner = h('section', { ref: nbInnerRef, className: 'inl-nb-inner' + (state.revealInner ? ' inl-reveal' : ''), id: 'inl-nb-inner' },
            h('h4', null, '二阶牵动 · 联动核对', h('span', { className: 'inl-pill' }, links.label + ' · 当前过滤后显示 ' + links.count + ' 条')),
            h('p', null, '改「' + pt(node.label) + '」时，以下邻居还共同指向同一个对象，需要一并核对。'),
            links.count === 0 ? h('p', { className: 'inl-joint-empty' }, '当前图例过滤下没有可显示的联动关系（共 ' + links.total + ' 条已隐藏）') : null,
            cards,
            links.singles.length ? h('details', { className: 'inl-joint-rest' },
              h('summary', null, '其余 ' + links.singles.length + ' 条单条邻居关系' + (rest.length === links.singles.length ? '' : ' · 当前显示 ' + rest.length + ' 条')),
              rest.map((i) => renderJointRow(i))
            ) : null
          );
        }

        return h('div', { className: 'inl-nb-scroll', ref: nbScrollRef },
          h('div', { className: 'inl-nb-wrap' }, summary, faded, body, inner)
        );
      }

      /* ---------- 右侧详情 ---------- */
      function renderDetail() {
        if (!state.node || state.roadmap) return null;
        const id = state.node;
        const node = skeleton.nodes[id];
        const layer = skeleton.layers.find((l) => l.id === node.layer) || skeleton.layers[0];
        const kindName = (KIND[node.kind] || { name: node.kind }).name;
        const incCount = skeleton.edges.filter((e) => e.t === id).length;
        const outCount = skeleton.edges.filter((e) => e.s === id).length;
        const nbSet = new Set();
        skeleton.edges.forEach((e) => { if (e.s === id) nbSet.add(e.t); if (e.t === id) nbSet.add(e.s); });
        const links = linkage(skeleton, id, state);
        const expandable = links.groups.length > 0;
        const isExpanded = state.variant === 'C' ? state.expanded : state.mode === 'sub';
        const liveBlock = renderLiveBlock(id, data);
        const snapFields = (node.snap || []).map((f, i) => renderStaticField(f, i));
        const impactCats = IMP_CATS.map(([cat, label]) => {
          const items = (node.impact || []).filter((x) => x.cat === cat);
          if (!items.length) return null;
          return h('div', { key: cat, className: 'inl-imp-cat' },
            h('div', { className: 'inl-imp-cat-h' }, label, h('span', { className: 'inl-n' }, items.length + ' 项')),
            h('ul', { className: 'inl-imp-list' }, items.map((x, i) => h('li', { key: i }, pt(x.t))))
          );
        });

        return h('aside', { className: 'inl-detail-dock', 'aria-label': '节点详情', 'data-node': id },
          h('div', { className: 'inl-dt-scroll', tabIndex: 0, 'aria-label': '节点详情' },
            h('div', { className: 'inl-dt-sticky' },
              h('div', { className: 'inl-dt-kicker' }, '节点详情'),
              h('div', { className: 'inl-dt-title-row' }, h('h2', { className: 'inl-dt-title' }, pt(node.full)), h('span', { className: 'inl-dt-id' }, 'ID · ' + id))
            ),
            h('section', { className: 'inl-dt-sec inl-dt-sec-1' },
              h('div', { className: 'inl-dt-h' }, h('span', { className: 'inl-num' }, '1'), '项目骨架', h('span', { className: 'inl-dt-pill' }, '骨架快照 · ' + totalNodes + ' 节点 · ' + totalEdges + ' 边')),
              h('p', { className: 'inl-dt-one' }, pt(node.one)),
              h('div', { className: 'inl-dt-meta' },
                h('div', null, h('div', { className: 'inl-m-k' }, '所在层'), h('div', { className: 'inl-m-v' }, pt(layer.name))),
                h('div', null, h('div', { className: 'inl-m-k' }, '类别'), h('div', { className: 'inl-m-v' }, kindName)),
                h('div', null, h('div', { className: 'inl-m-k' }, '上游 · 指向它的关系'), h('div', { className: 'inl-m-v' }, incCount + ' 条')),
                h('div', null, h('div', { className: 'inl-m-k' }, '下游 · 由它发出的关系'), h('div', { className: 'inl-m-v' }, outCount + ' 条'))
              ),
              h('p', { className: 'inl-dt-src-note' }, pt('骨架来源：所在层、类别与上下游数量均按全量边口径统计，不随图例过滤变化。骨架来自插件内置骨架数据（' + totalNodes + ' 节点 · ' + totalEdges + ' 边）；现行源字段为 ' + snapshotDate + ' 快照；直接相连邻居 ' + nbSet.size + ' 个。'))
            ),
            h('section', { className: 'inl-dt-sec' },
              h('div', { className: 'inl-dt-h' }, h('span', { className: 'inl-num' }, '2'), '现行源快照', h('span', { className: 'inl-dt-pill' }, '快照日期 ' + snapshotDate)),
              h('p', { className: 'inl-dt-subnote' }, '从现行唯一源读到的字段，逐条注来源路径与行号；界面照原文展示，缺失与降级单独标出。'),
              liveBlock,
              LIVE_NODE_IDS.includes(id)
                ? (liveBlock ? h('div', { className: 'inl-snap-label' }, '静态快照（' + snapshotDate + '）· 待核对照') : null)
                : h('div', { className: 'inl-live-block inl-live-static', 'data-live-node': id },
                    h('div', { className: 'inl-live-head' }, '静态快照 · 待核'),
                    h('div', { className: 'inl-live-note' }, '本节点保留 ' + snapshotDate + ' 静态快照，字段逐条标明来源；首版运行时读取现行源只覆盖 小助理卡.md 相关节点。')
                  ),
              snapFields
            ),
            h('section', { className: 'inl-dt-sec' },
              h('div', { className: 'inl-dt-h' }, h('span', { className: 'inl-num' }, '3'), '改动牵连清单', h('span', { className: 'inl-dt-pill' }, '静态登记 · 非实时读取')),
              h('p', { className: 'inl-imp-intro' }, '图上直接相连：', h('b', null, String(incCount)), ' 条来自上游，', h('b', null, String(outCount)), ' 条发往下游（全量边口径）。以下是改这一处可能牵动的落点，共 ', h('b', null, String((node.impact || []).length)), ' 项。'),
              impactCats
            )
          ),
          h('div', { className: 'inl-dt-foot' },
            expandable ? h('button', {
              type: 'button',
              className: 'inl-btn inl-btn-primary inl-btn-expand',
              'aria-expanded': isExpanded ? 'true' : 'false',
              onClick: () => setAnd((prev) => toggleExpanded(prev)),
            }, isExpanded ? '收起二阶牵动' : '查看二阶牵动') : null,
            h('button', { type: 'button', className: 'inl-btn inl-btn-cancel', onClick: () => setAnd((prev) => cancelSelection(prev)) }, '取消选中')
          )
        );
      }

      /* ---------- 回路清单弹窗 ---------- */
      function renderLoopDialog() {
        if (!state.loopDialogOpen) return null;
        const root = state.loopDialogRoot;
        const list = root ? cycleInfo.list.filter((c) => c.includes(root)) : cycleInfo.list;
        const title = (root ? pt(skeleton.nodes[root].label) + ' · 所在回路' : '全图回路') + ' ' + list.length + ' 个';
        const groups = [];
        for (const c of list) {
          let g = groups.find((x) => x.size === c.length);
          if (!g) { g = { size: c.length, items: [] }; groups.push(g); }
          g.items.push(c);
        }
        const closeDialog = () => setAnd((prev) => closeLoops(prev));
        const onDialogKeyDown = (ev) => {
          if (!ev) return;
          if (typeof ev.stopPropagation === 'function') ev.stopPropagation();
          if (ev.key === 'Escape') {
            if (typeof ev.preventDefault === 'function') ev.preventDefault();
            closeDialog();
            return;
          }
          if (ev.key === 'Tab' && dialogRef.current && typeof dialogRef.current.querySelectorAll === 'function') {
            const focusables = Array.from(dialogRef.current.querySelectorAll('button:not([disabled])'));
            if (focusables.length) {
              const first = focusables[0];
              const last = focusables[focusables.length - 1];
              const active = typeof document !== 'undefined' ? document.activeElement : null;
              const inside = typeof dialogRef.current.contains === 'function' ? dialogRef.current.contains(active) : true;
              if (ev.shiftKey && (active === first || !inside)) {
                if (typeof ev.preventDefault === 'function') ev.preventDefault();
                if (typeof last.focus === 'function') last.focus();
              } else if (!ev.shiftKey && (active === last || !inside)) {
                if (typeof ev.preventDefault === 'function') ev.preventDefault();
                if (typeof first.focus === 'function') first.focus();
              }
            }
          }
        };
        const body = groups.map((g) => h('div', { key: 'loop-group-' + g.size, className: 'inl-loop-group' },
          h('h3', { className: 'inl-loop-group-title' }, g.size + ' 节点 · ' + g.items.length + ' 个'),
          g.items.map((cycle, ci) => {
            const k = root ? Math.max(0, cycle.indexOf(root)) : 0;
            const chain = cycle.slice(k).concat(cycle.slice(0, k));
            const parts = [];
            chain.forEach((a, i) => {
              parts.push(h('span', { key: 'n-' + i }, pt(skeleton.nodes[a].label)));
              const b = chain[(i + 1) % chain.length];
              const edge = skeleton.edges.find((e) => e.s === a && e.t === b) || { type: 'delegate' };
              const meta = TYPE_META[edge.type] || TYPE_META.delegate;
              const step = LOOP_STEP[edge.type] || LOOP_STEP.delegate;
              parts.push(h('b', { key: 's-' + i, role: 'img', 'aria-label': meta.name, title: meta.name, style: { color: step.color } }, step.char + '→'));
            });
            return h('div', { key: 'cycle-' + g.size + '-' + ci, className: 'inl-loop-line', 'data-cycle-length': g.size },
              loopIcon(), parts, h('span', { key: 'end' }, pt(skeleton.nodes[chain[0]].label)));
          })
        ));
        return h('div', {
          className: 'inl-dialog-backdrop',
          'data-inl-dialog': 'loops',
          onClick: (ev) => { if (ev && ev.target === ev.currentTarget) closeDialog(); },
        },
          h('div', {
            ref: dialogRef,
            className: 'inl-dialog',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': 'inl-loop-title',
            tabIndex: -1,
            onKeyDown: onDialogKeyDown,
          },
            h('div', { className: 'inl-dialog-head' },
              h('strong', { id: 'inl-loop-title', className: 'inl-dialog-title' }, title),
              h('button', { ref: closeBtnRef, type: 'button', className: 'inl-btn inl-close-loops', onClick: closeDialog }, '关闭')
            ),
            h('p', { className: 'inl-dialog-note' }, '按全图统计，图例过滤不改变回路数。箭头标记分别为委（委托）、读（读取）、写（回写）、约（约束）、佩（佩斯利路线）。'),
            h('div', { className: 'inl-dialog-body' }, body)
          )
        );
      }

      /* ---------- B 协作网络＋单据 ---------- */
      function renderBFlows() {
        const fl = flowData(skeleton, state);
        const f1 = (n) => Math.round(n * 10) / 10;
        const rowsHtml = fl.rows.map((row) => {
          const fromName = pt(skeleton.groups[row.s].name);
          const toName = pt(skeleton.groups[row.t].name);
          const typesHtml = TYPE_ORDER.filter((t) => row.types[t]).map((t) => h('span', { key: t, className: 'inl-bf-type' },
            h('i', { style: { background: TYPE_META[t].color } }),
            TYPE_META[t].name + ' ',
            h('b', null, String(row.types[t]))
          ));
          const segs = TYPE_ORDER.filter((t) => row.types[t]).map((t) => h('span', {
            key: t, className: 'inl-bf-seg', style: { width: f1(row.types[t] / row.n * 100) + '%', background: TYPE_META[t].color },
          }));
          return h('div', { key: row.s + '>' + row.t, className: 'inl-bf-row', 'data-from': row.s, 'data-to': row.t, 'data-count': row.n },
            h('div', { className: 'inl-bf-row-t' },
              h('span', { className: 'inl-bf-g' }, h('i', { className: 'inl-dot', style: { background: GROUP_COLOR[row.s] || '#64748b' } }), fromName),
              h('span', { className: 'inl-bf-arrow', 'aria-hidden': 'true' }, '→'),
              h('span', { className: 'inl-bf-g' }, h('i', { className: 'inl-dot', style: { background: GROUP_COLOR[row.t] || '#64748b' } }), toName),
              h('span', { className: 'inl-bf-n' }, h('strong', null, String(row.n)), ' 条')
            ),
            h('div', { className: 'inl-bf-bar', role: 'img', 'aria-label': fromName + ' 到 ' + toName + ' 共 ' + row.n + ' 条' }, segs),
            h('div', { className: 'inl-bf-types' }, typesHtml)
          );
        });
        const filterNote = (fl.crossShown !== fl.cross || fl.internalShown !== fl.internal)
          ? ' 当前图例过滤后：跨组边显示 ' + fl.crossShown + ' / ' + fl.cross + ' 条，组内边显示 ' + fl.internalShown + ' / ' + fl.internal + ' 条。'
          : '';
        return h('div', { className: 'inl-bf-scroll' },
          h('div', { className: 'inl-bf-wrap' },
            h('div', { className: 'inl-bf-head' },
              h('span', { className: 'inl-bf-title' }, '组间流向 · 聚合口径'),
              h('span', { className: 'inl-bf-sub' }, '五组之间共 ' + fl.rows.length + ' 条流向，覆盖 ' + fl.crossShown + ' 条跨组关系；每条色带按关系类别分段，节点级明细点任一节点查看。')
            ),
            h('div', { className: 'inl-bf-grid', 'data-flow-rows': fl.rows.length }, rowsHtml),
            h('div', { className: 'inl-bf-note' },
              h('div', null, h('b', null, '组内关系 ' + fl.internalShown + ' / ' + fl.internal + ' 条：'), '都在「角色与附属」组内部，是七名角色之间的委托/调用与文件交接，不跨组所以不出现在上方流向卡里；点任一角色可看明细。'),
              h('div', null, '口径说明：聚合流向按原始边逐条归组计数，不合并平行边；关闭明细回到五组网络，保留折叠状态。' + filterNote)
            )
          )
        );
      }

      function renderBNetwork() {
        const vg = visibleGraph(skeleton, state);
        const fl = flowData(skeleton, state);
        const preview = state.hoverNode ? bPreview(skeleton, state, state.hoverNode) : null;
        const groupPairs = pairsBy(skeleton, (id) => groupOf[id]);
        const rects = B_PANEL_RECTS;
        const pctX = (x) => (x / B_VIRTUAL_W * 100).toFixed(3) + '%';
        const pctY = (y) => (y / B_VIRTUAL_H * 100).toFixed(3) + '%';
        const setPreview = (id) => { setState((prev) => (prev.hoverNode === id ? prev : { ...prev, hoverNode: id })); };
        const clearPreview = (id) => { setState((prev) => (prev.hoverNode === id ? { ...prev, hoverNode: null } : prev)); };

        const routeEls = [];
        const tagEls = [];
        fl.rows.forEach((row, ri) => {
          const { s, t, types, n } = row;
          const a = rects[s];
          const b = rects[t];
          if (!a || !b) return;
          const direct = s === 'roles' && t === 'exec';
          const mid = (s === 'roles' || s === 'exec') ? b : a;
          const pair = (s === 'roles' && t !== 'product') || t === 'roles';
          const x = direct ? (rects.cards.r + rects.product.l) / 2 : mid.x + (pair ? (s === 'roles' ? -1 : 1) * mid.w * 0.19 : 0);
          const sign = a.y < b.y ? 1 : -1;
          const from = sign > 0 ? a.b : a.u;
          const to = (sign > 0 ? b.u : b.b) - sign * 2;
          const y = (from + to) / 2;
          const cats = TYPE_ORDER.filter((k) => types[k]);
          const tip = pt(skeleton.groups[s].name + ' → ' + skeleton.groups[t].name + ' · ' + n + ' 条（' + cats.map((k) => TYPE_META[k].name + ' ' + types[k]).join('、') + '）');
          const wires = [];
          cats.forEach((type, j) => {
            const xx = x + (j - (cats.length - 1) / 2) * 12;
            wires.push(h('circle', { key: 'c-' + type, cx: xx, cy: from, r: 3, fill: TYPE_META[type].color }));
            wires.push(...networkPathElements([[xx, from], [xx, to]], type, 'p-' + type + '-'));
            if (type === 'constrain') wires.push(h('path', { key: 'd', className: 'inl-gate', d: diamondPath(xx, direct ? y - 32 : from + sign * 9), stroke: '#6b5bd2', fill: '#ffffff', strokeWidth: 1.6 }));
          });
          routeEls.push(h('g', { key: 'route-' + ri, className: 'inl-b-route', 'data-from': s, 'data-to': t, 'data-count': n },
            wires,
            h('path', { key: 'hit', className: 'inl-edge-hit', d: 'M' + x + ' ' + from + 'V' + to, 'data-tip': tip })
          ));
          tagEls.push(h('span', {
            key: 'flow-tag-' + ri, className: 'inl-flow-tag', role: 'img', tabIndex: 0,
            'data-from': s, 'data-to': t, 'data-info': tip, 'aria-label': tip, title: tip,
            style: { left: pctX(x), top: pctY(y) },
            onMouseEnter: () => setFlowInfo(tip), onFocus: () => setFlowInfo(tip), onMouseLeave: () => setFlowInfo(null), onBlur: () => setFlowInfo(null),
          }, h('b', null, String(n)), ' 条'));
        });
        if (state.showLoops) {
          groupPairs.forEach(({ a, b }, i) => {
            const sideId = a === 'roles' ? b : a;
            const side = rects[sideId];
            if (!side) return;
            const x = side.x;
            const y = (rects.roles.b + side.u) / 2;
            tagEls.push(h('span', { key: 'gpair-' + i, className: 'inl-loop-tag inl-loop-pair', style: { left: pctX(x), top: pctY(y) } }, loopIcon(), '回路'));
          });
        }

        const localEls = [];
        if (preview && preview.directions.length) {
          const boxes = bBoxes && bBoxes.boxes ? bBoxes.boxes : bFallbackBoxes(skeleton, state);
          bHopRoutes(skeleton, state, preview, boxes).forEach((route) => {
            const children = networkPathElements(route.points, route.type, route.key + '-');
            if (route.gate) {
              children.push(h('path', {
                key: route.key + '-gate', className: 'inl-gate', d: diamondPath(route.gate.x, route.gate.y),
                stroke: '#6b5bd2', fill: '#ffffff', strokeWidth: 1.6,
              }));
            }
            localEls.push(h('g', {
              key: route.key, className: 'inl-hop',
              'data-s': route.s, 'data-t': route.t, 'data-count': route.count,
            }, children));
          });
        }

        const panels = Object.keys(skeleton.groups).map((g) => {
          const G = skeleton.groups[g];
          const cl = !!state.collapsed[g];
          const count = G.ids.length;
          const rect = rects[g];
          const panelClass = 'inl-b-panel inl-g-' + g + (cl ? ' inl-collapsed' : '');
          let body;
          if (cl) {
            let cCls = 'inl-node inl-bn inl-cluster';
            let cWay;
            if (preview) {
              if (preview.id === 'cluster:' + g) cCls += ' inl-origin';
              else {
                const st = preview.perNode['cluster:' + g];
                if (st && st.linked) { cCls += ' inl-linked'; cWay = st.way; } else cCls += ' inl-quiet';
              }
            }
            const clusterId = 'cluster:' + g;
            body = h('button', {
              type: 'button', className: cCls, 'data-node': clusterId, 'data-group': g, 'data-way': cWay,
              onClick: () => { setFlowInfo(null); setAnd((prev) => toggleCollapse(prev, g)); },
              onMouseEnter: () => setPreview(clusterId), onFocus: () => setPreview(clusterId),
              onMouseLeave: () => clearPreview(clusterId), onBlur: () => clearPreview(clusterId),
            },
              h('b', null, pt(G.name) + ' · 集群'),
              h('small', null, count + ' 个节点已折叠 · 点击展开')
            );
          } else {
            body = G.ids.map((id) => {
              const p = preview && preview.id !== id ? preview.perNode[id] : null;
              const isOrigin = !!(preview && preview.id === id);
              const linked = !!(p && p.linked);
              const quiet = !!(preview && preview.id !== id && p && !p.linked);
              let cls = 'inl-node inl-bn';
              if (isOrigin) cls += ' inl-origin';
              else if (linked) cls += ' inl-linked';
              else if (quiet) cls += ' inl-quiet';
              const mutual = !!(linked && p.mutual);
              return h('button', {
                key: id, type: 'button', className: cls, 'data-node': id, 'data-way': linked ? p.way : undefined,
                'aria-label': nodeTip(skeleton, id), title: nodeTip(skeleton, id),
                onClick: () => { setFlowInfo(null); setAnd((prev) => selectNode(prev, id)); },
                onMouseEnter: () => setPreview(id), onFocus: () => setPreview(id),
                onMouseLeave: () => clearPreview(id), onBlur: () => clearPreview(id),
              }, mutual ? loopIcon() : tokenIcon(skeleton.nodes[id].kind), h('span', null, pt(skeleton.nodes[id].label)));
            });
          }
          return h('section', {
            key: g, className: panelClass, 'data-group': g,
            style: { left: pctX(rect.l), top: pctY(rect.u), width: (rect.w / B_VIRTUAL_W * 100).toFixed(3) + '%', height: (rect.h / B_VIRTUAL_H * 100).toFixed(3) + '%' },
          },
            h('header', { className: 'inl-b-panel-h' },
              h('i', { className: 'inl-gp-dot', style: { background: GROUP_COLOR[g] || G.color || '#64748b' } }),
              h('h3', null, pt(G.name)),
              h('span', { className: 'inl-gp-count' }, count + ' 个节点'),
              g === 'roles' ? h('span', { className: 'inl-b-preview' }, '组内 ' + fl.internalShown + ' 条 · ' + (cl ? '展开后查看角色连线' : '悬停或聚焦角色查看')) : null,
              h('button', {
                type: 'button', className: 'inl-b-collapse', 'data-group': g, 'aria-expanded': cl ? 'false' : 'true',
                'aria-label': (cl ? '展开' : '折叠') + ' ' + pt(G.name),
                onClick: (ev) => { if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation(); setFlowInfo(null); setAnd((prev) => toggleCollapse(prev, g)); },
              }, cl ? '展开' : '折叠')
            ),
            h('div', { className: 'inl-b-panel-b' }, body)
          );
        });

        let keyContent;
        if (preview) {
          keyContent = [
            preview.badgeText ? loopTag(preview.badgeText, 'preview-badge') : null,
            h('strong', { key: 'p-name' }, preview.name),
            h('span', { key: 'p-info' }, preview.info),
            h('span', { key: 'p-sample' }, preview.sample),
          ].filter(Boolean);
        } else if (flowInfo) {
          keyContent = h('span', null, flowInfo);
        } else {
          keyContent = [h('strong', { key: 'hint-strong' }, '协作网络总览 · 沿箭头读流向'), ' 数字为跨组关系条数 · 悬停数字看构成 · 悬停或聚焦节点看一跳连线 · 点击查看详情'];
        }

        return h('div', { className: 'inl-b-scroll' },
          h('div', { className: 'inl-b-wrap' },
            h('div', {
              ref: bGridRef,
              className: 'inl-b-grid' + (preview ? ' inl-inspect' : ''),
              'data-visible-nodes': vg.nodes.length, 'data-visible-edges': vg.edges.length,
              'data-flows': fl.rows.length, 'data-clusters': Object.keys(state.collapsed || {}).length,
              'data-preview-node': preview ? preview.id : undefined,
            },
              panels,
              h('svg', { className: 'inl-b-wire', 'aria-hidden': 'true', viewBox: '0 0 ' + B_VIRTUAL_W + ' ' + B_VIRTUAL_H, preserveAspectRatio: 'none' },
                bMarkerDefs(),
                h('g', { className: 'inl-aggregate' }, routeEls),
                h('g', { className: 'inl-local' }, localEls)
              ),
              tagEls
            ),
            h('div', { className: 'inl-b-key', role: 'status' }, keyContent)
          )
        );
      }

      /* ---------- C 纯角色协作网 ---------- */
      function renderCNetwork() {
        const layout = cLayout(skeleton);
        const ceList = cEdges(skeleton);
        const cList = cRolesList(skeleton);
        const cycList = roleCycles(skeleton);
        const hovered = state.hoverNode && cList.includes(state.hoverNode) ? state.hoverNode : null;
        const em = cEmphasis(skeleton, hovered);
        const pctX = (x) => (x / layout.W * 100).toFixed(3) + '%';
        const pctY = (y) => (y / layout.H * 100).toFixed(3) + '%';
        const setHover = (id) => setState((prev) => (prev.hoverNode === id ? prev : { ...prev, hoverNode: id }));
        const clearHover = (id) => setState((prev) => (prev.hoverNode === id ? { ...prev, hoverNode: null } : prev));

        const nodeEls = cList.map((id) => {
          let cls = 'inl-node inl-cn inl-kind-' + (skeleton.nodes[id] ? skeleton.nodes[id].kind : 'role');
          if (hovered && id !== hovered) {
            if (em.nodesPeer.has(id)) cls += ' inl-peer';
            else if (em.nodesDim.has(id)) cls += ' inl-dim';
          }
          return h('button', {
            key: id, type: 'button', className: cls, 'data-node': id,
            'aria-label': nodeTip(skeleton, id), title: nodeTip(skeleton, id),
            style: { left: pctX(layout.pos[id].x), top: pctY(layout.pos[id].y) },
            onClick: () => { setFlowInfo(null); setAnd((prev) => selectNode(prev, id)); },
            onMouseEnter: () => setHover(id), onFocus: () => setHover(id),
            onMouseLeave: () => clearHover(id), onBlur: () => clearHover(id),
          }, dotFor(skeleton, id), h('span', null, pt(skeleton.nodes[id].label)));
        });

        const edgeEls = [];
        const labelEls = [];
        ceList.forEach(({ e, i }) => {
          if (!state.filters[e.type]) return;
          const route = layout.routes[e.s + ':' + e.t];
          if (!route) return;
          const dim = Boolean(hovered) && em.dimEdges.has(i);
          const paths = networkPathElements(route.points, e.type, 'c-' + i + '-');
          edgeEls.push(h('g', { key: 'c-edge-' + i, className: 'inl-edge inl-type-' + e.type + (dim ? ' inl-dim' : ''), 'data-edge': i, 'data-s': e.s, 'data-t': e.t },
            paths,
            e.type === 'constrain' ? h('path', { key: 'gate', className: 'inl-gate', d: diamondPath(layout.rail, layout.Y), stroke: '#6b5bd2', fill: '#ffffff', strokeWidth: 1.6 }) : null,
            h('path', { key: 'hit', className: 'inl-edge-hit', d: elbow(route.points), 'data-tip': tipOf(skeleton, i) })
          ));
          labelEls.push(h('div', {
            key: 'c-label-' + i, className: 'inl-c-elabel' + (dim ? ' inl-dim' : ''), 'data-edge': i, 'data-s': e.s, 'data-t': e.t,
            style: { left: pctX(route.x), top: pctY(route.y) }, title: tipOf(skeleton, i),
          }, shortOf(skeleton, i)));
        });

        const loopEls = state.showLoops ? cycList.map((c, idx) => {
          const a = c[0];
          const b = c[1] || c[0];
          const lane = layout.routes[a + ':' + b];
          const back = layout.routes[b + ':' + a];
          if (!lane || !back) return null;
          const dim = Boolean(hovered) && em.loopsDim[idx];
          return h('span', {
            key: 'c-loop-' + idx, className: 'inl-loop-tag inl-loop-pair inl-c-loop' + (dim ? ' inl-dim' : ''), 'data-loop-index': idx,
            style: { left: pctX(lane.x), top: pctY((lane.y + back.y) / 2) },
          }, loopIcon(), '回路');
        }) : null;

        const drawn = ceList.filter(({ e }) => state.filters[e.type]).length;
        return h('div', {
          className: 'inl-c-wrap', 'data-c-nodes': cList.length, 'data-c-edges': ceList.length,
          'data-c-drawn': drawn, 'data-c-loops': cycList.length, 'data-c-hover': hovered || undefined,
        },
          h('svg', { className: 'inl-c-edge-svg', viewBox: '0 0 ' + layout.W + ' ' + layout.H, preserveAspectRatio: 'none', 'aria-hidden': 'true' },
            bMarkerDefs(), edgeEls),
          nodeEls,
          labelEls,
          loopEls
        );
      }

      /* ---------- 接入路标侧栏（加法层） ---------- */
      function renderRoadmapDock() {
        const add = skeleton.roadmap.find((r) => r.id === state.addition) || skeleton.roadmap[0];
        if (!add) return null;
        const targets = roadmapTargets(skeleton, state);
        const hintTail = state.hook == null ? '点任意一条挂接点，可只看它对应的节点。' : '当前只高亮所选挂接点的对应节点；再点同一张卡片即取消单选。';
        return h('aside', { className: 'inl-roadmap-dock', 'aria-label': '接入路标' },
          h('div', { className: 'inl-rm-head' },
            h('h2', { className: 'inl-rm-title' }, '接入路标'),
            h('p', { className: 'inl-rm-sub' }, '加法层 · 独立于基础图与基础牵连清单，不改写二者'),
            h('div', { className: 'inl-rm-stats' },
              h('div', null, h('span', null, '基础图'), h('b', null, totalNodes + ' 节点 · ' + totalEdges + ' 边（未变）')),
              h('div', null, h('span', null, '当前高亮'), h('b', { className: 'inl-rm-hit' }, targets.length + ' 个节点'))
            )
          ),
          h('div', { className: 'inl-rm-body' },
            h('div', { className: 'inl-rm-tabs', role: 'tablist', 'aria-label': '新增物类别' },
              skeleton.roadmap.map((r) => h('button', {
                key: r.id, type: 'button', role: 'tab', className: 'inl-rm-tab' + (r.id === add.id ? ' inl-active' : ''),
                'aria-selected': r.id === add.id ? 'true' : 'false', 'data-add': r.id,
                onClick: () => setAnd((prev) => setRoadmapAddition(prev, r.id)),
              }, pt(r.name)))
            ),
            h('p', { className: 'inl-rm-hint' }, pt(add.hint) + '。' + hintTail),
            h('div', { className: 'inl-rm-cards' }, add.hooks.map((hook, hi) => {
              const on = state.hook === hi;
              const cardCls = 'inl-rm-card' + (on ? ' inl-active' : '') + (state.hook != null && !on ? ' inl-off' : '');
              const activate = () => setAnd((prev) => setRoadmapHook(prev, hi));
              return h('div', {
                key: hi, className: cardCls, role: 'button', tabIndex: 0, 'data-hook': hi, 'aria-pressed': on ? 'true' : 'false',
                onClick: activate,
                onKeyDown: (ev) => {
                  if (ev && (ev.key === 'Enter' || ev.key === ' ')) {
                    if (typeof ev.preventDefault === 'function') ev.preventDefault();
                    activate();
                  }
                },
              },
                h('div', { className: 'inl-rm-card-t' }, h('span', { className: 'inl-rm-num' }, pad2(hi + 1)), h('span', null, pt(hook.k))),
                h('div', { className: 'inl-rm-w' }, '挂接点：' + pt(hook.w)),
                h('p', { className: 'inl-rm-n' }, pt(hook.n)),
                h('div', { className: 'inl-rm-t' }, '对应节点（' + hook.t.length + '）：', h('b', null, hook.t.map((id) => pt(skeleton.nodes[id].label)).join('、')))
              );
            }))
          )
        );
      }

      /* ---------- 主区 ---------- */
      let stageContent;
      if (state.roadmap) stageContent = renderOverview();
      else if (state.variant === 'A') {
        if (state.mode === 'overview') stageContent = renderOverview();
        else if (state.mode === 'layer') stageContent = renderLayer();
        else if (state.node) stageContent = renderBoard();
        else stageContent = renderOverview();
      } else if (state.variant === 'B') {
        if (state.mode === 'network') stageContent = state.allEdges ? renderBFlows() : renderBNetwork();
        else if (state.node) stageContent = renderBoard();
        else stageContent = state.allEdges ? renderBFlows() : renderBNetwork();
      } else {
        if (state.mode === 'network') stageContent = renderCNetwork();
        else if (state.node) stageContent = renderBoard();
        else stageContent = renderCNetwork();
      }

      return h('div', { className: 'inl-root', 'data-inl-variant': state.variant, 'data-inl-mode': state.mode, 'data-inl-roadmap': state.roadmap ? '1' : '0', 'data-inl-live': liveReady ? 'ready' : (degraded ? 'degraded' : 'missing') },
        renderHeaderShell(loopTools, headerActions),
        h('div', { className: 'inl-viewbar', role: 'tablist', 'aria-label': '主视图切换' },
          h('button', { type: 'button', role: 'tab', className: 'inl-view-btn' + (state.variant === 'A' ? ' inl-active' : ''), 'aria-selected': state.variant === 'A' ? 'true' : 'false', 'data-variant': 'A', onClick: () => switchView('A') }, 'A 分层全景'),
          h('button', { type: 'button', role: 'tab', className: 'inl-view-btn' + (state.variant === 'B' ? ' inl-active' : ''), 'aria-selected': state.variant === 'B' ? 'true' : 'false', 'data-variant': 'B', onClick: () => switchView('B') }, 'B 协作网络＋单据'),
          h('button', { type: 'button', role: 'tab', className: 'inl-view-btn' + (state.variant === 'C' ? ' inl-active' : ''), 'aria-selected': state.variant === 'C' ? 'true' : 'false', 'data-variant': 'C', onClick: () => switchView('C') }, 'C 纯角色协作网')
        ),
        degradeBanner,
        legend,
        h('div', { className: 'inl-workspace' },
          state.roadmap ? renderRoadmapDock() : null,
          h('section', { className: 'inl-stage-col' },
            h('div', { className: 'inl-canvas-bar' },
              h('nav', { className: 'inl-crumbs', 'aria-label': '面包屑' }, crumbs),
              h('div', { className: 'inl-bar-right' }, barRight)
            ),
            h('div', { className: 'inl-stage', 'data-inl-stage': state.variant, 'data-inl-stage-mode': state.mode }, stageContent)
          ),
          renderDetail()
        ),
        renderLoopDialog()
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => {
          if (typeof document === 'undefined') return undefined;
          for (const stale of document.querySelectorAll('style[data-inland-empire-css]')) stale.remove();
          const tag = document.createElement('style');
          tag.dataset.inlandEmpireCss = '1';
          tag.textContent = CSS;
          document.head.appendChild(tag);
          return () => tag.remove();
        }, 'inland-empire: styles');

        ctx.effect(() => {
          const locale = ctx.locale;
          const cleanups = [];
          if (locale && typeof locale.register === 'function') {
            try {
              const zhDispose = locale.register(NS, 'zh', STR.zh);
              if (typeof zhDispose === 'function') cleanups.push(zhDispose);
            } catch (error) { /* 退回内置中文 */ }
            try {
              const enDispose = locale.register(NS, 'en', STR.en);
              if (typeof enDispose === 'function') cleanups.push(enDispose);
            } catch (error) { /* 英文注册失败时仍可用中文兜底 */ }
            if (typeof locale.bind === 'function') {
              try { boundTranslate = locale.bind(NS); } catch (error) { boundTranslate = null; }
            }
          }
          return () => {
            boundTranslate = null;
            for (let i = cleanups.length - 1; i >= 0; i -= 1) {
              try { cleanups[i](); } catch (error) { /* 清理失败不阻断 */ }
            }
          };
        }, 'inland-empire: locale');

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'inland-empire',
          order: 21,
          label: () => t('panel'),
        }, InlandIcon));

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'inland-empire',
        }, InlandPage));
      },
      __test: {
        initialState, switchVariant, resetState, toggleCollapse, toggleGroup: toggleCollapse, toggleFilter, setShowLoops, setAllEdges,
        openLoops, closeLoops, enterLayer, selectNode, boardDrill, toggleExpanded, cancelSelection, handleCrumb,
        counts, cycles, scc, linkage, visibleGraph, flowData, filteredEdgeCount, visibleLabel,
        clusterNeighbors, clusterNeighborCount, boardCounts, loopsAt, roleCycles, pairsBy,
        bPreview, bNodePositions, bFallbackBoxes, measureBNodeBoxes, bHopRoutes, B_PANEL_RECTS, boardStackPlan, consumeRevealInner, scrollInnerIntoView, breadcrumbItems,
        cRolesList, cEdges, cEmphasis, cLayout,
        roadmapTargets, setRoadmapAddition, setRoadmapHook, toggleRoadmapHook, enterRoadmap, exitRoadmap, toggleRoadmap,
        productText, nodeTip, shortOf, tipOf, isLiveReady, liveReasonText,
        TYPE_ORDER, TYPE_META, KIND, KIND_COLOR, GROUP_COLOR, IMP_CATS, LIVE_NODE_IDS, LIVE_CARD_NODES, LIVE_AUX_NODES,
        LIVE_SOURCE_PATH, TOPOLOGY_URL, NS, CSS,
      },
    };
  },
});

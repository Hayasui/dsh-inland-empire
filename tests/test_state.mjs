// S2 视图状态口径：初始状态、折叠、图例过滤、复位与可见图 / 流向读数。
// 期望值按施工单 4.5 与规格第三节 S2 硬编码；读数全部由 lib/compute.mjs 从骨架现算。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  TYPE_ORDER,
  initialState,
  switchVariant,
  resetState,
  toggleCollapse,
  toggleFilter,
  visibleGraph,
  flowData,
  filteredEdgeCount,
  clusterNeighbors,
  clusterNeighborCount,
  linkage
} from '../lib/compute.mjs';

const readText = rel => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const skeleton = JSON.parse(readText('../data/skeleton.json'));
const skeletonSnapshot = JSON.stringify(skeleton);
const ALL_TRUE = { delegate: true, read: true, write: true, constrain: true, paisley: true };

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok ${String(passed).padStart(2, '0')} - ${name}`);
}

function assertVisibleInvariants(vg) {
  const ids = new Set(vg.nodes.map(n => n.id));
  for (const e of vg.edges) {
    assert.ok(ids.has(e.s) && ids.has(e.t), `可见边端点均在可见节点中：${e.s} → ${e.t}`);
    assert.notEqual(e.s, e.t);
  }
  const keys = vg.edges.map(e => `${e.s}>${e.t}>${e.type}`);
  assert.equal(new Set(keys).size, keys.length, '可见边按 s/t/type 联合去重');
}

check('默认状态：A→overview，filtered=67，五类过滤全 true，showLoops=true，可见 29 节点 / 67 边', () => {
  const st = initialState();
  assert.equal(st.variant, 'A');
  assert.equal(st.mode, 'overview');
  assert.deepEqual(st.filters, ALL_TRUE);
  assert.deepEqual(Object.keys(st.filters), TYPE_ORDER);
  assert.equal(st.showLoops, true);
  assert.equal(st.roadmap, false);
  assert.equal(st.addition, 'line');
  assert.equal(st.hook, null);
  assert.equal(st.preRoad, null);
  assert.equal(st.allEdges, false);
  assert.deepEqual(st.collapsed, {});
  assert.equal(st.layer, null);
  assert.equal(st.node, null);
  assert.equal(st.expanded, false);
  assert.equal(filteredEdgeCount(skeleton, st), 67);
  const vg = visibleGraph(skeleton, st);
  assert.equal(vg.nodes.length, 29);
  assert.equal(vg.edges.length, 67);
  assertVisibleInvariants(vg);
  for (const variant of ['B', 'C']) {
    const s = initialState(variant);
    assert.equal(s.variant, variant);
    assert.equal(s.mode, 'network');
    assert.deepEqual(s.filters, ALL_TRUE);
    assert.equal(s.showLoops, true);
    assert.equal(filteredEdgeCount(skeleton, s), 67);
    const g = visibleGraph(skeleton, s);
    assert.equal(g.nodes.length, 29);
    assert.equal(g.edges.length, 67);
    assertVisibleInvariants(g);
  }
  const fl = flowData(skeleton, initialState('B'));
  assert.equal(fl.rows.length, 9);
  assert.equal(fl.cross, 58);
  assert.equal(fl.internal, 9);
  assert.equal(fl.crossShown, 58);
  assert.equal(fl.internalShown, 9);
  assert.equal(fl.rows.reduce((n, r) => n + r.n, 0), 58);
  console.log('   default: filtered=67, visible=29/67, flows=', fl.rows.length, 'cross=', fl.crossShown, 'internal=', fl.internalShown);
});

check('B 折叠 govern：visibleNodes=22、visibleEdges=55、集群邻居 5', () => {
  const base = initialState('B');
  const st = toggleCollapse(base, 'govern');
  assert.equal(base.collapsed.govern, undefined, '不修改传入状态');
  assert.deepEqual(st.collapsed, { govern: true });
  const vg = visibleGraph(skeleton, st);
  assert.equal(vg.nodes.length, 22);
  assert.equal(vg.edges.length, 55);
  assertVisibleInvariants(vg);
  assert.equal(vg.nodes.filter(n => n.kind === 'cluster').length, 1);
  assert.deepEqual(vg.nodes.filter(n => n.kind === 'cluster'), [{ id: 'cluster:govern', kind: 'cluster', g: 'govern' }]);
  for (const id of skeleton.groups.govern.ids) assert.equal(vg.nodes.some(n => n.id === id), false);
  const neighbors = clusterNeighbors(skeleton, st, 'govern');
  assert.equal(neighbors.length, 5);
  assert.equal(clusterNeighborCount(skeleton, st, 'govern'), 5);
  assert.deepEqual(neighbors, ['butler', 'reviewer', 'writer', 'editor', 'paisley']);
  assert.equal(clusterNeighbors(skeleton, st, 'cluster:govern').length, 5);
  for (const id of neighbors) assert.ok(vg.nodes.some(n => n.id === id));
  assert.deepEqual(clusterNeighbors(skeleton, base, 'govern'), []);
  // 折叠可逆
  const back = toggleCollapse(st, 'govern');
  assert.deepEqual(back.collapsed, {});
  const vgBack = visibleGraph(skeleton, back);
  assert.equal(vgBack.nodes.length, 29);
  assert.equal(vgBack.edges.length, 67);
  assert.equal(filteredEdgeCount(skeleton, st), 67);
  console.log('   govern collapsed: nodes=', vg.nodes.length, 'edges=', vg.edges.length, 'clusterNeighbors=', neighbors.length, JSON.stringify(neighbors));
});

check('B 折叠 roles：visibleNodes=23、visibleEdges=36、集群邻居 19', () => {
  const st = toggleCollapse(initialState('B'), 'roles');
  const vg = visibleGraph(skeleton, st);
  assert.equal(vg.nodes.length, 23);
  assert.equal(vg.edges.length, 36);
  assertVisibleInvariants(vg);
  assert.ok(vg.nodes.some(n => n.id === 'cluster:roles' && n.kind === 'cluster' && n.g === 'roles'));
  const neighbors = clusterNeighbors(skeleton, st, 'roles');
  assert.equal(neighbors.length, 19);
  assert.equal(clusterNeighborCount(skeleton, st, 'roles'), 19);
  for (const id of neighbors) assert.ok(vg.nodes.some(n => n.id === id));
  assert.equal(filteredEdgeCount(skeleton, st), 67);
  console.log('   roles collapsed: nodes=', vg.nodes.length, 'edges=', vg.edges.length, 'clusterNeighbors=', neighbors.length);
});

check('过滤 constrain=false：filtered=39；管家联动仍 2 组 5 条、可见 0 条；不出现「新增 0 条」口径', () => {
  const base = initialState('A');
  const st = toggleFilter(base, 'constrain', false);
  assert.equal(base.filters.constrain, true, '不修改传入状态');
  assert.equal(st.filters.constrain, false);
  assert.deepEqual(st.filters, { delegate: true, read: true, write: true, constrain: false, paisley: true });
  assert.equal(filteredEdgeCount(skeleton, st), 39);
  const vg = visibleGraph(skeleton, st);
  assert.equal(vg.nodes.length, 29);
  assert.equal(vg.edges.length, 39);
  assertVisibleInvariants(vg);
  const butler = linkage(skeleton, 'butler', st);
  assert.equal(butler.groups.length, 2);
  assert.equal(butler.total, 5);
  assert.equal(butler.count, 0);
  assert.equal(butler.singles.length, 0);
  assert.deepEqual(butler.groups.map(g => g.target), ['paisley', 'executor']);
  assert.equal(butler.label, '联动 2 组 · 共 5 条');
  for (const g of butler.groups) {
    const shown = g.rows.filter(i => st.filters[skeleton.edges[i].type]).length;
    assert.equal(shown, 0);
  }
  assert.equal(JSON.stringify(butler).includes('新增'), false);
  // 只读 compute.mjs 源码确认无「新增 … 条」口径
  const computeSource = readText('../lib/compute.mjs');
  assert.equal(computeSource.includes('新增'), false);
  // 补充：审核员过滤后仍 6 组 17 条、可见 7 条（v7 P2-6）
  const reviewer = linkage(skeleton, 'reviewer', st);
  assert.equal(reviewer.groups.length, 6);
  assert.equal(reviewer.total, 17);
  assert.equal(reviewer.count, 7);
  assert.equal(reviewer.singles.length, 2);
  // 补充：流向与全量口径
  const fl = flowData(skeleton, st);
  assert.equal(fl.rows.length, 5);
  assert.equal(fl.cross, 58);
  assert.equal(fl.crossShown, 30);
  assert.equal(fl.internal, 9);
  assert.equal(fl.internalShown, 9);
  assert.equal(fl.rows.reduce((n, r) => n + r.n, 0), 30);
  const flFull = flowData(skeleton, st, true);
  assert.equal(flFull.rows.length, 9);
  assert.equal(flFull.crossShown, 58);
  assert.equal(flFull.internalShown, 9);
  // 重新打开后恢复
  const reopened = toggleFilter(st, 'constrain', true);
  assert.equal(filteredEdgeCount(skeleton, reopened), 67);
  assert.equal(linkage(skeleton, 'butler', reopened).count, 5);
  console.log('   constrain=false: filtered=', filteredEdgeCount(skeleton, st), 'visible=', vg.nodes.length + '/' + vg.edges.length, 'butler=', JSON.stringify({ groups: butler.groups.length, total: butler.total, count: butler.count, label: butler.label }), 'reviewer=', JSON.stringify({ groups: reviewer.groups.length, total: reviewer.total, count: reviewer.count }));
});

check('复位：filtered=67、五类过滤全 true、showLoops=true、回当前视图默认首屏并清折叠/选中/展开/路标', () => {
  let dirty = initialState('B');
  dirty = toggleCollapse(dirty, 'govern');
  dirty = toggleCollapse(dirty, 'roles');
  dirty = toggleFilter(dirty, 'constrain', false);
  dirty = toggleFilter(dirty, 'read', false);
  dirty = {
    ...dirty,
    showLoops: false,
    mode: 'focus',
    layer: 'roles',
    node: 'butler',
    expanded: true,
    roadmap: true,
    addition: 'skill',
    hook: 2,
    preRoad: { variant: 'B', mode: 'focus', layer: null, node: 'butler', expanded: true, allEdges: false },
    allEdges: true,
    hoverNode: 'reviewer'
  };
  assert.equal(filteredEdgeCount(skeleton, dirty), 21);
  const reset = resetState(dirty);
  assert.deepEqual(reset, {
    variant: 'B',
    mode: 'network',
    layer: null,
    node: null,
    expanded: false,
    filters: { delegate: true, read: true, write: true, constrain: true, paisley: true },
    showLoops: true,
    roadmap: false,
    addition: 'line',
    hook: null,
    preRoad: null,
    allEdges: false,
    collapsed: {},
    hoverNode: null
  });
  assert.equal(dirty.showLoops, false, '不修改传入状态');
  assert.deepEqual(dirty.collapsed, { govern: true, roles: true });
  assert.equal(filteredEdgeCount(skeleton, reset), 67);
  const vg = visibleGraph(skeleton, reset);
  assert.equal(vg.nodes.length, 29);
  assert.equal(vg.edges.length, 67);
  assertVisibleInvariants(vg);
  // A 与 C 的复位去向
  const resetA = resetState({ ...initialState('A'), mode: 'sub', node: 'butler', layer: 'roles', expanded: true, showLoops: false, collapsed: { roles: true } });
  assert.equal(resetA.variant, 'A');
  assert.equal(resetA.mode, 'overview');
  assert.equal(resetA.showLoops, true);
  assert.deepEqual(resetA.filters, ALL_TRUE);
  assert.deepEqual(resetA.collapsed, {});
  const resetC = resetState({ ...initialState('C'), mode: 'zoom', node: 'butler', expanded: true, showLoops: false });
  assert.equal(resetC.variant, 'C');
  assert.equal(resetC.mode, 'network');
  assert.equal(resetC.node, null);
  assert.equal(resetC.expanded, false);
  assert.equal(resetC.showLoops, true);
  // 仅关闭 showLoops 后复位也恢复
  const loopOff = { ...initialState('B'), showLoops: false };
  assert.equal(loopOff.showLoops, false);
  assert.equal(resetState(loopOff).showLoops, true);
  // 切换视图后复位
  const switched = switchVariant(initialState('A'), 'C');
  assert.equal(switched.variant, 'C');
  assert.equal(switched.mode, 'network');
  const resetSwitched = resetState(toggleCollapse(toggleFilter(switched, 'write', false), 'exec'));
  assert.equal(resetSwitched.variant, 'C');
  assert.equal(resetSwitched.mode, 'network');
  assert.equal(filteredEdgeCount(skeleton, resetSwitched), 67);
  console.log('   reset(B): filtered=', filteredEdgeCount(skeleton, reset), 'mode=', reset.mode, 'showLoops=', reset.showLoops, 'visible=', vg.nodes.length + '/' + vg.edges.length);
});

check('状态函数纯性：不改传入对象，骨架未被修改', () => {
  const base = initialState('A');
  const baseSnapshot = JSON.stringify(base);
  toggleCollapse(base, 'govern');
  toggleFilter(base, 'constrain', false);
  switchVariant(base, 'B');
  resetState(base);
  assert.equal(JSON.stringify(base), baseSnapshot);
  assert.equal(JSON.stringify(skeleton), skeletonSnapshot);
});

console.log(`test_state: ${passed} checks passed (S2)`);

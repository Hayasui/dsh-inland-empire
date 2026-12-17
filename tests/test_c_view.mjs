// B3c C 纯角色协作网、接入路标、全量键盘与无障碍：__test 纯函数＋挂载交互断言。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseAssistants } from '../index.js';

const require = createRequire(import.meta.url);
const { loadClient, slotEntry, findAll, findByClass, findByAttr, textOf, settle } = require('./harness.cjs');

const ROOT_URL = new URL('..', import.meta.url);
const readJson = (rel) => JSON.parse(readFileSync(fileURLToPath(new URL(rel, ROOT_URL)), 'utf8'));
const skeleton = readJson('data/skeleton.json');
const fixtureText = readFileSync(fileURLToPath(new URL('tests/fixtures/小助理卡_20261216.md', ROOT_URL)), 'utf8');
const parsedCard = parseAssistants(fixtureText);
const liveGood = { assistants: parsedCard.assistants, edges: parsedCard.edges };
const SOURCE = 'C:\\Agent\\UR\\_工作台\\说明\\小助理卡.md';
const norm = (value) => JSON.parse(JSON.stringify(value));
const squash = (text) => text.replace(/\s+/g, ' ').trim();
const consoleErrors = [];
const nativeConsoleError = console.error;
console.error = (...args) => { consoleErrors.push(args.map((a) => String(a)).join(' ')); };

let passed = 0;
function ok(name) {
  passed += 1;
  console.log(`ok ${String(passed).padStart(2, '0')} - ${name}`);
}

function makePayload(overrides = {}) {
  return { pluginVersion: '0.1.4', schemaVersion: '1', snapshotDate: '2026-12-16', source: SOURCE, skeleton, live: liveGood, degraded: [], error: null, ...overrides };
}

function assertHygiene(tree, label) {
  const bad = new Set();
  (function walk(node) {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!node || typeof node !== 'object') return;
    const props = node.props || {};
    if (typeof props.className === 'string') {
      for (const cls of props.className.split(/\s+/)) if (cls && !cls.startsWith('inl-')) bad.add(cls);
    }
    if (props.dangerouslySetInnerHTML) bad.add('dangerouslySetInnerHTML');
    (node.children || []).forEach(walk);
  })(tree);
  assert.deepEqual([...bad], [], (label || 'tree') + ' 存在非 inl- 类名或危险属性');
  const text = textOf(tree);
  for (const badWord of ['评审原型', '做法', '本原型']) assert.equal(text.includes(badWord), false, label + ' 出现旧措辞：' + badWord);
}

async function mountReady() {
  const requests = [];
  const client = loadClient({
    fetch: async (url) => {
      requests.push(url);
      return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(makePayload())) };
    },
  });
  const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
  client.expand(view.render());
  await settle();
  const render = () => client.expand(view.render());
  return { client, view, render, requests, tree: () => render() };
}

const tab = (tree, v) => findByClass(tree, 'inl-view-btn').find((b) => b.props['data-variant'] === v);
const cnNode = (tree, id) => findByClass(tree, 'inl-cn').find((b) => b.props['data-node'] === id);
const cWrap = (tree) => findByClass(tree, 'inl-c-wrap')[0];
const fireKey = (document, key, target, extras = {}) => {
  let prevented = 0;
  document.dispatchEvent({ type: 'keydown', key, target: target || { tagName: 'DIV' }, preventDefault() { prevented += 1; }, stopPropagation() { }, ...extras });
  return prevented;
};

/* ===================== 一、__test 纯函数：C 角色网与路标状态 ===================== */
{
  const client = loadClient();
  try {
    const T = client.mod.__test;
    const cList = T.cRolesList(skeleton);
    assert.deepEqual(norm(cList), ['user', 'butler', 'reviewer', 'analyst', 'executor', 'writer', 'editor', 'paisley']);
    assert.equal(cList.length, 8);
    const ce = T.cEdges(skeleton);
    assert.equal(ce.length, 11);
    assert.equal(T.roleCycles(skeleton).length, 1);
    assert.deepEqual(norm(T.roleCycles(skeleton)[0]), ['reviewer', 'analyst']);

    const emB = T.cEmphasis(skeleton, 'butler');
    assert.equal(emB.peers.size, 3);
    assert.deepEqual(norm([...emB.peers].sort()), ['executor', 'paisley', 'user']);
    assert.equal(emB.nodesDim.size, 4);
    assert.deepEqual(norm([...emB.nodesDim]), ['reviewer', 'analyst', 'writer', 'editor']);
    assert.equal(emB.nodesPeer.size, 3);
    assert.equal(emB.dimEdges.size, 8);
    assert.deepEqual(norm(emB.loopsDim), [true]);
    for (const id of ['reviewer', 'analyst', 'user']) {
      assert.deepEqual(norm(T.cEmphasis(skeleton, id).loopsDim), [false], id + ' 应与回路相关');
    }
    assert.equal(T.cEmphasis(skeleton, null).dimEdges.size, 0);
    assert.equal(T.cEmphasis(skeleton, null).nodesDim.size, 0);

    const layout = T.cLayout(skeleton);
    assert.equal(layout.W, 1200);
    assert.equal(layout.H, 640);
    assert.equal(Object.keys(layout.routes).length, 11);
    assert.deepEqual(norm(Object.keys(layout.pos)), norm(cList));
    for (const key of Object.keys(layout.routes)) assert.ok(Array.isArray(layout.routes[key].points) && layout.routes[key].points.length >= 2);

    // 五类路标默认目标数 9/13/10/7/8；末类首挂接点 2、再取消回 8
    const baseA = T.initialState('A');
    const expectedCounts = { line: 9, skill: 13, agent: 10, route: 7, page: 8 };
    for (const add of skeleton.roadmap) {
      const st = T.setRoadmapAddition(baseA, add.id);
      assert.equal(T.roadmapTargets(skeleton, st).length, expectedCounts[add.id], add.id + ' 高亮数');
      assert.equal(st.hook, null);
    }
    assert.deepEqual(norm(skeleton.roadmap.map((r) => r.name)), ['新增工作线', '新增技能 / 工具', '新增小助理或附属', '新增外部受控路线', '新增工作台页面功能']);
    const pageSt = T.setRoadmapAddition(baseA, 'page');
    assert.equal(skeleton.roadmap.find((r) => r.id === 'page').hooks[0].t.length, 2);
    const pageHook0 = T.setRoadmapHook(pageSt, 0);
    assert.equal(pageHook0.hook, 0);
    assert.equal(T.roadmapTargets(skeleton, pageHook0).length, 2);
    const pageCancel = T.setRoadmapHook(pageHook0, 0);
    assert.equal(pageCancel.hook, null);
    assert.equal(T.roadmapTargets(skeleton, pageCancel).length, 8);
    assert.equal(T.toggleRoadmapHook(pageSt, 1).hook, 1);
    const lineSt = T.setRoadmapAddition(baseA, 'line');
    assert.equal(T.roadmapTargets(skeleton, T.setRoadmapHook(lineSt, 0)).length, 1);

    // enterRoadmap / exitRoadmap 快照恢复
    const aDirty = { ...T.enterLayer(baseA, 'roles'), node: 'butler', mode: 'sub', expanded: true, filters: { ...baseA.filters, read: false }, showLoops: false };
    const aRoad = T.enterRoadmap(aDirty);
    assert.equal(aRoad.roadmap, true);
    assert.equal(aRoad.variant, 'A');
    assert.equal(aRoad.mode, 'overview');
    assert.equal(aRoad.layer, null);
    assert.equal(aRoad.node, null);
    assert.equal(aRoad.expanded, false);
    assert.equal(aRoad.addition, 'line');
    assert.equal(aRoad.hook, null);
    assert.deepEqual(norm(aRoad.preRoad), { variant: 'A', mode: 'sub', layer: 'roles', node: 'butler', expanded: true, allEdges: false });
    assert.equal(aRoad.filters.read, false, '进入路标不改过滤');
    assert.equal(aRoad.showLoops, false, '进入路标不改回路标注开关');
    const aBack = T.exitRoadmap({ ...aRoad, addition: 'page', hook: 2 });
    assert.equal(aBack.roadmap, false);
    assert.equal(aBack.preRoad, null);
    assert.equal(aBack.hook, null);
    assert.equal(aBack.variant, 'A');
    assert.equal(aBack.mode, 'sub');
    assert.equal(aBack.layer, 'roles');
    assert.equal(aBack.node, 'butler');
    assert.equal(aBack.expanded, true);
    assert.equal(aBack.revealInner, true);
    assert.equal(aBack.filters.read, false);
    assert.equal(aBack.showLoops, false);
    assert.equal(T.toggleRoadmap(T.toggleRoadmap(aDirty)).node, 'butler');
    assert.equal(T.exitRoadmap(baseA), baseA, '非路标态 exitRoadmap 原样返回');

    // 从 B（折叠+过滤+明细）进入/退出
    const bDirty = T.setAllEdges(T.toggleFilter(T.toggleGroup(T.initialState('B'), 'govern'), 'read', false), true);
    const bRoad = T.enterRoadmap(bDirty);
    assert.equal(bRoad.variant, 'A');
    assert.equal(bRoad.roadmap, true);
    assert.deepEqual(norm(bRoad.collapsed), { govern: true });
    assert.equal(bRoad.filters.read, false);
    assert.equal(bRoad.allEdges, true);
    const bBack = T.exitRoadmap(bRoad);
    assert.equal(bBack.variant, 'B');
    assert.equal(bBack.mode, 'network');
    assert.equal(bBack.allEdges, true);
    assert.deepEqual(norm(bBack.collapsed), { govern: true });
    assert.equal(bBack.filters.read, false);

    // 从 C（缩放+展开）进入/退出
    const cZoom = T.toggleExpanded(T.selectNode(T.switchVariant(baseA, 'C'), 'butler'));
    assert.equal(cZoom.variant, 'C');
    assert.equal(cZoom.mode, 'zoom');
    assert.equal(cZoom.expanded, true);
    const cRoad = T.enterRoadmap(cZoom);
    assert.equal(cRoad.variant, 'A');
    assert.equal(cRoad.roadmap, true);
    assert.equal(cRoad.node, null);
    const cBack = T.exitRoadmap(cRoad);
    assert.equal(cBack.variant, 'C');
    assert.equal(cBack.mode, 'zoom');
    assert.equal(cBack.node, 'butler');
    assert.equal(cBack.expanded, true);
    assert.equal(cBack.revealInner, true);

    // C 复位保留 C 且回 network
    const cDirty = { ...cZoom, filters: { ...cZoom.filters, constrain: false }, showLoops: false, roadmap: true, hook: 1 };
    const cReset = T.resetState(cDirty);
    assert.equal(cReset.variant, 'C');
    assert.equal(cReset.mode, 'network');
    assert.equal(cReset.node, null);
    assert.equal(cReset.expanded, false);
    assert.equal(cReset.roadmap, false);
    assert.equal(cReset.hook, null);
    assert.equal(cReset.showLoops, true);
    assert.equal(cReset.filters.constrain, true);
    ok('__test C/路标：8 角色节点、11 边、1 回路；强调口径；五类目标 9/13/10/7/8 与单选取消；A/B/C 进出路标状态恢复');
  } finally {
    client.dispose();
  }
}

/* ===================== 二、C 默认渲染、悬停/聚焦淡化、点选缩放与复位 ===================== */
{
  const ctx = await mountReady();
  const { client, render } = ctx;
  try {
    let tree = render();
    tab(tree, 'C').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'C');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'network');
    let bar = squash(textOf(findByClass(tree, 'inl-bar-right')[0]));
    assert.ok(bar.includes('节点 8 个（角色 7 · 外部路线 1，含佩斯利受控路线）· 关系 11 / 11 条'), bar);
    assert.ok(bar.includes('· 回路 1 处'), bar);
    const nodes = findByClass(tree, 'inl-cn');
    assert.equal(nodes.length, 8);
    assert.deepEqual(nodes.map((n) => n.props['data-node']), ['user', 'butler', 'reviewer', 'analyst', 'executor', 'writer', 'editor', 'paisley']);
    for (const n of nodes) {
      assert.equal(n.type, 'button');
      assert.ok(n.props['aria-label'] && n.props['aria-label'].includes('｜'));
    }
    assert.equal(findByClass(tree, 'inl-edge').length, 11);
    assert.equal(findByClass(tree, 'inl-c-elabel').length, 11);
    assert.equal(findByClass(tree, 'inl-loop-tag').length, 1);
    assert.equal(findByClass(tree, 'inl-loop-tag')[0].props.className.includes('inl-c-loop'), true);
    assert.deepEqual([cWrap(tree).props['data-c-nodes'], cWrap(tree).props['data-c-edges'], cWrap(tree).props['data-c-drawn'], cWrap(tree).props['data-c-loops']], [8, 11, 11, 1]);
    assertHygiene(tree, 'C default');
    console.log(`   C default: bar="${bar}"`);

    // 悬停/聚焦淡化
    cnNode(tree, 'butler').props.onMouseEnter();
    tree = render();
    assert.equal(cWrap(tree).props['data-c-hover'], 'butler');
    assert.equal(findByClass(tree, 'inl-cn').filter((n) => String(n.props.className).includes('inl-dim')).length, 4);
    assert.equal(findByClass(tree, 'inl-cn').filter((n) => String(n.props.className).includes('inl-peer')).length, 3);
    assert.equal(findByClass(tree, 'inl-edge').filter((n) => String(n.props.className).includes('inl-dim')).length, 8);
    assert.equal(findByClass(tree, 'inl-c-elabel').filter((n) => String(n.props.className).includes('inl-dim')).length, 8);
    assert.equal(findByClass(tree, 'inl-loop-tag').filter((n) => String(n.props.className).includes('inl-dim')).length, 1);
    cnNode(tree, 'butler').props.onMouseLeave();
    tree = render();
    assert.equal(cWrap(tree).props['data-c-hover'], undefined);
    assert.equal(findByClass(tree, 'inl-edge').filter((n) => String(n.props.className).includes('inl-dim')).length, 0);
    cnNode(tree, 'butler').props.onFocus();
    tree = render();
    assert.equal(findByClass(tree, 'inl-cn').filter((n) => String(n.props.className).includes('inl-dim')).length, 4);
    assert.equal(findByClass(tree, 'inl-loop-tag').filter((n) => String(n.props.className).includes('inl-dim')).length, 1);
    for (const id of ['reviewer', 'analyst', 'user']) {
      cnNode(tree, id).props.onFocus();
      tree = render();
      assert.equal(findByClass(tree, 'inl-loop-tag').filter((n) => String(n.props.className).includes('inl-dim')).length, 0, '聚焦 ' + id + ' 时回路徽章应保留');
    }
    cnNode(tree, 'user').props.onBlur();
    tree = render();
    assert.equal(findByClass(tree, 'inl-cn').filter((n) => String(n.props.className).includes('inl-dim')).length, 0);
    ok('C 默认：8 节点/11 边/11 白牌/1 回路、顶栏口径；悬停/聚焦管家淡化 8 边 8 牌 4 节点与无关回路徽章；审核员/数据分析相关保留');

    // 点角色进缩放层
    cnNode(tree, 'butler').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'zoom');
    let dock = findByClass(tree, 'inl-detail-dock')[0];
    assert.ok(dock);
    assert.ok(squash(textOf(dock)).includes('管家小助理（root）'));
    assert.deepEqual(findByClass(tree, 'inl-crumb').map((c) => squash(textOf(c))), ['角色网', '管家小助理']);
    let summary = squash(textOf(findByClass(tree, 'inl-nb-summary')[0]));
    assert.ok(summary.includes('一跳邻居 14') && summary.includes('相关关系 22 条') && summary.includes('完整邻域 15 节点 · 27 边'), summary);
    bar = squash(textOf(findByClass(tree, 'inl-bar-right')[0]));
    assert.ok(bar.includes('相关关系 22 / 22 条 · 一跳邻居 14'), bar);
    // 展开二阶牵动
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    assert.equal(findByClass(tree, 'inl-joint-row').length, 5);
    assert.deepEqual(findByClass(tree, 'inl-crumb').map((c) => squash(textOf(c))), ['角色网', '管家小助理', '二阶牵动']);
    assert.equal(findByClass(tree, 'inl-btn-expand')[0].props['aria-expanded'], 'true');
    assert.ok(squash(textOf(findByClass(tree, 'inl-bar-right')[0])).includes('联动 2 组 · 共 5 条'));
    // 点节点面包屑 C:zoom 收起二阶牵动
    findByClass(tree, 'inl-crumb').find((c) => c.props['data-crumb'] === 'C:zoom').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-joint').length, 0);
    assert.equal(findByClass(tree, 'inl-detail-dock').length, 1);
    assert.deepEqual(findByClass(tree, 'inl-crumb').map((c) => squash(textOf(c))), ['角色网', '管家小助理']);
    // 面包屑回角色网
    findByClass(tree, 'inl-crumb').find((c) => c.props['data-crumb'] === 'C:network').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'network');
    assert.equal(findByClass(tree, 'inl-cn').length, 8);
    assert.equal(findByClass(tree, 'inl-detail-dock').length, 0);
    // 取消选中
    cnNode(tree, 'analyst').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'zoom');
    findByClass(tree, 'inl-btn-cancel')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'network');
    assert.equal(findByClass(tree, 'inl-cn').length, 8);
    ok('C 缩放层：点管家进 zoom，关系板 22/14/15/27、三段详情、二阶牵动 2 组 5 条、C:zoom/C:network 面包屑、取消选中回角色网');

    // C 过滤 + 回路开关 + 复位
    findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === 'constrain').children[0].children[0].props.onChange({ target: { checked: false } });
    tree = render();
    assert.equal(findByClass(tree, 'inl-edge').length, 10);
    assert.equal(findByClass(tree, 'inl-c-elabel').length, 10);
    assert.equal(cWrap(tree).props['data-c-drawn'], 10);
    bar = squash(textOf(findByClass(tree, 'inl-bar-right')[0]));
    assert.ok(bar.includes('关系 10 / 11 条') && bar.includes('已按图例过滤'), bar);
    findByClass(tree, 'inl-show-loops')[0].props.onChange({ target: { checked: false } });
    tree = render();
    assert.equal(findByClass(tree, 'inl-loop-tag').length, 0);
    bar = squash(textOf(findByClass(tree, 'inl-bar-right')[0]));
    assert.equal(bar.includes('回路 1 处'), false);
    // 弄脏后复位：进入缩放并展开、保持过滤与回路关闭
    cnNode(tree, 'butler').props.onClick();
    tree = render();
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    findByClass(tree, 'inl-reset')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'C');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'network');
    assert.equal(findByClass(tree, 'inl-cn').length, 8);
    assert.equal(findByClass(tree, 'inl-edge').length, 11);
    assert.equal(findByClass(tree, 'inl-loop-tag').length, 1);
    assert.equal(findByClass(tree, 'inl-show-loops')[0].props.checked, true);
    assert.equal(findByClass(tree, 'inl-lg-item').every((item) => findByAttr(item, 'type', 'checkbox')[0].props.checked === true), true);
    assert.equal(findByClass(tree, 'inl-detail-dock').length, 0);
    bar = squash(textOf(findByClass(tree, 'inl-bar-right')[0]));
    assert.ok(bar.includes('节点 8 个（角色 7 · 外部路线 1，含佩斯利受控路线）· 关系 11 / 11 条 · 回路 1 处'), bar);
    ok('C 过滤 constrain=false：10/11 所示；关回路标注隐藏徽章；复位回 C 角色网 8/11/1、过滤与回路标注全恢复');
  } finally {
    client.dispose();
  }
}

/* ===================== 三、接入路标：五类、挂接点单选/取消、键盘、基础图不变 ===================== */
{
  const ctx = await mountReady();
  const { render } = ctx;
  try {
    let tree = render();
    // A 默认进入
    findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-roadmap'], '1');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'A');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'overview');
    assert.equal(findByClass(tree, 'inl-roadmap-dock').length, 1);
    assert.equal(findByClass(tree, 'inl-detail-dock').length, 0);
    const rbtn = findByClass(tree, 'inl-roadmap-toggle')[0];
    assert.ok(squash(textOf(rbtn)).includes('退出路标'));
    assert.equal(rbtn.props['aria-pressed'], 'true');
    let rtext = squash(textOf(tree));
    assert.ok(rtext.includes('接入路标') && rtext.includes('加法层 · 独立于基础图与基础牵连清单，不改写二者'));
    assert.ok(squash(textOf(findByClass(tree, 'inl-rm-stats')[0])).includes('基础图 29 节点 · 67 边（未变） 当前高亮 9 个节点'));
    assert.equal(findByClass(tree, 'inl-rm-title').length, 1);
    assert.ok(squash(textOf(findByClass(tree, 'inl-rm-title')[0])).includes('接入路标'));
    // 五类页签
    const tabs = findByClass(tree, 'inl-rm-tab');
    assert.deepEqual(tabs.map((t) => squash(textOf(t))), ['新增工作线', '新增技能 / 工具', '新增小助理或附属', '新增外部受控路线', '新增工作台页面功能']);
    assert.equal(findByClass(tree, 'inl-rm-tabs')[0].props.role, 'tablist');
    for (const t of tabs) { assert.equal(t.type, 'button'); assert.equal(t.props.role, 'tab'); }
    assert.equal(tabs[0].props['aria-selected'], 'true');
    assert.ok(tabs.slice(1).every((t) => t.props['aria-selected'] === 'false'));
    // 基础图 29/67 未变、路标态层带不可聚焦/不可进层
    assert.equal(findByClass(tree, 'inl-ov-chip').length, 29);
    assert.equal(findByClass(tree, 'inl-band').length, 6);
    for (const band of findByClass(tree, 'inl-band')) {
      assert.equal(band.props.role, undefined);
      assert.equal(band.props.tabIndex, undefined);
      assert.equal(band.props.onClick, undefined);
      assert.equal(band.props.onKeyDown, undefined);
    }
    for (const chip of findByClass(tree, 'inl-ov-chip')) {
      assert.equal(chip.type, 'span');
      assert.equal(chip.props.tabIndex, -1);
      assert.equal(chip.props.onClick, undefined);
    }
    assert.equal(findByClass(tree, 'inl-loop-tag').length, 0, '路标态不画层带回路标注');
    assert.ok(squash(textOf(findByClass(tree, 'inl-bar-right')[0])).includes('基础图 29 节点 · 67 边（未变）'));
    // 五类切换：目标数 9/13/10/7/8
    const expected = { line: 9, skill: 13, agent: 10, route: 7, page: 8 };
    for (const [id, count] of Object.entries(expected)) {
      findByClass(tree, 'inl-rm-tab').find((t) => t.props['data-add'] === id).props.onClick();
      tree = render();
      const active = findByClass(tree, 'inl-rm-tab').find((t) => t.props['data-add'] === id);
      assert.equal(active.props['aria-selected'], 'true');
      assert.ok(active.props.className.includes('inl-active'));
      assert.equal(findByClass(tree, 'inl-rm-tab').filter((t) => t.props['aria-selected'] === 'true').length, 1);
      const hl = findByClass(tree, 'inl-ov-chip').filter((c) => String(c.props.className).includes('inl-hl'));
      const dim = findByClass(tree, 'inl-ov-chip').filter((c) => String(c.props.className).includes('inl-dim'));
      assert.equal(hl.length, count, id + ' 高亮节点数应为 ' + count);
      assert.equal(hl.length + dim.length, 29);
      assert.equal(squash(textOf(findByClass(tree, 'inl-rm-hit')[0])), count + ' 个节点');
      assert.equal(findByClass(tree, 'inl-rm-card').length, skeleton.roadmap.find((r) => r.id === id).hooks.length);
      assert.ok(squash(textOf(findByClass(tree, 'inl-rm-hint')[0])).includes('点任意一条挂接点，可只看它对应的节点。'));
    }
    // 末类首个挂接点：选中 2，个再点取消回 8
    const pageCards = findByClass(tree, 'inl-rm-card');
    assert.equal(pageCards.length, 6);
    assert.ok(squash(textOf(pageCards[0])).includes('对应节点（2）：'));
    pageCards[0].props.onClick();
    tree = render();
    let cards = findByClass(tree, 'inl-rm-card');
    assert.equal(cards[0].props['aria-pressed'], 'true');
    assert.ok(cards[0].props.className.includes('inl-active'));
    assert.ok(cards.slice(1).every((c) => c.props['aria-pressed'] === 'false' && String(c.props.className).includes('inl-off')));
    assert.equal(findByClass(tree, 'inl-ov-chip').filter((c) => String(c.props.className).includes('inl-hl')).length, 2);
    assert.equal(squash(textOf(findByClass(tree, 'inl-rm-hit')[0])), '2 个节点');
    assert.ok(squash(textOf(findByClass(tree, 'inl-rm-hint')[0])).includes('当前只高亮所选挂接点的对应节点；再点同一张卡片即取消单选。'));
    const hook0Nodes = skeleton.roadmap.find((r) => r.id === 'page').hooks[0].t;
    assert.deepEqual(findByClass(tree, 'inl-ov-chip').filter((c) => String(c.props.className).includes('inl-hl')).map((c) => c.props['data-node']).sort(), [...hook0Nodes].sort());
    cards[0].props.onClick();
    tree = render();
    cards = findByClass(tree, 'inl-rm-card');
    assert.ok(cards.every((c) => c.props['aria-pressed'] === 'false' && !String(c.props.className).includes('inl-active') && !String(c.props.className).includes('inl-off')));
    assert.equal(findByClass(tree, 'inl-ov-chip').filter((c) => String(c.props.className).includes('inl-hl')).length, 8);
    assert.equal(squash(textOf(findByClass(tree, 'inl-rm-hit')[0])), '8 个节点');
    // 键盘 Enter/Space 选择与取消
    let prevented = 0;
    cards[1].props.onKeyDown({ key: 'Enter', preventDefault() { prevented += 1; } });
    tree = render();
    assert.equal(prevented, 1);
    cards = findByClass(tree, 'inl-rm-card');
    assert.equal(cards[1].props['aria-pressed'], 'true');
    assert.equal(findByClass(tree, 'inl-ov-chip').filter((c) => String(c.props.className).includes('inl-hl')).length, skeleton.roadmap.find((r) => r.id === 'page').hooks[1].t.length);
    cards[1].props.onKeyDown({ key: ' ', preventDefault() { prevented += 1; } });
    tree = render();
    assert.equal(prevented, 2);
    assert.equal(findByClass(tree, 'inl-rm-card')[1].props['aria-pressed'], 'false');
    assert.equal(findByClass(tree, 'inl-ov-chip').filter((c) => String(c.props.className).includes('inl-hl')).length, 8);
    assertHygiene(tree, 'roadmap');
    // 复位在路标态可用：回 A 全景并退出路标
    findByClass(tree, 'inl-rm-card')[2].props.onClick();
    tree = render();
    findByClass(tree, 'inl-reset')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-roadmap'], '0');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'A');
    assert.equal(findByClass(tree, 'inl-roadmap-dock').length, 0);
    assert.equal(findByClass(tree, 'inl-band').length, 6);
    console.log('   roadmap targets: line 9 / skill 13 / agent 10 / route 7 / page 8; page hook0 2 -> cancel 8');
    ok('接入路标：五类目标 9/13/10/7/8、基础图 29/67 未变、层带无 role/tabindex、挂接点单选/再点取消/Enter/Space、复位退出');
  } finally {
    ctx.client.dispose();
  }
}

/* ===================== 四、路标在 A/B/C 各态进出恢复 ===================== */
{
  const ctx = await mountReady();
  const { render } = ctx;
  try {
    let tree = render();
    // A 聚焦 + 展开进入退出
    findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === 'roles').props.onClick();
    tree = render();
    findByClass(tree, 'inl-lnode').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-roadmap'], '1');
    findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'A');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'sub');
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    assert.deepEqual(findByClass(tree, 'inl-crumb').map((c) => squash(textOf(c))), ['全图层', '角色与附属', '管家小助理', '二阶牵动']);
    findByClass(tree, 'inl-reset')[0].props.onClick();
    tree = render();

    // B：折叠治理 + 取消读取 + 明细视图
    tab(tree, 'B').props.onClick();
    tree = render();
    findByClass(tree, 'inl-b-collapse').find((b) => b.props['data-group'] === 'govern').props.onClick();
    tree = render();
    findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === 'read').children[0].children[0].props.onChange({ target: { checked: false } });
    tree = render();
    findByClass(tree, 'inl-flows-toggle')[0].props.onChange({ target: { checked: true } });
    tree = render();
    assert.equal(findByClass(tree, 'inl-bf-row').length, 7);
    findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-roadmap'], '1');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'A');
    findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'B');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'network');
    assert.equal(findByClass(tree, 'inl-bf-row').length, 7, '退出路标恢复到 B 流向明细');
    assert.equal(findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === 'read').props.className.includes('inl-off'), true, '过滤保持');
    findByClass(tree, 'inl-flows-toggle')[0].props.onChange({ target: { checked: false } });
    tree = render();
    assert.equal(findByClass(tree, 'inl-b-panel').filter((p) => String(p.props.className).includes('inl-collapsed')).length, 1, '折叠保持');
    assert.equal(findByClass(tree, 'inl-b-collapse').find((b) => b.props['data-group'] === 'govern').props['aria-expanded'], 'false');
    // B 复位后，聚焦管家 + 展开进入退出
    findByClass(tree, 'inl-reset')[0].props.onClick();
    tree = render();
    findByClass(tree, 'inl-bn').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
    tree = render();
    findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'B');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'sub');
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    assert.deepEqual(findByClass(tree, 'inl-crumb').map((c) => squash(textOf(c))), ['协作网络', '角色与附属', '管家小助理', '二阶牵动']);
    findByClass(tree, 'inl-reset')[0].props.onClick();
    tree = render();

    // C：缩放 + 展开
    tab(tree, 'C').props.onClick();
    tree = render();
    cnNode(tree, 'butler').props.onClick();
    tree = render();
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-roadmap'], '1');
    findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'C');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'zoom');
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    assert.deepEqual(findByClass(tree, 'inl-crumb').map((c) => squash(textOf(c))), ['角色网', '管家小助理', '二阶牵动']);
    console.log('   roadmap exit restore: A sub, B flows(7)+filter+collapse, B sub, C zoom+expanded all OK');
    ok('路标进出：A 聚焦展开、B 明细+过滤+折叠、B 聚焦展开、C 缩放展开均恢复到进入前状态');
  } finally {
    ctx.client.dispose();
  }
}

/* ===================== 五、全量键盘与无障碍：←/→、输入拦截、tablist、弹窗焦点陷阱、清理 ===================== */
{
  const ctx = await mountReady();
  const { client, render } = ctx;
  try {
    let tree = render();
    // tablist / aria-selected / switches / aria-label
    const tablist = findByClass(tree, 'inl-viewbar')[0];
    assert.equal(tablist.props.role, 'tablist');
    assert.equal(tablist.props['aria-label'], '主视图切换');
    let tabs = findByClass(tree, 'inl-view-btn');
    assert.deepEqual(tabs.map((t) => [t.props['data-variant'], t.props.role, t.props['aria-selected']]), [['A', 'tab', 'true'], ['B', 'tab', 'false'], ['C', 'tab', 'false']]);
    const showLoops = findByClass(tree, 'inl-show-loops')[0];
    assert.equal(showLoops.props.type, 'checkbox');
    assert.equal(showLoops.props['aria-label'], '显示回路标注');
    for (const input of findByClass(tree, 'inl-lg-item').map((item) => findByAttr(item, 'type', 'checkbox')[0])) {
      assert.ok(input.props['aria-label'].startsWith('显示') && input.props['aria-label'].endsWith('关系'));
    }
    // ArrowRight: A -> B -> C；ArrowLeft: C -> B
    assert.equal(fireKey(client.document, 'ArrowRight'), 1);
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'B');
    tabs = findByClass(tree, 'inl-view-btn');
    assert.equal(tabs[1].props['aria-selected'], 'true');
    assert.equal(tabs[1].props.className.includes('inl-active'), true);
    assert.equal(findByClass(tree, 'inl-flows-toggle')[0].props['aria-label'], '显示组间流向明细');
    assert.equal(fireKey(client.document, 'ArrowRight'), 1);
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'C');
    assert.equal(fireKey(client.document, 'ArrowLeft'), 1);
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'B', 'A→B→C→B 序列');
    // 输入/文本域/contenteditable/修饰键不拦截
    assert.equal(fireKey(client.document, 'ArrowRight', { tagName: 'INPUT', type: 'text' }), 0);
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'B');
    assert.equal(fireKey(client.document, 'ArrowLeft', { tagName: 'TEXTAREA' }), 0);
    assert.equal(fireKey(client.document, 'ArrowLeft', { tagName: 'DIV', isContentEditable: true }), 0);
    assert.equal(fireKey(client.document, 'ArrowLeft', { tagName: 'DIV' }, { altKey: true }), 0);
    assert.equal(fireKey(client.document, 'ArrowLeft', { tagName: 'DIV' }, { ctrlKey: true }), 0);
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'B');
    // 复选框聚焦时方向键仍生效（v7 口径）
    assert.equal(fireKey(client.document, 'ArrowRight', { tagName: 'INPUT', type: 'checkbox' }), 1);
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'C');
    // 非方向键与焦点在弹窗外不触发
    assert.equal(fireKey(client.document, 'Enter'), 0);
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'C');

    // 弹窗焦点陷阱：ref 注入假 dialog 焦点元素
    const trigger = { focused: 0, focus() { this.focused += 1; } };
    findByClass(tree, 'inl-all-loops')[0].props.onClick({ currentTarget: trigger });
    tree = render();
    assert.equal(findByClass(tree, 'inl-dialog').length, 1);
    const dialogEl = findByClass(tree, 'inl-dialog')[0];
    assert.equal(dialogEl.props.role, 'dialog');
    assert.equal(dialogEl.props['aria-modal'], 'true');
    assert.equal(dialogEl.props['aria-labelledby'], 'inl-loop-title');
    assert.equal(dialogEl.props.tabIndex, -1);
    let focusLog = [];
    const btnFirst = { id: 'first', focus() { focusLog.push('first'); } };
    const btnLast = { id: 'last', focus() { focusLog.push('last'); } };
    const fakeDialog = { querySelectorAll() { return [btnFirst, btnLast]; }, contains(el) { return el === btnFirst || el === btnLast; } };
    dialogEl.props.ref.current = fakeDialog;
    client.document.activeElement = btnFirst;
    let prevented = 0;
    dialogEl.props.onKeyDown({ key: 'Tab', shiftKey: true, preventDefault() { prevented += 1; }, stopPropagation() {} });
    assert.equal(prevented, 1);
    assert.deepEqual(focusLog, ['last'], '首元素 Shift+Tab 应回到末元素');
    client.document.activeElement = btnLast;
    focusLog = [];
    prevented = 0;
    dialogEl.props.onKeyDown({ key: 'Tab', shiftKey: false, preventDefault() { prevented += 1; }, stopPropagation() {} });
    assert.equal(prevented, 1);
    assert.deepEqual(focusLog, ['first'], '末元素 Tab 应回到首元素');
    client.document.activeElement = { id: 'outside' };
    focusLog = [];
    prevented = 0;
    dialogEl.props.onKeyDown({ key: 'Tab', shiftKey: false, preventDefault() { prevented += 1; }, stopPropagation() {} });
    assert.equal(prevented, 1);
    assert.deepEqual(focusLog, ['first'], '焦点在弹窗外时 Tab 应拉回首元素');
    // 弹窗内 Esc 关闭并归还触发按钮焦点（透过 onKeyDown；不冒泡到 document）
    dialogEl.props.onKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
    tree = render();
    assert.equal(findByClass(tree, 'inl-dialog').length, 0);
    assert.equal(trigger.focused, 1, '弹窗关闭后触发按钮焦点应恢复');
    console.log('   keys: A→B→C→B via ArrowRight/ArrowLeft; inputs/textarea/contenteditable/modifiers ignored; dialog trap first↔last, Esc focus return');
    ok('键盘与无障碍：tablist/aria-selected/开关 aria-label、←/→ A→B→C→B、输入与修饰键不拦截、弹窗焦点陷阱与 Esc 归还焦点');
  } finally {
    ctx.client.dispose();
  }
  assert.equal(ctx.client.document.listenerCount('keydown'), 0, '卸载后 document keydown 监听应清理');
  ok('方向键监听经 ctx.effect/useEffect 注册，卸载后 document keydown 监听数为 0');
}

console.error = nativeConsoleError;
assert.deepEqual(consoleErrors, [], '测试桩运行期间不应出现 console.error');
console.log(`test_c_view: ${passed} checks passed (B3c C view + roadmap + a11y)`);

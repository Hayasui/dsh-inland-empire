// B3b B 协作网络＋单据：__test 纯函数/状态转移断言＋挂载页面后的五组面板、折叠、一跳预览、流向明细、过滤与复位。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as compute from '../lib/compute.mjs';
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
  return { pluginVersion: '0.1.3', schemaVersion: '1', snapshotDate: '2026-12-16', source: SOURCE, skeleton, live: liveGood, degraded: [], error: null, ...overrides };
}

function assertInlClassNames(tree, label) {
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
}

const byNode = (tree, id) => findByClass(tree, 'inl-bn').find((b) => b.props['data-node'] === id);
const collapseBtn = (tree, group) => findByClass(tree, 'inl-b-collapse').find((b) => b.props['data-group'] === group);
const keyOf = (tree) => findByClass(tree, 'inl-b-key')[0];
const gridOf = (tree) => findByClass(tree, 'inl-b-grid')[0];

async function mountB() {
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
  let tree = render();
  findByClass(tree, 'inl-view-btn').find((b) => b.props['data-variant'] === 'B').props.onClick();
  tree = render();
  return { client, view, render, tree, setTree(next) { tree = next; }, requests };
}

/* ===================== 一、__test 纯函数与状态转移 ===================== */
{
  const client = loadClient();
  try {
    const T = client.mod.__test;
    assert.equal(typeof T.toggleGroup, 'function');
    assert.equal(typeof T.setAllEdges, 'function');
    assert.equal(typeof T.visibleLabel, 'function');
    assert.equal(typeof T.bPreview, 'function');

    const stA = T.initialState('A');
    const stB = T.switchVariant(stA, 'B');
    assert.equal(stA.variant, 'A');
    assert.equal(stB.variant, 'B');
    assert.equal(stB.mode, 'network', 'switchVariant(B) 默认 network');
    assert.equal(stB.node, null);
    assert.equal(stB.layer, null);
    assert.equal(stB.expanded, false);
    assert.equal(stB.allEdges, false);
    assert.deepEqual(norm(stB.collapsed), {});
    assert.deepEqual(norm(stB.filters), { delegate: true, read: true, write: true, constrain: true, paisley: true });
    assert.equal(stB.showLoops, true);
    assert.equal(T.switchVariant(stB, 'A').mode, 'overview');

    // 初始可见与流向
    const vg0 = T.visibleGraph(skeleton, stB);
    assert.equal(vg0.nodes.length, 29);
    assert.equal(vg0.edges.length, 67);
    const fl0 = T.flowData(skeleton, stB);
    assert.equal(fl0.rows.length, 9);
    assert.equal(fl0.cross, 58);
    assert.equal(fl0.internal, 9);
    assert.equal(fl0.crossShown, 58);
    assert.equal(fl0.internalShown, 9);
    assert.equal(fl0.rows.reduce((n, r) => n + r.n, 0), 58);
    assert.deepEqual(norm(fl0), compute.flowData(skeleton, compute.switchVariant(compute.initialState('A'), 'B')));
    const rowMap = Object.fromEntries(norm(fl0.rows).map((r) => [`${r.s}>${r.t}`, { n: r.n, types: r.types }]));
    assert.deepEqual(rowMap['roles>product'], { n: 15, types: { read: 5, write: 10 } });
    assert.deepEqual(rowMap['cards>roles'], { n: 15, types: { constrain: 15 } });
    assert.deepEqual(rowMap['roles>govern'], { n: 8, types: { read: 8 } });
    assert.deepEqual(rowMap['govern>roles'], { n: 8, types: { constrain: 8 } });
    assert.deepEqual(rowMap['roles>exec'], { n: 5, types: { read: 3, constrain: 1, paisley: 1 } });
    assert.deepEqual(rowMap['govern>exec'], { n: 3, types: { constrain: 3 } });
    assert.deepEqual(rowMap['roles>cards'], { n: 2, types: { read: 2 } });
    assert.deepEqual(rowMap['exec>product'], { n: 1, types: { write: 1 } });
    assert.deepEqual(rowMap['cards>exec'], { n: 1, types: { constrain: 1 } });
    assert.deepEqual(norm(T.flowData(skeleton, stB, true)), compute.flowData(skeleton, compute.initialState('B'), true));

    // 折叠治理 / 折叠角色 / toggleGroup 可逆
    const stGov = T.toggleGroup(stB, 'govern');
    assert.equal(stB.collapsed.govern, undefined, 'toggleGroup 不改传入状态');
    assert.deepEqual(norm(stGov.collapsed), { govern: true });
    const vgGov = T.visibleGraph(skeleton, stGov);
    assert.equal(vgGov.nodes.length, 22);
    assert.equal(vgGov.edges.length, 55);
    assert.equal(T.clusterNeighborCount(skeleton, stGov, 'govern'), 5);
    assert.deepEqual(norm(T.clusterNeighbors(skeleton, stGov, 'govern')), ['butler', 'reviewer', 'writer', 'editor', 'paisley']);
    assert.equal(T.visibleLabel(skeleton, stGov), '可见 22 节点（含 1 个集群）· 55 条可见关系');
    const stGovBack = T.toggleGroup(stGov, 'govern');
    assert.deepEqual(norm(stGovBack.collapsed), {});
    assert.equal(T.visibleGraph(skeleton, stGovBack).nodes.length, 29);
    assert.equal(T.visibleGraph(skeleton, stGovBack).edges.length, 67);

    const stRoles = T.toggleGroup(stB, 'roles');
    const vgRoles = T.visibleGraph(skeleton, stRoles);
    assert.equal(vgRoles.nodes.length, 23);
    assert.equal(vgRoles.edges.length, 36);
    assert.equal(T.clusterNeighborCount(skeleton, stRoles, 'roles'), 19);
    assert.equal(T.visibleLabel(skeleton, stRoles), '可见 23 节点（含 1 个集群）· 36 条可见关系');
    assert.equal(T.visibleGraph(skeleton, T.toggleGroup(stRoles, 'roles')).nodes.length, 29);

    // 一跳预览与直接互指（全图）
    const pButler = T.bPreview(skeleton, stB, 'butler');
    assert.equal(pButler.mutualCount, 5);
    assert.equal(pButler.totalMutual, 5);
    assert.equal(pButler.badgeText, '直接互指 5 个');
    assert.equal(pButler.num, 22);
    assert.equal(pButler.neighbors, 14);
    assert.equal(pButler.info, '22 条关系 · 14 个邻居');
    assert.equal(pButler.name, '管家小助理');
    assert.equal(pButler.perNode.routing.mutual, true);
    assert.equal(pButler.perNode.routing.way, '↔');
    assert.equal(pButler.perNode.executor.way, '→');
    assert.equal(pButler.perNode.user.way, '←');
    assert.equal(pButler.perNode['cluster:govern'], undefined);
    const pReviewer = T.bPreview(skeleton, stB, 'reviewer');
    assert.equal(pReviewer.mutualCount, 3);
    assert.equal(pReviewer.totalMutual, 3);
    assert.equal(pReviewer.badgeText, '直接互指 3 个');
    assert.equal(pReviewer.num, 19);
    assert.equal(pReviewer.neighbors, 15);
    const pAnalyst = T.bPreview(skeleton, stB, 'analyst');
    assert.equal(pAnalyst.mutualCount, 2);
    assert.equal(pAnalyst.totalMutual, 2);
    assert.equal(pAnalyst.badgeText, '直接互指 2 个');
    const pUser = T.bPreview(skeleton, stB, 'user');
    assert.equal(pUser.mutualCount, 0);
    assert.equal(pUser.totalMutual, 0);
    assert.equal(pUser.badgeText, null);
    assert.equal(pUser.perNode.butler.mutual, false);
    assert.equal(pUser.perNode.butler.way, '→');
    const pPaisley = T.bPreview(skeleton, stB, 'paisley');
    assert.equal(pPaisley.mutualCount, 0);
    assert.equal(pPaisley.badgeText, null);

    // 折叠后直接互指：管家 1 个（全图 5）；集群邻居 5
    const pButlerGov = T.bPreview(skeleton, stGov, 'butler');
    assert.equal(pButlerGov.mutualCount, 1);
    assert.equal(pButlerGov.totalMutual, 5);
    assert.equal(pButlerGov.badgeText, '直接互指 1 个（全图 5）');
    assert.equal(pButlerGov.perNode.sd_card.mutual, true);
    assert.equal(pButlerGov.perNode['cluster:govern'].mutual, false);
    const pGovCluster = T.bPreview(skeleton, stGov, 'cluster:govern');
    assert.equal(pGovCluster.isCluster, true);
    assert.equal(pGovCluster.name, '治理与路由 · 集群');
    assert.equal(pGovCluster.mutualCount, 0);
    assert.equal(pGovCluster.badgeText, null);
    assert.equal(pGovCluster.neighbors, 5);
    assert.equal(pGovCluster.info, '可见 22 节点（含 1 个集群）· 55 条可见关系 · 集群邻居 5 个');
    const pRolesCluster = T.bPreview(skeleton, stRoles, 'cluster:roles');
    assert.equal(pRolesCluster.neighbors, 19);
    assert.equal(pRolesCluster.info, '可见 23 节点（含 1 个集群）· 36 条可见关系 · 集群邻居 19 个');
    assert.equal(pRolesCluster.visibleNodes, 23);
    assert.equal(pRolesCluster.visibleEdges, 36);

    // 关闭回路标注 → 不显示互指标记/徽章
    const pNoLoops = T.bPreview(skeleton, { ...stB, showLoops: false }, 'butler');
    assert.equal(pNoLoops.mutualCount, 0);
    assert.equal(pNoLoops.totalMutual, 0);
    assert.equal(pNoLoops.badgeText, null);
    assert.equal(pNoLoops.perNode.routing.mutual, false);

    // 过滤 read=false：管家 0 标记 0 徽章；可见边 49、流向 7 条
    const stReadOff = T.toggleFilter(stB, 'read', false);
    assert.equal(stB.filters.read, true, 'toggleFilter 不改传入状态');
    assert.equal(T.filteredEdgeCount(skeleton, stReadOff), 49);
    const vgRead = T.visibleGraph(skeleton, stReadOff);
    assert.equal(vgRead.nodes.length, 29);
    assert.equal(vgRead.edges.length, 49);
    const flRead = T.flowData(skeleton, stReadOff);
    assert.equal(flRead.rows.length, 7);
    assert.equal(flRead.crossShown, 40);
    assert.equal(flRead.cross, 58);
    assert.equal(flRead.internalShown, 9);
    const pButlerReadOff = T.bPreview(skeleton, stReadOff, 'butler');
    assert.equal(pButlerReadOff.mutualCount, 0);
    assert.equal(pButlerReadOff.totalMutual, 0);
    assert.equal(pButlerReadOff.badgeText, null);
    assert.equal(Object.values(pButlerReadOff.perNode).some((n) => n.mutual), false);
    assert.equal(pButlerReadOff.neighbors, 12);

    // 过滤 constrain=false：可见 39；管家联动仍 2 组 5 条可见 0 条；预览无互指标记
    const stConstrainOff = T.toggleFilter(stB, 'constrain', false);
    assert.equal(T.filteredEdgeCount(skeleton, stConstrainOff), 39);
    const flCon = T.flowData(skeleton, stConstrainOff);
    assert.equal(flCon.rows.length, 5);
    assert.equal(flCon.crossShown, 30);
    assert.equal(flCon.internalShown, 9);
    const linksCon = T.linkage(skeleton, 'butler', stConstrainOff);
    assert.equal(linksCon.groups.length, 2);
    assert.equal(linksCon.total, 5);
    assert.equal(linksCon.count, 0);
    assert.equal(linksCon.label, '联动 2 组 · 共 5 条');
    assert.equal(JSON.stringify(linksCon).includes('新增'), false);
    const pButlerConOff = T.bPreview(skeleton, stConstrainOff, 'butler');
    assert.equal(pButlerConOff.mutualCount, 0);
    assert.equal(pButlerConOff.badgeText, null);
    assert.equal(T.toggleFilter(stConstrainOff, 'constrain', true).filters.constrain, true);

    // 显示组间流向明细开关：保留折叠与过滤
    const flowOn = T.setAllEdges(stGov, true);
    assert.equal(flowOn.allEdges, true);
    assert.deepEqual(norm(flowOn.collapsed), { govern: true }, '切换明细保留折叠');
    assert.equal(flowOn.filters.delegate, true);
    const flowOff = T.setAllEdges(flowOn, false);
    assert.equal(flowOff.allEdges, false);
    assert.deepEqual(norm(flowOff.collapsed), { govern: true });

    // B 内复位
    const dirty = {
      ...stGov, collapsed: { govern: true, roles: true }, filters: { ...stGov.filters, constrain: false, read: false },
      allEdges: true, mode: 'sub', node: 'butler', expanded: true, hoverNode: 'butler', showLoops: false,
      loopDialogOpen: true, loopDialogRoot: 'butler', roadmap: true, hook: 2, addition: 'skill', preRoad: { variant: 'B' }, revealInner: true,
    };
    const reset = T.resetState(dirty);
    assert.equal(reset.variant, 'B');
    assert.equal(reset.mode, 'network');
    assert.equal(reset.layer, null);
    assert.equal(reset.node, null);
    assert.equal(reset.expanded, false);
    assert.deepEqual(norm(reset.filters), { delegate: true, read: true, write: true, constrain: true, paisley: true });
    assert.equal(reset.showLoops, true);
    assert.equal(reset.allEdges, false);
    assert.deepEqual(norm(reset.collapsed), {});
    assert.equal(reset.hoverNode, null);
    assert.equal(reset.loopDialogOpen, false);
    assert.equal(reset.loopDialogRoot, null);
    assert.equal(reset.roadmap, false);
    assert.equal(reset.hook, null);
    assert.equal(reset.addition, 'line');
    assert.equal(reset.preRoad, null);
    assert.equal(reset.revealInner, false);
    assert.equal(T.filteredEdgeCount(skeleton, reset), 67);
    assert.equal(T.visibleGraph(skeleton, reset).nodes.length, 29);
    assert.equal(T.visibleGraph(skeleton, reset).edges.length, 67);
    assert.equal(T.flowData(skeleton, reset).rows.length, 9);
    assert.equal(dirty.showLoops, false, 'resetState 不改传入状态');
    ok('__test B：初始 29/67/9 流向/58/9、折叠 22/55/5 与 23/36/19、toggleGroup 可逆、预览与直接互指、过滤与复位');
  } finally {
    client.dispose();
  }
}

/* ===================== 二、B 默认渲染、折叠与集群预览 ===================== */
{
  const ctx = await mountB();
  const { render } = ctx;
  try {
    let tree = ctx.tree;
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'B');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'network');
    const panels = findByClass(tree, 'inl-b-panel');
    assert.deepEqual(panels.map((p) => p.props['data-group']), ['govern', 'cards', 'roles', 'exec', 'product']);
    assert.deepEqual(panels.map((p) => findByClass(p, 'inl-bn').length), [8, 5, 7, 3, 6]);
    assert.equal(findByClass(tree, 'inl-bn').length, 29);
    assert.equal(findByClass(tree, 'inl-b-route').length, 9, 'B 默认应画 9 条组间流向');
    assert.equal(findByClass(tree, 'inl-flow-tag').length, 9, 'B 默认应有 9 枚数量牌');
    assert.equal(findByClass(tree, 'inl-loop-pair').length, 2, 'B 默认应有 2 处组间回路标注');
    assert.equal(gridOf(tree).props['data-visible-nodes'], 29);
    assert.equal(gridOf(tree).props['data-visible-edges'], 67);
    assert.equal(gridOf(tree).props['data-flows'], 9);
    const routeCounts = findByClass(tree, 'inl-b-route').map((r) => `${r.props['data-from']}>${r.props['data-to']}:${r.props['data-count']}`);
    assert.deepEqual(routeCounts, ['roles>product:15', 'cards>roles:15', 'roles>govern:8', 'govern>roles:8', 'roles>exec:5', 'govern>exec:3', 'roles>cards:2', 'exec>product:1', 'cards>exec:1']);
    const tagTexts = findByClass(tree, 'inl-flow-tag').map((t) => squash(textOf(t)));
    assert.deepEqual(tagTexts, ['15 条', '15 条', '8 条', '8 条', '5 条', '3 条', '2 条', '1 条', '1 条']);
    for (const tag of findByClass(tree, 'inl-flow-tag')) {
      assert.equal(tag.props.role, 'img');
      assert.equal(tag.props.tabIndex, 0);
      assert.ok(tag.props['aria-label'].includes('条（'));
    }
    let bar = squash(textOf(findByClass(tree, 'inl-bar-right')[0]));
    for (const expected of ['显示组间流向明细', '可见 29 节点', '67 条关系', '9 条流向', '跨组 58 / 58', '组内 9 / 9']) assert.ok(bar.includes(expected), 'B 顶栏缺：' + expected);
    const key = squash(textOf(keyOf(tree)));
    assert.ok(key.includes('协作网络总览 · 沿箭头读流向'));
    assert.ok(key.includes('悬停数字看构成') && key.includes('点击查看详情'));
    for (const b of findByClass(tree, 'inl-b-collapse')) {
      assert.equal(b.type, 'button');
      assert.equal(b.props['aria-expanded'], 'true');
      assert.ok(squash(textOf(b)).includes('折叠'));
    }
    assert.ok(squash(textOf(tree)).includes('组内 9 条 · 悬停或聚焦角色查看'));
    assertInlClassNames(tree, 'B default');
    console.log(`   B default: panels=5 nodes=29 routes=9 tags=9 loopPairs=2 bar="${bar}"`);
    ok('B 默认：五组面板 8/5/7/3/6、9 条流向与 9 数量牌、顶底可见口径 29/67/9/58/9');

    // 折叠治理：按钮点击，aria-expanded 变 false，集群节点可聚焦预览
    collapseBtn(tree, 'govern').props.onClick();
    tree = render();
    assert.equal(collapseBtn(tree, 'govern').props['aria-expanded'], 'false');
    assert.ok(squash(textOf(collapseBtn(tree, 'govern'))).includes('展开'));
    const collapsedPanels = findByClass(tree, 'inl-b-panel').filter((p) => String(p.props.className).includes('inl-collapsed'));
    assert.deepEqual(collapsedPanels.map((p) => p.props['data-group']), ['govern']);
    assert.equal(findByClass(tree, 'inl-bn').length, 22, '折叠治理后可见节点按钮应为 22');
    assert.equal(byNode(tree, 'gAg'), undefined);
    assert.equal(byNode(tree, 'butler') !== undefined, true);
    const clusterGov = byNode(tree, 'cluster:govern');
    assert.ok(clusterGov);
    assert.equal(clusterGov.type, 'button');
    assert.equal(clusterGov.props['data-group'], 'govern');
    assert.ok(squash(textOf(clusterGov)).includes('治理与路由 · 集群'));
    assert.ok(squash(textOf(clusterGov)).includes('8 个节点已折叠 · 点击展开'));
    assert.equal(findByClass(tree, 'inl-b-route').length, 9);
    assert.equal(findByClass(tree, 'inl-flow-tag').length, 9);
    assert.equal(gridOf(tree).props['data-visible-nodes'], 22);
    assert.equal(gridOf(tree).props['data-visible-edges'], 55);
    assert.equal(gridOf(tree).props['data-clusters'], 1);
    bar = squash(textOf(findByClass(tree, 'inl-bar-right')[0]));
    assert.ok(bar.includes('可见 22 节点（含 1 个集群）· 55 条可见关系 ｜ 全图 67 条边 · 9 条流向（跨组 58 / 组内 9），不随折叠变化'), '折叠治理顶栏：' + bar);
    // 集群聚焦 → 底栏同口径
    clusterGov.props.onFocus();
    tree = render();
    assert.ok(keyOf(tree).props['data-preview-node'] === undefined);
    assert.ok(String(gridOf(tree).props.className).includes('inl-inspect'));
    assert.equal(gridOf(tree).props['data-preview-node'], 'cluster:govern');
    let keyText = squash(textOf(keyOf(tree)));
    assert.ok(keyText.includes('治理与路由 · 集群'), keyText);
    assert.ok(keyText.includes('可见 22 节点（含 1 个集群）· 55 条可见关系 · 集群邻居 5 个'), keyText);
    assert.equal(findByClass(keyOf(tree), 'inl-loop-tag').length, 0, '集群无直接互指徽章');
    assert.ok(findByClass(tree, 'inl-hop').length > 0, '集群预览应有本地连线');
    assertInlClassNames(tree, 'B collapsed preview');

    // 集群键盘/点击展开
    byNode(tree, 'cluster:govern').props.onClick();
    tree = render();
    assert.equal(collapseBtn(tree, 'govern').props['aria-expanded'], 'true');
    assert.equal(findByClass(tree, 'inl-bn').length, 29);
    assert.equal(byNode(tree, 'cluster:govern'), undefined);

    // 折叠角色：23/36、集群邻居 19
    collapseBtn(tree, 'roles').props.onClick();
    tree = render();
    assert.equal(gridOf(tree).props['data-visible-nodes'], 23);
    assert.equal(gridOf(tree).props['data-visible-edges'], 36);
    assert.equal(findByClass(tree, 'inl-bn').length, 23);
    assert.equal(collapseBtn(tree, 'roles').props['aria-expanded'], 'false');
    const clusterRoles = byNode(tree, 'cluster:roles');
    assert.ok(clusterRoles);
    clusterRoles.props.onFocus();
    tree = render();
    keyText = squash(textOf(keyOf(tree)));
    assert.ok(keyText.includes('角色与附属 · 集群'));
    assert.ok(keyText.includes('可见 23 节点（含 1 个集群）· 36 条可见关系 · 集群邻居 19 个'), keyText);
    bar = squash(textOf(findByClass(tree, 'inl-bar-right')[0]));
    assert.ok(bar.includes('可见 23 节点（含 1 个集群）· 36 条可见关系'));
    console.log('   B collapsed govern: 22/55 clusterNeighbors=5; roles: 23/36 clusterNeighbors=19');
    ok('B 折叠：按钮 aria-expanded 与集群点击展开；治理 22/55/5、角色 23/36/19，顶栏与底栏同口径');
  } finally {
    ctx.client.dispose();
  }
}

/* ===================== 三、一跳预览：管家/审核员/数据分析徽章 5/3/2，用户与佩斯利无，折叠与过滤口径 ===================== */
{
  const ctx = await mountB();
  const { render } = ctx;
  try {
    let tree = ctx.tree;
    // 悬停管家
    byNode(tree, 'butler').props.onMouseEnter();
    tree = render();
    assert.ok(String(gridOf(tree).props.className).includes('inl-inspect'));
    assert.equal(gridOf(tree).props['data-preview-node'], 'butler');
    let key = keyOf(tree);
    let keyText = squash(textOf(key));
    assert.ok(keyText.includes('直接互指 5 个'), keyText);
    assert.ok(keyText.includes('管家小助理'));
    assert.ok(keyText.includes('22 条关系 · 14 个邻居'));
    assert.ok(keyText.includes('→ subagent 委派'));
    assert.equal(findByClass(key, 'inl-loop-tag').length, 1);
    assert.equal(findByClass(tree, 'inl-bn').filter((b) => String(b.props.className).includes('inl-origin')).length, 1);
    assert.equal(byNode(tree, 'butler').props['data-node'], 'butler');
    assert.ok(String(byNode(tree, 'butler').props.className).includes('inl-origin'));
    assert.equal(findByClass(tree, 'inl-bn').filter((b) => String(b.props.className).includes('inl-linked')).length, 14);
    assert.equal(findByClass(tree, 'inl-bn').filter((b) => String(b.props.className).includes('inl-quiet')).length, 14);
    assert.equal(byNode(tree, 'routing').props['data-way'], '↔');
    assert.equal(byNode(tree, 'executor').props['data-way'], '→');
    assert.equal(byNode(tree, 'user').props['data-way'], '←');
    assert.equal(findByClass(tree, 'inl-bn').filter((b) => findByClass(b, 'inl-loop-icon').length > 0).length, 5, '管家直接互指 5 个标记');
    assert.ok(findByClass(tree, 'inl-hop').length > 0);
    assertInlClassNames(tree, 'B preview butler');
    byNode(tree, 'butler').props.onMouseLeave();
    tree = render();
    assert.equal(gridOf(tree).props['data-preview-node'], undefined);
    assert.equal(String(gridOf(tree).props.className).includes('inl-inspect'), false);
    assert.ok(squash(textOf(keyOf(tree))).includes('协作网络总览 · 沿箭头读流向'));

    // 审核员与数据分析
    byNode(tree, 'reviewer').props.onFocus();
    tree = render();
    key = keyOf(tree);
    keyText = squash(textOf(key));
    assert.ok(keyText.includes('直接互指 3 个'), keyText);
    assert.ok(keyText.includes('19 条关系 · 15 个邻居'));
    assert.equal(findByClass(tree, 'inl-bn').filter((b) => findByClass(b, 'inl-loop-icon').length > 0).length, 3);
    byNode(tree, 'reviewer').props.onBlur();
    tree = render();
    byNode(tree, 'analyst').props.onFocus();
    tree = render();
    keyText = squash(textOf(keyOf(tree)));
    assert.ok(keyText.includes('直接互指 2 个'), keyText);
    assert.ok(keyText.includes('8 条关系 · 6 个邻居'));
    assert.equal(findByClass(tree, 'inl-bn').filter((b) => findByClass(b, 'inl-loop-icon').length > 0).length, 2);

    // 用户与佩斯利无徽章
    for (const [id, expected] of [['user', '4 条关系 · 4 个邻居'], ['paisley', '7 条关系 · 7 个邻居']]) {
      byNode(tree, id).props.onMouseEnter();
      tree = render();
      key = keyOf(tree);
      keyText = squash(textOf(key));
      assert.ok(keyText.includes(expected), id + ': ' + keyText);
      assert.equal(findByClass(key, 'inl-loop-tag').length, 0, id + ' 不应有直接互指徽章');
      assert.equal(keyText.includes('直接互指'), false);
      assert.equal(findByClass(tree, 'inl-bn').filter((b) => findByClass(b, 'inl-loop-icon').length > 0).length, 0);
      byNode(tree, id).props.onMouseLeave();
      tree = render();
    }
    console.log('   preview full: butler 5 / reviewer 3 / analyst 2; user, paisley 0 badges');
    ok('一跳预览全图：管家/审核员/数据分析徽章 5/3/2 与方向、邻居数；用户与佩斯利无徽章');

    // 折叠治理后管家：直接互指 1 个（全图 5）
    collapseBtn(tree, 'govern').props.onClick();
    tree = render();
    byNode(tree, 'butler').props.onMouseEnter();
    tree = render();
    keyText = squash(textOf(keyOf(tree)));
    assert.ok(keyText.includes('直接互指 1 个（全图 5）'), keyText);
    assert.equal(findByClass(tree, 'inl-bn').filter((b) => findByClass(b, 'inl-loop-icon').length > 0).length, 1);
    assert.equal(byNode(tree, 'sd_card') && String(byNode(tree, 'sd_card').props.className).includes('inl-linked'), true);
    byNode(tree, 'butler').props.onMouseLeave();
    tree = render();
    ok('折叠治理后预览管家：直接互指 1 个（全图 5）、1 个可见标记');
  } finally {
    ctx.client.dispose();
  }
}

/* ===================== 四、过滤：取消读取后管家 0 标记 0 徽章；流向明细与折叠保留；B 内复位 ===================== */
{
  const ctx = await mountB();
  const { render } = ctx;
  try {
    let tree = ctx.tree;
    // 取消读取
    findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === 'read').children[0].children[0].props.onChange({ target: { checked: false } });
    tree = render();
    assert.ok(findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === 'read').props.className.includes('inl-off'));
    assert.equal(findByClass(tree, 'inl-b-route').length, 7);
    assert.equal(findByClass(tree, 'inl-flow-tag').length, 7);
    assert.equal(gridOf(tree).props['data-visible-edges'], 49);
    let bar = squash(textOf(findByClass(tree, 'inl-bar-right')[0]));
    assert.ok(bar.includes('可见 29 节点') && bar.includes('49 条关系') && bar.includes('7 条流向') && bar.includes('跨组 40 / 58') && bar.includes('组内 9 / 9'), bar);
    byNode(tree, 'butler').props.onMouseEnter();
    tree = render();
    const key = keyOf(tree);
    const keyText = squash(textOf(key));
    assert.ok(keyText.includes('管家小助理'));
    assert.equal(findByClass(key, 'inl-loop-tag').length, 0, '取消读取后管家 0 徽章');
    assert.equal(keyText.includes('直接互指'), false);
    assert.equal(findByClass(tree, 'inl-bn').filter((b) => findByClass(b, 'inl-loop-icon').length > 0).length, 0, '取消读取后管家 0 标记');
    byNode(tree, 'butler').props.onMouseLeave();
    tree = render();
    assert.equal(squash(textOf(tree)).includes('新增'), false, 'B 视图不得出现新增条数口径');
    console.log(`   read=false: visible=49 flows=7 crossShown=40; butler badge=0 markers=0`);
    ok('过滤 read=false：可见 49/7 条流向；管家 0 标记 0 徽章；不出现新增口径');

    // 复位按钮：先制造折叠、过滤、明细、回路标注关、悬停、弹窗、选中聚焦
    collapseBtn(tree, 'roles').props.onClick();
    tree = render();
    findByClass(tree, 'inl-show-loops')[0].props.onChange({ target: { checked: false } });
    tree = render();
    // 明细视图
    findByClass(tree, 'inl-flows-toggle')[0].props.onChange({ target: { checked: true } });
    tree = render();
    assert.equal(findByClass(tree, 'inl-bf-row').length, 7, '取消读取后流向明细应 7 卡');
    assert.equal(findByClass(tree, 'inl-bf-row').reduce((n, r) => n + Number(r.props['data-count']), 0), 40);
    const flowNote = squash(textOf(findByClass(tree, 'inl-bf-note')[0]));
    assert.ok(flowNote.includes('组内关系 9 / 9 条'));
    assert.ok(flowNote.includes('当前图例过滤后：跨组边显示 40 / 58 条，组内边显示 9 / 9 条'), flowNote);
    bar = squash(textOf(findByClass(tree, 'inl-bar-right')[0]));
    assert.ok(bar.includes('显示组间流向明细') && bar.includes('总量 29 节点 · 67 条关系 → 已画 7 条组间流向（覆盖跨组边 40 / 58 条，组内边 9 / 9 条）'), bar);
    // 关闭明细回到网络，保留折叠
    findByClass(tree, 'inl-flows-toggle')[0].props.onChange({ target: { checked: false } });
    tree = render();
    assert.equal(byNode(tree, 'cluster:roles') !== undefined, true, '关闭明细应保留折叠状态');
    assert.equal(gridOf(tree).props['data-visible-nodes'], 23);
    assert.equal(gridOf(tree).props['data-visible-edges'], 22, '取消读取且折叠角色时可见关系 22 条');
    assert.equal(collapseBtn(tree, 'roles').props['aria-expanded'], 'false');
    // 悬停节点 + 打开弹窗，然后点复位（roles 折叠中，选用仍可见的佩斯利）
    byNode(tree, 'paisley').props.onMouseEnter();
    tree = render();
    assert.equal(findByClass(tree, 'inl-hop').length > 0, true);
    assert.equal(gridOf(tree).props['data-preview-node'], 'paisley');
    byNode(tree, 'paisley').props.onMouseLeave();
    tree = render();
    findByClass(tree, 'inl-all-loops')[0].props.onClick({ currentTarget: { focus() {} } });
    tree = render();
    assert.equal(findByClass(tree, 'inl-dialog').length, 1);
    findByClass(tree, 'inl-reset')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'B');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'network');
    assert.equal(findByClass(tree, 'inl-bf-row').length, 0, '复位应退出流向明细');
    assert.equal(findByClass(tree, 'inl-dialog').length, 0, '复位应关闭弹窗');
    assert.equal(findByClass(tree, 'inl-bn').length, 29, '复位应清除折叠');
    assert.equal(findByClass(tree, 'inl-b-collapse').every((b) => b.props['aria-expanded'] === 'true'), true);
    assert.equal(gridOf(tree).props['data-visible-nodes'], 29);
    assert.equal(gridOf(tree).props['data-visible-edges'], 67);
    assert.equal(findByClass(tree, 'inl-b-route').length, 9);
    assert.equal(findByClass(tree, 'inl-loop-pair').length, 2, '复位恢复回路标注');
    assert.equal(findByClass(tree, 'inl-show-loops')[0].props.checked, true);
    assert.equal(findByClass(tree, 'inl-lg-item').every((item) => findByAttr(item, 'type', 'checkbox')[0].props.checked === true), true);
    bar = squash(textOf(findByClass(tree, 'inl-bar-right')[0]));
    assert.ok(bar.includes('可见 29 节点 · 67 条关系 · 9 条流向 · 跨组 58 / 58 · 组内 9 / 9'), bar);
    assert.ok(squash(textOf(keyOf(tree))).includes('协作网络总览 · 沿箭头读流向'));
    assertInlClassNames(tree, 'B after reset');
    console.log(`   reset B: ${bar}`);
    ok('B 流向明细过滤 7 卡合计 40 且关闭保留折叠；复位清折叠/过滤/明细/弹窗/提示，恢复 29/67、五类全选与回路标注开');

    // B 默认流向明细 9 卡合计 58
    const toggle = findByClass(tree, 'inl-flows-toggle')[0];
    toggle.props.onChange({ target: { checked: true } });
    tree = render();
    const rows = findByClass(tree, 'inl-bf-row');
    assert.equal(rows.length, 9);
    assert.equal(rows.reduce((n, r) => n + Number(r.props['data-count']), 0), 58);
    assert.equal(rows[0].props['data-from'], 'roles');
    assert.equal(rows[0].props['data-to'], 'product');
    assert.equal(rows[0].props['data-count'], 15);
    assert.ok(squash(textOf(rows[0])).includes('读取 5'));
    assert.ok(squash(textOf(rows[0])).includes('回写/产出 10'));
    assert.equal(findByClass(rows[0], 'inl-bf-seg').length, 2);
    assert.equal(findByClass(rows[0], 'inl-bf-bar')[0].props.role, 'img');
    assert.ok(findByClass(rows[0], 'inl-bf-bar')[0].props['aria-label'].includes('角色与附属 到 回写产物 共 15 条'));
    const bfTitle = squash(textOf(findByClass(tree, 'inl-bf-title')[0]));
    assert.ok(bfTitle.includes('组间流向 · 聚合口径'));
    const bfSub = squash(textOf(findByClass(tree, 'inl-bf-sub')[0]));
    assert.ok(bfSub.includes('五组之间共 9 条流向，覆盖 58 条跨组关系'));
    const bfNote = squash(textOf(findByClass(tree, 'inl-bf-note')[0]));
    assert.ok(bfNote.includes('组内关系 9 / 9 条'));
    assert.ok(bfNote.includes('关闭明细回到五组网络，保留折叠状态。'));
    assertInlClassNames(tree, 'B flows');
    console.log('   flows default: rows=9 sum=58 cross=58 internal=9');
    ok('B 流向明细默认：9 卡合计 58、类型分段与 aria-label、组内 9/9、口径说明');

    // 切回网络并选节点聚焦：B 面包屑、详情、二阶牵动、返回协作网络
    findByClass(tree, 'inl-flows-toggle')[0].props.onChange({ target: { checked: false } });
    tree = render();
    byNode(tree, 'butler').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'focus');
    assert.equal(findByClass(tree, 'inl-detail-dock').length, 1);
    assert.ok(squash(textOf(findByClass(tree, 'inl-detail-dock')[0])).includes('管家小助理（root）'));
    assert.deepEqual(findByClass(tree, 'inl-crumb').map((c) => squash(textOf(c))), ['协作网络', '角色与附属', '管家小助理']);
    assert.ok(squash(textOf(findByClass(tree, 'inl-nb-summary')[0])).includes('一跳邻居 14'));
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    assert.equal(findByClass(tree, 'inl-joint-row').length, 5);
    assert.deepEqual(findByClass(tree, 'inl-crumb').map((c) => squash(textOf(c))), ['协作网络', '角色与附属', '管家小助理', '二阶牵动']);
    findByClass(tree, 'inl-crumb').find((c) => c.props['data-crumb'] === 'B:network').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'network');
    assert.equal(findByClass(tree, 'inl-detail-dock').length, 0);
    assert.equal(findByClass(tree, 'inl-b-panel').length, 5);
    ok('B 聚焦：节点进关系板与详情、面包屑、二阶牵动 2 组 5 条、返回协作网络');
  } finally {
    ctx.client.dispose();
  }
}

/* ===================== 五、回路标注开关、回路弹窗与 A/B 页签互切、ABI 清理 ===================== */
{
  const ctx = await mountB();
  const { render } = ctx;
  try {
    let tree = ctx.tree;
    // 关闭回路标注：组间回路牌与互指标记隐藏
    assert.equal(findByClass(tree, 'inl-loop-pair').length, 2);
    findByClass(tree, 'inl-show-loops')[0].props.onChange({ target: { checked: false } });
    tree = render();
    assert.equal(findByClass(tree, 'inl-loop-pair').length, 0);
    byNode(tree, 'butler').props.onMouseEnter();
    tree = render();
    assert.equal(findByClass(keyOf(tree), 'inl-loop-tag').length, 0);
    assert.equal(findByClass(tree, 'inl-bn').filter((b) => findByClass(b, 'inl-loop-icon').length > 0).length, 0);
    byNode(tree, 'butler').props.onMouseLeave();
    tree = render();
    findByClass(tree, 'inl-show-loops')[0].props.onChange({ target: { checked: true } });
    tree = render();
    assert.equal(findByClass(tree, 'inl-loop-pair').length, 2);
    // 数量牌聚焦显示构成，离开恢复提示
    const tag = findByClass(tree, 'inl-flow-tag')[0];
    tag.props.onFocus();
    tree = render();
    assert.ok(squash(textOf(keyOf(tree))).includes('角色与附属 → 回写产物 · 15 条（读取 5、回写/产出 10）'));
    findByClass(tree, 'inl-flow-tag')[0].props.onBlur();
    tree = render();
    assert.ok(squash(textOf(keyOf(tree))).includes('协作网络总览 · 沿箭头读流向'));
    // 回路 12 弹窗在 B 下仍可用
    findByClass(tree, 'inl-all-loops')[0].props.onClick({ currentTarget: { focus() {} } });
    tree = render();
    assert.equal(findByClass(tree, 'inl-loop-line').length, 12);
    findByClass(tree, 'inl-close-loops')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-dialog').length, 0);
    // 切到 A 再切回 B
    findByClass(tree, 'inl-view-btn').find((b) => b.props['data-variant'] === 'A').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'A');
    assert.equal(findByClass(tree, 'inl-band').length, 6);
    findByClass(tree, 'inl-view-btn').find((b) => b.props['data-variant'] === 'B').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-b-panel').length, 5);
    assert.equal(findByClass(tree, 'inl-b-route').length, 9);
    ok('B 回路标注开关、流向数量牌悬停构成、回路弹窗与 A/B 页签互切正常');
  } finally {
    ctx.client.dispose();
  }
}

console.error = nativeConsoleError;
assert.deepEqual(consoleErrors, [], '测试桩运行期间不应出现 console.error');
console.log(`test_b_view: ${passed} checks passed (B3b B view)`);

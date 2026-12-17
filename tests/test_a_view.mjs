// B3a A 视图状态与交互断言：纯函数/状态转移（__test）＋挂载页面后的 A 全景/层内/关系板/详情/二阶牵动/过滤/回路弹窗/复位。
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

let passed = 0;
function ok(name) {
  passed += 1;
  console.log(`ok ${String(passed).padStart(2, '0')} - ${name}`);
}

function makePayload(overrides = {}) {
  return {
    pluginVersion: '0.1.2', schemaVersion: '1', snapshotDate: '2026-12-16', source: SOURCE,
    skeleton, live: liveGood, degraded: [], error: null,
    ...overrides,
  };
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

async function mountReady(payload) {
  const requests = [];
  const client = loadClient({
    fetch: async (url) => {
      requests.push(url);
      return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(payload)) };
    },
  });
  const main = slotEntry(client.components, 'main', 'inland-empire');
  const view = client.mount(main.component);
  client.expand(view.render());
  await settle();
  const render = () => client.expand(view.render());
  let tree = render();
  return { client, view, requests, render, tree: () => tree, setTree: (next) => { tree = next; } };
}

function openNodeFromOverview(ctx, layerId, nodeId) {
  const T = ctx.modTest;
  // 用复位按钮回到 A 全景（如果处于层内/聚焦）
  let tree = ctx.tree();
  const reset = findByClass(tree, 'inl-reset')[0];
  if (reset) { reset.props.onClick(); tree = ctx.render(); }
  const band = findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === layerId);
  assert.ok(band, '层带缺失：' + layerId);
  band.props.onClick();
  tree = ctx.render();
  const lnode = findByClass(tree, 'inl-lnode').find((b) => b.props['data-node'] === nodeId);
  assert.ok(lnode, '层内节点缺失：' + nodeId);
  lnode.props.onClick();
  tree = ctx.render();
  ctx.setTree(tree);
  return tree;
}

/* ===================== 一、纯函数与状态转移（__test） ===================== */
{
  const client = loadClient();
  try {
    const T = client.mod.__test;
    assert.ok(T, 'client.js 应返回 __test');

    const c = T.counts(skeleton);
    assert.deepEqual(norm(c), compute.counts(skeleton));
    assert.equal(c.nodes, 29);
    assert.equal(c.edges, 67);
    assert.deepEqual(norm(c.edgeTypes), { delegate: 9, read: 18, write: 11, constrain: 28, paisley: 1 });
    assert.deepEqual(norm(Object.values(c.layerNodes)), [4, 4, 7, 5, 3, 6]);
    assert.deepEqual(norm(Object.values(c.groupNodes)), [8, 5, 7, 3, 6]);
    assert.equal(c.cNodes, 8);
    assert.equal(c.cEdges, 11);

    const cyc = T.cycles(skeleton);
    assert.equal(cyc.count, 12);
    assert.deepEqual(norm(cyc.byLength), { 2: 9, 3: 1, 4: 2 });
    assert.deepEqual(norm(cyc.list), compute.cycles(skeleton).list);
    assert.equal(T.roleCycles(skeleton).length, 1);

    const scc = T.scc(skeleton);
    assert.equal(scc.nodeCount, 9);
    assert.equal(scc.edgeCount, 19);
    assert.deepEqual(norm(scc), compute.scc(skeleton));

    // A 默认状态
    const st0 = T.initialState('A');
    assert.equal(st0.variant, 'A');
    assert.equal(st0.mode, 'overview');
    assert.deepEqual(norm(st0.filters), { delegate: true, read: true, write: true, constrain: true, paisley: true });
    assert.equal(st0.showLoops, true);
    assert.equal(st0.loopDialogOpen, false);
    assert.equal(T.filteredEdgeCount(skeleton, st0), 67);
    const vg0 = T.visibleGraph(skeleton, st0);
    assert.equal(vg0.nodes.length, 29);
    assert.equal(vg0.edges.length, 67);
    assert.deepEqual(norm(T.flowData(skeleton, st0)), compute.flowData(skeleton, compute.initialState('A')));

    // B 折叠治理 / 折叠角色（供复位首屏与 B3b 共用）
    const stB = T.initialState('B');
    assert.equal(stB.mode, 'network');
    const gov = T.toggleCollapse(stB, 'govern');
    assert.equal(stB.collapsed.govern, undefined, 'toggleCollapse 不改传入状态');
    const vgGov = T.visibleGraph(skeleton, gov);
    assert.equal(vgGov.nodes.length, 22);
    assert.equal(vgGov.edges.length, 55);
    assert.equal(T.clusterNeighborCount(skeleton, gov, 'govern'), 5);
    const rolesC = T.toggleCollapse(stB, 'roles');
    const vgRoles = T.visibleGraph(skeleton, rolesC);
    assert.equal(vgRoles.nodes.length, 23);
    assert.equal(vgRoles.edges.length, 36);
    assert.equal(T.clusterNeighborCount(skeleton, rolesC, 'roles'), 19);
    const govBack = T.toggleCollapse(gov, 'govern');
    assert.equal(T.visibleGraph(skeleton, govBack).nodes.length, 29);
    assert.equal(T.visibleGraph(skeleton, govBack).edges.length, 67);

    // 过滤 constrain=false
    const stF = T.toggleFilter(st0, 'constrain', false);
    assert.equal(st0.filters.constrain, true, 'toggleFilter 不改传入状态');
    assert.equal(T.filteredEdgeCount(skeleton, stF), 39);
    const vgF = T.visibleGraph(skeleton, stF);
    assert.equal(vgF.nodes.length, 29);
    assert.equal(vgF.edges.length, 39);
    const butlerF = T.linkage(skeleton, 'butler', stF);
    assert.equal(butlerF.groups.length, 2);
    assert.equal(butlerF.total, 5);
    assert.equal(butlerF.count, 0);
    assert.equal(butlerF.singles.length, 0);
    assert.equal(butlerF.label, '联动 2 组 · 共 5 条');
    const reviewerF = T.linkage(skeleton, 'reviewer', stF);
    assert.equal(reviewerF.groups.length, 6);
    assert.equal(reviewerF.total, 17);
    assert.equal(reviewerF.count, 7);
    assert.equal(reviewerF.singles.length, 2);
    assert.deepEqual(norm(T.flowData(skeleton, stF)), compute.flowData(skeleton, compute.initialState('A').filters ? compute.toggleFilter(compute.initialState('A'), 'constrain', false) : stF));
    assert.deepEqual(norm(T.linkage(skeleton, 'butler', stF)), compute.linkage(skeleton, 'butler', compute.toggleFilter(compute.initialState('A'), 'constrain', false)));

    // 复位
    const dirty = {
      ...gov, collapsed: { govern: true, roles: true }, filters: { ...gov.filters, constrain: false, read: false },
      showLoops: false, mode: 'sub', node: 'butler', layer: 'roles', expanded: true, roadmap: true, addition: 'skill',
      hook: 2, preRoad: { variant: 'B', mode: 'focus' }, allEdges: true, hoverNode: 'reviewer',
      loopDialogOpen: true, loopDialogRoot: 'butler', revealInner: true,
    };
    assert.equal(T.filteredEdgeCount(skeleton, dirty), 21);
    const reset = T.resetState(dirty);
    assert.deepEqual(norm(reset), {
      variant: 'B', mode: 'network', layer: null, node: null, expanded: false,
      filters: { delegate: true, read: true, write: true, constrain: true, paisley: true },
      showLoops: true, roadmap: false, addition: 'line', hook: null, preRoad: null,
      allEdges: false, collapsed: {}, hoverNode: null, loopDialogOpen: false, loopDialogRoot: null, revealInner: false,
    });
    assert.equal(dirty.showLoops, false, 'resetState 不改传入状态');
    assert.equal(T.filteredEdgeCount(skeleton, reset), 67);
    assert.equal(T.resetState({ ...T.initialState('A'), mode: 'sub', node: 'butler', layer: 'roles', showLoops: false }).mode, 'overview');
    assert.equal(T.resetState({ ...T.initialState('C'), mode: 'zoom', node: 'butler', expanded: true, showLoops: false }).mode, 'network');
    assert.equal(T.resetState({ ...T.initialState('B'), showLoops: false }).showLoops, true);
    assert.equal(T.switchVariant(st0, 'B').mode, 'network');
    assert.equal(T.switchVariant(st0, 'C').mode, 'network');

    // productText：展示替换后无「原型」「做法」残留，原始数据不改写
    const hits = [];
    (function walk(value, path) {
      if (typeof value === 'string') {
        const out = T.productText(value);
        if (out.includes('原型') || out.includes('做法')) hits.push([path, out]);
      } else if (Array.isArray(value)) value.forEach((v, i) => walk(v, path + '[' + i + ']'));
      else if (value && typeof value === 'object') for (const k of Object.keys(value)) walk(value[k], path + '.' + k);
    })(skeleton, '');
    assert.deepEqual(hits, [], 'productText 后仍残留旧措辞');
    assert.equal(T.productText(skeleton.nodes.paisley.snap[8].note).startsWith('当前快照未读取 _工作台\\脚本\\paisley\\policy.py'), true);
    assert.ok(T.productText(skeleton.nodes.report.one).includes('本面板只表结构'));
    assert.ok(T.productText(skeleton.nodes.report.snap[3].v).includes('当前版本不读取任何研究内容'));
    assert.ok(T.productText(skeleton.nodes.cards.impact[3].t).includes('当前版本未扫插件源'));
    assert.ok(T.productText(skeleton.nodes.executor.snap[7].v).includes('继承父会话'));
    ok('__test 纯函数与状态：与 lib/compute 基线一致，折叠/过滤/复位/productText 全过');
  } finally {
    client.dispose();
  }
}

/* ===================== 二、A 全景 → 层内 → 聚焦关系板 → 二阶牵动 ===================== */
{
  const payload = makePayload();
  const requests = [];
  const client = loadClient({ fetch: async (url) => { requests.push(url); return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(payload)) }; } });
  try {
    const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
    client.expand(view.render());
    await settle();
    const render = () => client.expand(view.render());
    let tree = render();
    assert.deepEqual(requests, ['/inland-empire/topology.json']);
    assert.equal(findByClass(tree, 'inl-band').length, 6);
    assert.equal(findByClass(tree, 'inl-ov-chip').length, 29);
    assert.equal(findByClass(tree, 'inl-loop-tag').length, 4, 'A 全景默认显示 4 处回路标注');
    assertInlClassNames(tree, 'A overview');

    // 键盘 Enter 进入角色层
    let rolesBand = findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === 'roles');
    let prevented = false;
    rolesBand.props.onKeyDown({ key: 'Enter', preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'layer');
    assert.equal(findByClass(tree, 'inl-lnode').length, 7, '角色层应为 7 节点');
    assert.ok(textOf(findByClass(tree, 'inl-lv-title')[0]).includes('角色与附属'));
    assert.ok(textOf(findByClass(tree, 'inl-lv-meta')[0]).includes('本层'));
    assert.ok(textOf(tree).includes('点任一节点'));
    assertInlClassNames(tree, 'A layer');

    // 角色层选管家 → 聚焦关系板
    findByClass(tree, 'inl-lnode').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'focus');
    let summary = textOf(findByClass(tree, 'inl-nb-summary')[0]);
    assert.ok(summary.includes('中心：') && summary.includes('管家小助理'));
    assert.ok(summary.includes('一跳邻居') && summary.includes('14'));
    assert.ok(summary.includes('相关关系') && summary.includes('22'));
    assert.ok(summary.includes('完整邻域') && summary.includes('15') && summary.includes('27'));
    assert.equal(findByClass(tree, 'inl-rel-item').length, 22, '管家聚焦应有 22 条相关关系');
    assert.equal(findByClass(tree, 'inl-rel-dir').length, 22);
    // 互指邻居 5 个：双向各有 1 条边，共 10 行关系带 ↺（v7 P3-1「管家 10 个互指标记」）
    assert.equal(findByClass(tree, 'inl-rel-dir').filter((d) => findByClass(d, 'inl-loop-icon').length > 0).length, 10);
    // 面包屑：全图层 / 角色与附属 / 管家小助理
    const crumbTexts = findByClass(tree, 'inl-crumb').map((c) => textOf(c).trim());
    assert.deepEqual(crumbTexts, ['全图层', '角色与附属', '管家小助理']);
    // 三段详情
    const dock = findByClass(tree, 'inl-detail-dock')[0];
    assert.ok(dock);
    const dockText = textOf(dock);
    for (const expected of ['节点详情', '管家小助理（root）', 'ID · butler', '项目骨架', '骨架快照 · 29 节点 · 67 边', '现行源快照', '快照日期 2026-12-16', '改动牵连清单', '静态登记 · 非实时读取']) {
      assert.ok(dockText.includes(expected), '详情缺 ' + expected);
    }
    assert.ok(findByClass(dock, 'inl-dt-sec').length === 3, '详情应有三段');
    assert.equal(findByClass(dock, 'inl-btn-expand').length, 1);
    assert.ok(textOf(findByClass(dock, 'inl-btn-expand')[0]).includes('查看二阶牵动'));
    assert.equal(findByClass(dock, 'inl-btn-expand')[0].props['aria-expanded'], 'false');
    assert.ok(dockText.includes('运行时读取现行源 · 实时字段'), '管家详情应出现实时字段块');
    assert.ok(textOf(tree).includes('本层其余节点（点按切换）'), '聚焦关系板应列本层其余节点');
    assertInlClassNames(tree, 'A focus');

    // 展开二阶牵动
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'sub');
    const expandBtn = findByClass(tree, 'inl-btn-expand')[0];
    assert.ok(textOf(expandBtn).includes('收起二阶牵动'));
    assert.equal(expandBtn.props['aria-expanded'], 'true');
    const inner = findByClass(tree, 'inl-nb-inner')[0];
    assert.ok(inner, '展开后应出现二阶牵动区');
    const innerText = textOf(inner);
    assert.ok(innerText.includes('二阶牵动 · 联动核对'));
    assert.ok(innerText.includes('联动 2 组 · 共 5 条 · 当前过滤后显示 5 条'));
    assert.ok(innerText.includes('改「管家小助理」时'));
    const joints = findByClass(tree, 'inl-joint');
    assert.equal(joints.length, 2, '管家联动应为 2 组');
    assert.equal(findByClass(tree, 'inl-joint-row').length, 5, '管家联动组内关系应为 5 条');
    assert.equal(findByClass(tree, 'inl-joint-rest').length, 0, '管家无单条邻居关系');
    const jointHeads = findByClass(tree, 'inl-joint').map((j) => textOf(findByClass(j, 'h5')[0] || findAll(j, (n) => n.type === 'h5')[0]));
    assert.ok(jointHeads[0].includes('佩斯利公园外部路线') && jointHeads[0].includes('3 个邻居共同指向 · 3 条关系'));
    assert.ok(jointHeads[1].includes('执行小助理') && jointHeads[1].includes('2 个邻居共同指向 · 2 条关系'));
    const flag = textOf(findByClass(tree, 'inl-nb-expanded-flag')[0]);
    assert.ok(flag.includes('联动 2 组 · 共 5 条 · 当前显示 5 条'));
    const subCrumb = findByClass(tree, 'inl-crumb').map((c) => textOf(c).trim());
    assert.deepEqual(subCrumb, ['全图层', '角色与附属', '管家小助理', '二阶牵动']);
    assert.ok(textOf(tree).includes('相关关系') && textOf(tree).includes('22') && textOf(tree).includes('5'));
    assertInlClassNames(tree, 'A sub');
    ok('A 全景 6 层 29 小牌与 4 处回路标注；Enter 进角色层 7 节点；聚焦管家 22/14/15/27，三段详情');
  } finally {
    client.dispose();
  }
}

/* ===================== 三、二阶牵动细节：审核员 6 组 17 条＋2 单条默认收起 ===================== */
{
  const payload = makePayload();
  const client = loadClient({ fetch: async () => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(payload)) }) });
  try {
    const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
    client.expand(view.render());
    await settle();
    const render = () => client.expand(view.render());
    let tree = render();
    findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === 'roles').props.onClick();
    tree = render();
    findByClass(tree, 'inl-lnode').find((b) => b.props['data-node'] === 'reviewer').props.onClick();
    tree = render();
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    const jointsR = findByClass(tree, 'inl-joint');
    assert.equal(jointsR.length, 6, '审核员联动应为 6 组');
    assert.equal(jointsR.reduce((n, j) => n + findByClass(j, 'inl-joint-row').length, 0), 17, '审核员联动组内关系应为 17 条');
    const rest = findByClass(tree, 'inl-joint-rest')[0];
    assert.ok(rest, '审核员应有其余单条邻居关系折叠区');
    assert.equal(rest.type, 'details');
    assert.equal(rest.props.open, undefined, '其余单条默认收起');
    assert.equal(findByClass(rest, 'inl-joint-row').length, 2, '审核员单条邻居关系 2 条');
    assert.ok(textOf(findAll(rest, (n) => n.type === 'summary')[0]).includes('其余 2 条单条邻居关系'));
    const innerText = textOf(findByClass(tree, 'inl-nb-inner')[0]);
    assert.ok(innerText.includes('联动 6 组 · 共 17 条 · 当前过滤后显示 17 条'));
    ok('审核员二阶牵动：6 组 17 条、其余 2 条单条默认收起');
  } finally {
    client.dispose();
  }
}

/* ===================== 四、过滤 constrain=false、回路开关、弹窗与复位 ===================== */
{
  const payload = makePayload();
  const client = loadClient({ fetch: async () => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(payload)) }) });
  try {
    const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
    client.expand(view.render());
    await settle();
    const render = () => client.expand(view.render());
    let tree = render();
    // 进管家并展开
    findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === 'roles').props.onClick();
    tree = render();
    findByClass(tree, 'inl-lnode').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    // 取消「约束与中间节点」
    const constrainItem = findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === 'constrain');
    const constrainInput = findByAttr(constrainItem, 'type', 'checkbox')[0];
    constrainInput.props.onChange({ target: { checked: false } });
    tree = render();
    const legendAfter = findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === 'constrain');
    assert.ok(legendAfter.props.className.includes('inl-off'));
    assert.equal(findByAttr(legendAfter, 'type', 'checkbox')[0].props.checked, false);
    const innerText = textOf(findByClass(tree, 'inl-nb-inner')[0]);
    assert.ok(innerText.includes('联动 2 组 · 共 5 条 · 当前过滤后显示 0 条'), '过滤后 pill 应显示 2 组 5 条 0 条');
    assert.ok(innerText.includes('当前图例过滤下没有可显示的联动关系（共 5 条已隐藏）'));
    assert.equal(findByClass(tree, 'inl-joint').length, 2, '过滤不改变分组');
    assert.equal(findByClass(tree, 'inl-joint-row').length, 0, '可见组内关系为 0');
    for (const head of findByClass(tree, 'inl-joint')) {
      assert.ok(textOf(findAll(head, (n) => n.type === 'h5')[0]).includes('当前显示 0 条'));
    }
    assert.ok(textOf(findByClass(tree, 'inl-nb-expanded-flag')[0]).includes('联动 2 组 · 共 5 条 · 当前显示 0 条'));
    assert.equal(textOf(tree).includes('新增'), false, '过滤空态不得出现「新增」口径');
    assertInlClassNames(tree, 'filtered sub');

    // 切回全图层看总过滤条数 39
    findByClass(tree, 'inl-crumb').find((c) => c.props['data-crumb'] === 'A:overview').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'overview');
    assert.equal(findByClass(tree, 'inl-band').length, 6);
    let bar = textOf(findByClass(tree, 'inl-bar-stat')[0]);
    assert.ok(bar.includes('过滤后') && bar.includes('39'), '总览过滤后应显示 39 条，实际：' + bar);
    // 关系板回路标注开关关闭
    assert.equal(findByClass(tree, 'inl-loop-tag').length, 4);
    const loopsCheckbox = findByClass(tree, 'inl-show-loops')[0];
    loopsCheckbox.props.onChange({ target: { checked: false } });
    tree = render();
    assert.equal(findByClass(tree, 'inl-loop-tag').length, 0, '关闭显示回路标注后层带标注应隐藏');
    // 重新打开标注与过滤，准备弹窗与复位测试
    findByClass(tree, 'inl-show-loops')[0].props.onChange({ target: { checked: true } });
    tree = render();
    assert.equal(findByClass(tree, 'inl-loop-tag').length, 4);
    findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === 'constrain').children[0].children[0].props.onChange({ target: { checked: true } });
    tree = render();
    assert.equal(textOf(findByClass(tree, 'inl-bar-stat')[0]).includes('过滤后'), false, '恢复勾选后应回到 67 条');
    ok('过滤 constrain=false：39 条、管家仍 2 组 5 条可见 0 条、不出现新增口径；回路开关隐藏/恢复标注');
  } finally {
    client.dispose();
  }
}

/* ===================== 五、回路清单弹窗、Esc/遮罩/关闭返回焦点、根节点所在回路 ===================== */
{
  const payload = makePayload();
  const client = loadClient({ fetch: async () => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(payload)) }) });
  try {
    const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
    client.expand(view.render());
    await settle();
    const render = () => client.expand(view.render());
    let tree = render();
    const allowedTypes = { 委: '委托/调用', 读: '读取', 写: '回写/产出', 约: '约束与中间节点', 佩: '佩斯利受控路线' };
    // 打开全图回路
    let trigger = { focused: 0, focus() { this.focused += 1; } };
    findByClass(tree, 'inl-all-loops')[0].props.onClick({ currentTarget: trigger });
    tree = render();
    let backdrop = findByClass(tree, 'inl-dialog-backdrop')[0];
    assert.ok(backdrop);
    let dialog = findByClass(tree, 'inl-dialog')[0];
    assert.equal(dialog.props.role, 'dialog');
    assert.equal(dialog.props['aria-modal'], 'true');
    assert.equal(dialog.props['aria-labelledby'], 'inl-loop-title');
    assert.ok(textOf(dialog).includes('全图回路 12 个'));
    assert.deepEqual(findByClass(tree, 'inl-loop-group-title').map((h) => textOf(h)), ['2 节点 · 9 个', '3 节点 · 1 个', '4 节点 · 2 个']);
    const lines = findByClass(tree, 'inl-loop-line');
    assert.equal(lines.length, 12, '全图回路清单应有 12 行');
    const lengths = lines.map((line) => Number(line.props['data-cycle-length']));
    assert.deepEqual(lengths, [2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 4, 4]);
    for (const line of lines) {
      const len = Number(line.props['data-cycle-length']);
      const steps = findAll(line, (n) => n.props && n.props.role === 'img');
      assert.equal(steps.length, len, '每条回路方向步骤数应等于长度');
      for (const step of steps) {
        const aria = step.props['aria-label'];
        assert.ok(Object.values(allowedTypes).includes(aria), '步骤 aria-label 应为关系类别全称：' + aria);
        const abbr = Object.keys(allowedTypes).find((k) => allowedTypes[k] === aria);
        assert.equal(textOf(step), abbr + '→');
      }
    }
    // Esc 关闭并归还焦点
    client.document.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault() {}, stopPropagation() {} });
    tree = render();
    assert.equal(findByClass(tree, 'inl-dialog').length, 0, 'Esc 应关闭弹窗');
    assert.ok(trigger.focused >= 1, 'Esc 关闭后焦点应归还触发按钮');
    assertInlClassNames(tree, 'after dialog');
    // 关闭按钮
    trigger = { focused: 0, focus() { this.focused += 1; } };
    findByClass(tree, 'inl-all-loops')[0].props.onClick({ currentTarget: trigger });
    tree = render();
    findByClass(tree, 'inl-close-loops')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-dialog').length, 0, '关闭按钮应关闭弹窗');
    assert.equal(trigger.focused, 1);
    // 遮罩点击
    trigger = { focused: 0, focus() { this.focused += 1; } };
    findByClass(tree, 'inl-all-loops')[0].props.onClick({ currentTarget: trigger });
    tree = render();
    backdrop = findByClass(tree, 'inl-dialog-backdrop')[0];
    backdrop.props.onClick({ target: backdrop, currentTarget: backdrop });
    tree = render();
    assert.equal(findByClass(tree, 'inl-dialog').length, 0, '遮罩点击应关闭弹窗');
    assert.equal(trigger.focused, 1);
    // 根节点所在回路：管家 7 个
    findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === 'roles').props.onClick();
    tree = render();
    findByClass(tree, 'inl-lnode').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    const boardLoops = findByClass(tree, 'inl-board-loops')[0];
    assert.ok(boardLoops, '根卡片应有「所在回路」按钮');
    assert.ok(textOf(boardLoops).includes('所在回路 7 个'));
    assert.ok(textOf(findByClass(tree, 'inl-loop-parts')[0]).includes('双向 5'));
    trigger = { focused: 0, focus() { this.focused += 1; } };
    boardLoops.props.onClick({ currentTarget: trigger });
    tree = render();
    assert.ok(textOf(findByClass(tree, 'inl-dialog')[0]).includes('管家小助理 · 所在回路 7 个'));
    const rootLines = findByClass(tree, 'inl-loop-line');
    assert.equal(rootLines.length, 7);
    for (const line of rootLines) assert.ok(textOf(line).includes('管家小助理'));
    findByClass(tree, 'inl-close-loops')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-dialog').length, 0);
    assert.equal(trigger.focused, 1);
    ok('回路弹窗：12 行按长度分组、方向缩写与 aria-label、Esc/关闭/遮罩返回焦点、根节点 7 行');
  } finally {
    client.dispose();
  }
}

/* ===================== 六、复位、取消选中、面包屑、静态节点详情与无旧措辞 ===================== */
{
  const payload = makePayload({ live: null, degraded: [{ file: '小助理卡.md', reason: 'missing', fields: ['assistants', 'edges'] }], error: '现行源 小助理卡.md 缺失' });
  const client = loadClient({ fetch: async () => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(payload)) }) });
  try {
    const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
    client.expand(view.render());
    await settle();
    const render = () => client.expand(view.render());
    let tree = render();
    // 制造脏状态：选管家、展开、过滤关 constrain/read、关回路标注、打开弹窗
    findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === 'roles').props.onClick();
    tree = render();
    findByClass(tree, 'inl-lnode').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === 'constrain').children[0].children[0].props.onChange({ target: { checked: false } });
    tree = render();
    findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === 'read').children[0].children[0].props.onChange({ target: { checked: false } });
    tree = render();
    findByClass(tree, 'inl-show-loops')[0].props.onChange({ target: { checked: false } });
    tree = render();
    findByClass(tree, 'inl-all-loops')[0].props.onClick({ currentTarget: { focus() {} } });
    tree = render();
    assert.ok(findByClass(tree, 'inl-dialog').length === 1);
    // 点复位视图
    findByClass(tree, 'inl-reset')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'overview');
    assert.equal(findByClass(tree, 'inl-band').length, 6);
    assert.equal(findByClass(tree, 'inl-detail-dock').length, 0);
    assert.equal(findByClass(tree, 'inl-dialog').length, 0, '复位应关闭弹窗');
    assert.equal(findByClass(tree, 'inl-show-loops')[0].props.checked, true, '复位恢复 showLoops=true');
    assert.equal(findByClass(tree, 'inl-loop-tag').length, 4, '复位恢复回路标注');
    const inputs = findByClass(tree, 'inl-lg-item').map((item) => findByAttr(item, 'type', 'checkbox')[0]);
    assert.equal(inputs.every((input) => input.props.checked === true), true, '复位恢复五类过滤全开');
    assert.equal(findByClass(tree, 'inl-bar-stat')[0].children.some((c) => typeof c === 'string' && c.includes('过滤后')), false);
    assert.ok(textOf(findByClass(tree, 'inl-bar-stat')[0]).includes('29') && textOf(findByClass(tree, 'inl-bar-stat')[0]).includes('67'));
    assertInlClassNames(tree, 'after reset');

    // 取消选中：回到层内
    findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === 'product').props.onClick();
    tree = render();
    findByClass(tree, 'inl-lnode').find((b) => b.props['data-node'] === 'report').props.onClick();
    tree = render();
    let dockText = textOf(findByClass(tree, 'inl-detail-dock')[0]);
    for (const expected of ['项目骨架', '现行源快照', '改动牵连清单', '静态快照 · 待核', '本面板只表结构', '当前版本不读取任何研究内容']) {
      assert.ok(dockText.includes(expected), 'report 详情缺 ' + expected);
    }
    assert.equal(dockText.includes('原型'), false, '详情展示不应出现「原型」');
    assert.equal(textOf(tree).includes('做法'), false);
    findByClass(tree, 'inl-btn-cancel')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'layer');
    assert.equal(findByClass(tree, 'inl-detail-dock').length, 0);
    assert.equal(findByClass(tree, 'inl-lnode').length, 6, '回写产物层 6 节点');
    // 面包屑回全图层
    findByClass(tree, 'inl-crumb').find((c) => c.props['data-crumb'] === 'A:overview').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-band').length, 6);
    ok('复位恢复过滤/展开/弹窗/回路标注并回全景；取消选中回层内；静态节点详情无旧措辞');
  } finally {
    client.dispose();
  }
}

/* ===================== 七、邻接切换与改选（关系板 chip / 本层其余节点 chip） ===================== */
{
  const payload = makePayload();
  const client = loadClient({ fetch: async () => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(payload)) }) });
  try {
    const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
    client.expand(view.render());
    await settle();
    const render = () => client.expand(view.render());
    let tree = render();
    findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === 'roles').props.onClick();
    tree = render();
    findByClass(tree, 'inl-lnode').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    // 点邻居 chip 切到用户
    findByClass(tree, 'inl-nb-chip').find((b) => b.props['data-nb-node'] === 'user').props.onClick();
    tree = render();
    assert.ok(textOf(findByClass(tree, 'inl-detail-dock')[0]).includes('用户（拍板与授权方）'));
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'focus');
    // 点本层其余节点 chip（writer）切换
    const faded = findByClass(tree, 'inl-fchip');
    assert.ok(faded.length >= 1, '关系板应列出本层其余节点');
    faded[0].props.onClick();
    tree = render();
    assert.ok(textOf(findByClass(tree, 'inl-detail-dock')[0]).includes('ID · '));
    // 清空：取消选中 -> 层内
    findByClass(tree, 'inl-btn-cancel')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-lnode').length, 7);
    ok('关系板邻居 chip 与本层其余节点 chip 可切换选中，取消选中回层内');
  } finally {
    client.dispose();
  }
}

console.log(`test_a_view: ${passed} checks passed (B3a A view)`);

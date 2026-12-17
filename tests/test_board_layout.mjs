// B5 视觉修复回归：关系板列分配（同 v7 distributeBoardCols）——纯函数 boardStackPlan＋A/B/C 关系板的 .inl-nb-stack 结构。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { loadClient, slotEntry, findByClass, findAll, textOf, settle } = require('./harness.cjs');

const ROOT_URL = new URL('..', import.meta.url);
const skeleton = JSON.parse(readFileSync(fileURLToPath(new URL('data/skeleton.json', ROOT_URL)), 'utf8'));
const SOURCE = 'C:\\Agent\\UR\\_工作台\\说明\\小助理卡.md';
const consoleErrors = [];
const nativeConsoleError = console.error;
console.error = (...args) => { consoleErrors.push(args.map((a) => String(a)).join(' ')); };

let passed = 0;
function ok(name) {
  passed += 1;
  console.log(`ok ${String(passed).padStart(2, '0')} - ${name}`);
}

const flat = (nodes) => {
  const out = [];
  const walk = (value) => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === 'object') out.push(value);
  };
  walk(nodes);
  return out;
};
const hasClass = (node, name) => typeof (node.props && node.props.className) === 'string'
  && node.props.className.split(/\s+/).includes(name);
const squash = (value) => value.replace(/\s+/g, ' ').trim();
const norm = (value) => JSON.parse(JSON.stringify(value));

function makePayload() {
  return { pluginVersion: '0.1.6', schemaVersion: '1', snapshotDate: '2026-12-16', source: SOURCE, skeleton, live: { assistants: [], edges: [] }, degraded: [], error: null };
}

async function mountReady() {
  const client = loadClient({
    fetch: async () => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(makePayload())) }),
  });
  const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
  client.expand(view.render());
  await settle();
  const render = () => client.expand(view.render());
  return { client, render };
}

const tab = (tree, variant) => findByClass(tree, 'inl-view-btn').find((b) => b.props['data-variant'] === variant);

function boardStats(tree) {
  const grid = findByClass(tree, 'inl-nb-grid')[0];
  const cats = findByClass(tree, 'inl-nb-cats')[0];
  const stacks = findByClass(tree, 'inl-nb-stack');
  const cols = findByClass(tree, 'inl-nb-col');
  const roots = findByClass(tree, 'inl-nb-root');
  return {
    grid,
    cats,
    stacks,
    cols,
    roots,
    stackCols: stacks.map((stack) => flat(stack.children).filter((child) => hasClass(child, 'inl-nb-col')).map((col) => col.props['data-type'])),
    stackFirst: stacks.map((stack) => flat(stack.children)[0]),
    catChildren: cats ? flat(cats.children) : [],
    gridChildren: grid ? flat(grid.children) : [],
  };
}

function assertStackStructure(stats, label, expectedTypes) {
  assert.ok(stats.grid, label + ' 缺 .inl-nb-grid');
  assert.ok(stats.cats, label + ' 缺 .inl-nb-cats');
  assert.equal(stats.gridChildren.length, 1, label + ' 网格应只有 .inl-nb-cats 一个直接子项');
  assert.equal(hasClass(stats.gridChildren[0], 'inl-nb-cats'), true);
  assert.ok(stats.catChildren.length >= 2 && stats.catChildren.length <= 3, label + ' 栈数应为 2 或 3，实际 ' + stats.catChildren.length);
  assert.equal(stats.stacks.length, stats.catChildren.length);
  for (const child of stats.catChildren) assert.ok(hasClass(child, 'inl-nb-stack'), label + ' .inl-nb-cats 直接子项应全部是 .inl-nb-stack');
  assert.equal(stats.catChildren.filter((child) => hasClass(child, 'inl-nb-col') || hasClass(child, 'inl-nb-root')).length, 0, label + ' 列/中心卡不应再直接放在 .inl-nb-cats');
  // root 在首栈且全树唯一
  assert.equal(stats.roots.length, 1, label + ' 中心卡应只出现一次');
  assert.equal(hasClass(stats.stackFirst[0], 'inl-nb-root'), true, label + ' 中心卡应在第一栈顶部');
  assert.equal(stats.stackFirst[0], stats.roots[0]);
  const rootText = squash(textOf(stats.roots[0]));
  assert.ok(rootText.includes('中心节点'), label + ' 中心卡内容缺失');
  // 列无丢失、无重复，且都在某个栈里
  const flatTypes = stats.stacks.flatMap((stack) => flat(stack.children).filter((child) => hasClass(child, 'inl-nb-col')).map((col) => col.props['data-type']));
  assert.deepEqual([...flatTypes].sort(), [...expectedTypes].sort(), label + ' 列集合应与应有类别一致且不丢列');
  assert.equal(new Set(flatTypes).size, flatTypes.length, label + ' 列不应重复');
  assert.equal(findAll(stats.grid, (n) => hasClass(n, 'inl-nb-col')).length, expectedTypes.length);
  // data-stack 与所在栈一致
  stats.stacks.forEach((stack, si) => {
    for (const col of flat(stack.children).filter((child) => hasClass(child, 'inl-nb-col'))) {
      assert.equal(Number(col.props['data-stack']), si, label + ' 列的 data-stack 应与所在栈一致');
    }
  });
  // 每列内部结构仍完整
  for (const col of stats.cols) {
    assert.equal(findByClass(col, 'inl-nb-col-h').length, 1, label + ' 列缺标题');
    assert.equal(findByClass(col, 'inl-nb-col-b').length, 1, label + ' 列缺表体');
  }
}

/* ===================== 一、纯函数 boardStackPlan ===================== */
{
  const client = loadClient();
  try {
    const T = client.mod.__test;
    assert.equal(typeof T.boardStackPlan, 'function', '__test 应导出 boardStackPlan');
    const colsEqual = [0, 1, 2, 3, 4].map((i) => ({ key: 'c' + i, height: 1 }));
    assert.deepEqual(norm(T.boardStackPlan({ width: 960, rootHeight: 0, cols: [], gap: 10 })), []);
    // 宽窄阈值 606：决定 3 栈还是 2 栈
    const narrow = norm(T.boardStackPlan({ width: 605, rootHeight: 10, cols: colsEqual, gap: 10 }));
    const wide = norm(T.boardStackPlan({ width: 606, rootHeight: 10, cols: colsEqual, gap: 10 }));
    assert.equal(narrow.length, 2, '宽度 605 时最多 2 栈');
    assert.equal(wide.length, 3, '宽度 606 时最多 3 栈');
    // 列数少时栈数 = Math.min(列数 + 1, 上限)
    assert.equal(T.boardStackPlan({ width: 960, rootHeight: 1, cols: [{ key: 'a', height: 1 }], gap: 10 }).length, 2);
    assert.equal(T.boardStackPlan({ width: 960, rootHeight: 1, cols: [{ key: 'a', height: 1 }, { key: 'b', height: 1 }], gap: 10 }).length, 3);
    assert.equal(T.boardStackPlan({ width: 500, rootHeight: 1, cols: [{ key: 'a', height: 1 }, { key: 'b', height: 1 }], gap: 10 }).length, 2);
    // 确定性回退（宽容器、等高列、根卡高 1）：与 BoardStacks 回退输入一致
    assert.deepEqual(norm(T.boardStackPlan({ width: 960, rootHeight: 1, cols: colsEqual, gap: 10 })), [[2], [0, 3], [1, 4]]);
    const again = norm(T.boardStackPlan({ width: 960, rootHeight: 1, cols: colsEqual, gap: 10 }));
    assert.deepEqual(again, [[2], [0, 3], [1, 4]], '相同输入结果确定');
    // 窄容器等高列：2 栈，贪心进当前最矮
    assert.deepEqual(narrow, [[2, 4], [0, 1, 3]]);
    assert.deepEqual(wide, [[4], [0, 2], [1, 3]]);
    // 高列先入当前最矮栈（第一栈初始含根卡高度 + gap）
    const mixed = norm(T.boardStackPlan({ width: 700, rootHeight: 10, cols: [300, 50, 50, 50, 50].map((h, i) => ({ key: 'm' + i, height: h })), gap: 10 }));
    assert.deepEqual(mixed, [[2, 4], [0], [1, 3]]);
    // 各高度不同时：按高度降序稳定排序后贪心
    const varied = norm(T.boardStackPlan({ width: 700, rootHeight: 10, cols: [50, 200, 100, 50, 300].map((h, i) => ({ key: 'v' + i, height: h })), gap: 10 }));
    assert.deepEqual(varied, [[2, 0, 3], [4], [1]]);
    // 守恒：任何输入下每列恰好落在一个栈里
    for (const width of [360, 605, 606, 900, 1440]) {
      for (const rootHeight of [1, 80, 240]) {
        const plan = norm(T.boardStackPlan({ width, rootHeight, cols: [12, 88, 44, 120, 30].map((h, i) => ({ key: 'k' + i, height: h })), gap: 10 }));
        const flatPlan = plan.flat();
        assert.equal(flatPlan.length, 5);
        assert.deepEqual([...flatPlan].sort(), [0, 1, 2, 3, 4]);
        assert.equal(plan.length, Math.min(6, width >= 606 ? 3 : 2));
      }
    }
    ok('boardStackPlan：阈值 606 控 2/3 栈、等高稳定、高列优先入最矮栈、回退确定 [[2],[0,3],[1,4]]、列守恒');
  } finally {
    client.dispose();
  }
}

/* ===================== 二、A 聚焦管家：五列装进 2–3 个栈，root 在首栈 ===================== */
{
  const { client, render } = await mountReady();
  try {
    let tree = render();
    findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === 'roles').props.onClick();
    tree = render();
    findByClass(tree, 'inl-lnode').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'focus');
    assert.equal(findByClass(tree, 'inl-detail-dock').length, 1);
    const stats = boardStats(tree);
    assertStackStructure(stats, 'A 聚焦管家', ['delegate', 'read', 'write', 'constrain', 'paisley']);
    assert.equal(stats.stacks.length, 3, '伪 DOM 回退 3 栈（宽容器口径，五类时 2 或 3）');
    assert.deepEqual(stats.stackCols, [['write'], ['delegate', 'constrain'], ['read', 'paisley']]);
    // 列顺序不丢：每栈内保持原 TYPE_ORDER 相对顺序（等高回退稳定排序 → 原下标递增）
    for (const types of stats.stackCols) {
      const indices = types.map((t) => ['delegate', 'read', 'write', 'constrain', 'paisley'].indexOf(t));
      assert.deepEqual(indices, [...indices].sort((a, b) => a - b), '栈内列顺序应与原类别顺序一致');
    }
    // 列内容未丢：22 条相关关系、五类标题与条数
    const headers = stats.cols.map((col) => squash(textOf(findByClass(col, 'inl-nb-col-h')[0])));
    assert.deepEqual(headers, ['回写/产出 3 条', '委托/调用 2 条', '约束与中间节点 6 条', '读取 10 条', '佩斯利受控路线 1 条']);
    assert.deepEqual(stats.cols.map((col) => findByClass(col, 'inl-rel-item').length), [3, 2, 6, 10, 1]);
    assert.equal(stats.cols.reduce((n, col) => n + findByClass(col, 'inl-rel-item').length, 0), 22);
    // 关系板其它区域仍在
    assert.ok(squash(textOf(findByClass(tree, 'inl-nb-summary')[0])).includes('一跳邻居 14'));
    assert.ok(findByClass(tree, 'inl-nb-faded').length === 1);
    console.log(`   A focus butler stacks=${stats.stacks.length} cols=${JSON.stringify(stats.stackCols)}`);
    ok('A 聚焦管家：.inl-nb-stack 包裹 3 栈，.inl-nb-cats 无直接列/中心卡，root 在首栈，五列 3/2/6/10/1 共 22 条无丢失');

    // 过滤后列变化：只留一类时仍 2 栈且 root 在首栈
    for (const type of ['delegate', 'read', 'write', 'constrain']) {
      findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === type).children[0].children[0].props.onChange({ target: { checked: false } });
      tree = render();
    }
    const single = boardStats(tree);
    assertStackStructure(single, 'A 聚焦管家仅余 paisley', ['paisley']);
    assert.equal(single.stacks.length, 2, '只剩一列时回退 Math.min(1 + 1, 3) = 2 栈');
    assert.ok(squash(textOf(findByClass(tree, 'inl-nb-summary')[0])).includes('图例过滤后显示'));
    // 全部关闭：空态，不再有列/栈，中心卡仍在
    for (const type of ['paisley']) {
      findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === type).children[0].children[0].props.onChange({ target: { checked: false } });
      tree = render();
    }
    assert.equal(findByClass(tree, 'inl-nb-stack').length, 0);
    assert.equal(findByClass(tree, 'inl-nb-empty').length, 1);
    assert.equal(findByClass(tree, 'inl-nb-root').length, 1);
    assert.ok(squash(textOf(findByClass(tree, 'inl-nb-empty')[0])).includes('全部被隐藏了'));
    ok('A 聚焦过滤：仅余一列时为 2 栈、root 仍在首栈；五类全关时回到 .inl-nb-empty 空态且中心卡保留');
  } finally {
    client.dispose();
  }
}

/* ===================== 三、B 聚焦与 C 缩放共用关系板同样带栈 ===================== */
{
  const { client, render } = await mountReady();
  try {
    let tree = render();
    tab(tree, 'B').props.onClick();
    tree = render();
    findByClass(tree, 'inl-bn').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'B');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'focus');
    const bStats = boardStats(tree);
    assertStackStructure(bStats, 'B 聚焦管家', ['delegate', 'read', 'write', 'constrain', 'paisley']);
    assert.ok(bStats.stacks.length === 2 || bStats.stacks.length === 3);
    assert.equal(bStats.cols.reduce((n, col) => n + findByClass(col, 'inl-rel-item').length, 0), 22);
    assert.equal(findByClass(tree, 'inl-detail-dock').length, 1);
    console.log(`   B focus butler stacks=${bStats.stacks.length} cols=${JSON.stringify(bStats.stackCols)}`);

    tab(tree, 'C').props.onClick();
    tree = render();
    findByClass(tree, 'inl-cn').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'C');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'zoom');
    const cStats = boardStats(tree);
    assertStackStructure(cStats, 'C 缩放管家', ['delegate', 'read', 'write', 'constrain', 'paisley']);
    assert.ok(cStats.stacks.length === 2 || cStats.stacks.length === 3);
    assert.equal(cStats.cols.reduce((n, col) => n + findByClass(col, 'inl-rel-item').length, 0), 22);
    assert.equal(findByClass(tree, 'inl-detail-dock').length, 1);
    // 二阶牵动展开后关系板栈结构保持不变
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    const cStats2 = boardStats(tree);
    assertStackStructure(cStats2, 'C 缩放管家展开二阶牵动', ['delegate', 'read', 'write', 'constrain', 'paisley']);
    console.log(`   C zoom butler stacks=${cStats.stacks.length} cols=${JSON.stringify(cStats.stackCols)}`);
    ok('B 聚焦与 C 缩放共用关系板：同样 3 栈包裹、root 在首栈、五列 22 条无丢失；展开二阶牵动后栈结构不变');
  } finally {
    client.dispose();
  }
}

/* ===================== 四、六类节点读数：各节点列数不同时栈数在 2–3 且列集合完整 ===================== */
{
  const { client, render } = await mountReady();
  try {
    let tree = render();
    const ids = Object.keys(skeleton.nodes);
    const expectedTypes = (id) => {
      const set = new Set();
      skeleton.edges.forEach((e) => { if (e.s === id || e.t === id) set.add(e.type); });
      return Array.from(set);
    };
    // 随机不了：按 NODES 顺序抽四个有关系的节点，在 B 网络逐个点开验收
    const samples = ['user', 'reviewer', 'writer', 'paisley'];
    for (const id of samples) {
      findByClass(tree, 'inl-view-btn').find((b) => b.props['data-variant'] === 'B').props.onClick();
      tree = render();
      findByClass(tree, 'inl-bn').find((b) => b.props['data-node'] === id).props.onClick();
      tree = render();
      const stats = boardStats(tree);
      assertStackStructure(stats, 'B 聚焦 ' + id, expectedTypes(id));
      assert.ok(stats.stacks.length === 2 || stats.stacks.length === 3, id + ' 栈数应为 2 或 3');
      const shownRows = skeleton.edges.filter((e) => e.s === id || e.t === id).length;
      assert.equal(stats.cols.reduce((n, col) => n + findByClass(col, 'inl-rel-item').length, 0), shownRows, id + ' 关系行数应与相关边数一致');
    }
    ok('B 聚焦 user/reviewer/writer/paisley：各节点列集合与关系行完整，栈数均为 2 或 3');
  } finally {
    client.dispose();
  }
}

/* ===================== 五、revealInner 置位与消费规则、画布定位滚动纯函数 ===================== */
{
  const client = loadClient();
  try {
    const T = client.mod.__test;
    assert.equal(typeof T.consumeRevealInner, 'function', '__test 应导出 consumeRevealInner');
    assert.equal(typeof T.scrollInnerIntoView, 'function', '__test 应导出 scrollInnerIntoView');
    const a0 = T.initialState('A');
    const aFocus = T.selectNode(a0, 'butler');
    assert.equal(aFocus.revealInner, false);
    // A 展开置位
    const aSub = T.toggleExpanded(aFocus);
    assert.equal(aSub.mode, 'sub');
    assert.equal(aSub.expanded, true);
    assert.equal(aSub.revealInner, true, 'A 展开应置 revealInner');
    // A 收起不置位
    const aCollapsed = T.toggleExpanded(aSub);
    assert.equal(aCollapsed.mode, 'focus');
    assert.equal(aCollapsed.expanded, false);
    assert.equal(aCollapsed.revealInner, false);
    // B 聚焦展开置位
    const bFocus = T.selectNode(T.switchVariant(a0, 'B'), 'butler');
    assert.equal(bFocus.mode, 'focus');
    const bSub = T.toggleExpanded(bFocus);
    assert.equal(bSub.mode, 'sub');
    assert.equal(bSub.expanded, true);
    assert.equal(bSub.revealInner, true, 'B 展开应置 revealInner');
    assert.equal(T.toggleExpanded(bSub).revealInner, false);
    // C 缩放展开置位
    const cZoom = T.selectNode(T.switchVariant(a0, 'C'), 'butler');
    assert.equal(cZoom.mode, 'zoom');
    assert.equal(cZoom.expanded, false);
    const cExpanded = T.toggleExpanded(cZoom);
    assert.equal(cExpanded.expanded, true);
    assert.equal(cExpanded.mode, 'zoom');
    assert.equal(cExpanded.revealInner, true, 'C 展开应置 revealInner');
    const cCollapsed = T.toggleExpanded(cExpanded);
    assert.equal(cCollapsed.expanded, false);
    assert.equal(cCollapsed.revealInner, false);
    // 消费规则：只清 revealInner，不改其它字段，不改原对象；未置位时原样返回
    const consumed = T.consumeRevealInner(cExpanded);
    assert.notEqual(consumed, cExpanded);
    assert.equal(consumed.revealInner, false);
    assert.equal(consumed.expanded, true);
    assert.equal(consumed.mode, 'zoom');
    assert.equal(consumed.node, 'butler');
    assert.equal(cExpanded.revealInner, true, 'consumeRevealInner 不修改传入对象');
    assert.equal(T.consumeRevealInner(consumed), consumed, '未置位时原样返回同一对象（幂等）');
    // 选择/切换/复位清位
    assert.equal(T.selectNode(aSub, 'reviewer').revealInner, false);
    assert.equal(T.toggleFilter(aSub, 'read', false).revealInner, true, '过滤不消费标志（由布局 effect 消费）');
    assert.equal(T.resetState(aSub).revealInner, false);
    // 路标：进入清位、退出恢复已展开态置位
    const aInRoad = T.enterRoadmap(aSub);
    assert.equal(aInRoad.roadmap, true);
    assert.equal(aInRoad.revealInner, false);
    const aOutRoad = T.exitRoadmap(aInRoad);
    assert.equal(aOutRoad.roadmap, false);
    assert.equal(aOutRoad.variant, 'A');
    assert.equal(aOutRoad.mode, 'sub');
    assert.equal(aOutRoad.expanded, true);
    assert.equal(aOutRoad.revealInner, true, '退出路标恢复已展开态应置 revealInner');
    assert.equal(T.consumeRevealInner(aOutRoad).revealInner, false);
    const cInRoad = T.enterRoadmap(cExpanded);
    const cOutRoad = T.exitRoadmap(cInRoad);
    assert.equal(cOutRoad.variant, 'C');
    assert.equal(cOutRoad.expanded, true);
    assert.equal(cOutRoad.revealInner, true, 'C 退出路标恢复展开态应置 revealInner');
    // 未展开的态退出路标不置位
    const focusOut = T.exitRoadmap(T.enterRoadmap(aFocus));
    assert.equal(focusOut.expanded, false);
    assert.equal(focusOut.revealInner, false);
    // 定位滚动公式：Math.max(0, target.offsetTop - 8)，安全 no-op
    const calls = [];
    const scroller = { scrollTop: 999, scrollTo(arg) { calls.push(arg); this.scrollTop = arg.top; } };
    assert.equal(T.scrollInnerIntoView(scroller, { offsetTop: 500 }), 492);
    assert.deepEqual(norm(calls), [{ top: 492, behavior: 'auto' }]);
    assert.equal(scroller.scrollTop, 492);
    assert.equal(T.scrollInnerIntoView(scroller, { offsetTop: 4 }), 0, 'offsetTop 小于 8 时夹到 0');
    assert.equal(scroller.scrollTop, 0);
    assert.equal(T.scrollInnerIntoView(scroller, { offsetTop: 8 }), 0);
    assert.equal(T.scrollInnerIntoView(scroller, { offsetTop: 200 }, 12), 188, '支持自定义留白');
    // 无 scrollTo 时直接写 scrollTop
    const plain = { scrollTop: 50 };
    assert.equal(T.scrollInnerIntoView(plain, { offsetTop: 321 }), 313);
    assert.equal(plain.scrollTop, 313);
    // 伪 DOM / 无布局尺寸：null 参数、缺 offsetTop、抛错均安全返回 null 不抛
    assert.equal(T.scrollInnerIntoView(null, { offsetTop: 100 }), null);
    assert.equal(T.scrollInnerIntoView(scroller, null), null);
    assert.equal(T.scrollInnerIntoView(undefined, undefined), null);
    assert.equal(T.scrollInnerIntoView(scroller, {}), 0);
    assert.equal(T.scrollInnerIntoView(scroller, { offsetTop: NaN }), 0);
    const throwing = { scrollTo() { throw new Error('no layout'); } };
    assert.equal(T.scrollInnerIntoView(throwing, { offsetTop: 100 }), null, '滚动异常应被吞掉');
    const setterThrows = { set scrollTop(v) { throw new Error('frozen'); } };
    assert.equal(T.scrollInnerIntoView(setterThrows, { offsetTop: 100 }), null);
    ok('revealInner 规则：A/B/C 展开与路标退出恢复置位、收起/消费清位且幂等；scrollInnerIntoView 按 offsetTop-8 夹 0 且无布局安全 no-op');
  } finally {
    client.dispose();
  }
}

/* ===================== 六、UI：展开二阶牵动后标志被消费、一次性 inl-reveal、ref 已接线（伪 DOM no-op） ===================== */
{
  const { client, render } = await mountReady();
  try {
    let tree = render();
    // A 聚焦管家 → 展开
    findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === 'roles').props.onClick();
    tree = render();
    findByClass(tree, 'inl-lnode').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-nb-inner').length, 0, '未展开时不应有二阶牵动区');
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    let scroller = findByClass(tree, 'inl-nb-scroll')[0];
    let inner = findByClass(tree, 'inl-nb-inner')[0];
    assert.ok(scroller, '展开后应有 .inl-nb-scroll 画布滚动容器');
    assert.ok(inner && inner.props.id === 'inl-nb-inner', '展开后应有 #inl-nb-inner');
    assert.ok(scroller.props.ref, '.inl-nb-scroll 应接 ref 供真实 DOM 滚动');
    assert.ok(inner.props.ref, '#inl-nb-inner 应接 ref 供读取 offsetTop');
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    assert.ok(String(inner.props.className).includes('inl-reveal'), '置位首帧带 inl-reveal');
    // 布局 effect 已消费标志：再渲染一帧后不再带 inl-reveal，但二阶牵动区仍在
    tree = render();
    inner = findByClass(tree, 'inl-nb-inner')[0];
    assert.equal(String(inner.props.className).includes('inl-reveal'), false, '展开定位标志应被消费，不再带 inl-reveal');
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    // 后续筛选变化不会重新置位或强制滚动标记
    findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === 'read').children[0].children[0].props.onChange({ target: { checked: false } });
    tree = render();
    inner = findByClass(tree, 'inl-nb-inner')[0];
    assert.ok(inner, '过滤后二阶牵动区仍保留');
    assert.equal(String(inner.props.className).includes('inl-reveal'), false);
    findByClass(tree, 'inl-lg-item').find((el) => el.props['data-type'] === 'read').children[0].children[0].props.onChange({ target: { checked: true } });
    tree = render();
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    // 收起再展开：重新置位一次，再被消费
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-nb-inner').length, 0);
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    assert.equal(String(findByClass(tree, 'inl-nb-inner')[0].props.className).includes('inl-reveal'), true, '重新展开首帧再次置位');
    tree = render();
    assert.equal(String(findByClass(tree, 'inl-nb-inner')[0].props.className).includes('inl-reveal'), false, '重新展开后再次消费');
    ok('A 展开 UI：#inl-nb-inner 与 .inl-nb-scroll ref 接线，首帧置位、effect 消费后筛选不再触发，伪 DOM 无布局不抛错');

    // B 聚焦展开
    findByClass(tree, 'inl-view-btn').find((b) => b.props['data-variant'] === 'B').props.onClick();
    tree = render();
    findByClass(tree, 'inl-bn').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    assert.ok(String(findByClass(tree, 'inl-nb-inner')[0].props.className).includes('inl-reveal'));
    assert.equal(findByClass(tree, 'inl-nb-scroll')[0].props.ref != null, true);
    tree = render();
    assert.equal(String(findByClass(tree, 'inl-nb-inner')[0].props.className).includes('inl-reveal'), false);
    ok('B 聚焦展开 UI：置位首帧带 inl-reveal，消费后清除，二阶牵动 2 组保留');

    // C 缩放展开
    findByClass(tree, 'inl-view-btn').find((b) => b.props['data-variant'] === 'C').props.onClick();
    tree = render();
    findByClass(tree, 'inl-cn').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    assert.ok(String(findByClass(tree, 'inl-nb-inner')[0].props.className).includes('inl-reveal'));
    assert.equal(findByClass(tree, 'inl-nb-scroll')[0].props.ref != null, true);
    tree = render();
    assert.equal(String(findByClass(tree, 'inl-nb-inner')[0].props.className).includes('inl-reveal'), false);
    ok('C 缩放展开 UI：置位首帧带 inl-reveal，消费后清除，二阶牵动 2 组保留');

    // 路标退出恢复已展开态：重新置位一次并被消费
    findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-roadmap'], '1');
    assert.equal(findByClass(tree, 'inl-nb-inner').length, 0);
    findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
    tree = render();
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'C');
    assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'zoom');
    assert.equal(findByClass(tree, 'inl-joint').length, 2);
    assert.ok(String(findByClass(tree, 'inl-nb-inner')[0].props.className).includes('inl-reveal'), '退出路标恢复已展开态首帧应重新置位');
    tree = render();
    assert.equal(String(findByClass(tree, 'inl-nb-inner')[0].props.className).includes('inl-reveal'), false, '退出路标恢复后定位标志被消费');
    ok('路标退出恢复 C 展开态：首帧重新置位 inl-reveal 并被消费，二阶牵动区仍在');
  } finally {
    client.dispose();
  }
}

/* ===================== 七、面包屑：key 唯一稳定、无前导/重复分隔符（纯函数＋各路径 UI） ===================== */
{
  const client = loadClient();
  try {
    const T = client.mod.__test;
    assert.equal(typeof T.breadcrumbItems, 'function', '__test 应导出 breadcrumbItems');
    const checkItems = (items, label) => {
      assert.ok(Array.isArray(items) && items.length >= 1, label + ' 应至少有一项');
      const keys = items.map((i) => i.key);
      assert.equal(new Set(keys).size, keys.length, label + ' key 应唯一');
      for (const key of keys) assert.ok(typeof key === 'string' && key.length > 0, label + ' key 非空');
      items.forEach((item, index) => {
        assert.equal(item.index, index, label + ' index 应按最终位置连续编号');
        assert.ok(item.key.startsWith('crumb-' + index + '-'), label + ' key 应按位置编号：' + item.key);
        assert.ok(item.kind === 'button' || item.kind === 'sep' || item.kind === 'current');
        assert.equal(typeof item.label, 'string');
        if (item.kind === 'button') assert.ok(typeof item.action === 'string' && item.action.length > 0);
        else assert.equal(item.action, undefined);
      });
      assert.equal(items[0].kind === 'sep', false, label + ' 不得以分隔符开头');
      assert.equal(items[items.length - 1].kind === 'sep', false, label + ' 不得以分隔符结尾');
      assert.equal(items[items.length - 1].kind, 'current', label + ' 末项应为当前页');
      assert.equal(items.filter((i) => i.kind === 'current').length, 1, label + ' 当前项应唯一');
      for (let i = 0; i < items.length; i += 1) {
        if (i % 2 === 0) assert.notEqual(items[i].kind, 'sep', label + ' 偶数位应为面包屑项');
        else assert.equal(items[i].kind, 'sep', label + ' 奇数位应为分隔符');
      }
      return items;
    };
    const a0 = T.initialState('A');
    const aLayer = T.enterLayer(a0, 'roles');
    const aFocus = T.selectNode(aLayer, 'butler');
    const aSub = T.toggleExpanded(aFocus);
    checkItems(T.breadcrumbItems(skeleton, a0), 'A overview');
    assert.deepEqual(norm(T.breadcrumbItems(skeleton, a0).map((i) => [i.kind, i.label])), [['current', '全图层']]);
    assert.deepEqual(norm(T.breadcrumbItems(skeleton, aLayer).map((i) => [i.kind, i.label, i.action])), [
      ['button', '全图层', 'A:overview'], ['sep', '›', null], ['current', '角色与附属', null],
    ]);
    const aFocusItems = checkItems(T.breadcrumbItems(skeleton, aFocus), 'A focus');
    assert.deepEqual(norm(aFocusItems.map((i) => i.label)), ['全图层', '›', '角色与附属', '›', '管家小助理']);
    assert.deepEqual(norm(aFocusItems.map((i) => i.kind)), ['button', 'sep', 'button', 'sep', 'current']);
    const aSubItems = checkItems(T.breadcrumbItems(skeleton, aSub), 'A sub');
    assert.deepEqual(norm(aSubItems.map((i) => i.label)), ['全图层', '›', '角色与附属', '›', '管家小助理', '›', '二阶牵动']);
    assert.deepEqual(norm(aSubItems.map((i) => i.action || null)), ['A:overview', null, 'A:layer', null, 'A:focus', null, null]);
    assert.equal(aSubItems.filter((i) => i.kind === 'sep').length, 3);
    // B：两个按钮同 action 'B:network'，key 必须仍不同
    const b0 = T.initialState('B');
    const bFocus = T.selectNode(b0, 'butler');
    const bSub = T.toggleExpanded(bFocus);
    assert.deepEqual(norm(T.breadcrumbItems(skeleton, b0).map((i) => [i.kind, i.label])), [['current', '协作网络']]);
    const bFocusItems = checkItems(T.breadcrumbItems(skeleton, bFocus), 'B focus');
    assert.deepEqual(norm(bFocusItems.map((i) => i.label)), ['协作网络', '›', '角色与附属', '›', '管家小助理']);
    assert.deepEqual(norm(bFocusItems.map((i) => i.kind)), ['button', 'sep', 'button', 'sep', 'current']);
    assert.deepEqual(norm(bFocusItems.map((i) => i.action || null)), ['B:network', null, 'B:network', null, null]);
    assert.deepEqual(norm(bFocusItems.map((i) => i.key)), ['crumb-0-button', 'crumb-1-sep', 'crumb-2-button', 'crumb-3-sep', 'crumb-4-current']);
    assert.notEqual(bFocusItems[0].key, bFocusItems[2].key, '同 action 的两个按钮 key 不得相同');
    assert.notEqual(bFocusItems[1].key, bFocusItems[3].key, '两个分隔符 key 不得相同');
    const bSubItems = checkItems(T.breadcrumbItems(skeleton, bSub), 'B sub');
    assert.deepEqual(norm(bSubItems.map((i) => i.label)), ['协作网络', '›', '角色与附属', '›', '管家小助理', '›', '二阶牵动']);
    assert.deepEqual(norm(bSubItems.map((i) => i.action || null)), ['B:network', null, 'B:network', null, 'B:focus', null, null]);
    // C 与路标
    const c0 = T.initialState('C');
    const cZoom = T.selectNode(c0, 'butler');
    const cExpanded = T.toggleExpanded(cZoom);
    assert.deepEqual(norm(T.breadcrumbItems(skeleton, c0).map((i) => [i.kind, i.label])), [['current', '角色网']]);
    assert.deepEqual(norm(checkItems(T.breadcrumbItems(skeleton, cZoom), 'C zoom').map((i) => i.label)), ['角色网', '›', '管家小助理']);
    assert.deepEqual(norm(checkItems(T.breadcrumbItems(skeleton, cExpanded), 'C expanded').map((i) => i.label)), ['角色网', '›', '管家小助理', '›', '二阶牵动']);
    assert.deepEqual(norm(checkItems(T.breadcrumbItems(skeleton, T.enterRoadmap(a0)), 'roadmap').map((i) => [i.kind, i.label])), [['current', '接入路标 · 基础图（分层全景）']]);
    // 稳定性：同一状态两次生成完全相同
    assert.deepEqual(norm(T.breadcrumbItems(skeleton, bFocus)), norm(T.breadcrumbItems(skeleton, bFocus)));
    ok('breadcrumbItems：各视图序列与旧文案一致，key 按位置编号唯一稳定（B 两按钮同 action 仍不同 key），无前导/相邻分隔符');
  } finally {
    client.dispose();
  }
}

/* ===================== 八、UI 渲染：.inl-crumb / .inl-crumb-sep 数量、key 唯一、无前导多余 › ===================== */
{
  const { client, render } = await mountReady();
  try {
    const snapshot = (tree, label) => {
      const nav = findByClass(tree, 'inl-crumbs')[0];
      assert.ok(nav, label + ' 缺 .inl-crumbs');
      const kids = flat(nav.children);
      const keys = kids.map((k) => k.props && k.props.key);
      assert.ok(kids.length > 0, label + ' 面包屑不应为空');
      assert.equal(new Set(keys).size, keys.length, label + ' React key 应唯一：' + JSON.stringify(keys));
      for (const key of keys) assert.ok(typeof key === 'string' && key.length > 0, label + ' key 非空');
      const isSep = (k) => hasClass(k, 'inl-crumb-sep');
      assert.equal(isSep(kids[0]), false, label + ' 首项不得是分隔符');
      assert.equal(isSep(kids[kids.length - 1]), false, label + ' 末项不得是分隔符');
      assert.equal(kids.filter(isSep).length, kids.filter((k) => hasClass(k, 'inl-crumb') && !isSep(k)).length - 1, label + ' 分隔符数应为项数 - 1');
      for (let i = 1; i < kids.length; i += 1) assert.equal(isSep(kids[i - 1]) && isSep(kids[i]), false, label + ' 不应有相邻分隔符');
      assert.equal(isSep(kids[0]) || textOf(kids[0]).trim() === '›', false, label + ' 不应出现前导 ›');
      assert.equal(kids.map((k) => squash(textOf(k))).join(' ').startsWith('›'), false, label + ' 文本不应以 › 开头');
      return {
        kids,
        labels: kids.map((k) => squash(textOf(k))),
        seps: kids.filter(isSep).length,
        crumbs: findByClass(nav, 'inl-crumb').length,
        text: kids.map((k) => squash(textOf(k))).join(' '),
      };
    };
    let tree = render();
    // A overview
    let snap = snapshot(tree, 'A overview');
    assert.equal(snap.crumbs, 1);
    assert.equal(snap.seps, 0);
    assert.deepEqual(snap.labels, ['全图层']);
    // A 层内 → 聚焦 → 展开 → 复位
    findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === 'roles').props.onClick();
    tree = render();
    snap = snapshot(tree, 'A layer');
    assert.equal(snap.crumbs, 2);
    assert.equal(snap.seps, 1);
    assert.deepEqual(snap.labels, ['全图层', '›', '角色与附属']);
    findByClass(tree, 'inl-lnode').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    snap = snapshot(tree, 'A focus');
    assert.equal(snap.crumbs, 3);
    assert.equal(snap.seps, 2);
    assert.deepEqual(snap.labels, ['全图层', '›', '角色与附属', '›', '管家小助理']);
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    snap = snapshot(tree, 'A sub');
    assert.equal(snap.crumbs, 4);
    assert.equal(snap.seps, 3);
    assert.deepEqual(snap.labels, ['全图层', '›', '角色与附属', '›', '管家小助理', '›', '二阶牵动']);
    findByClass(tree, 'inl-reset')[0].props.onClick();
    tree = render();
    snap = snapshot(tree, 'A reset');
    assert.equal(snap.crumbs, 1, 'A 展开复位后只应剩当前项');
    assert.equal(snap.seps, 0, 'A 展开复位后不得残留前导分隔符');
    assert.deepEqual(snap.labels, ['全图层']);
    assert.equal(snap.text.startsWith('›'), false);

    // B network → focus → sub
    findByClass(tree, 'inl-view-btn').find((b) => b.props['data-variant'] === 'B').props.onClick();
    tree = render();
    snap = snapshot(tree, 'B network');
    assert.equal(snap.crumbs, 1);
    assert.equal(snap.seps, 0);
    assert.deepEqual(snap.labels, ['协作网络']);
    findByClass(tree, 'inl-bn').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    snap = snapshot(tree, 'B focus');
    assert.equal(snap.crumbs, 3, 'B 聚焦应为两个按钮 + 当前项');
    assert.equal(snap.seps, 2, 'B 聚焦应恰有两个分隔符');
    assert.deepEqual(snap.labels, ['协作网络', '›', '角色与附属', '›', '管家小助理']);
    assert.deepEqual(snap.kids.map((k) => k.type), ['button', 'span', 'button', 'span', 'span']);
    assert.equal(snap.kids[0].props['data-crumb'], 'B:network');
    assert.equal(snap.kids[2].props['data-crumb'], 'B:network');
    assert.equal(snap.kids[4].props['aria-current'], 'page');
    // 点击组名按钮（第二个同 action 按钮）仍回协作网络
    snap.kids[2].props.onClick();
    tree = render();
    snap = snapshot(tree, 'B group click');
    assert.deepEqual(snap.labels, ['协作网络']);
    assert.equal(snap.seps, 0);
    findByClass(tree, 'inl-bn').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    snap = snapshot(tree, 'B sub');
    assert.equal(snap.crumbs, 4);
    assert.equal(snap.seps, 3);
    assert.deepEqual(snap.labels, ['协作网络', '›', '角色与附属', '›', '管家小助理', '›', '二阶牵动']);
    assert.equal(snap.text.startsWith('›'), false);
    // 点节点按钮 B:focus 收回展开层
    assert.equal(snap.kids[4].props['data-crumb'], 'B:focus');
    snap.kids[4].props.onClick();
    tree = render();
    snap = snapshot(tree, 'B node click');
    assert.deepEqual(snap.labels, ['协作网络', '›', '角色与附属', '›', '管家小助理']);
    assert.equal(findByClass(tree, 'inl-joint').length, 0);

    // C network → zoom → expanded → 面包屑回退
    findByClass(tree, 'inl-view-btn').find((b) => b.props['data-variant'] === 'C').props.onClick();
    tree = render();
    snap = snapshot(tree, 'C network');
    assert.equal(snap.crumbs, 1);
    assert.equal(snap.seps, 0);
    assert.deepEqual(snap.labels, ['角色网']);
    findByClass(tree, 'inl-cn').find((b) => b.props['data-node'] === 'butler').props.onClick();
    tree = render();
    snap = snapshot(tree, 'C zoom');
    assert.equal(snap.crumbs, 2);
    assert.equal(snap.seps, 1);
    assert.deepEqual(snap.labels, ['角色网', '›', '管家小助理']);
    findByClass(tree, 'inl-btn-expand')[0].props.onClick();
    tree = render();
    snap = snapshot(tree, 'C expanded');
    assert.equal(snap.crumbs, 3);
    assert.equal(snap.seps, 2);
    assert.deepEqual(snap.labels, ['角色网', '›', '管家小助理', '›', '二阶牵动']);
    snap.kids[2].props.onClick();
    tree = render();
    snap = snapshot(tree, 'C zoom back');
    assert.deepEqual(snap.labels, ['角色网', '›', '管家小助理']);
    assert.equal(snap.seps, 1);

    // 路标：单项无分隔符；退出恢复进入前 C 缩放面包屑
    findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
    tree = render();
    snap = snapshot(tree, 'roadmap');
    assert.equal(snap.crumbs, 1);
    assert.equal(snap.seps, 0);
    assert.deepEqual(snap.labels, ['接入路标 · 基础图（分层全景）']);
    findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
    tree = render();
    snap = snapshot(tree, 'roadmap exit');
    assert.deepEqual(snap.labels, ['角色网', '›', '管家小助理']);
    assert.equal(snap.seps, 1);
    console.log('   breadcrumbs: A focus 3/2, A sub 4/3, reset 1/0, B focus 3/2, B sub 4/3, C zoom 2/1, C expanded 3/2, roadmap 1/0，keys 全唯一');
    ok('UI 面包屑：各路径 .inl-crumb/.inl-crumb-sep 数量与顺序正确、key 全唯一、无前导/相邻 ›、按钮点击行为不变');
  } finally {
    client.dispose();
  }
}

console.error = nativeConsoleError;
assert.deepEqual(consoleErrors, [], '测试桩运行期间不应出现 console.error');
console.log(`test_board_layout: ${passed} checks passed (B5 board stack fix)`);

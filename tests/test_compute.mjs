// S1 计算基线：冻结骨架 + counts / cycles / scc / linkage 纯函数。
// 期望值按施工单 4.5 与规格第三节 S1 硬编码；compute.mjs 内的读数全部现算。
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { counts, cycles, scc, linkage, cRoles } from '../lib/compute.mjs';

const readText = rel => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const readBuf = rel => readFileSync(fileURLToPath(new URL(rel, import.meta.url)));
const clone = value => JSON.parse(JSON.stringify(value));

const skeletonText = readText('../data/skeleton.json');
const fixtureText = readText('./fixtures/skeleton-v7.json');
const skeleton = JSON.parse(skeletonText);
const fixture = JSON.parse(fixtureText);
const skeletonSnapshot = JSON.stringify(skeleton);
const fixtureSnapshot = JSON.stringify(fixture);

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok ${String(passed).padStart(2, '0')} - ${name}`);
}

check('counts：节点 29、边 67、五类 9/18/11/28/1、六层 4/4/7/5/3/6、五组 8/5/7/3/6、角色网 8/11', () => {
  const c = counts(skeleton);
  assert.equal(c.nodes, 29);
  assert.equal(c.edges, 67);
  assert.deepEqual(Object.keys(c.edgeTypes), ['delegate', 'read', 'write', 'constrain', 'paisley']);
  assert.deepEqual(c.edgeTypes, { delegate: 9, read: 18, write: 11, constrain: 28, paisley: 1 });
  assert.deepEqual(Object.keys(c.layerNodes), ['base', 'route', 'roles', 'cards', 'exec', 'product']);
  assert.deepEqual(Object.values(c.layerNodes), [4, 4, 7, 5, 3, 6]);
  assert.deepEqual(Object.keys(c.groupNodes), ['govern', 'cards', 'roles', 'exec', 'product']);
  assert.deepEqual(Object.values(c.groupNodes), [8, 5, 7, 3, 6]);
  assert.equal(c.cNodes, 8);
  assert.equal(c.cEdges, 11);
  // 交叉守恒
  assert.equal(Object.values(c.edgeTypes).reduce((a, b) => a + b, 0), c.edges);
  assert.equal(Object.values(c.layerNodes).reduce((a, b) => a + b, 0), c.nodes);
  assert.equal(Object.values(c.groupNodes).reduce((a, b) => a + b, 0), c.nodes);
  console.log('   counts =', JSON.stringify(c));
});

check('cycles：简单有向环 12 个（长度 2 的 9、3 的 1、4 的 2），按长度排序且同长保序', () => {
  const result = cycles(skeleton);
  assert.equal(result.count, 12);
  assert.equal(result.list.length, 12);
  assert.deepEqual(Object.keys(result.byLength), ['2', '3', '4']);
  assert.deepEqual(result.byLength, { 2: 9, 3: 1, 4: 2 });
  assert.deepEqual(result.list, [
    ['butler', 'wAg'], ['butler', 'gAg'], ['butler', 'lines'], ['butler', 'sd_card'], ['butler', 'routing'],
    ['reviewer', 'analyst'], ['reviewer', 'gAg'], ['reviewer', 'routing'], ['analyst', 'qn_card'],
    ['reviewer', 'analyst', 'qn_card'],
    ['butler', 'gAg', 'reviewer', 'routing'], ['butler', 'routing', 'reviewer', 'gAg']
  ]);
  const ids = Object.keys(skeleton.nodes);
  const order = id => ids.indexOf(id);
  let lastLength = 0;
  for (const cycle of result.list) {
    assert.ok(cycle.length >= lastLength, '按长度升序');
    lastLength = cycle.length;
    assert.ok(cycle.length >= 2);
    assert.equal(new Set(cycle).size, cycle.length, '环内节点不重复');
    assert.equal(order(cycle[0]), Math.min(...cycle.map(order)), '起点为 NODES 顺序最靠前者');
    cycle.forEach((from, i) => {
      const to = cycle[(i + 1) % cycle.length];
      assert.ok(skeleton.edges.some(e => e.s === from && e.t === to), `环边存在：${from} → ${to}`);
    });
  }
  console.log('   cycles =', result.count, JSON.stringify(result.byLength));
});

check('scc：非平凡强连通分量 1 个，9 个节点、内部 19 条边', () => {
  const result = scc(skeleton);
  assert.equal(result.components.length, 1);
  assert.deepEqual(result.components[0].nodes, ['butler', 'reviewer', 'analyst', 'gAg', 'wAg', 'lines', 'routing', 'qn_card', 'sd_card']);
  assert.equal(result.components[0].edgeCount, 19);
  assert.equal(result.nodeCount, 9);
  assert.equal(result.edgeCount, 19);
  const set = new Set(result.components[0].nodes);
  assert.equal(skeleton.edges.filter(e => set.has(e.s) && set.has(e.t)).length, 19);
  console.log('   scc =', JSON.stringify(result));
});

check('linkage：8 个有联动组的节点读数全等，其余 21 节点 0 组无入口', () => {
  const expected = {
    butler: { groups: [['paisley', 3, 3], ['executor', 2, 2]], singles: 0 },
    reviewer: { groups: [['writer', 4, 4], ['receipts', 4, 4], ['analyst', 3, 3], ['executor', 2, 2], ['editor', 2, 2], ['skills', 2, 2]], singles: 2 },
    writer: { groups: [['reviewer', 4, 4]], singles: 4 },
    executor: { groups: [['butler', 2, 2], ['reviewer', 2, 2]], singles: 2 },
    analyst: { groups: [['reviewer', 3, 3]], singles: 2 },
    paisley: { groups: [['butler', 3, 3]], singles: 2 },
    cards: { groups: [['executor', 2, 2]], singles: 4 },
    editor: { groups: [['reviewer', 2, 2]], singles: 2 }
  };
  const ids = Object.keys(skeleton.nodes);
  for (const [root, exp] of Object.entries(expected)) {
    const result = linkage(skeleton, root);
    assert.deepEqual(result.groups.map(g => [g.target, g.sources.length, g.rows.length]), exp.groups, root);
    const total = exp.groups.reduce((n, [, , rows]) => n + rows, 0);
    assert.equal(result.total, total, root);
    assert.equal(result.count, total, root);
    assert.equal(result.singles.length, exp.singles, root);
    assert.equal(result.label, `联动 ${exp.groups.length} 组 · 共 ${total} 条`, root);
    assert.equal(result.root, root);
    for (const g of result.groups) {
      assert.ok(g.sources.length >= 2, '联动组至少 2 个不同来源');
      assert.equal(new Set(g.sources).size, g.sources.length);
      assert.ok(Array.isArray(g.rows) && g.rows.length >= g.sources.length);
      const targetEdges = g.rows.map(i => skeleton.edges[i]);
      for (const e of targetEdges) {
        assert.equal(e.t, g.target);
        assert.ok(g.sources.includes(e.s));
        assert.ok(result.neighbors.includes(e.s) && result.neighbors.includes(e.t));
      }
      assert.deepEqual([...new Set(targetEdges.map(e => e.s))].sort(), [...g.sources].sort());
    }
    for (const i of result.singles) {
      const e = skeleton.edges[i];
      assert.ok(result.neighbors.includes(e.s) && result.neighbors.includes(e.t));
      assert.equal(result.groups.some(g => g.target === e.t), false, '单条边不指向任何联动组目标');
    }
  }
  const withGroups = ids.filter(id => linkage(skeleton, id).groups.length > 0);
  assert.equal(withGroups.length, 8);
  assert.deepEqual([...withGroups].sort(), Object.keys(expected).sort());
  const withoutGroups = ids.filter(id => linkage(skeleton, id).groups.length === 0);
  assert.equal(withoutGroups.length, 21);
  for (const id of withoutGroups) {
    const result = linkage(skeleton, id);
    assert.equal(result.groups.length, 0);
    assert.equal(result.total, 0);
  }
  for (const id of ['user', 'routing', 'handoff', 'dispatch']) assert.ok(withoutGroups.includes(id));
  const summary = Object.fromEntries(Object.keys(expected).map(root => {
    const r = linkage(skeleton, root);
    return [root, { groups: r.groups.length, total: r.total, singles: r.singles.length, targets: r.groups.map(g => `${g.target}:${g.sources.length}`) }];
  }));
  console.log('   linkage =', JSON.stringify(summary));
  console.log('   no-entry roots =', withoutGroups.length);
});

check('夹具与骨架：六个共享键深相等、cRoles 8 个、顶层键固定', () => {
  assert.deepEqual(Object.keys(skeleton), ['layers', 'groups', 'nodes', 'edges', 'roadmap', 'short']);
  assert.deepEqual(Object.keys(fixture), ['layers', 'groups', 'cRoles', 'nodes', 'edges', 'roadmap', 'short']);
  for (const key of ['layers', 'groups', 'nodes', 'edges', 'roadmap', 'short']) {
    assert.deepEqual(fixture[key], skeleton[key], key);
    assert.equal(JSON.stringify(fixture[key]), JSON.stringify(skeleton[key]), `${key} 键序一致`);
  }
  assert.equal(fixture.cRoles.length, 8);
  assert.deepEqual(fixture.cRoles, fixture.groups.roles.ids.concat(['paisley']));
  assert.deepEqual(fixture.cRoles, cRoles(skeleton));
  assert.deepEqual(cRoles(skeleton), ['user', 'butler', 'reviewer', 'analyst', 'executor', 'writer', 'editor', 'paisley']);
  assert.equal(Object.keys(skeleton.nodes).length, 29);
  assert.equal(skeleton.edges.length, 67);
  assert.equal(skeleton.layers.length, 6);
  assert.equal(Object.keys(skeleton.groups).length, 5);
  assert.equal(skeleton.roadmap.length, 5);
  assert.equal(Object.keys(skeleton.short).length, 67);
});

check('骨架文字：无旧术语，7 处术语已替换，原文「本原型」等保留不改写', () => {
  const oldTerms = ['母会话', '母路由', '读活', '停门', '停点', '停：', '加姆洛克', 'Jamrock', '翻箱倒柜', '新增 0 条'];
  for (const term of oldTerms) {
    assert.equal(skeletonText.includes(term), false, `skeleton 不含 ${term}`);
    assert.equal(fixtureText.includes(term), false, `fixture 不含 ${term}`);
  }
  const count = (text, needle) => text.split(needle).length - 1;
  // v7 原有 1 处「不继承父会话档」+ 本轮批准的 7 处替换 = 8
  assert.equal(count(skeletonText, '继承父会话'), 8);
  assert.equal(count(fixtureText, '继承父会话'), 8);
  // 唯一批准差异之外原文照留（展示层 productText 后面处理）
  assert.equal(count(skeletonText, '本原型'), 4);
  assert.ok(skeleton.nodes.paisley.snap.some(f => f.note && f.note.startsWith('本原型快照未读取')));
  assert.ok(skeleton.nodes.report.one.includes('原型只表结构'));
  assert.ok(skeleton.nodes.report.snap.some(f => f.v.includes('原型不读任何研究内容')));
  assert.ok(skeleton.nodes.routing.one.includes('未点名时子代理继承父会话'));
  assert.ok(skeleton.nodes.routing.snap.some(f => f.v.includes('不继承父会话档')));
  assert.ok(skeleton.nodes.dispatch.snap.some(f => f.v.includes('子代理继承父会话')));
  assert.ok(skeleton.nodes.executor.snap.some(f => f.v.includes('现行继承父会话')));
  assert.ok(skeleton.nodes.routing.snap.some(f => f.v.includes('继承父会话（未回显具体来源）')));
  assert.ok(skeleton.edges.some(e => e.type === 'constrain' && e.l.includes('未点名继承父会话')));
  assert.ok(skeleton.edges.some(e => e.type === 'constrain' && e.l.includes('现行继承父会话')));
});

check('小助理卡冻结夹具：10,310 字节，SHA-256 与基线一致', () => {
  const buf = readBuf('./fixtures/小助理卡_20261216.md');
  assert.equal(buf.length, 10310);
  assert.equal(createHash('sha256').update(buf).digest('hex'), 'b30153790fa41f0f78e875fbe4c28167db6de4231f78b14bea15ed6fe508f216');
});

check('纯函数不改传入对象', () => {
  assert.equal(JSON.stringify(skeleton), skeletonSnapshot);
  assert.equal(JSON.stringify(fixture), fixtureSnapshot);
});

console.log(`test_compute: ${passed} checks passed (S1)`);

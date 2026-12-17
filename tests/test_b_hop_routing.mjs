// B5 修复：B 协作网络一跳预览走线（移植 v7 bindNeighbors）纯函数、实测换算与全预览几何断言。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { loadClient } = require('./harness.cjs');

const ROOT_URL = new URL('..', import.meta.url);
const readJson = (rel) => JSON.parse(readFileSync(fileURLToPath(new URL(rel, ROOT_URL)), 'utf8'));
const skeleton = readJson('data/skeleton.json');
const client = loadClient();
const T = client.mod.__test;

let passed = 0;
function ok(name) {
  passed += 1;
  console.log(`ok ${String(passed).padStart(2, '0')} - ${name}`);
}
const close = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const near = (actual, expected, msg) => assert.ok(close(actual, expected), `${msg || ''} 期望 ${expected} 实际 ${actual}`);

// 线段是否进入矩形内部（轴对齐线段；端点贴边不算）。
function segmentHitsInterior(a, b, box) {
  const eps = 1e-6;
  if (Math.abs(a[1] - b[1]) <= eps) {
    const y = a[1];
    const x1 = Math.min(a[0], b[0]);
    const x2 = Math.max(a[0], b[0]);
    return y > box.u + eps && y < box.b - eps && Math.max(x1, box.l) < Math.min(x2, box.r) - eps && x2 > box.l + eps && x1 < box.r - eps;
  }
  if (Math.abs(a[0] - b[0]) <= eps) {
    const x = a[0];
    const y1 = Math.min(a[1], b[1]);
    const y2 = Math.max(a[1], b[1]);
    return x > box.l + eps && x < box.r - eps && Math.max(y1, box.u) < Math.min(y2, box.b) - eps && y2 > box.u + eps && y1 < box.b - eps;
  }
  return null;
}

try {
  const rect = T.B_PANEL_RECTS;
  const base = T.initialState('A');
  const stB = T.switchVariant(base, 'B');
  const boxesDefault = T.bFallbackBoxes(skeleton, stB);

  /* ========== 一、回退框与实测换算 ========== */
  {
    assert.equal(Object.keys(boxesDefault).length, 29, '默认 29 个可见节点框');
    assert.equal(boxesDefault['cluster:roles'], undefined);
    for (const [id, b] of Object.entries(boxesDefault)) {
      assert.ok(b.w > 0 && b.h > 0, id + ' 框宽高应为正');
      near(b.x, T.bNodePositions(skeleton, stB)[id].x, '中心 x 与 bNodePositions 一致 ' + id);
      near(b.y, T.bNodePositions(skeleton, stB)[id].y, '中心 y 与 bNodePositions 一致 ' + id);
      near(b.x - b.w / 2, b.l); near(b.x + b.w / 2, b.r); near(b.y + b.h / 2, b.b);
    }
    const stGov = T.toggleCollapse(stB, 'govern');
    const boxesGov = T.bFallbackBoxes(skeleton, stGov);
    assert.equal(Object.keys(boxesGov).length, 22);
    assert.ok(boxesGov['cluster:govern']);
    assert.equal(boxesGov.gAg, undefined, '折叠后不再有组内节点框');

    // measureBNodeBoxes：零尺寸/缺方法返回 null；有布局时按 600×360 → 1200×720 换算并生成签名。
    assert.equal(T.measureBNodeBoxes(null), null);
    assert.equal(T.measureBNodeBoxes({}), null);
    assert.equal(T.measureBNodeBoxes({ getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }), querySelectorAll: () => [] }), null);
    const fakeNodes = [
      { dataset: { node: 'butler' }, getBoundingClientRect: () => ({ left: 300, top: 170, width: 100, height: 40 }) },
      { dataset: { node: 'gAg' }, getBoundingClientRect: () => ({ left: 500, top: 500, width: 80, height: 30 }) },
      { dataset: {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 10, height: 10 }) },
      { dataset: { node: 'zero' }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 10 }) },
    ];
    let selectorSeen = '';
    const measure = T.measureBNodeBoxes({
      getBoundingClientRect: () => ({ left: 100, top: 50, width: 600, height: 360 }),
      querySelectorAll: (sel) => { selectorSeen = sel; return fakeNodes; },
    });
    assert.equal(selectorSeen, '.inl-bn');
    assert.ok(measure && measure.boxes);
    assert.deepEqual(Object.keys(measure.boxes).sort(), ['butler', 'gAg']);
    const mb = measure.boxes.butler;
    near(mb.l, 400); near(mb.u, 240); near(mb.w, 200); near(mb.h, 80); near(mb.x, 500); near(mb.y, 280);
    // 节点框移动 → 签名变化，供 layout effect 只在几何变化时刷新状态。
    fakeNodes[0].getBoundingClientRect = () => ({ left: 310, top: 170, width: 100, height: 40 });
    const moved = T.measureBNodeBoxes({
      getBoundingClientRect: () => ({ left: 100, top: 50, width: 600, height: 360 }),
      querySelectorAll: () => fakeNodes,
    });
    assert.notEqual(moved.sig, measure.sig);
    near(moved.boxes.butler.l, 420);
    ok('回退框 29/22 与中心一致；measureBNodeBoxes 换算 600×360→1200×720、跳过无效项并产出变化签名');
  }

  /* ========== 二、v7 走线规则逐条核对 ========== */
  {
    const R = rect.roles; const E = rect.exec;
    const hi = R.b; const lo = E.u;
    const north = Math.min(rect.govern.u, rect.cards.u, rect.product.u);
    const south = Math.max(rect.govern.b, rect.cards.b, rect.product.b);
    const bus = (hi + north) / 2; const basev = (lo + south) / 2;
    const lane = (rect.cards.r + rect.product.l) / 2;
    assert.deepEqual([hi, lo, north, south, bus, basev, lane], [172, 540, 212, 482, 192, 511, 802]);

    // 1) 角色→执行（long）：走 bus → lane → base 三段走道，不使用中列节点区。
    const pb = T.bPreview(skeleton, stB, 'butler');
    const routesB = T.bHopRoutes(skeleton, stB, pb, boxesDefault);
    assert.equal(routesB.length, pb.directions.length);
    assert.deepEqual(routesB.map((r) => r.key), pb.directions.map((_, i) => 'hop-' + i));
    assert.deepEqual(routesB.map((r) => r.other + ':' + r.out + ':' + r.type), pb.directions.map((d) => d.other + ':' + d.out + ':' + d.type));
    const toPaisley = routesB.find((r) => r.other === 'paisley');
    assert.ok(toPaisley && toPaisley.out && toPaisley.type === 'paisley');
    assert.equal(toPaisley.s, 'butler'); assert.equal(toPaisley.t, 'paisley');
    const expLong = [[boxesDefault.butler.x - 4, boxesDefault.butler.b + 2], [boxesDefault.butler.x - 4, bus - 4], [lane - 4, bus - 4], [lane - 4, basev - 4], [boxesDefault.paisley.x - 4, basev - 4], [boxesDefault.paisley.x - 4, boxesDefault.paisley.u - 2]];
    assert.equal(toPaisley.points.length, expLong.length);
    expLong.forEach((p, i) => { near(toPaisley.points[i][0], p[0], 'long 点 ' + i + ' x'); near(toPaisley.points[i][1], p[1], 'long 点 ' + i + ' y'); });
    assert.equal(toPaisley.gate, null);

    // 2) 执行→角色（long 反向）：out=false 的线反转，偏移 +4，数据方向从角色到执行。
    const pp = T.bPreview(skeleton, stB, 'paisley');
    const routesP = T.bHopRoutes(skeleton, stB, pp, boxesDefault);
    const fromButler = routesP.find((r) => r.other === 'butler');
    assert.ok(fromButler && !fromButler.out);
    assert.equal(fromButler.s, 'butler'); assert.equal(fromButler.t, 'paisley');
    const expIn = [[boxesDefault.butler.x + 4, boxesDefault.butler.b + 2], [boxesDefault.butler.x + 4, bus + 4], [lane + 4, bus + 4], [lane + 4, basev + 4], [boxesDefault.paisley.x + 4, basev + 4], [boxesDefault.paisley.x + 4, boxesDefault.paisley.u - 2]];
    expIn.forEach((p, i) => { near(fromButler.points[i][0], p[0], 'in long 点 ' + i + ' x'); near(fromButler.points[i][1], p[1], 'in long 点 ' + i + ' y'); });

    // 3) 角色组内：近邻走 hi+10，远距（> roles 宽 32%）走 hi+22；都落在角色面板下方的走道里。
    const toUser = routesB.find((r) => r.other === 'user');
    assert.ok(toUser && !toUser.out);
    const yNear = hi + 10 + 4;
    near(toUser.points[1][1], yNear); near(toUser.points[2][1], yNear);
    assert.ok(yNear > hi && yNear < north, '组内近邻水平段位于角色行下方走道');
    const pw = T.bPreview(skeleton, stB, 'writer');
    const routesW = T.bHopRoutes(skeleton, stB, pw, boxesDefault);
    const toReviewer = routesW.find((r) => r.other === 'reviewer');
    assert.ok(toReviewer && !toReviewer.out);
    const yFar = hi + 10 + 12 + 4;
    near(toReviewer.points[1][1], yFar); near(toReviewer.points[2][1], yFar);
    assert.ok(Math.abs(boxesDefault.writer.x - boxesDefault.reviewer.x) > R.w * 0.32);

    // 4) 中列节点（属治理组）：从节点靠外一侧边缘引出到面板外侧走道，再上下 bus/base。
    const pr = T.bPreview(skeleton, stB, 'routing');
    const routesR = T.bHopRoutes(skeleton, stB, pr, boxesDefault);
    const rOut = routesR.find((r) => r.other === 'butler');
    assert.ok(rOut && rOut.out && rOut.type === 'constrain');
    const rb = boxesDefault.routing;
    const corridor = rect.govern.r + 7 - 4; // 右侧外缘走道 + out 偏移 -4
    near(rOut.points[0][0], rb.r + 2); near(rOut.points[0][1], rb.y - 4);
    near(rOut.points[1][0], corridor); near(rOut.points[1][1], rb.y - 4);
    near(rOut.points[2][0], corridor); near(rOut.points[2][1], bus - 4);
    // 其反向 read 从角色行引流到 routing 左/右外缘：落在 bus+4。
    const rIn = routesR.find((r) => r.other === 'butler' && !r.out);
    assert.ok(rIn && rIn.type === 'read');
    near(rIn.points[2][1], bus + 4);

    // 5) 同一邻居双向（管家 ↔ 技能工程卡）：去程 -4、回程 +4，两条线在角色下方走道相差 8px。
    const pair = routesB.filter((r) => r.other === 'sd_card');
    assert.equal(pair.length, 2);
    const outRoute = pair.find((r) => r.out); const inRoute = pair.find((r) => !r.out);
    near(outRoute.points[0][0], boxesDefault.butler.x - 4);
    near(inRoute.points[inRoute.points.length - 1][0], boxesDefault.butler.x + 4);
    near(outRoute.points[1][1], bus - 4); near(inRoute.points[inRoute.points.length - 1][1], boxesDefault.butler.b + 2);

    // 6) long + constrain 的门菱形：构造方向验证落在 lane+off 与 (bus+base)/2。
    const fake = { id: 'butler', directions: [{ other: 'paisley', out: true, count: 1, type: 'constrain' }] };
    const gated = T.bHopRoutes(skeleton, stB, fake, boxesDefault);
    assert.equal(gated.length, 1);
    near(gated[0].gate.x, lane - 4); near(gated[0].gate.y, (bus + basev) / 2);
    ok('v7 走线规则：long 三段走道 ±4、组内 hi+10/hi+22、中列外缘走道、双向 8px 分道、门菱形落点');
  }

  /* ========== 三、全预览几何不变量：三态逐节点、正交、不穿任何可见节点框 ========== */
  {
    const states = [
      ['default', stB, 29],
      ['collapsed-govern', T.toggleCollapse(stB, 'govern'), 22],
      ['collapsed-roles', T.toggleCollapse(stB, 'roles'), 23],
      ['collapsed-govern-roles', T.toggleCollapse(T.toggleCollapse(stB, 'govern'), 'roles'), 16],
    ];
    const expectedTotals = { default: 126, 'collapsed-govern': 102, 'collapsed-roles': 60, 'collapsed-govern-roles': 40 };
    let totalRoutes = 0; let totalSegments = 0;
    for (const [label, st, expectedVisible] of states) {
      const vg = T.visibleGraph(skeleton, st);
      assert.equal(vg.nodes.length, expectedVisible, label + ' 可见节点数');
      const boxes = T.bFallbackBoxes(skeleton, st);
      assert.equal(Object.keys(boxes).length, expectedVisible);
      let stateRoutes = 0;
      for (const n of vg.nodes) {
        const preview = T.bPreview(skeleton, st, n.id);
        assert.ok(preview, label + ' ' + n.id + ' 应有预览');
        const snapshot = JSON.stringify({ p: preview, b: boxes });
        const routes = T.bHopRoutes(skeleton, st, preview, boxes);
        assert.equal(JSON.stringify({ p: preview, b: boxes }), snapshot, 'bHopRoutes 不得改动 preview/boxes');
        assert.equal(routes.length, preview.directions.length, `${label} ${n.id} 每条方向应有且仅有一条线`);
        assert.equal(new Set(routes.map((r) => r.key)).size, routes.length, 'key 唯一');
        for (const r of routes) {
          assert.equal(typeof r.count, 'number');
          assert.ok(r.count > 0);
          assert.ok(r.points.length >= 2, `${label} ${n.id}→${r.other} 至少两点`);
          for (let i = 1; i < r.points.length; i += 1) {
            const a = r.points[i - 1]; const b = r.points[i];
            totalSegments += 1;
            assert.ok(close(a[0], b[0]) || close(a[1], b[1]), `${label} ${n.id}→${r.other} 第 ${i} 段应正交：${JSON.stringify(r.points)}`);
            for (const id of Object.keys(boxes)) {
              assert.notEqual(segmentHitsInterior(a, b, boxes[id]), true, `${label} ${n.id}→${r.other} 第 ${i} 段穿过节点框 ${id}：${JSON.stringify(a)}→${JSON.stringify(b)}`);
            }
          }
          // 两端锚点应紧贴源/目标节点框外缘（2px 或 4px 内偏移），而不是从节点中心穿出。
          const src = boxes[r.s]; const dst = boxes[r.t];
          if (src && dst) {
            const p0 = r.points[0]; const p1 = r.points[r.points.length - 1];
            const outSrc = p0[0] < src.l + 1e-6 || p0[0] > src.r - 1e-6 || p0[1] < src.u + 1e-6 || p0[1] > src.b - 1e-6;
            const outDst = p1[0] < dst.l + 1e-6 || p1[0] > dst.r - 1e-6 || p1[1] < dst.u + 1e-6 || p1[1] > dst.b - 1e-6;
            assert.ok(outSrc, `${label} ${n.id}→${r.other} 起点应在源框外缘`);
            assert.ok(outDst, `${label} ${n.id}→${r.other} 终点应在目标框外缘`);
          }
          stateRoutes += 1;
        }
      }
      assert.equal(stateRoutes, expectedTotals[label], label + ' 全预览路线数');
      totalRoutes += stateRoutes;
    }
    assert.equal(totalRoutes, 328, '四态合计路线数');
    console.log(`   previews states=4 total routes=${totalRoutes} segments=${totalSegments}; zero node-interior hits`);
    ok('全预览四态：126/102/60/40 条方向线逐条正交、两端贴外缘、零线段穿入任何可见节点框内部');

    // 缺框降级：源缺失返回空；目标缺失跳过该条；未知节点返回 []。
    assert.equal(T.bHopRoutes(skeleton, stB, T.bPreview(skeleton, stB, 'butler'), {}).length, 0);
    const partial = { butler: boxesDefault.butler };
    assert.equal(T.bHopRoutes(skeleton, stB, T.bPreview(skeleton, stB, 'butler'), partial).length, 0);
    assert.equal(T.bHopRoutes(skeleton, stB, null, boxesDefault).length, 0);
    assert.equal(T.bHopRoutes(skeleton, stB, { id: 'butler', directions: [] }, boxesDefault).length, 0);
    // 自定义实测框（改尺寸/位置）后，走线跟着新框走而不是回退常量。
    const custom = { ...boxesDefault, butler: { ...boxesDefault.butler, x: boxesDefault.butler.x + 30, l: boxesDefault.butler.l + 30, r: boxesDefault.butler.r + 30 } };
    const movedRoute = T.bHopRoutes(skeleton, stB, T.bPreview(skeleton, stB, 'butler'), custom).find((r) => r.other === 'user');
    assert.ok(movedRoute && !movedRoute.out, '管家预览里用户是流入方向');
    near(movedRoute.points[movedRoute.points.length - 1][0], boxesDefault.butler.x + 30 + 4);
    ok('缺框降级返回空/跳过；传入自定义实测框后锚点随框移动');
  }

  console.log(`test_b_hop_routing: ${passed} checks passed (B5 v7 hop routing)`);
} finally {
  client.dispose();
}

// B3a Client 壳与页面冒烟：槽位、locale、样式注入/清理、fetch、A 视图关键文本、live/degraded UI 与源码卫生。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const {
  loadClient, slotEntry, findByClass, findByAttr, textOf, settle,
} = require('./harness.cjs');

const ROOT = path.join(__dirname, '..');
const skeleton = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'skeleton.json'), 'utf8'));
const SOURCE = 'C:\\Agent\\UR\\_工作台\\说明\\小助理卡.md';
const TOPOLOGY_URL = '/inland-empire/topology.json';

let passed = 0;
function ok(name, detail) {
  passed += 1;
  console.log(`ok ${String(passed).padStart(2, '0')} - ${name}${detail ? ' (' + detail + ')' : ''}`);
}

function collectClassNames(tree, bad) {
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
  return bad;
}

function fakeResponse(payload) {
  return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(payload)) };
}

function makePayload(overrides = {}) {
  return {
    pluginVersion: '0.1.2',
    schemaVersion: '1',
    snapshotDate: '2026-12-16',
    source: SOURCE,
    skeleton,
    live: null,
    degraded: [],
    error: null,
    ...overrides,
  };
}

async function openNode(client, view, layerId, nodeId) {
  let tree = client.expand(view.render());
  const reset = findByClass(tree, 'inl-reset')[0];
  if (reset) reset.props.onClick();
  tree = client.expand(view.render());
  const band = findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === layerId);
  assert.ok(band, '找不到层带 ' + layerId);
  band.props.onClick();
  tree = client.expand(view.render());
  const lnode = findByClass(tree, 'inl-lnode').find((b) => b.props['data-node'] === nodeId);
  assert.ok(lnode, '找不到层内节点 ' + nodeId);
  lnode.props.onClick();
  tree = client.expand(view.render());
  return tree;
}

async function main() {
  const { parseAssistants } = await import(pathToFileURL(path.join(ROOT, 'index.js')).href);
  const fixtureText = fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', '小助理卡_20261216.md'), 'utf8');
  const parsed = parseAssistants(fixtureText);
  const liveGood = { assistants: parsed.assistants, edges: parsed.edges };

  /* ---------- 1. 模块壳、双槽、locale、样式 ---------- */
  {
    const requests = [];
    const client = loadClient({
      fetch: async (url) => { requests.push(url); return fakeResponse(makePayload({ live: liveGood })); },
    });
    try {
      assert.equal(client.definition.id, '@local/inland-empire');
      assert.equal(typeof client.definition.factory, 'function');
      assert.deepEqual(Array.from(client.mod.inject), ['slots', 'locale']);
      assert.equal(typeof client.mod.apply, 'function');
      assert.equal(client.components.length, 2, '只注册侧栏项与主页面两个槽位');

      const panel = slotEntry(client.components, 'sidebar.panellist', 'inland-empire');
      assert.ok(panel, '缺少 sidebar.panellist 注册');
      assert.equal(panel.options.name, 'sidebar.panellist');
      assert.equal(panel.options.id, 'inland-empire');
      assert.equal(panel.options.order, 21);
      assert.equal(typeof panel.options.label, 'function');
      assert.equal(panel.options.label(), '内陆帝国');
      assert.equal(typeof panel.component, 'function');
      const icon = client.mount(panel.component).render({ size: 18, active: false });
      assert.equal(icon.type, 'svg');
      assert.equal(icon.props.width, 18);
      assert.equal(icon.props.height, 18);
      assert.equal(icon.props.viewBox, '0 0 16 16');
      assert.equal(icon.props.stroke, 'currentColor');

      const main = slotEntry(client.components, 'main', 'inland-empire');
      assert.ok(main, '缺少 main 注册');
      assert.equal(main.options.name, 'main');
      assert.equal(main.options.key, 'inland-empire');
      assert.equal(typeof main.component, 'function');

      assert.equal(client.localeRegistrations.length, 2, 'locale zh/en 各注册一次');
      assert.deepEqual(client.localeRegistrations.map((r) => [r.namespace, r.lang]), [['inland-empire', 'zh'], ['inland-empire', 'en']]);
      assert.equal(client.localeRegistrations[0].messages.panel, '内陆帝国');
      assert.equal(client.localeRegistrations[1].messages.panel, 'Inland Empire');
      client.setLocale('en');
      assert.equal(panel.options.label(), 'Inland Empire');
      client.setLocale('zh');
      assert.equal(panel.options.label(), '内陆帝国');

      const styles = client.document.head.children.filter((n) => n.tag === 'style');
      assert.equal(styles.length, 1, '样式标签应只有一个');
      assert.equal(styles[0].dataset.inlandEmpireCss, '1');
      const css = styles[0].textContent;
      for (const token of [
        '--dsw-alias-bg-base', '--dsw-alias-bg-layer-1', '--dsw-alias-bg-layer-2', '--dsw-alias-bg-overlay',
        '--dsw-alias-border-l1', '--dsw-alias-border-l2', '--dsw-alias-label-primary', '--dsw-alias-label-secondary',
        '--dsw-alias-brand-primary', '--dsw-alias-state-warn-primary', '--dsw-alias-state-error-primary', '--dsw-specific-sidebar-fill',
      ]) assert.ok(css.includes(token), 'CSS 缺主题 token ' + token);
      assert.ok(css.includes('prefers-reduced-motion: reduce'));
      const fontSizes = [...css.matchAll(/font-size:\s*([0-9.]+)px/g)].map((m) => Number(m[1]));
      assert.ok(fontSizes.length > 0);
      assert.ok(Math.min(...fontSizes) >= 12.5, 'CSS 存在小于 12.5px 的字号');
      const shorthandSizes = [...css.matchAll(/font:\s*[^;]*?([0-9.]+)px\//g)].map((m) => Number(m[1]));
      assert.ok(shorthandSizes.every((n) => n >= 12.5), 'font 简写存在小于 12.5px 的字号');
      const cssClasses = [...new Set([...css.matchAll(/\.([A-Za-z][A-Za-z0-9_-]*)/g)].map((m) => m[1]))];
      assert.deepEqual(cssClasses.filter((c) => !c.startsWith('inl-')), [], 'CSS 存在非 inl- 类选择器');
      assert.equal(css.includes('reviewbar'), false);
      assert.equal(css.includes('app-shell'), false);

      // 重入前移除旧标签；卸载移除
      client.mod.apply(client.ctx);
      const afterReenter = client.document.head.children.filter((n) => n.tag === 'style');
      assert.equal(afterReenter.length, 1, '重入后旧样式标签应被移除');
      assert.equal(afterReenter[0].dataset.inlandEmpireCss, '1');
    } finally {
      client.dispose();
    }
    assert.equal(client.document.head.children.filter((n) => n.tag === 'style').length, 0, '卸载后样式标签应移除');
    ok('模块壳、双槽注册、locale 三参 zh/en、样式注入/重入/卸载与 CSS 规则');
  }

  /* ---------- 2. 首屏加载与 A 全景 ---------- */
  {
    const requests = [];
    const client = loadClient({
      fetch: async (url) => { requests.push(url); return fakeResponse(makePayload({ live: liveGood })); },
    });
    try {
      const main = slotEntry(client.components, 'main', 'inland-empire');
      const view = client.mount(main.component);
      let tree = client.expand(view.render());
      assert.ok(textOf(tree).includes('正在加载内陆帝国拓扑'), '加载占位缺失');
      assert.deepEqual(requests, [TOPOLOGY_URL], '挂载即 fetch /inland-empire/topology.json');
      await settle();
      tree = client.expand(view.render());
      const text = textOf(tree);
      for (const expected of [
        '内陆帝国', 'Inland Empire · DSH 工作流协作架构', 'A 分层全景', 'B 协作网络＋单据', 'C 纯角色协作网',
        '接入路标', '复位视图', '显示回路标注', '回路 12', '关系图例与过滤', '委托/调用', '读取', '回写/产出', '约束与中间节点', '佩斯利受控路线',
        '骨架', '29', '67', '底座与治理', '工作线与路由', '角色与附属', '剧本 · 卡与工序卡', '执行与外部路线', '回写产物',
      ]) assert.ok(text.includes(expected), 'A 全景缺关键文本：' + expected);
      assert.equal(findByClass(tree, 'inl-band').length, 6, '六层全景应为 6 个层带');
      assert.equal(findByClass(tree, 'inl-ov-chip').length, 29, '全景节点小牌应为 29 个');
      const rolesBand = findByClass(tree, 'inl-band').find((b) => b.props['data-layer'] === 'roles');
      assert.equal(findByClass(rolesBand, 'inl-ov-chip').length, 7, '角色层应有 7 个节点小牌');
      for (const band of findByClass(tree, 'inl-band')) {
        assert.equal(band.props.role, 'button');
        assert.equal(band.props.tabIndex, 0);
        assert.equal(typeof band.props.onClick, 'function');
        assert.equal(typeof band.props.onKeyDown, 'function');
      }
      const chips = findByClass(tree, 'inl-ov-chip');
      for (const chip of chips) {
        assert.equal(chip.type, 'span', 'A 小牌应为普通 span');
        assert.equal(chip.props.tabIndex, -1, 'A 小牌 tabIndex 应为 -1');
        assert.equal(chip.props.role, undefined);
        assert.equal(chip.props.onClick, undefined);
      }
      const legendInputs = findByClass(tree, 'inl-lg-item').map((item) => findByAttr(item, 'type', 'checkbox')[0] || findByClass(item, 'inl-lg-check')[0].children[0]);
      assert.equal(legendInputs.length, 5);
      assert.ok(legendInputs.every((input) => input.props.checked === true));
      const countsText = findByClass(tree, 'inl-lg-count').map((el) => textOf(el));
      assert.deepEqual(countsText, ['9', '18', '11', '28', '1']);
      // A/B/C 页签全部启用；接入路标启用
      const viewBtns = findByClass(tree, 'inl-view-btn');
      assert.equal(viewBtns.length, 3);
      assert.equal(viewBtns[0].props.disabled, undefined);
      assert.equal(viewBtns[1].props.disabled, undefined, 'B 协作网络页签应已启用');
      assert.equal(viewBtns[2].props.disabled, undefined, 'C 纯角色协作网页签应已启用');
      assert.ok(viewBtns.every((b) => b.props.role === 'tab'));
      const roadmapBtn = findByClass(tree, 'inl-roadmap-toggle')[0];
      assert.equal(roadmapBtn.props.disabled, undefined, '接入路标按钮应已启用');
      assert.equal(roadmapBtn.props['aria-pressed'], 'false');
      assert.ok(textOf(roadmapBtn).includes('接入路标'));
      // 无评审条/假壳/旧措辞；全部 class 以 inl- 开头；无 dangerouslySetInnerHTML
      assert.equal(text.includes('评审原型'), false);
      assert.equal(text.includes('做法'), false);
      assert.equal(text.includes('原型'), false);
      assert.equal(text.includes('新增'), false);
      assert.equal(findByClass(tree, 'inl-detail-dock').length, 0, '未选中时不应出现详情停靠');
      assert.deepEqual([...collectClassNames(tree, new Set())], [], '渲染树存在非 inl- 类名');
      ok('首屏加载：fetch 命中、A 全景 6 层 29 小牌、角色层 7、小牌非按钮、A/B/C 页签与接入路标启用、无旧措辞');
    } finally {
      client.dispose();
    }
  }

  /* ---------- 3. 网络失败与重试 ---------- */
  {
    let calls = 0;
    const client = loadClient({
      fetch: async (url) => {
        calls += 1;
        assert.equal(url, TOPOLOGY_URL);
        if (calls === 1) throw new Error('模拟网络中断');
        return fakeResponse(makePayload({ live: liveGood }));
      },
    });
    try {
      const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
      let tree = client.expand(view.render());
      await settle();
      tree = client.expand(view.render());
      let text = textOf(tree);
      assert.ok(text.includes('拓扑加载失败'));
      assert.ok(text.includes('模拟网络中断'));
      const retry = findByClass(tree, 'inl-retry')[0];
      assert.ok(retry, '失败态缺重试按钮');
      assert.equal(textOf(retry), '重试');
      retry.props.onClick();
      tree = client.expand(view.render());
      assert.ok(textOf(tree).includes('正在加载内陆帝国拓扑'), '重试后应回到加载态');
      await settle();
      tree = client.expand(view.render());
      assert.equal(calls, 2);
      assert.equal(findByClass(tree, 'inl-band').length, 6, '重试成功后应渲染 A 全景');
      assert.equal(findByClass(tree, 'inl-error-msg').length, 0);
      ok('网络失败显示错误与重试按钮，重试成功后恢复全景');
    } finally {
      client.dispose();
    }
  }

  /* ---------- 4. live 成功：三张卡、小助理卡节点、三附属 ---------- */
  {
    const client = loadClient({ fetch: async () => fakeResponse(makePayload({ live: liveGood })) });
    try {
      const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
      let tree = client.expand(view.render());
      await settle();
      tree = client.expand(view.render());
      assert.equal(findByClass(tree, 'inl-degrade-banner').length, 0, 'live 正常时不应出降级横幅');
      for (const id of ['butler', 'reviewer', 'analyst']) {
        tree = await openNode(client, view, 'roles', id);
        const dock = findByClass(tree, 'inl-detail-dock')[0];
        assert.ok(dock, id + ' 应有详情');
        const dt = textOf(dock);
        const card = parsed.assistants.find((a) => a.name === ({ butler: '管家小助理', reviewer: '审核员小助理', analyst: '数据分析小助理' })[id]);
        assert.ok(card, '夹具中缺卡片 ' + id);
        assert.ok(dt.includes('运行时读取现行源 · 实时字段'), id + ' 缺实时字段标题');
        assert.ok(dt.includes(SOURCE), id + ' 缺源路径');
        assert.ok(dt.includes(card.preset), id + ' 缺实时预设');
        assert.ok(dt.includes(card.role), id + ' 缺实时角色');
        assert.ok(findByClass(findByClass(dock, 'inl-live-block')[0], 'inl-live-degraded').length === 0);
      }
      tree = await openNode(client, view, 'cards', 'cards');
      let dt = textOf(findByClass(tree, 'inl-detail-dock')[0]);
      assert.ok(dt.includes('实时链路与附属'), 'cards 缺实时链路块');
      assert.ok(dt.includes('实时链路（' + liveGood.edges.length + ' 条）'), 'cards 缺链路清单');
      assert.ok(dt.includes(liveGood.edges[0].from + ' → ' + liveGood.edges[0].to + '：' + liveGood.edges[0].note));
      assert.ok(dt.includes('附属'));
      for (const name of ['报告写手小助理', '编辑小助理', '执行小助理']) assert.ok(dt.includes(name), 'cards 附属缺 ' + name);
      for (const [id, target] of [['writer', '报告写手小助理'], ['editor', '编辑小助理'], ['executor', '执行小助理']]) {
        tree = await openNode(client, view, 'roles', id);
        dt = textOf(findByClass(tree, 'inl-detail-dock')[0]);
        assert.ok(dt.includes('相关实时链路'), id + ' 缺相关实时链路块');
        assert.ok(dt.includes('→ ' + target + '：'), id + ' 缺指向自己的实时链路');
      }
      ok('live 成功：三张卡实时字段、cards 实时链路与附属、三附属相关链路');
    } finally {
      client.dispose();
    }
  }

  /* ---------- 5. live=null / degraded：未知与降级文案，骨架仍可读 ---------- */
  {
    const payload = makePayload({
      live: null,
      degraded: [{ file: '小助理卡.md', reason: 'missing', fields: ['assistants', 'edges'] }],
      error: '现行源 小助理卡.md 缺失',
    });
    const client = loadClient({ fetch: async () => fakeResponse(payload) });
    try {
      const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
      let tree = client.expand(view.render());
      await settle();
      tree = client.expand(view.render());
      const text = textOf(tree);
      assert.ok(findByClass(tree, 'inl-degrade-banner').length === 1, '缺页头降级横幅');
      assert.ok(text.includes('未知 · 字段缺失'));
      assert.ok(text.includes('降级指针 · 待核'));
      assert.ok(text.includes('小助理卡.md'));
      assert.equal(findByClass(tree, 'inl-band').length, 6, '降级时骨架仍可读');
      assert.equal(findByClass(tree, 'inl-ov-chip').length, 29);
      tree = await openNode(client, view, 'roles', 'reviewer');
      const dt = textOf(findByClass(tree, 'inl-detail-dock')[0]);
      assert.ok(dt.includes('未知 · 字段缺失'));
      assert.ok(dt.includes('降级指针 · 待核'));
      assert.ok(dt.includes('小助理卡.md'));
      assert.ok(findByClass(tree, 'inl-live-degraded').length >= 1);
      // 其他节点保持静态快照并标待核
      tree = await openNode(client, view, 'product', 'report');
      const dt2 = textOf(findByClass(tree, 'inl-detail-dock')[0]);
      assert.ok(dt2.includes('静态快照 · 待核'));
      assert.equal(dt2.includes('原型'), false);
      ok('degraded：页头与详情出现未知·字段缺失/降级指针·待核/小助理卡.md，骨架 29 节点可读');
    } finally {
      client.dispose();
    }
  }
  {
    const payload = makePayload({
      live: { assistants: liveGood.assistants, edges: liveGood.edges },
      degraded: [{ file: '小助理卡.md', reason: 'empty', fields: ['assistants', 'edges'] }],
      error: '现行源 小助理卡.md 内容为空或未解析出小助理卡',
    });
    const client = loadClient({ fetch: async () => fakeResponse(payload) });
    try {
      const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
      let tree = client.expand(view.render());
      await settle();
      tree = client.expand(view.render());
      const text = textOf(tree);
      assert.ok(findByClass(tree, 'inl-degrade-banner').length === 1, 'degraded 非空时即使带 live 也应标降级');
      assert.ok(text.includes('未知 · 字段缺失') && text.includes('降级指针 · 待核'));
      tree = await openNode(client, view, 'roles', 'butler');
      const dt = textOf(findByClass(tree, 'inl-detail-dock')[0]);
      assert.ok(findByClass(tree, 'inl-live-degraded').length >= 1);
      assert.ok(dt.includes('未知 · 字段缺失') && dt.includes('降级指针 · 待核') && dt.includes('小助理卡.md'));
      ok('degraded 非空（empty）优先于 live：页面与详情按降级呈现');
    } finally {
      client.dispose();
    }
  }

  /* ---------- 6. B 协作网络＋单据：关键文案、9 流向、流向明细与 A/B 页签切换 ---------- */
  {
    const client = loadClient({ fetch: async () => fakeResponse(makePayload({ live: liveGood })) });
    try {
      const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
      let tree = client.expand(view.render());
      await settle();
      tree = client.expand(view.render());
      const tabB = findByClass(tree, 'inl-view-btn').find((b) => b.props['data-variant'] === 'B');
      assert.ok(tabB);
      assert.equal(tabB.props.disabled, undefined);
      tabB.props.onClick();
      tree = client.expand(view.render());
      const root = findByClass(tree, 'inl-root')[0];
      assert.equal(root.props['data-inl-variant'], 'B');
      assert.equal(root.props['data-inl-mode'], 'network');
      const text = textOf(tree);
      for (const expected of ['B 协作网络＋单据', '协作网络总览', '沿箭头读流向', '折叠', '治理与路由', '卡与工序卡', '角色与附属', '执行与外部路线', '回写产物', '显示组间流向明细', '回路 12']) {
        assert.ok(text.includes(expected), 'B 默认缺关键文案：' + expected);
      }
      assert.equal(findByClass(tree, 'inl-b-panel').length, 5);
      assert.equal(findByClass(tree, 'inl-bn').length, 29);
      assert.equal(findByClass(tree, 'inl-b-route').length, 9);
      assert.equal(findByClass(tree, 'inl-flow-tag').length, 9);
      assert.equal(findByClass(tree, 'inl-b-collapse').length, 5);
      const bar = textOf(findByClass(tree, 'inl-bar-right')[0]).replace(/\s+/g, ' ');
      for (const expected of ['显示组间流向明细', '29', '67', '9 条流向', '58', '9']) assert.ok(bar.includes(expected), 'B 顶栏缺：' + expected);
      const collapseBtns = findByClass(tree, 'inl-b-collapse');
      assert.ok(collapseBtns.every((b) => b.props['aria-expanded'] === 'true'));
      const toggle = findByClass(tree, 'inl-flows-toggle')[0];
      assert.ok(toggle);
      assert.equal(toggle.props.checked, false);
      toggle.props.onChange({ target: { checked: true } });
      tree = client.expand(view.render());
      assert.equal(findByClass(tree, 'inl-bf-title').length, 1);
      assert.ok(textOf(findByClass(tree, 'inl-bf-title')[0]).includes('组间流向 · 聚合口径'));
      assert.equal(findByClass(tree, 'inl-bf-row').length, 9);
      assert.equal(findByClass(tree, 'inl-bf-row').reduce((n, r) => n + Number(r.props['data-count']), 0), 58);
      const flowText = textOf(tree);
      for (const expected of ['组内关系 9 / 9 条', '关闭明细回到五组网络，保留折叠状态']) assert.ok(flowText.includes(expected), 'B 流向明细缺：' + expected);
      findByClass(tree, 'inl-view-btn').find((b) => b.props['data-variant'] === 'A').props.onClick();
      tree = client.expand(view.render());
      assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'A');
      assert.equal(findByClass(tree, 'inl-band').length, 6);
      assert.deepEqual([...collectClassNames(tree, new Set())], [], 'B 视图渲染树存在非 inl- 类名');
      ok('B 视图关键文案与控件：五组面板、9 流向、流向明细 9 卡合计 58、A/B 页签互切');
    } finally {
      client.dispose();
    }
  }

  /* ---------- 7. C 纯角色协作网、接入路标与方向键 ---------- */
  {
    const squash = (value) => value.replace(/\s+/g, ' ');
    const client = loadClient({ fetch: async () => fakeResponse(makePayload({ live: liveGood })) });
    try {
      const view = client.mount(slotEntry(client.components, 'main', 'inland-empire').component);
      let tree = client.expand(view.render());
      await settle();
      tree = client.expand(view.render());
      const cTab = findByClass(tree, 'inl-view-btn').find((b) => b.props['data-variant'] === 'C');
      assert.equal(cTab.props.disabled, undefined, 'C 页签应已启用');
      cTab.props.onClick();
      tree = client.expand(view.render());
      assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'C');
      assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'network');
      const cText = squash(textOf(tree));
      for (const expected of ['C 纯角色协作网', '节点 8 个（角色 7 · 外部路线 1，含佩斯利受控路线）· 关系 11 / 11 条', '回路 1 处']) {
        assert.ok(cText.includes(expected), 'C 视图缺关键文案：' + expected);
      }
      assert.equal(findByClass(tree, 'inl-cn').length, 8);
      assert.equal(findByClass(tree, 'inl-edge').length, 11);
      assert.equal(findByClass(tree, 'inl-c-elabel').length, 11);
      assert.equal(findByClass(tree, 'inl-loop-tag').length, 1);
      const cwrap = findByClass(tree, 'inl-c-wrap')[0];
      assert.equal(cwrap.props['data-c-nodes'], 8);
      assert.equal(cwrap.props['data-c-edges'], 11);
      assert.equal(cwrap.props['data-c-drawn'], 11);
      assert.equal(cwrap.props['data-c-loops'], 1);
      const cn = (id) => findByClass(tree, 'inl-cn').find((b) => b.props['data-node'] === id);
      findy: {
        cn('butler').props.onMouseEnter();
        tree = client.expand(view.render());
        assert.equal(findByClass(tree, 'inl-cn').filter((b) => String(b.props.className).includes('inl-dim')).length, 4, 'C 悬停管家应淡化 4 个节点');
        assert.equal(findByClass(tree, 'inl-cn').filter((b) => String(b.props.className).includes('inl-peer')).length, 3, 'C 悬停管家应有 3 个邻居');
        assert.equal(findByClass(tree, 'inl-edge').filter((b) => String(b.props.className).includes('inl-dim')).length, 8, 'C 悬停管家应淡化 8 条边');
        assert.equal(findByClass(tree, 'inl-c-elabel').filter((b) => String(b.props.className).includes('inl-dim')).length, 8, 'C 悬停管家应淡化 8 枚白牌');
        assert.equal(findByClass(tree, 'inl-loop-tag').filter((b) => String(b.props.className).includes('inl-dim')).length, 1, 'C 悬停管家应淡化无关回路徽章');
        cn('butler').props.onMouseLeave();
        tree = client.expand(view.render());
      }
      cn('butler').props.onClick();
      tree = client.expand(view.render());
      assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'zoom');
      assert.equal(findByClass(tree, 'inl-detail-dock').length, 1);
      findByClass(tree, 'inl-btn-cancel')[0].props.onClick();
      tree = client.expand(view.render());
      assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-mode'], 'network');

      // 接入路标（从 C 进入，退出恢复 C 网络）
      const roadmapBtn = findByClass(tree, 'inl-roadmap-toggle')[0];
      roadmapBtn.props.onClick();
      tree = client.expand(view.render());
      const rtext = squash(textOf(tree));
      for (const expected of [
        '接入路标', '退出路标', '加法层 · 独立于基础图与基础牵连清单，不改写二者', '基础图', '29 节点 · 67 边（未变）', '当前高亮',
        '新增工作线', '新增技能 / 工具', '新增小助理或附属', '新增外部受控路线', '新增工作台页面功能',
      ]) assert.ok(rtext.includes(expected), '路标缺关键文案：' + expected);
      assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-roadmap'], '1');
      assert.equal(findByClass(tree, 'inl-roadmap-dock').length, 1);
      assert.equal(findByClass(tree, 'inl-rm-tab').length, 5);
      assert.equal(findByClass(tree, 'inl-rm-tab')[0].props.role, 'tab');
      assert.equal(findByClass(tree, 'inl-band').length, 6);
      for (const band of findByClass(tree, 'inl-band')) {
        assert.equal(band.props.role, undefined, '路标态层带不应有 role=button');
        assert.equal(band.props.tabIndex, undefined, '路标态层带不应可聚焦');
        assert.equal(band.props.onClick, undefined);
      }
      assert.equal(findByClass(tree, 'inl-ov-chip').filter((c) => String(c.props.className).includes('inl-hl')).length, 9);
      findAllCards: {
        const pageTab = findByClass(tree, 'inl-rm-tab').find((t) => t.props['data-add'] === 'page');
        pageTab.props.onClick();
        tree = client.expand(view.render());
        assert.equal(findByClass(tree, 'inl-rm-card').length, 6);
        assert.equal(findByClass(tree, 'inl-ov-chip').filter((c) => String(c.props.className).includes('inl-hl')).length, 8);
        findByClass(tree, 'inl-rm-card')[0].props.onClick();
        tree = client.expand(view.render());
        assert.equal(findByClass(tree, 'inl-ov-chip').filter((c) => String(c.props.className).includes('inl-hl')).length, 2);
        findByClass(tree, 'inl-rm-card')[0].props.onClick();
        tree = client.expand(view.render());
        assert.equal(findByClass(tree, 'inl-ov-chip').filter((c) => String(c.props.className).includes('inl-hl')).length, 8);
      }
      findByClass(tree, 'inl-roadmap-toggle')[0].props.onClick();
      tree = client.expand(view.render());
      assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-roadmap'], '0');
      assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'C');
      assert.equal(findByClass(tree, 'inl-cn').length, 8);
      assert.equal(findByClass(tree, 'inl-roadmap-dock').length, 0);

      // 方向键：ArrowLeft C→B；输入框不拦截
      client.document.dispatchEvent({ type: 'keydown', key: 'ArrowLeft', target: { tagName: 'DIV' }, preventDefault() {}, stopPropagation() {} });
      tree = client.expand(view.render());
      assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'B');
      client.document.dispatchEvent({ type: 'keydown', key: 'ArrowRight', target: { tagName: 'INPUT', type: 'text' }, preventDefault() {}, stopPropagation() {} });
      tree = client.expand(view.render());
      assert.equal(findByClass(tree, 'inl-root')[0].props['data-inl-variant'], 'B', '输入框内方向键不切视图');
      ok('C 视图 8/11/11/1、顶栏口径、悬停淡化与点选缩放；接入路标五类/高亮/单选取消/退出恢复；方向键与输入拦截');
    } finally {
      client.dispose();
    }
    assert.equal(client.document.listenerCount('keydown'), 0, '卸载后方向键监听应清理');
  }

  /* ---------- 8. 源码卫生 ---------- */
  {
    const src = fs.readFileSync(path.join(ROOT, 'client.js'), 'utf8');
    assert.equal(src.includes('dangerouslySetInnerHTML'), false);
    assert.equal(src.includes('iframe'), false);
    assert.equal(src.includes('localStorage'), false);
    assert.equal(src.includes('@deepseek-ai/dsh-client-ui-primitives'), false);
    assert.equal(src.includes('wbk-a-'), false);
    assert.equal(/(^|\n)\s*import\s/.test(src), false, 'client.js 不应有 import 语句');
    assert.ok(src.includes("require('react')"), '只应 require react');
    const requires = [...src.matchAll(/require\(([^)]+)\)/g)].map((m) => m[1]);
    assert.deepEqual(requires, ["'react'"]);
    assert.equal(src.includes('评审原型'), false);
    assert.equal(src.includes('做法'), false);
    for (const term of ['母会话', '母路由', '读活', '停门', '停点', '停：', '加姆洛克', 'Jamrock', '翻箱倒柜']) {
      assert.equal(src.includes(term), false, 'client.js 不应含旧词 ' + term);
    }
    const test = client__testShape();
    for (const name of ['initialState', 'switchVariant', 'resetState', 'toggleCollapse', 'toggleFilter', 'visibleGraph', 'flowData', 'linkage', 'filteredEdgeCount', 'productText']) {
      assert.equal(typeof test[name], 'function', '__test 缺 ' + name);
    }
    ok('源码卫生：无禁包/外链/iframe/localStorage/dangerouslySetInnerHTML/旧词，__test 导出齐备');
  }

  console.log(`smoke_client: ${passed} checks passed (B3a+B3b+B3c)`);
}

function client__testShape() {
  const c = loadClient({ fetch: async () => fakeResponse(makePayload()) });
  try {
    return c.mod.__test || {};
  } finally {
    c.dispose();
  }
}

main().catch((error) => { console.error(error); process.exit(1); });

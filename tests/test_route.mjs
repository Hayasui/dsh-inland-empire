// S3 Host 只读路由：假 webServer 取 apply 注册的处理器，验正常路径、空文本、缺失路径、读取失败与 200/no-store/降级。
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  apply,
  inject,
  createTopologyHandler,
  parseAssistants,
  ASSISTANT_CARD_PATH,
  TOPOLOGY_ROUTE
} from '../index.js';

const readTextFile = rel => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const pkg = JSON.parse(readTextFile('../package.json'));
const skeletonFile = JSON.parse(readTextFile('../data/skeleton.json'));
const FIXTURE_PATH = fileURLToPath(new URL('./fixtures/小助理卡_20261216.md', import.meta.url));
const FIXTURE_TEXT = readFileSync(FIXTURE_PATH, 'utf8');
const FIXED_SOURCE = 'C:\\Agent\\UR\\_工作台\\说明\\小助理卡.md';
const TOP_KEYS = ['pluginVersion', 'schemaVersion', 'snapshotDate', 'source', 'skeleton', 'live', 'degraded', 'error'];
const SKELETON_KEYS = ['layers', 'groups', 'nodes', 'edges', 'roadmap', 'short'];
const EXPECTED_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

let passed = 0;
function ok(name) {
  passed++;
  console.log(`ok ${String(passed).padStart(2, '0')} - ${name}`);
}

function makeRes() {
  return {
    code: 0,
    headers: null,
    body: '',
    writeHead(code, headers) { this.code = code; this.headers = headers; },
    end(chunk) { this.body = chunk; },
  };
}

async function call(handler, req = { url: TOPOLOGY_ROUTE, method: 'GET' }) {
  const res = makeRes();
  let thrown = null;
  try {
    await handler(req, res);
  } catch (error) {
    thrown = error;
  }
  let data = null;
  if (!thrown) data = JSON.parse(res.body);
  return { res, thrown, data };
}

function completeSkeleton(sk) {
  const out = {};
  for (const key of SKELETON_KEYS) out[key] = sk[key];
  return out;
}

function assertEnvelope(res, data, label) {
  assert.equal(res.code, 200, `${label}: 状态码 200`);
  assert.deepEqual(res.headers, EXPECTED_HEADERS, `${label}: content-type 与 cache-control`);
  assert.deepEqual(Object.keys(data), TOP_KEYS, `${label}: 顶层键序固定`);
  assert.equal(data.pluginVersion, pkg.version, `${label}: pluginVersion 等于 package 版本`);
  assert.equal(data.schemaVersion, '1');
  assert.equal(data.snapshotDate, '2026-12-16');
  assert.equal(data.source, FIXED_SOURCE);
  assert.deepEqual(Object.keys(data.skeleton), SKELETON_KEYS);
  assert.deepEqual(data.skeleton, completeSkeleton(skeletonFile), `${label}: skeleton 为随包六键骨架`);
  assert.equal(Object.keys(data.skeleton.nodes).length, 29);
  assert.equal(data.skeleton.edges.length, 67);
}

// 假 ctx：同旧 test_assistants_route.mjs 的 effect / webServer.register 形状。
const routes = new Map();
const effectCalls = [];
const ctx = {
  effect(cb, label) {
    effectCalls.push(label);
    const cleanup = cb();
    return typeof cleanup === 'function' ? cleanup : () => {};
  },
  webServer: {
    register(options) {
      routes.set(options.path, options);
      return () => { routes.delete(options.path); };
    },
  },
};

const cleanup = apply(ctx);
const route = routes.get(TOPOLOGY_ROUTE);
const productionHandler = route && route.handler;
ok('apply：inject 仅 webServer，注册一条 exact 只读路由并返回清理函数');

assert.deepEqual(inject, ['webServer']);
assert.equal(typeof apply, 'function');
assert.equal(typeof cleanup, 'function');
assert.equal(routes.size, 1);
assert.equal(route.kind, 'exact');
assert.equal(route.path, '/inland-empire/topology.json');
assert.equal(TOPOLOGY_ROUTE, '/inland-empire/topology.json');
assert.equal(typeof productionHandler, 'function');
assert.equal(effectCalls.length, 1);
assert.equal(String(effectCalls[0]).includes('inland-empire'), true);

// 正常路径：生产处理器直接走固定现行源路径
{
  const { res, thrown, data } = await call(productionHandler);
  assert.equal(thrown, null, '处理器不抛异常');
  assertEnvelope(res, data, 'normal');
  assert.equal(data.error, null);
  assert.deepEqual(data.degraded, []);
  assert.notEqual(data.live, null);
  assert.deepEqual(Object.keys(data.live), ['assistants', 'edges'], 'live 不含多余字段');
  assert.equal(data.live.assistants.length, 3);
  assert.ok(data.live.edges.length >= 6);
  assert.ok(data.live.assistants.every(card => card.id && card.name));
  console.log(`   normal route: ${res.code} cards=${data.live.assistants.length} edges=${data.live.edges.length} version=${data.pluginVersion}`);
  ok('正常路径：200、头正确、骨架 29/67、live 3 卡≥6 链路、degraded=[]、error=null');
}

// 夹具注入：cardPath 换冻结夹具，live 与 parseAssistants(夹具) 一致
{
  assert.equal(ASSISTANT_CARD_PATH, FIXED_SOURCE);
  const handler = createTopologyHandler({ cardPath: FIXTURE_PATH });
  const { res, thrown, data } = await call(handler);
  assert.equal(thrown, null);
  assertEnvelope(res, data, 'fixture');
  assert.equal(data.error, null);
  assert.deepEqual(data.degraded, []);
  const parsed = parseAssistants(FIXTURE_TEXT);
  assert.deepEqual(data.live, { assistants: parsed.assistants, edges: parsed.edges });
  ok('夹具注入：cardPath 指向冻结夹具时 live 与 parseAssistants(夹具) 一致');

  const injected = createTopologyHandler({ cardPath: 'X:\\不存在的路径\\小助理卡.md', readText: () => FIXTURE_TEXT });
  const injectedResult = await call(injected);
  assert.equal(injectedResult.thrown, null);
  assertEnvelope(injectedResult.res, injectedResult.data, 'readText injection');
  assert.deepEqual(injectedResult.data.live, { assistants: parsed.assistants, edges: parsed.edges });
  ok('readText 注入：工厂优先使用注入的读文本函数');
}

// 空文本 / 空白 / 无卡片文本 → empty 降级
for (const emptyText of ['', '  \n\t\n', '# 只有标题\n- 没有卡片\n']) {
  const handler = createTopologyHandler({ readText: () => emptyText });
  const { res, thrown, data } = await call(handler);
  assert.equal(thrown, null, 'empty: 处理器不抛异常');
  assertEnvelope(res, data, 'empty');
  assert.equal(data.live, null);
  assert.deepEqual(data.degraded, [{ file: '小助理卡.md', reason: 'empty', fields: ['assistants', 'edges'] }]);
  assert.equal(typeof data.error, 'string');
  assert.ok(data.error.length > 0, 'error 非空');
}
{
  const { res, data } = await call(createTopologyHandler({ readText: () => '' }));
  console.log(`   empty: ${res.code} degraded=${JSON.stringify(data.degraded)} live=${data.live} error=${JSON.stringify(data.error)}`);
}
ok('空文本与解析出 0 张卡：200、reason=empty、live=null、error 非空、骨架仍 29/67');

// 不存在的路径 → missing 降级（默认读文件，不注入 readText）
{
  const missingPath = fileURLToPath(new URL('./fixtures/__不存在的小助理卡__.md', import.meta.url));
  assert.equal(existsSync(missingPath), false, '测试用缺失路径确实不存在');
  const handler = createTopologyHandler({ cardPath: missingPath });
  const { res, thrown, data } = await call(handler);
  assert.equal(thrown, null, 'missing: 处理器不抛异常');
  assertEnvelope(res, data, 'missing');
  assert.equal(data.live, null);
  assert.deepEqual(data.degraded, [{ file: '小助理卡.md', reason: 'missing', fields: ['assistants', 'edges'] }]);
  assert.equal(typeof data.error, 'string');
  assert.ok(data.error.length > 0);
  console.log(`   missing: ${res.code} degraded=${JSON.stringify(data.degraded)} live=${data.live} error=${JSON.stringify(data.error)}`);
  ok('缺失路径：200、reason=missing、live=null、error 非空、骨架仍 29/67');
}

// 读取异常 → unreadable 降级
{
  const handler = createTopologyHandler({
    readText: async () => {
      const error = new Error('permission denied');
      error.code = 'EACCES';
      throw error;
    },
  });
  const { res, thrown, data } = await call(handler);
  assert.equal(thrown, null, 'unreadable: 处理器不抛异常');
  assertEnvelope(res, data, 'unreadable');
  assert.equal(data.live, null);
  assert.deepEqual(data.degraded, [{ file: '小助理卡.md', reason: 'unreadable', fields: ['assistants', 'edges'] }]);
  assert.equal(typeof data.error, 'string');
  assert.ok(data.error.length > 0);
  console.log(`   unreadable: ${res.code} degraded=${JSON.stringify(data.degraded)} live=${data.live} error=${JSON.stringify(data.error)}`);
  ok('读取异常：200、reason=unreadable、live=null、error 非空、骨架仍 29/67');
}

// 静态边界：生产路径不靠环境变量
{
  const source = readTextFile('../index.js');
  assert.equal(source.includes('process.env'), false, 'index.js 不读环境变量');
  assert.equal(source.includes('DSH_WORKBENCH'), false, 'index.js 不引用旧 workbench 环境变量');
  assert.equal(source.includes('/workbench/assistants.json'), false, '不占用旧路由');
  assert.ok(source.includes("export const inject = ['webServer']"));
  assert.ok(source.includes('ctx.webServer.register'));
  ok('静态边界：不读环境变量、不注册旧路由、保留 inject 与 webServer.register');
}

cleanup();
assert.equal(routes.size, 0, '清理函数释放路由');
console.log(`test_route: ${passed} checks passed (S3 route; pluginVersion ${pkg.version})`);

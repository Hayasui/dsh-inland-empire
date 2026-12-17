#!/usr/bin/env node
// 从 v7 终稿 HTML 的 <script> 数据段提取骨架常量，按唯一批准差异替换术语后，
// 写出 data/skeleton.json（六键）与 tests/fixtures/skeleton-v7.json（七键，含 cRoles）。
// 用法：node tools/extract-skeleton.mjs [v7 HTML 路径]
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const HERE = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = resolve(HERE, '..');
const V7_PATH = process.argv[2] || 'C:\\Agent\\UR\\小助理面板改造\\_scratch\\原型_20261216\\inland_empire_prototype_v7_final.html';
const V7_SHA256 = '35320c46e23314fa144c133c72d3df9e7e3a0bf3b26f6861f6b9761f815692d1';
const V7_BYTES = 212835;
const FROM = '继承母会话';
const TO = '继承父会话';
const EXPECTED_REPLACEMENTS = 7;
const START_MARK = 'const R = String.raw;';
const END_MARK = '\nconst shortOf =';

const sha256 = buf => createHash('sha256').update(buf).digest('hex');

const htmlBuf = readFileSync(V7_PATH);
const html = htmlBuf.toString('utf8');
if (htmlBuf.length !== V7_BYTES || sha256(htmlBuf) !== V7_SHA256) {
  throw new Error(`v7 原型与基线不符：${htmlBuf.length} 字节，SHA-256 ${sha256(htmlBuf)}`);
}

const startAt = html.indexOf(START_MARK);
const endAt = html.indexOf(END_MARK, startAt);
if (startAt < 0 || endAt < 0 || html.indexOf(START_MARK, startAt + 1) >= 0 || html.indexOf(END_MARK, endAt + 1) >= 0) {
  throw new Error('v7 数据段边界定位失败或标记不唯一');
}
const segment = html.slice(startAt, endAt);
const sandbox = Object.create(null);
vm.createContext(sandbox);
const raw = vm.runInContext(
  `${segment}\n;({ LAYERS, GROUPS, C_ROLES, NODES, EDGES, ROADMAP, SHORT })`,
  sandbox,
  { filename: 'inland_empire_prototype_v7_final.data-segment.js' }
);

// 跨 realm 归一化成普通 JSON 值，键序保持。
const original = JSON.parse(JSON.stringify({
  layers: raw.LAYERS,
  groups: raw.GROUPS,
  cRoles: raw.C_ROLES,
  nodes: raw.NODES,
  edges: raw.EDGES,
  roadmap: raw.ROADMAP,
  short: raw.SHORT
}));

const sanity = {
  layers: original.layers.length,
  groups: Object.keys(original.groups).length,
  cRoles: original.cRoles.length,
  nodes: Object.keys(original.nodes).length,
  edges: original.edges.length,
  roadmap: original.roadmap.length,
  short: Object.keys(original.short).length
};
if (sanity.layers !== 6 || sanity.groups !== 5 || sanity.cRoles !== 8 || sanity.nodes !== 29 || sanity.edges !== 67 || sanity.roadmap !== 5 || sanity.short !== 67) {
  throw new Error('提取出的 v7 常量形状与预期不符：' + JSON.stringify(sanity));
}

function countHits(value, needle) {
  let n = 0;
  const walk = v => {
    if (typeof v === 'string') {
      let i = v.indexOf(needle);
      while (i >= 0) { n++; i = v.indexOf(needle, i + 1); }
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') for (const k of Object.keys(v)) { if (k.includes(needle)) throw new Error('命中出现在对象键上：' + k); walk(v[k]); }
  };
  walk(value);
  return n;
}

function replaceInStrings(value, from, to, hits) {
  if (typeof value === 'string') {
    const parts = value.split(from);
    if (parts.length > 1) { hits.count += parts.length - 1; return parts.join(to); }
    return value;
  }
  if (Array.isArray(value)) return value.map(v => replaceInStrings(v, from, to, hits));
  if (value && typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value)) {
      if (k.includes(from)) throw new Error('待替换术语出现在对象键上：' + k);
      out[k] = replaceInStrings(value[k], from, to, hits);
    }
    return out;
  }
  return value;
}

const fromBefore = countHits(original, FROM);
const toBefore = countHits(original, TO);
if (fromBefore !== EXPECTED_REPLACEMENTS) {
  throw new Error(`「${FROM}」出现 ${fromBefore} 处，与批准的 ${EXPECTED_REPLACEMENTS} 处不符`);
}
const hits = { count: 0 };
const replaced = replaceInStrings(original, FROM, TO, hits);
if (hits.count !== EXPECTED_REPLACEMENTS) throw new Error(`实际替换 ${hits.count} 处，与批准的 ${EXPECTED_REPLACEMENTS} 处不符`);
const fromAfter = countHits(replaced, FROM);
const toAfter = countHits(replaced, TO);
if (fromAfter !== 0 || toAfter !== toBefore + hits.count) throw new Error('替换后计数校验失败');

const pick = (obj, keys) => { const out = {}; for (const k of keys) out[k] = obj[k]; return out; };
const skeleton = pick(replaced, ['layers', 'groups', 'nodes', 'edges', 'roadmap', 'short']);
const fixture = pick(replaced, ['layers', 'groups', 'cRoles', 'nodes', 'edges', 'roadmap', 'short']);
const originalSkeleton = pick(original, ['layers', 'groups', 'nodes', 'edges', 'roadmap', 'short']);

const skeletonText = JSON.stringify(skeleton, null, 2) + '\n';
const fixtureText = JSON.stringify(fixture, null, 2) + '\n';
const skeletonPath = resolve(PKG_ROOT, 'data', 'skeleton.json');
const fixturePath = resolve(PKG_ROOT, 'tests', 'fixtures', 'skeleton-v7.json');
writeFileSync(skeletonPath, skeletonText, 'utf8');
writeFileSync(fixturePath, fixtureText, 'utf8');

const report = {
  source: V7_PATH,
  sourceBytes: htmlBuf.length,
  sourceSha256: sha256(htmlBuf),
  segment: { startLine: html.slice(0, startAt).split('\n').length, endLine: html.slice(0, endAt).split('\n').length, bytes: Buffer.byteLength(segment, 'utf8') },
  extractedCounts: sanity,
  originalConstantsSha256: sha256(JSON.stringify(original)),
  originalSkeletonTextSha256: sha256(JSON.stringify(originalSkeleton, null, 2) + '\n'),
  replacement: { from: FROM, to: TO, fromOccurrencesBefore: fromBefore, toOccurrencesBefore: toBefore, replaced: hits.count, fromOccurrencesAfter: fromAfter, toOccurrencesAfter: toAfter },
  outputs: {
    'data/skeleton.json': { bytes: Buffer.byteLength(skeletonText, 'utf8'), sha256: sha256(skeletonText), keys: Object.keys(skeleton) },
    'tests/fixtures/skeleton-v7.json': { bytes: Buffer.byteLength(fixtureText, 'utf8'), sha256: sha256(fixtureText), keys: Object.keys(fixture) }
  }
};
console.log(JSON.stringify(report, null, 2));

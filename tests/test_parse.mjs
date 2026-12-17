// S3 解析：冻结夹具（只校验字节、哈希与解析结果，不抄正文）＋旧 test_assistants.mjs 全部断言＋迁移语义补充。
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseAssistants, readField, ASSISTANT_CARD_PATH } from '../index.js';

const FIXTURE_SHA256 = 'b30153790fa41f0f78e875fbe4c28167db6de4231f78b14bea15ed6fe508f216';
const FIXTURE_BYTES = 10310;
const FIXED_SOURCE = 'C:\\Agent\\UR\\_工作台\\说明\\小助理卡.md';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok ${String(passed).padStart(2, '0')} - ${name}`);
}

const buf = readFileSync(fileURLToPath(new URL('./fixtures/小助理卡_20261216.md', import.meta.url)));
const actualHash = createHash('sha256').update(buf).digest('hex');
const sheet = parseAssistants(buf.toString('utf8'));

check('冻结夹具完整性：10,310 字节，SHA-256 与基线一致', () => {
  assert.equal(buf.length, FIXTURE_BYTES);
  assert.equal(actualHash, FIXTURE_SHA256);
});

check('旧 test_assistants.mjs 全部断言：三张卡、≥6 链路、三附属只在链路、字段齐备', () => {
  assert.equal(sheet.assistants.length, 3, '小助理应为 3 张，实际 ' + sheet.assistants.length);
  assert.ok(sheet.edges.length >= 6, '链路至少 6 条，实际 ' + sheet.edges.length);

  const names = sheet.assistants.map((card) => card.name);
  for (const expected of ['管家小助理', '审核员小助理', '数据分析小助理']) {
    assert.ok(names.includes(expected), '缺少 ' + expected);
  }
  for (const moved of ['报告写手小助理', '编辑小助理', '执行小助理']) {
    assert.ok(!names.includes(moved), moved + ' 不该再进卡片区');
    assert.ok(sheet.edges.some((edge) => edge.to === moved), moved + ' 该在链路里出现');
  }

  const ids = sheet.assistants.map((card) => card.id);
  assert.equal(new Set(ids).size, ids.length, '代号有重复：' + ids.join('、'));

  for (const card of sheet.assistants) {
    assert.ok(card.name, '有卡片没名字');
    assert.ok(card.id, card.name + ' 没有代号');
    assert.ok(card.role, card.name + ' 缺角色');
    assert.ok(Array.isArray(card.rules) && card.rules.length > 0, card.name + ' 缺规则');
    assert.ok(Array.isArray(card.tools) && card.tools.length > 0, card.name + ' 缺工具');
    assert.ok(card.preset, card.name + ' 缺预设');
    assert.ok(card.limits, card.name + ' 缺边界');
  }

  const root = sheet.assistants.find((card) => card.id === 'root');
  assert.equal(root.name, '管家小助理');
  assert.ok(root.rules.length >= 4, '管家规则至少 4 条，实际 ' + root.rules.length);
  assert.ok(root.tools.includes('子 agent'), '管家工具里没有子 agent');
  assert.ok(root.mode.includes('判定工作线'), '管家模式里没有判定工作线');

  assert.ok(sheet.edges.every((edge) => edge.from && edge.to), '有链路缺端点');
  assert.ok(sheet.edges.some((edge) => edge.from === '审核员小助理' && edge.to === '报告写手小助理'), '缺少审核员派写手那条');
  assert.ok(sheet.edges.some((edge) => edge.from === '管家小助理' && edge.to === '执行小助理'), '缺少管家派执行那条');
});

check('解析结果形状：回固定源路径，链路字段完整', () => {
  assert.equal(ASSISTANT_CARD_PATH, FIXED_SOURCE);
  assert.equal(sheet.source, FIXED_SOURCE);
  assert.deepEqual(Object.keys(sheet).sort(), ['assistants', 'edges', 'source']);
  for (const edge of sheet.edges) {
    assert.deepEqual(Object.keys(edge).sort(), ['from', 'note', 'noteExternal', 'to']);
    for (const key of ['from', 'to', 'note', 'noteExternal']) assert.equal(typeof edge[key], 'string');
  }
  for (const card of sheet.assistants) {
    assert.ok(Array.isArray(card.rules));
    assert.ok(Array.isArray(card.tools));
  }
});

check('空文本与空白文本：返回 0 张卡、0 条链路，source 仍为固定路径', () => {
  for (const text of ['', '   \n\t\n']) {
    const empty = parseAssistants(text);
    assert.equal(empty.assistants.length, 0);
    assert.equal(empty.edges.length, 0);
    assert.equal(empty.source, FIXED_SOURCE);
  }
});

check('迁移语义：缺代号补 a1…、规则按序累积、工具按顿号逗号分号切、外部上级拆分', () => {
  const synthetic = [
    '## 小助理',
    '### 甲卡',
    '- 角色：测试角色',
    '- 规则：第一条',
    '- 工具：shell、文件,检索；todo',
    '- 规则: 第二条',
    '### 乙卡',
    '- 预设：tester',
    '- 工具：文件',
    '- 规则：只有一条',
    '## 链路',
    '- 甲卡 → 乙卡：官方说明｜外部上级：外部说明',
    '- 甲卡 -> 乙卡：仅说明',
    '- 乙卡 → 丙卡',
    '## 其他',
    '- 规则：不应进入卡片',
    '- 工具：不该读',
  ].join('\n');
  const parsed = parseAssistants(synthetic);
  assert.equal(parsed.source, FIXED_SOURCE);
  assert.equal(parsed.assistants.length, 2);
  assert.equal(parsed.assistants[0].name, '甲卡');
  assert.equal(parsed.assistants[0].id, 'a1');
  assert.equal(parsed.assistants[0].role, '测试角色');
  assert.deepEqual(parsed.assistants[0].rules, ['第一条', '第二条']);
  assert.deepEqual(parsed.assistants[0].tools, ['shell', '文件', '检索', 'todo']);
  assert.equal(parsed.assistants[1].name, '乙卡');
  assert.equal(parsed.assistants[1].id, 'a2');
  assert.equal(parsed.assistants[1].preset, 'tester');
  assert.equal(parsed.assistants[1].role, undefined, '其他小节不进入卡片');
  assert.deepEqual(parsed.assistants[1].tools, ['文件']);
  assert.deepEqual(parsed.assistants[1].rules, ['只有一条']);
  assert.equal(parsed.edges.length, 3);
  assert.deepEqual(parsed.edges[0], { from: '甲卡', to: '乙卡', note: '官方说明', noteExternal: '外部说明' });
  assert.deepEqual(parsed.edges[1], { from: '甲卡', to: '乙卡', note: '仅说明', noteExternal: '' });
  assert.deepEqual(parsed.edges[2], { from: '乙卡', to: '丙卡', note: '', noteExternal: '' });
});

check('readField：全角与半角冒号、缺冒号与空键', () => {
  assert.deepEqual(readField('预设：butler'), ['预设', 'butler']);
  assert.deepEqual(readField('预设: butler'), ['预设', 'butler']);
  assert.equal(readField('没有冒号'), undefined);
  assert.equal(readField('：缺键'), undefined);
});

console.log(`test_parse: ${passed} checks passed (S3 fixture ${buf.length} bytes, sha256 ${actualHash}; parsed ${sheet.assistants.length} cards, ${sheet.edges.length} edges)`);

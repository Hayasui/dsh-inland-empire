/**
 * Host half of the Inland Empire bundle.
 *
 * 只读路由 GET /inland-empire/topology.json：
 * - 骨架随包：[layers, groups, nodes, edges, roadmap, short] 读自 ./data/skeleton.json；
 * - 运行时读取现行源：固定只读 C:\Agent\UR\_工作台\说明\小助理卡.md（三张卡、附属与链路）；
 * - 现行源缺失、读取失败或为空时仍回 200，保留骨架，live 为 null 并在 degraded 标明原因；
 * - 不写盘、不缓存到磁盘、不抛未捕获异常。
 */
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/** 固定生产现行源路径；测试要换输入请用 createTopologyHandler 注入，不读环境变量。 */
export const ASSISTANT_CARD_PATH = 'C:\\Agent\\UR\\_工作台\\说明\\小助理卡.md';
export const TOPOLOGY_ROUTE = '/inland-empire/topology.json';
export const SCHEMA_VERSION = '1';
export const SNAPSHOT_DATE = '2026-12-16';

const CARD_FILE = '小助理卡.md';
const CARD_FIELDS = ['assistants', 'edges'];
const SKELETON_KEYS = ['layers', 'groups', 'nodes', 'edges', 'roadmap', 'short'];
const SKELETON_PATH = fileURLToPath(new URL('./data/skeleton.json', import.meta.url));
const PACKAGE_PATH = fileURLToPath(new URL('./package.json', import.meta.url));

/** Split one `- 键：值` line at the first full-width or ASCII colon.（自 workbench-panel 迁入） */
export function readField(line) {
  const full = line.indexOf('：');
  const ascii = line.indexOf(':');
  const at = full >= 0 && (ascii < 0 || full < ascii) ? full : ascii;
  if (at <= 0) return undefined;
  const key = line.slice(0, at).trim();
  const value = line.slice(at + 1).trim();
  if (!key) return undefined;
  return [key, value];
}

/**
 * Parse the assistant cards file into `{ assistants, edges, source }`.
 *
 * 自 workbench-panel/index.js 语义原样迁入：
 * - `## 小助理` 下每个 `### ` 是一张卡，`- 键：值` 是字段；规则可写多行按顺序累积；
 * - 工具按顿号、逗号、分号切；缺代号按出现顺序补 `a1…`；
 * - `## 链路` 每行 `上级 → 下级：说明`，`｜外部上级：` 拆 note / noteExternal；
 * - 其余小节忽略；空文本返回 assistants: []、edges: []。
 */
export function parseAssistants(text) {
  const assistants = [];
  const edges = [];
  let section = '';
  let current;

  const splitList = (value) => String(value || '')
    .split(/[、,，;；]/)
    .map((item) => item.trim())
    .filter(Boolean);

  /** 文件里写中文键，出去一律用英文键，客户端只认一套。 */
  const KEYS = {
    代号: 'id',
    预设: 'preset',
    角色: 'role',
    模式: 'mode',
    派谁: 'dispatch',
    由谁派: 'dispatcher',
    边界: 'limits',
    来源: 'source',
    规则: 'rules',
    工具: 'tools',
  };

  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      if (line.startsWith('## ')) {
        section = line.slice(3).trim();
        current = undefined;
      } else if (line.startsWith('### ') && section === '小助理') {
        current = { name: line.slice(4).trim(), rules: [], tools: [] };
        assistants.push(current);
      }
      continue;
    }
    if (line.startsWith('>')) continue;
    if (!line.startsWith('- ')) continue;

    if (section === '链路') {
      const hit = line.slice(2).match(/^(.+?)\s*(?:→|->)\s*(.+?)\s*(?:：|:)\s*(.*)$/)
        || line.slice(2).match(/^(.+?)\s*(?:→|->)\s*(.+)$/);
      if (hit) {
        const rawNote = (hit[3] || '').trim();
        // 一条链路可以写两种上级：`…：官方说明｜外部上级：外部说明`。
        // 没写外部说明时，两边共用同一段。
        const split = rawNote.split(/[｜|]\s*外部上级\s*[：:]/);
        edges.push({
          from: hit[1].trim(),
          to: hit[2].trim(),
          note: (split[0] || '').trim(),
          noteExternal: (split[1] || '').trim(),
        });
      }
      continue;
    }

    if (section !== '小助理' || !current) continue;
    const field = readField(line.slice(2));
    if (!field) continue;
    const key = KEYS[field[0]] || field[0];
    const value = field[1];
    if (key === 'rules') current.rules.push(value);
    else if (key === 'tools') current.tools = splitList(value);
    else current[key] = value;
  }

  for (let index = 0; index < assistants.length; index += 1) {
    if (!assistants[index].id) assistants[index].id = 'a' + (index + 1);
  }

  return { assistants, edges, source: ASSISTANT_CARD_PATH };
}

/** 本包版本号，读自 package.json；每次请求现读，随包版本更新。 */
function readPluginVersion() {
  try {
    return String(JSON.parse(readFileSync(PACKAGE_PATH, 'utf8')).version || '');
  } catch {
    return '';
  }
}

/** 随包骨架：只取固定六键。 */
function loadSkeleton() {
  const raw = JSON.parse(readFileSync(SKELETON_PATH, 'utf8'));
  const skeleton = {};
  for (const key of SKELETON_KEYS) skeleton[key] = raw[key];
  return skeleton;
}

const defaultReadText = (cardPath) => readFile(cardPath, 'utf8');

/** 降级片段：live 置 null，degraded 指明文件、原因与字段，error 写非空说明。 */
function degrade(reason, error) {
  const detail = error && error.message ? error.message : (error ? String(error) : '');
  const messages = {
    missing: `现行源 ${CARD_FILE} 缺失`,
    unreadable: `现行源 ${CARD_FILE} 读取失败`,
    empty: `现行源 ${CARD_FILE} 内容为空或未解析出小助理卡`,
  };
  const suffix = reason === 'empty' || !detail ? '' : `：${detail}`;
  return {
    live: null,
    degraded: [{ file: CARD_FILE, reason, fields: CARD_FIELDS.slice() }],
    error: messages[reason] + suffix,
  };
}

async function buildPayload(cardPath, readText) {
  const base = {
    pluginVersion: readPluginVersion(),
    schemaVersion: SCHEMA_VERSION,
    snapshotDate: SNAPSHOT_DATE,
    source: ASSISTANT_CARD_PATH,
    skeleton: loadSkeleton(),
  };

  let text;
  try {
    text = await readText(cardPath);
  } catch (error) {
    const missing = Boolean(error && (error.code === 'ENOENT' || error.code === 'ENOTDIR'));
    return { ...base, ...degrade(missing ? 'missing' : 'unreadable', missing ? null : error) };
  }

  let parsed;
  try {
    parsed = parseAssistants(text == null ? '' : String(text));
  } catch (error) {
    return { ...base, ...degrade('unreadable', error) };
  }
  if (parsed.assistants.length === 0) return { ...base, ...degrade('empty', null) };

  return {
    ...base,
    live: { assistants: parsed.assistants, edges: parsed.edges },
    degraded: [],
    error: null,
  };
}

/**
 * 可注入夹具的处理器工厂（仅测试用）：cardPath 默认固定生产路径，readText 默认异步读文件。
 * 生产处理器由 apply() 用默认参数创建，不读环境变量。
 */
export function createTopologyHandler(options = {}) {
  const cardPath = options.cardPath === undefined ? ASSISTANT_CARD_PATH : options.cardPath;
  const readText = options.readText === undefined ? defaultReadText : options.readText;

  return async function topologyHandler(req, res) {
    let payload;
    try {
      payload = await buildPayload(cardPath, readText);
    } catch (error) {
      let pluginVersion = '';
      let skeleton;
      try { pluginVersion = readPluginVersion(); } catch { pluginVersion = ''; }
      try { skeleton = loadSkeleton(); } catch {
        skeleton = { layers: [], groups: {}, nodes: {}, edges: [], roadmap: [], short: {} };
      }
      payload = {
        pluginVersion,
        schemaVersion: SCHEMA_VERSION,
        snapshotDate: SNAPSHOT_DATE,
        source: ASSISTANT_CARD_PATH,
        skeleton,
        ...degrade('unreadable', error),
      };
    }
    res.writeHead(200, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    });
    res.end(JSON.stringify(payload));
  };
}

const productionHandler = createTopologyHandler();

export const inject = ['webServer'];

export function apply(ctx) {
  return ctx.effect(
    () => ctx.webServer.register({
      kind: 'exact',
      path: TOPOLOGY_ROUTE,
      handler: productionHandler,
    }),
    'inland-empire: topology route'
  );
}

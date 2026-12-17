// 内陆帝国 Client 测试桩：伪 React（hooks + 挂载重渲染）、伪 document/window、slots/locale/layout 假服务。
'use strict';
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const clientPath = path.join(__dirname, '..', 'client.js');
const MEMO = Symbol.for('react.memo');

function unwrap(type) {
  while (type && type.$$typeof === MEMO) type = type.type;
  return type;
}

function typeName(node) {
  const type = unwrap(node && node.type);
  return typeof type === 'string' ? type : (type && (type.displayName || type.name)) || '';
}

function listeners() {
  const byType = new Map();
  return {
    addEventListener(type, callback) {
      if (!byType.has(type)) byType.set(type, new Set());
      byType.get(type).add(callback);
    },
    removeEventListener(type, callback) {
      const set = byType.get(type);
      if (set) set.delete(callback);
    },
    dispatchEvent(event) {
      for (const callback of [...(byType.get(event.type) || [])]) callback(event);
      return !(event && event.defaultPrevented);
    },
    listenerCount(type) {
      return (byType.get(type) || new Set()).size;
    },
  };
}

function fakeStorage() {
  const entries = new Map();
  return {
    getItem(key) { return entries.has(String(key)) ? entries.get(String(key)) : null; },
    setItem(key, value) { entries.set(String(key), String(value)); },
    removeItem(key) { entries.delete(String(key)); },
  };
}

function fakeDocument() {
  function createElement(tag) {
    return {
      tag,
      dataset: {},
      children: [],
      parentNode: null,
      style: {},
      textContent: '',
      appendChild(node) {
        if (node.remove) node.remove();
        this.children.push(node);
        node.parentNode = this;
        return node;
      },
      remove() {
        if (!this.parentNode) return;
        const siblings = this.parentNode.children;
        const at = siblings.indexOf(this);
        if (at >= 0) siblings.splice(at, 1);
        this.parentNode = null;
      },
      focus() {},
      querySelectorAll() { return []; },
    };
  }

  const head = createElement('head');
  const body = createElement('body');
  function querySelectorAll(selector) {
    const match = /^([a-z]+)?(?:\[data-([a-z-]+)\])?$/.exec(selector);
    if (!match) return [];
    const [, tag, attribute] = match;
    const key = attribute ? attribute.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()) : null;
    return [...head.children, ...body.children].filter((node) =>
      (!tag || node.tag === tag) && (!key || Object.prototype.hasOwnProperty.call(node.dataset, key)));
  }
  const doc = {
    ...listeners(),
    documentElement: { dataset: {} },
    head,
    body,
    hidden: false,
    activeElement: null,
    createElement,
    querySelectorAll,
    querySelector: (selector) => querySelectorAll(selector)[0] || null,
  };
  return doc;
}

function sameDeps(previous, next) {
  return Boolean(previous && next && previous.length === next.length
    && next.every((value, index) => Object.is(value, previous[index])));
}

function fakeReact(effects, disposers) {
  let active;

  function hook(init) {
    if (!active) throw new Error('Render a mounted component before calling hooks');
    const index = active.index++;
    if (!(index in active.hooks)) active.hooks[index] = init();
    return active.hooks[index];
  }

  function scheduleEffect(queue, run, deps) {
    const slot = hook(() => ({}));
    if (effects !== 'all') return;
    if (deps !== undefined && sameDeps(slot.deps, deps)) return;
    active[queue].push(() => {
      if (typeof slot.cleanup === 'function') slot.cleanup();
      const cleanup = run();
      slot.cleanup = typeof cleanup === 'function' ? cleanup : undefined;
      slot.deps = deps;
    });
  }

  const React = {
    Fragment: Symbol.for('react.fragment'),
    createElement(type, props, ...children) {
      const elementProps = { ...(props || {}) };
      if (children.length === 1) elementProps.children = children[0];
      else if (children.length > 1) elementProps.children = children;
      return { type, props: elementProps, children };
    },
    memo: (type, compare = null) => ({ $$typeof: MEMO, type, compare }),
    useState(init) {
      const slot = hook(() => {
        const state = { value: typeof init === 'function' ? init() : init };
        state.update = (next) => {
          state.value = typeof next === 'function' ? next(state.value) : next;
        };
        return state;
      });
      return [slot.value, slot.update];
    },
    useRef(initial) {
      return hook(() => ({ current: initial }));
    },
    useMemo(compute, deps) {
      const slot = hook(() => ({}));
      if (!sameDeps(slot.deps, deps)) {
        slot.value = compute();
        slot.deps = deps;
      }
      return slot.value;
    },
    useCallback(callback, deps) {
      const slot = hook(() => ({}));
      if (!sameDeps(slot.deps, deps)) {
        slot.value = callback;
        slot.deps = deps;
      }
      return slot.value;
    },
    useEffect(run, deps) { scheduleEffect('passive', run, deps); },
    useLayoutEffect(run, deps) { scheduleEffect('layout', run, deps); },
  };

  function mount(type) {
    const renderType = unwrap(type);
    const fiber = { hooks: [], index: 0, layout: [], passive: [] };
    disposers.push(() => {
      for (const slot of fiber.hooks) {
        if (slot && typeof slot.cleanup === 'function') slot.cleanup();
      }
    });
    return {
      render(props = {}) {
        fiber.index = 0;
        fiber.layout = [];
        fiber.passive = [];
        const previous = active;
        active = fiber;
        let node;
        try {
          node = renderType(props);
        } finally {
          active = previous;
        }
        for (const run of [...fiber.layout, ...fiber.passive]) run();
        return node;
      },
    };
  }

  return { React, mount };
}

function fakeLocale() {
  const registrations = [];
  const store = new Map();
  let activeLocale = 'zh';
  const locale = {
    register(namespace, lang, messages) {
      registrations.push({ namespace, lang, messages });
      store.set(namespace + ':' + lang, messages);
      let disposed = false;
      return () => {
        if (disposed) return;
        disposed = true;
        store.delete(namespace + ':' + lang);
      };
    },
    bind(namespace) {
      return (key) => {
        const messages = store.get(namespace + ':' + activeLocale);
        return messages && typeof messages[key] === 'string' ? messages[key] : '';
      };
    },
    getLocale() { return { active: activeLocale }; },
  };
  return {
    locale,
    registrations,
    setLocale(lang) { activeLocale = lang; },
    getLocale() { return activeLocale; },
  };
}

function loadClient({
  fetch = async (url) => { throw new Error('Unexpected fetch in client test: ' + url); },
  effects = 'all',
  document: documentOverride,
  locale: localeOverride,
  context,
} = {}) {
  const disposers = [];
  const components = [];
  const effectsRun = [];
  const { React, mount } = fakeReact(effects, disposers);
  const localeFake = fakeLocale();
  const document = documentOverride !== undefined ? documentOverride : fakeDocument();
  let definition;
  const window = {
    ...listeners(),
    __ModuleLoader__: { load(value) { definition = value; } },
    localStorage: fakeStorage(),
    location: { reload() {} },
    innerWidth: 1440,
    innerHeight: 900,
  };

  function expand(node) {
    if (Array.isArray(node)) return node.map(expand);
    if (!node || typeof node !== 'object') return node;
    if (typeof unwrap(node.type) === 'function') return expand(mount(node.type).render(node.props));
    return { ...node, children: (node.children || []).map(expand) };
  }

  let owner = null;
  const ctx = {
    layout: { selectPanel() {} },
    locale: localeOverride !== undefined ? localeOverride : localeFake.locale,
    effect(run, label) {
      if (effects !== 'all') return undefined;
      effectsRun.push(label);
      const cleanup = run();
      if (typeof cleanup === 'function') disposers.push(cleanup);
      return cleanup;
    },
    slots: {
      inject(slot, run) {
        const previous = owner;
        owner = slot;
        try { run(); } finally { owner = previous; }
      },
      register(options, component) {
        const entry = { owner, options, component };
        components.push(entry);
        return () => {
          const index = components.indexOf(entry);
          if (index >= 0) components.splice(index, 1);
        };
      },
    },
    ...(context || {}),
  };

  function dispose() {
    while (disposers.length) {
      const cleanup = disposers.pop();
      try { cleanup(); } catch (error) { /* 清理留待测试观察 */ }
    }
  }

  try {
    vm.runInNewContext(readFileSync(clientPath, 'utf8'), {
      window,
      document,
      fetch,
      console,
      AbortController,
      Event: typeof Event === 'function' ? Event : undefined,
      CustomEvent: typeof CustomEvent === 'function' ? CustomEvent : undefined,
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
    }, { filename: clientPath });
    if (!definition) throw new Error('模块没有调用 __ModuleLoader__.load');
    if (definition.id !== '@local/inland-empire') throw new Error('模块 id 不符：' + definition.id);
    if (typeof definition.factory !== 'function') throw new Error('factory 不是函数');
    const mod = definition.factory((name) => {
      if (name === 'react') return React;
      throw new Error('未知模块 ' + name);
    });
    if (typeof mod.apply !== 'function') throw new Error('factory 返回对象没有 apply');
    mod.apply(ctx);
    return {
      definition, mod, ctx, components, window, document, mount, expand, effectsRun, effects: effectsRun,
      localeRegistrations: localeFake.registrations, setLocale: localeFake.setLocale, getLocale: localeFake.getLocale,
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

async function withClient(options, run) {
  const client = loadClient(options);
  try {
    return await run(client);
  } finally {
    client.dispose();
  }
}

function slotComponent(components, name, key) {
  const entry = components.find(({ options }) => options && options.name === name && (options.id || options.key) === key);
  return entry ? entry.component : undefined;
}

function slotEntry(components, name, key) {
  return components.find(({ options }) => options && options.name === name && (options.id || options.key) === key);
}

function findAll(node, matches, found = []) {
  if (!node || typeof node !== 'object') return found;
  if (!Array.isArray(node) && matches(node)) found.push(node);
  const children = Array.isArray(node) ? node : (node.children || []);
  for (const child of children) findAll(child, matches, found);
  return found;
}

function findByClass(node, name) {
  return findAll(node, (element) => {
    const cls = element.props && element.props.className;
    return typeof cls === 'string' && cls.split(/\s+/).includes(name);
  });
}

function findByAttr(node, attr, value) {
  return findAll(node, (element) => element.props && element.props[attr] === value);
}

function textOf(node) {
  if (Array.isArray(node)) return node.map(textOf).join(' ');
  if (node && typeof node === 'object') return textOf(node.children || []);
  return typeof node === 'string' || typeof node === 'number' ? String(node) : '';
}

async function settle() {
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
}

module.exports = {
  loadClient, withClient, typeName, slotComponent, slotEntry,
  findAll, findByClass, findByAttr, textOf, settle,
};

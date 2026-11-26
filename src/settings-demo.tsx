// 设置中心 / 配置弹窗的独立演示页：不依赖扩展环境，方便在浏览器里调细节

import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { SettingsCenter } from './components/SettingsCenter';
import { ThemeManager, SANS } from './theme';
import { injectFonts } from './fonts';
import { initI18n } from './i18n';
import type { SyncState } from './sync/targets';
import type { SyncTarget } from './sync/providers';

/* --- 1. 模拟扩展 API ---------------------------------------------------- */

type Listener = (changes: Record<string, { newValue?: unknown }>, area: string) => void;

const FIELDS_FULL: Record<string, string> = {
  commentId: 'fld_cid01',
  body: 'fld_body02',
  url: 'fld_url03',
  pageTitle: 'fld_title04',
  site: 'fld_site05',
  selector: 'fld_selector06',
  domPath: 'fld_path07',
  elementText: 'fld_text08',
  component: 'fld_comp09',
  createdAt: 'fld_time10',
  snapshot: 'fld_shot11',
  status: 'fld_status12',
};

const FIELDS_PARTIAL: Record<string, string> = {
  commentId: 'fld_cid01',
  body: 'fld_body02',
  url: 'fld_url03',
};

function makeTarget(overrides: Partial<SyncTarget> & Pick<SyncTarget, 'id' | 'name'>): SyncTarget {
  const now = Date.now();
  return {
    providerId: 'wecom',
    enabled: true,
    webhookUrl: 'https://qyapi.weixin.qq.com/cgi-bin/wedoc/smartsheet/webhook?key=demo',
    fields: FIELDS_FULL,
    includeSnapshot: true,
    stripQuery: true,
    timeoutMs: 10000,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

const SEED: SyncState = {
  version: 2,
  defaultId: 't_main',
  targets: [
    makeTarget({
      id: 't_main',
      name: '走查-主表',
      webhookUrl: 'https://qyapi.weixin.qq.com/cgi-bin/wedoc/smartsheet/webhook?key=main1234567890',
    }),
    makeTarget({
      id: 't_event',
      name: '活动页走查',
      webhookUrl: 'https://qyapi.weixin.qq.com/cgi-bin/wedoc/smartsheet/webhook?key=event0987654321',
      fields: FIELDS_PARTIAL,
      includeSnapshot: false,
    }),
  ],
};

const store: Record<string, unknown> = {
  'delab-sync-targets': new URLSearchParams(location.search).get('empty') === '1'
    ? { version: 2, defaultId: null, targets: [] }
    : SEED,
};
const listeners: Listener[] = [];

const stubChrome = {
  storage: {
    local: {
      get: async (keys?: string | string[] | null) => {
        if (keys == null) return { ...store };
        const list = Array.isArray(keys) ? keys : [keys];
        const result: Record<string, unknown> = {};
        for (const key of list) if (key in store) result[key] = store[key];
        return result;
      },
      set: async (items: Record<string, unknown>) => {
        const changes: Record<string, { newValue?: unknown }> = {};
        for (const [key, value] of Object.entries(items)) {
          store[key] = value;
          changes[key] = { newValue: value };
        }
        listeners.forEach(fn => fn(changes, 'local'));
      },
      remove: async (keys: string | string[]) => {
        const list = Array.isArray(keys) ? keys : [keys];
        const changes: Record<string, { newValue?: unknown }> = {};
        for (const key of list) {
          delete store[key];
          changes[key] = {};
        }
        listeners.forEach(fn => fn(changes, 'local'));
      },
    },
    onChanged: {
      addListener: (fn: Listener) => listeners.push(fn),
      removeListener: (fn: Listener) => {
        const index = listeners.indexOf(fn);
        if (index >= 0) listeners.splice(index, 1);
      },
    },
  },
  runtime: {
    getURL: (path = '') => path,
    getManifest: () => ({ version: '0.6.0-demo' }),
    sendMessage: async () => ({ ok: true, recordId: 'rec_demo_0001' }),
  },
};

// 普通网页里 window.chrome 已存在且不可重新定义，优先补全它的属性
try {
  Object.defineProperty(window, 'chrome', { value: stubChrome, configurable: true });
} catch {
  const existing = (window as unknown as { chrome?: Record<string, unknown> }).chrome;
  if (existing) Object.assign(existing, stubChrome);
}
injectFonts();
void initI18n();

/* --- 2. 演示页 --------------------------------------------------------- */

const themeManager = new ThemeManager();

function clickByText(selector: string, text: string): boolean {
  const button = Array.from(document.querySelectorAll<HTMLButtonElement>(selector))
    .find(item => item.textContent?.trim() === text);
  if (!button) return false;
  button.click();
  return true;
}

function App() {
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [theme, setTheme] = useState(themeManager.getTheme());

  const toggleTheme = () => {
    themeManager.toggle();
    setTheme(themeManager.getTheme());
  };

  const openEditor = () => {
    if (!settingsOpen) setSettingsOpen(true);
    setTimeout(() => {
      document.querySelector<HTMLButtonElement>('.dl-stl-row .dl-stl-caret')?.click();
      setTimeout(() => clickByText('.dl-stl-menu button', '编辑'), 80);
    }, 60);
  };

  const openAdd = () => {
    if (!settingsOpen) setSettingsOpen(true);
    setTimeout(() => {
      clickByText('.dl-stl-btn', '+ 添加文档');
      setTimeout(() => clickByText('.dl-stl-menu button', '企业微信'), 80);
    }, 80);
  };

  const closeTop = () => {
    const editorClose = document.querySelector<HTMLButtonElement>('.dl-ste-close');
    if (editorClose) {
      editorClose.click();
      return;
    }
    document.querySelector<HTMLButtonElement>('.dl-sc-close')?.click();
  };

  return (
    <div style={{ minHeight: '100%', fontFamily: SANS }}>
      <style>{`
        /* 演示页把层级压到常规范围：Trae 的选元素浮层通常用最大 z-index，
           弹窗若也占 2147483647 会盖住选中层，导致点不中元素 */
        .dl-sc-modal { z-index: 1000 !important; }
        .dl-sc-editor-modal { z-index: 1100 !important; }
        .demo-bar {
          position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%);
          z-index: 1200; display: flex; align-items: center; gap: 6px;
          padding: 6px; border-radius: 10px;
          background: var(--delab-elevated, #ffffff);
          border: 1px solid var(--delab-border-strong, rgba(0,0,0,0.16));
          box-shadow: var(--delab-shadow, 0 12px 32px rgba(0,0,0,0.24));
          white-space: nowrap;
        }
        .demo-bar button {
          appearance: none; height: 26px; padding: 0 9px; border-radius: 6px;
          border: 1px solid var(--delab-border, rgba(0,0,0,0.08));
          background: var(--delab-field-bg, #ffffff);
          color: var(--delab-text, #141416);
          font-family: ${SANS}; font-size: 11px; cursor: pointer;
        }
        .demo-bar button:hover { background: var(--delab-row-hover, rgba(0,0,0,0.045)); }
        .demo-bar .demo-label {
          padding: 0 4px; font-size: 10px; color: var(--delab-text-tertiary, #8a8a90);
        }
      `}</style>

      <div className="demo-bar">
        <span className="demo-label">设置 Demo</span>
        <button type="button" onClick={() => setSettingsOpen(true)}>设置列表</button>
        <button type="button" onClick={openEditor}>配置弹窗</button>
        <button type="button" onClick={openAdd}>新增文档</button>
        <button type="button" onClick={closeTop}>关闭弹窗</button>
        <button type="button" onClick={toggleTheme}>{theme === 'dark' ? '亮色' : '暗色'}</button>
      </div>

      {settingsOpen && <SettingsCenter open onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}

const container = document.getElementById('root');
if (container) createRoot(container).render(<App />);

// 设置中心：左栏导航 + 右栏内容；弹窗形态（插件内）与整页形态（选项页）共用

import { useCallback, useEffect, useState } from 'react';
import { SANS, ThemeManager } from '../theme';
import { CloseIcon } from './Icon';
import { SyncTargetsView } from './SyncTargetsView';
import { SyncTargetEditor } from './SyncTargetEditor';
import { LOCALES, setLocale, useI18n, type Locale } from '../i18n';
import {
  createTarget,
  readSyncState,
  withTarget,
  withTargetEnabled,
  withoutTarget,
  writeSyncState,
  type SyncState,
} from '../sync/targets';
import type { SyncProviderId, SyncTarget } from '../sync/providers';

type Section = 'general' | 'sync';

/** 设置中心与工作区共用同一份 localStorage，不需要额外实例 */
const themeManager = new ThemeManager();

export function SettingsCenter({
  variant = 'modal', open = true, onClose,
}: {
  variant?: 'modal' | 'page';
  open?: boolean;
  onClose?: () => void;
}) {
  const { t, locale } = useI18n();
  const [section, setSection] = useState<Section>('general');
  const [state, setState] = useState<SyncState | null>(null);
  const [editing, setEditing] = useState<{ target: SyncTarget; isNew: boolean } | null>(null);
  const [theme, setTheme] = useState(() => themeManager.getTheme());

  // 主题可能被其他实例（如演示页的开关）修改，这里保持下拉同步
  useEffect(() => themeManager.subscribe(() => setTheme(themeManager.getTheme())), []);

  useEffect(() => {
    if (!open) return;
    void readSyncState().then(setState);
  }, [open]);

  // 关闭设置时一并收起编辑弹窗，避免下次打开自动回到编辑态
  useEffect(() => {
    if (!open) setEditing(null);
  }, [open]);

  useEffect(() => {
    const active = editing !== null || (variant === 'modal' && open);
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      if (editing) {
        setEditing(null);
        return;
      }
      onClose?.();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [editing, variant, open, onClose]);

  const persist = useCallback(async (next: SyncState) => {
    setState(next);
    await writeSyncState(next);
  }, []);

  const startAdd = (providerId: SyncProviderId) => {
    setEditing({ target: createTarget(providerId), isNew: true });
  };

  const save = async (target: SyncTarget) => {
    if (!state) return;
    await persist(withTarget(state, target));
    setEditing(null);
  };

  const remove = async (target: SyncTarget) => {
    if (!state) return;
    if (!window.confirm(t('sync.deleteConfirm', { name: target.name }))) return;
    await persist(withoutTarget(state, target.id));
    setEditing(null);
  };

  const toggle = async (id: string, enabled: boolean) => {
    if (!state) return;
    await persist(withTargetEnabled(state, id, enabled));
  };

  const setDefault = async (id: string) => {
    if (!state) return;
    await persist({ ...state, defaultId: id });
  };

  const NAV: Array<{ id: Section; label: string }> = [
    { id: 'general', label: t('nav.general') },
    { id: 'sync', label: t('nav.sync') },
  ];

  const body = (
    <div className="dl-sc" data-variant={variant}>
      <style>{`
        .dl-sc { display: flex; min-height: 0; height: 100%; width: 100%; color: var(--delab-text, #141416); font-family: ${SANS}; }
        .dl-sc * { box-sizing: border-box; }
        .dl-sc-nav {
          flex: 0 0 180px; min-height: 0; display: flex; flex-direction: column;
          padding: 14px 8px;
          border-right: 1px solid var(--delab-border, rgba(0,0,0,0.08));
          background: var(--delab-bg, #f5f5f6);
        }
        .dl-sc-nav button {
          appearance: none; display: flex; align-items: center; gap: 8px; width: 100%;
          height: 30px; padding: 0 8px; margin-bottom: 2px;
          border: none; border-radius: 6px; background: transparent;
          color: var(--delab-text-secondary, #57575e); font-family: ${SANS}; font-size: 11.5px;
          text-align: left; cursor: pointer;
        }
        .dl-sc-nav button:hover { background: var(--delab-row-hover, rgba(0,0,0,0.045)); color: var(--delab-text, #141416); }
        .dl-sc-nav button[data-active='true'] {
          background: var(--delab-sel, rgba(0,0,0,0.07)); color: var(--delab-text, #141416); font-weight: 600;
        }
        .dl-sc-content {
          flex: 1 1 auto; min-width: 0; min-height: 0; display: flex; flex-direction: column;
          background: var(--delab-bg, #f5f5f6);
        }
        .dl-sc-modal {
          position: fixed; inset: 0; z-index: 2147483647; display: flex;
          align-items: center; justify-content: center; padding: 24px;
          background: var(--delab-overlay, rgba(0, 0, 0, 0.32)); backdrop-filter: blur(2px);
        }
        .dl-sc-card {
          width: min(960px, 100%); height: min(620px, calc(100vh - 48px));
          display: flex; flex-direction: column; overflow: hidden; border-radius: 12px;
          background: var(--delab-bg, #f5f5f6);
          box-shadow: var(--delab-shadow, 0 12px 32px rgba(0,0,0,0.24));
        }
        .dl-sc-head {
          flex: none; display: flex; align-items: center; gap: 8px;
          height: 44px; padding: 0 10px 0 16px;
          background: var(--delab-elevated, #ffffff);
          border-bottom: 1px solid var(--delab-border, rgba(0,0,0,0.08));
        }
        .dl-sc-head-title { font-size: 12px; font-weight: 600; letter-spacing: -0.01em; }
        .dl-sc-close {
          appearance: none; margin-left: auto; width: 26px; height: 26px; display: inline-flex;
          align-items: center; justify-content: center; padding: 0; border: none; border-radius: 6px;
          background: transparent; color: var(--delab-text-secondary, #57575e); cursor: pointer;
        }
        .dl-sc-close:hover { background: var(--delab-row-hover, rgba(0,0,0,0.045)); color: var(--delab-text, #141416); }
        .dl-sc-main { flex: 1 1 auto; min-height: 0; display: flex; }
        .dl-sc-editor-modal {
          position: fixed; inset: 0; z-index: 2147483648; display: flex;
          align-items: center; justify-content: center; padding: 24px;
          background: var(--delab-overlay, rgba(0, 0, 0, 0.32)); backdrop-filter: blur(2px);
        }
        .dl-sc-editor-card {
          width: min(560px, 100%); max-height: min(620px, calc(100vh - 48px));
          display: flex; flex-direction: column; overflow: hidden; border-radius: 12px;
          background: var(--delab-bg, #f5f5f6);
          box-shadow: var(--delab-shadow, 0 12px 32px rgba(0,0,0,0.24));
        }
        .dl-gen { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 20px 24px 24px; }
        .dl-gen-title { margin-bottom: 18px; font-size: 16px; font-weight: 600; letter-spacing: -0.01em; }
        .dl-gen-section {
          margin: 0 2px 8px; font-size: 11px; font-weight: 600;
          color: var(--delab-text-secondary, #57575e);
        }
        .dl-gen-card {
          overflow: hidden; border-radius: 10px;
          border: 1px solid var(--delab-border, rgba(0,0,0,0.08));
          background: var(--delab-elevated, #ffffff);
        }
        .dl-gen-row {
          display: flex; align-items: center; gap: 16px;
          padding: 11px 14px;
          border-bottom: 1px solid var(--delab-border, rgba(0,0,0,0.08));
        }
        .dl-gen-row:last-child { border-bottom: none; }
        .dl-gen-text { min-width: 0; flex: 1 1 auto; }
        .dl-gen-label { font-size: 12px; font-weight: 600; }
        .dl-gen-desc { margin-top: 2px; font-size: 10.5px; line-height: 1.5; color: var(--delab-text-tertiary, #8a8a90); }
        .dl-gen-select { position: relative; flex: none; display: flex; align-items: center; }
        .dl-gen-select select {
          appearance: none; height: 30px; min-width: 126px; padding: 0 26px 0 10px;
          border: 1px solid transparent; border-radius: 7px;
          background: var(--delab-sel, rgba(0,0,0,0.07)); color: var(--delab-text, #141416);
          font-family: ${SANS}; font-size: 11px; cursor: pointer; outline: none;
          transition: background 0.12s ease;
        }
        .dl-gen-select select:hover {
          background: var(--delab-border, rgba(0,0,0,0.08));
        }
        .dl-gen-select svg {
          position: absolute; right: 9px; top: 50%; transform: translateY(-50%);
          pointer-events: none; color: var(--delab-text-tertiary, #8a8a90);
        }
      `}</style>

      <nav className="dl-sc-nav">
        {NAV.map(item => (
          <button
            key={item.id}
            type="button"
            data-active={section === item.id}
            onClick={() => { setSection(item.id); setEditing(null); }}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="dl-sc-content">
        {section === 'general' ? (
          <div className="dl-gen">
            <h1 className="dl-gen-title">{t('general.title')}</h1>
            <div className="dl-gen-section">{t('general.basic')}</div>
            <div className="dl-gen-card">
              <div className="dl-gen-row">
                <div className="dl-gen-text">
                  <div className="dl-gen-label">{t('general.theme')}</div>
                  <div className="dl-gen-desc">{t('general.themeDesc')}</div>
                </div>
                <div className="dl-gen-select">
                  <select
                    value={theme}
                    onChange={event => {
                      themeManager.setTheme(event.target.value as 'light' | 'dark');
                      setTheme(themeManager.getTheme());
                    }}
                    aria-label={t('general.theme')}
                  >
                    <option value="dark">{t('general.themeDark')}</option>
                    <option value="light">{t('general.themeLight')}</option>
                  </select>
                  <svg width="9" height="9" viewBox="0 0 48 48" fill="none" stroke="currentColor"
                    strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M14 20L24 30L34 20" />
                  </svg>
                </div>
              </div>
              <div className="dl-gen-row">
                <div className="dl-gen-text">
                  <div className="dl-gen-label">{t('general.language')}</div>
                  <div className="dl-gen-desc">{t('general.languageDesc')}</div>
                </div>
                <div className="dl-gen-select">
                  <select
                    value={locale}
                    onChange={event => setLocale(event.target.value as Locale)}
                    aria-label={t('general.language')}
                  >
                    {LOCALES.map(item => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))}
                  </select>
                  <svg width="9" height="9" viewBox="0 0 48 48" fill="none" stroke="currentColor"
                    strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M14 20L24 30L34 20" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        ) : !state ? (
          <div style={{ padding: 20, fontSize: 11, color: 'var(--delab-text-tertiary, #8a8a90)' }}>
            {t('settings.loading')}
          </div>
        ) : (
          <SyncTargetsView
            state={state}
            onAdd={startAdd}
            onEdit={target => setEditing({ target, isNew: false })}
            onToggle={(id, enabled) => { void toggle(id, enabled); }}
            onSetDefault={id => { void setDefault(id); }}
            onDelete={target => { void remove(target); }}
            onRefresh={() => { void readSyncState().then(next => { if (next) setState(next); }); }}
          />
        )}
      </div>
    </div>
  );

  const editorOverlay = editing ? (
    <div
      className="dl-sc-editor-modal"
      onMouseDown={event => {
        if (event.target === event.currentTarget) setEditing(null);
      }}
    >
      <div
        className="dl-sc-editor-card"
        role="dialog"
        aria-modal="true"
        aria-label={editing.isNew ? t('editor.addTitle') : t('editor.editTitle')}
      >
        <SyncTargetEditor
          modal
          target={editing.target}
          isNew={editing.isNew}
          onSave={target => { void save(target); }}
          onCancel={() => setEditing(null)}
        />
      </div>
    </div>
  ) : null;

  if (variant === 'page') {
    return open ? <>{body}{editorOverlay}</> : null;
  }

  if (!open) return null;

  return (
    <>
      <div
        className="dl-sc-modal"
        onMouseDown={event => {
          if (event.target === event.currentTarget) onClose?.();
        }}
      >
        <div className="dl-sc-card" role="dialog" aria-modal="true" aria-label={t('settings.title')}>
          <header className="dl-sc-head">
            <span className="dl-sc-head-title">{t('settings.title')}</span>
            <button type="button" className="dl-sc-close" onClick={onClose} title={t('common.close')} aria-label={t('common.close')}>
              <CloseIcon size={13} />
            </button>
          </header>
          <div className="dl-sc-main">{body}</div>
        </div>
      </div>
      {editorOverlay}
    </>
  );
}

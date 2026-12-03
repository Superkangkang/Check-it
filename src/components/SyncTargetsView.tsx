// 同步文档列表：页面大标题 + 管理卡片（标题/说明/添加按钮 + 行式列表 / 空状态占位）

import { useEffect, useRef, useState } from 'react';
import { MONO, SANS } from '../theme';
import {
  PROVIDERS,
  PROVIDER_LIST,
  type SyncProviderId,
  type SyncResult,
  type SyncTarget,
} from '../sync/providers';
import type { SyncState } from '../sync/targets';
import { providerLabel, useI18n } from '../i18n';

export function SyncTargetsView({
  state, onAdd, onEdit, onToggle, onSetDefault, onDelete, onRefresh,
}: {
  state: SyncState;
  onAdd: (providerId: SyncProviderId) => void;
  onEdit: (target: SyncTarget) => void;
  onToggle: (id: string, enabled: boolean) => void;
  onSetDefault: (id: string) => void;
  onDelete: (target: SyncTarget) => void;
  onRefresh?: () => void;
}) {
  const { t } = useI18n();
  const [addOpen, setAddOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const addRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => {
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
  }, []);

  useEffect(() => {
    if (!addOpen && !openMenu) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (addOpen && addRef.current?.contains(target as Node)) return;
      if (openMenu && target?.closest?.('.dl-stl-rowmenu')) return;
      setAddOpen(false);
      setOpenMenu(null);
    };
    document.addEventListener('mousedown', onDown, true);
    return () => document.removeEventListener('mousedown', onDown, true);
  }, [addOpen, openMenu]);

  const notify = (ok: boolean, text: string) => {
    setBanner({ ok, text });
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
    bannerTimer.current = setTimeout(() => setBanner(null), 4000);
  };

  const test = async (target: SyncTarget) => {
    if (testingId) return;
    setOpenMenu(null);
    setTestingId(target.id);
    try {
      const result = await chrome.runtime.sendMessage({
        type: 'SYNC_TEST_TARGET',
        target,
      }) as SyncResult | undefined;
      if (!result) notify(false, t('sync.noResponse'));
      else if (result.ok) {
        const id = result.recordId ? ` · ${result.recordId}` : '';
        notify(true, `${t('sync.testOk', { name: target.name })}${id}`);
      } else {
        notify(false, t('sync.testFail', { name: target.name, message: result.message }));
      }
    } catch {
      notify(false, t('sync.sendFail'));
    } finally {
      setTestingId(null);
    }
  };

  return (
    <div className="dl-stl">
      <style>{`
        .dl-stl { color: var(--delab-text, #141416); font-family: ${SANS}; font-size: 12px; width: 100%; height: 100%; display: flex; flex-direction: column; min-height: 0; overflow-y: auto; }
        .dl-stl * { box-sizing: border-box; }

        .dl-stl-pagehead { flex: none; padding: 20px 24px 14px; }
        .dl-stl-pagehead h1 {
          margin: 0; font-size: 20px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.3;
        }

        .dl-stl-card {
          flex: 0 0 auto; min-height: 0; margin: 0 24px 20px;
          display: flex; flex-direction: column; overflow: hidden;
          border-radius: 12px;
          background: var(--delab-elevated, #ffffff);
          border: 1px solid var(--delab-border, rgba(0,0,0,0.08));
        }
        .dl-stl-cardhead {
          flex: none; display: flex; align-items: flex-start; gap: 12px;
          padding: 14px 16px;
          border-bottom: 1px solid var(--delab-border, rgba(0,0,0,0.08));
        }
        .dl-stl-cardtitle { font-size: 12px; font-weight: 600; letter-spacing: -0.01em; }
        .dl-stl-desc { margin-top: 3px; font-size: 10.5px; line-height: 1.6; color: var(--delab-text-tertiary, #8a8a90); }
        .dl-stl-headops { margin-left: auto; flex: none; display: flex; align-items: center; gap: 6px; }

        .dl-stl-btn {
          appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
          height: 28px; padding: 0 10px; border-radius: 6px;
          border: none;
          background: var(--delab-sel, rgba(0,0,0,0.07)); color: var(--delab-text, #141416);
          font-family: ${SANS}; font-size: 11px; font-weight: 600; cursor: pointer;
          transition: background 0.12s ease, opacity 0.12s ease;
        }
        .dl-stl-btn:hover { background: var(--delab-border, rgba(0,0,0,0.08)); }
        .dl-stl-btn:disabled { opacity: 0.55; cursor: default; }
        .dl-stl-iconbtn {
          appearance: none; width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center;
          padding: 0; border: 1px solid transparent; border-radius: 6px; cursor: pointer;
          background: var(--delab-sel, rgba(0,0,0,0.07)); color: var(--delab-text-secondary, #57575e);
        }
        .dl-stl-iconbtn:hover { background: var(--delab-border, rgba(0,0,0,0.08)); color: var(--delab-text, #141416); }

        .dl-stl-add-wrap { position: relative; flex: none; }
        .dl-stl-menu {
          position: absolute; right: 0; top: calc(100% + 6px); z-index: 8; min-width: 148px; padding: 5px;
          border-radius: 8px; background: var(--delab-elevated, #ffffff);
          border: 1px solid var(--delab-border, rgba(0,0,0,0.08));
          box-shadow: var(--delab-shadow, 0 12px 32px rgba(0,0,0,0.24));
        }
        .dl-stl-menu button {
          appearance: none; display: flex; align-items: center; width: 100%; height: 28px;
          padding: 0 8px; border: none; border-radius: 5px; background: transparent;
          color: var(--delab-text, #141416); font-family: ${SANS}; font-size: 11px; text-align: left; cursor: pointer;
          white-space: nowrap;
        }
        .dl-stl-menu button:hover { background: var(--delab-row-hover, rgba(0,0,0,0.045)); }
        .dl-stl-menu button:disabled { color: var(--delab-text-tertiary, #8a8a90); cursor: default; }
        .dl-stl-menu button:disabled:hover { background: transparent; }
        .dl-stl-menu button[data-danger='true'] { color: var(--delab-danger, #e5484d); }
        .dl-stl-menu-note { margin-left: auto; padding-left: 12px; font-size: 9.5px; color: var(--delab-text-tertiary, #8a8a90); }

        .dl-stl-body { flex: 0 0 auto; min-height: 0; display: flex; flex-direction: column; }
        .dl-stl-banner {
          margin: 10px 12px 0; padding: 7px 10px; border-radius: 8px; font-size: 10.5px; line-height: 1.6;
          border: 1px solid var(--delab-border, rgba(0,0,0,0.08));
          background: var(--delab-bg, #f5f5f6); color: var(--delab-text-secondary, #57575e);
        }
        .dl-stl-banner[data-ok='true'] {
          border-color: color-mix(in srgb, var(--delab-accent, #0eb668) 30%, transparent);
          background: var(--delab-accent-soft, rgba(14,182,104,0.14)); color: var(--delab-accent, #0eb668);
        }
        .dl-stl-banner[data-ok='false'] {
          border-color: color-mix(in srgb, var(--delab-danger, #e5484d) 30%, transparent);
          background: color-mix(in srgb, var(--delab-danger, #e5484d) 12%, transparent);
          color: var(--delab-danger, #e5484d);
        }

        /* 行式列表 */
        .dl-stl-rows { display: flex; flex-direction: column; }
        .dl-stl-row {
          display: flex; align-items: center; gap: 8px;
          min-height: 42px; padding: 0 14px;
          border-bottom: 1px solid var(--delab-border, rgba(0,0,0,0.08));
        }
        .dl-stl-row:last-child { border-bottom: none; }
        .dl-stl-row:hover { background: var(--delab-row-hover, rgba(0,0,0,0.03)); }
        .dl-stl-row[data-disabled='true'] .dl-stl-name-text,
        .dl-stl-row[data-disabled='true'] .dl-stl-platform { color: var(--delab-text-tertiary, #8a8a90); }

        .dl-stl-star {
          appearance: none; width: 20px; height: 20px; display: inline-flex; align-items: center; justify-content: center;
          padding: 0; border: none; border-radius: 4px; background: transparent;
          color: var(--delab-text-tertiary, #8a8a90); cursor: pointer; flex: none;
        }
        .dl-stl-star[data-default='true'] { color: var(--delab-accent, #0eb668); }
        .dl-stl-star:hover { background: var(--delab-row-hover, rgba(0,0,0,0.045)); }
        .dl-stl-star:disabled { opacity: 0.4; cursor: default; }
        .dl-stl-star:disabled:hover { background: transparent; }

        .dl-stl-avatar {
          width: 18px; height: 18px; flex: none; border-radius: 5px;
          display: inline-flex; align-items: center; justify-content: center;
          font-size: 10px; font-weight: 600; color: #ffffff;
        }
        .dl-stl-avatar[data-provider='wecom'] { background: #0eb668; }
        .dl-stl-avatar[data-provider='feishu'] { background: #3370ff; }
        .dl-stl-avatar[data-provider='dingtalk'] { background: #2f6bff; }

        .dl-stl-name-text { font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .dl-stl-default {
          flex: none; padding: 0 5px; border-radius: 999px; font-size: 9px; font-weight: 600;
          color: var(--delab-accent, #0eb668); background: var(--delab-accent-soft, rgba(14,182,104,0.14));
        }
        .dl-stl-platform { font-size: 10.5px; color: var(--delab-text-tertiary, #8a8a90); white-space: nowrap; }

        .dl-stl-rowmenu { position: relative; flex: none; }
        .dl-stl-caret {
          appearance: none; width: 18px; height: 18px; display: inline-flex; align-items: center; justify-content: center;
          padding: 0; border: none; border-radius: 4px; background: transparent; cursor: pointer;
          color: var(--delab-text-tertiary, #8a8a90);
        }
        .dl-stl-caret:hover { background: var(--delab-sel, rgba(0,0,0,0.07)); color: var(--delab-text, #141416); }
        .dl-stl-rowmenu .dl-stl-menu { top: calc(100% + 4px); right: auto; left: 0; }

        .dl-stl-spacer { flex: 1 1 auto; min-width: 8px; }
        .dl-stl-map {
          font-family: ${MONO}; font-size: 10px; padding: 1px 6px; border-radius: 999px; flex: none;
          color: var(--delab-text-secondary, #57575e); background: var(--delab-sel, rgba(0,0,0,0.07)); white-space: nowrap;
        }
        .dl-stl-map[data-ok='true'] { color: var(--delab-accent, #0eb668); background: var(--delab-accent-soft, rgba(14,182,104,0.14)); }

        .dl-stl-switch { position: relative; width: 30px; height: 18px; flex: none; cursor: pointer; }
        .dl-stl-switch input { position: absolute; opacity: 0; width: 0; height: 0; }
        .dl-stl-switch span {
          position: absolute; inset: 0; border-radius: 999px; background: var(--delab-sel, rgba(0,0,0,0.07));
          border: 1px solid var(--delab-border, rgba(0,0,0,0.08)); transition: background 0.15s ease;
        }
        .dl-stl-switch span::after {
          content: ''; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 999px;
          background: var(--delab-elevated, #ffffff); box-shadow: 0 1px 2px rgba(0,0,0,0.2); transition: transform 0.15s ease;
        }
        .dl-stl-switch input:checked + span { background: var(--delab-accent, #0eb668); border-color: var(--delab-accent, #0eb668); }
        .dl-stl-switch input:checked + span::after { transform: translateX(12px); background: #ffffff; }
        .dl-stl-switch input:disabled + span { opacity: 0.5; cursor: default; }

        /* 空状态：用文字代替占位插画 */
        .dl-stl-empty {
          flex: 1 1 auto; display: flex; flex-direction: column; align-items: center; justify-content: center;
          gap: 10px; padding: 56px 24px; text-align: center;
        }
        .dl-stl-empty-art {
          padding: 8px 18px; border-radius: 8px;
          border: 1px dashed var(--delab-border-strong, rgba(0,0,0,0.16));
          color: var(--delab-text-tertiary, #8a8a90);
          font-family: ${MONO}; font-size: 11px; letter-spacing: 0.06em;
        }
        .dl-stl-empty-title { font-size: 14px; font-weight: 600; color: var(--delab-text, #141416); }
        .dl-stl-empty-desc { max-width: 420px; font-size: 11px; line-height: 1.8; color: var(--delab-text-tertiary, #8a8a90); }
      `}</style>

      <div className="dl-stl-pagehead">
        <h1>{t('sync.title')}</h1>
      </div>

      <div className="dl-stl-card">
        <div className="dl-stl-cardhead">
          <div>
            <div className="dl-stl-cardtitle">{t('sync.cardTitle')}</div>
            <div className="dl-stl-desc">
              {t('sync.cardDesc')}
            </div>
          </div>
          <div className="dl-stl-headops">
            {onRefresh && (
              <button type="button" className="dl-stl-iconbtn" title={t('sync.refresh')} onClick={onRefresh}>
                <svg width="13" height="13" viewBox="0 0 48 48" fill="none" stroke="currentColor"
                  strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M40 24C40 32.8366 32.8366 40 24 40C15.1634 40 8 32.8366 8 24C8 15.1634 15.1634 8 24 8C30.5 8 36.1 11.6 38.9 16.9" />
                  <path d="M40 8V20H28" />
                </svg>
              </button>
            )}
            <div className="dl-stl-add-wrap" ref={addRef}>
              <button type="button" className="dl-stl-btn" onClick={() => setAddOpen(open => !open)}>
                {t('sync.add')}
                <svg width="9" height="9" viewBox="0 0 48 48" fill="none" stroke="currentColor"
                  strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M14 20L24 30L34 20" />
                </svg>
              </button>
              {addOpen && (
                <div className="dl-stl-menu">
                  {PROVIDER_LIST.map(provider => (
                    <button
                      key={provider.id}
                      type="button"
                      disabled={!provider.available}
                      onClick={() => {
                        setAddOpen(false);
                        onAdd(provider.id);
                      }}
                    >
                      {providerLabel(provider.id)}
                      {!provider.available && <span className="dl-stl-menu-note">{t('sync.soon')}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="dl-stl-body">
          {banner && (
            <div className="dl-stl-banner" data-ok={banner.ok}>{banner.text}</div>
          )}

          {state.targets.length === 0 ? (
            <div className="dl-stl-empty">
              <div className="dl-stl-empty-art">{t('sync.emptyTag')}</div>
              <div className="dl-stl-empty-title">{t('sync.emptyTitle')}</div>
              <div className="dl-stl-empty-desc">
                {t('sync.emptyDesc')}
              </div>
            </div>
          ) : (
            <div className="dl-stl-rows">
              {state.targets.map(target => {
                const provider = PROVIDERS[target.providerId];
                const primaryDefs = provider.fieldDefs.filter(def => def.primary);
                const trackedDefs = primaryDefs.length ? primaryDefs : provider.fieldDefs;
                const total = trackedDefs.length;
                const matched = trackedDefs.filter(def => Boolean(target.fields[def.key])).length;
                const isDefault = state.defaultId === target.id;
                return (
                  <div className="dl-stl-row" key={target.id} data-disabled={!target.enabled}>
                    <button
                      type="button"
                      className="dl-stl-star"
                      data-default={isDefault}
                      disabled={!target.enabled}
                      title={!target.enabled ? t('sync.setDefaultDisabled') : isDefault ? t('sync.defaultTitle') : t('sync.setDefault')}
                      onClick={() => onSetDefault(target.id)}
                    >
                      <svg width="12" height="12" viewBox="0 0 48 48"
                        fill={isDefault ? 'currentColor' : 'none'} stroke="currentColor"
                        strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M24 6L30.3 18.6L44 20.6L34 30.3L36.4 44L24 37.5L11.6 44L14 30.3L4 20.6L17.7 18.6Z" />
                      </svg>
                    </button>

                    <span className="dl-stl-avatar" data-provider={target.providerId}>
                      {providerLabel(provider.id).slice(0, 1)}
                    </span>
                    <span className="dl-stl-name-text" title={target.name}>{target.name}</span>
                    {isDefault && <span className="dl-stl-default">{t('sync.default')}</span>}
                    <span className="dl-stl-platform">{providerLabel(provider.id)}</span>

                    <div className="dl-stl-rowmenu">
                      <button
                        type="button"
                        className="dl-stl-caret"
                        title={t('sync.more')}
                        aria-label={t('sync.more')}
                        onClick={() => setOpenMenu(openMenu === target.id ? null : target.id)}
                      >
                        <svg width="10" height="10" viewBox="0 0 48 48" fill="none" stroke="currentColor"
                          strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M14 20L24 30L34 20" />
                        </svg>
                      </button>
                      {openMenu === target.id && (
                        <div className="dl-stl-menu">
                          <button type="button" disabled={testingId === target.id} onClick={() => { void test(target); }}>
                            {testingId === target.id ? t('common.testing') : t('sync.test')}
                          </button>
                          <button type="button" onClick={() => { setOpenMenu(null); onEdit(target); }}>
                            {t('common.edit')}
                          </button>
                          {!isDefault && (
                            <button type="button" disabled={!target.enabled} onClick={() => { setOpenMenu(null); onSetDefault(target.id); }}>
                              {t('sync.setDefault')}
                            </button>
                          )}
                          <button type="button" data-danger="true" onClick={() => { setOpenMenu(null); onDelete(target); }}>
                            {t('common.delete')}
                          </button>
                        </div>
                      )}
                    </div>

                    <span className="dl-stl-spacer" />
                    <span className="dl-stl-map" data-ok={total > 0 && matched === total}>{matched}/{total}</span>

                    <label className="dl-stl-switch" title={target.enabled ? t('sync.disable') : t('sync.enable')}>
                      <input
                        type="checkbox"
                        checked={target.enabled}
                        onChange={event => onToggle(target.id, event.target.checked)}
                      />
                      <span />
                    </label>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// 设置中心：左栏导航 + 右栏内容；弹窗形态（插件内）与整页形态（选项页）共用

import { useCallback, useEffect, useState } from 'react';
import { SANS } from '../theme';
import { CloseIcon } from './Icon';
import { SyncTargetsView } from './SyncTargetsView';
import { SyncTargetEditor } from './SyncTargetEditor';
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

type Section = 'sync';

const NAV: Array<{ id: Section; label: string }> = [
  { id: 'sync', label: '同步文档' },
];

export function SettingsCenter({
  variant = 'modal', open = true, onClose,
}: {
  variant?: 'modal' | 'page';
  open?: boolean;
  onClose?: () => void;
}) {
  const [section, setSection] = useState<Section>('sync');
  const [state, setState] = useState<SyncState | null>(null);
  const [editing, setEditing] = useState<{ target: SyncTarget; isNew: boolean } | null>(null);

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
    if (!window.confirm(`删除「${target.name}」后，已同步记录仍保留。确定删除？`)) return;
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
          background: rgba(0, 0, 0, 0.32); backdrop-filter: blur(2px);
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
          background: rgba(0, 0, 0, 0.32); backdrop-filter: blur(2px);
        }
        .dl-sc-editor-card {
          width: min(560px, 100%); height: min(620px, calc(100vh - 48px));
          display: flex; flex-direction: column; overflow: hidden; border-radius: 12px;
          background: var(--delab-elevated, #ffffff);
          box-shadow: var(--delab-shadow, 0 12px 32px rgba(0,0,0,0.24));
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
        {!state ? (
          <div style={{ padding: 20, fontSize: 11, color: 'var(--delab-text-tertiary, #8a8a90)' }}>
            正在读取配置…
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
        aria-label={editing.isNew ? '添加文档' : '编辑文档'}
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
        <div className="dl-sc-card" role="dialog" aria-modal="true" aria-label="设置">
          <header className="dl-sc-head">
            <span className="dl-sc-head-title">设置</span>
            <button type="button" className="dl-sc-close" onClick={onClose} title="关闭" aria-label="关闭">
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

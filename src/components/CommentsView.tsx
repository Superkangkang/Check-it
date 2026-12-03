// DeLab Comments View — 面板内的站点级评论列表

import { useEffect, useState } from 'react';
import {
  BATCH_CURRENT_KEY,
  BATCH_LIST_KEY,
  createBatch,
  deleteBatch,
  isVisibleThread,
  readBatchState,
  renameBatch,
  setCurrentBatch,
  type CommentBatch,
  type CommentThread,
} from '../comment-store';
import { MONO } from '../theme-context';
import { CircleCheckIcon, CloudUploadIcon, PencilIcon } from './Icon';
import { useI18n } from '../i18n';

interface CommentsViewProps {
  comments: CommentThread[];
  activeId: string | null;
  /** 正在上报的评论 id */
  syncingIds: string[];
  /** 点击条目即定位到对应元素 */
  onLocate: (id: string) => void;
  /** 标记已解决：解决后该评论从列表中移除 */
  onToggleResolve: (thread: CommentThread) => void;
  /** 改写一条评论的正文 */
  onEdit: (id: string, body: string) => void;
  /** 同步到企微智能表格 */
  onSync: (thread: CommentThread) => void;
  /** 正在执行「同步全部」 */
  syncingAll?: boolean;
  /** 一次性上报所有还没同步的评论 */
  onSyncAll?: () => void;
  onCopyAll: () => void;
  /** 点击缩略图查看大图 */
  onPreview: (dataUrl: string) => void;
}

export function CommentsView({
  comments, activeId, syncingIds, onLocate, onToggleResolve, onEdit, onSync,
  syncingAll = false, onSyncAll, onCopyAll, onPreview,
}: CommentsViewProps) {
  const { t } = useI18n();
  // 已解决的评论不再展示（清除 = 已解决）
  const visible = comments.filter(isVisibleThread);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [copiedTable, setCopiedTable] = useState(false);
  const [batches, setBatches] = useState<CommentBatch[]>([]);
  const [currentId, setCurrentId] = useState('default');
  const [menuOpen, setMenuOpen] = useState(false);

  // 批次存在 chrome.storage 里，页面浮窗与工作区面板共用同一份
  useEffect(() => {
    let alive = true;
    const sync = () => {
      void readBatchState().then(state => {
        if (!alive) return;
        setBatches(state.batches);
        setCurrentId(state.currentId);
      });
    };
    sync();
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== 'local') return;
        if (changes[BATCH_LIST_KEY] || changes[BATCH_CURRENT_KEY]) sync();
      });
    } catch { /* ignore */ }
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menuOpen]);

  const currentBatchName = batches.find(batch => batch.id === currentId)?.name ?? '';

  const switchBatch = (id: string) => {
    setCurrentId(id);
    void setCurrentBatch(id);
  };

  const addBatch = async () => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const suggested = `${t('batch.label')} ${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const name = window.prompt(t('batch.namePrompt'), suggested);
    if (name === null) return;
    const batch = await createBatch(name.trim() || suggested);
    setBatches(prev => [...prev, batch]);
    setCurrentId(batch.id);
    setMenuOpen(false);
  };

  const renameCurrent = async () => {
    setMenuOpen(false);
    const name = window.prompt(t('batch.renamePrompt'), currentBatchName);
    if (name === null || !name.trim()) return;
    await renameBatch(currentId, name);
    setBatches(prev => prev.map(batch => (batch.id === currentId ? { ...batch, name: name.trim() } : batch)));
  };

  const removeCurrent = async () => {
    setMenuOpen(false);
    if (batches.length <= 1) {
      window.alert(t('batch.onlyOne'));
      return;
    }
    if (!window.confirm(t('batch.deleteConfirm', { name: currentBatchName }))) return;
    const ok = await deleteBatch(currentId);
    if (!ok) {
      window.alert(t('batch.deleteBlocked'));
      return;
    }
    const next = batches.filter(batch => batch.id !== currentId);
    setBatches(next);
    setCurrentId(next[0].id);
  };

  /** 复制为「评论内容 / 截图 / 状态 / 评论批次」四列，可直接粘贴到智能表格 */
  const copyTable = async () => {
    const rows = visible.map(thread => [
      thread.body.replace(/[\t\r\n]+/g, ' ').trim(),
      '',
      '待处理',
      (thread.batchName ?? t('batch.default')).replace(/[\t\r\n]+/g, ' ').trim(),
    ].join('\t'));
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(rows.join('\n'));
      } else {
        const area = document.createElement('textarea');
        area.value = rows.join('\n');
        area.style.cssText = 'position: fixed; top: 0; left: 0; opacity: 0;';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      setCopiedTable(true);
      setTimeout(() => setCopiedTable(false), 1600);
    } catch { /* ignore */ }
  };

  const startEdit = (thread: CommentThread) => {
    setEditingId(thread.id);
    setDraft(thread.body);
  };

  const cancelEdit = () => setEditingId(null);

  const commitEdit = () => {
    if (!editingId) return;
    const body = draft.trim();
    if (!body) return;
    onEdit(editingId, body);
    setEditingId(null);
  };

  return (
    <div className="delab-cm">
      <style>{`
        .delab-cm {
          flex: 1 1 auto;
          display: flex;
          flex-direction: column;
          min-height: 0;
        }
        .delab-cm-toolbar {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 8px;
          padding: 8px 12px;
          border-bottom: 1px solid var(--delab-border, rgba(0,0,0,0.08));
          flex-shrink: 0;
        }
        /* 批次条：切换影响新评论归属，已有评论保留各自批次 */
        .delab-cm-batchbar {
          position: relative;
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 8px 12px;
          border-bottom: 1px solid var(--delab-border, rgba(0,0,0,0.08));
          flex-shrink: 0;
        }
        .delab-cm-batchlabel {
          flex: none;
          font-size: 10px;
          color: var(--delab-text-tertiary, #8a8a90);
        }
        .delab-cm-batchselect {
          flex: 1 1 auto;
          min-width: 0;
          height: 26px;
          padding: 0 6px;
          border-radius: 6px;
          border: 1px solid var(--delab-border, rgba(0,0,0,0.12));
          background: var(--delab-field-bg, #ffffff);
          color: var(--delab-text, #141416);
          font-family: inherit;
          font-size: 11px;
          outline: none;
        }
        .delab-cm-batchselect:focus {
          border-color: var(--delab-accent, #32f08c);
        }
        .delab-cm-batchbtn {
          appearance: none;
          flex: none;
          height: 26px;
          padding: 0 8px;
          border-radius: 6px;
          border: 1px solid var(--delab-border, rgba(0,0,0,0.12));
          background: transparent;
          color: var(--delab-text-secondary, #57575e);
          font-family: inherit;
          font-size: 11px;
          line-height: 1;
          white-space: nowrap;
          cursor: pointer;
        }
        .delab-cm-batchbtn:hover {
          border-color: var(--delab-accent, #32f08c);
          color: var(--delab-accent, #32f08c);
        }
        .delab-cm-batchmenu {
          position: absolute;
          top: calc(100% - 2px);
          right: 10px;
          z-index: 20;
          min-width: 116px;
          padding: 4px;
          border-radius: 8px;
          background: var(--delab-elevated, #ffffff);
          border: 1px solid var(--delab-border, rgba(0,0,0,0.08));
          box-shadow: var(--delab-shadow, 0 12px 32px rgba(0,0,0,0.18));
        }
        .delab-cm-batchmenu button {
          appearance: none;
          display: block;
          width: 100%;
          padding: 6px 8px;
          border: none;
          border-radius: 5px;
          background: transparent;
          color: var(--delab-text-secondary, #57575e);
          font-family: inherit;
          font-size: 11px;
          text-align: left;
          cursor: pointer;
        }
        .delab-cm-batchmenu button:hover {
          background: var(--delab-row-hover, rgba(0,0,0,0.045));
          color: var(--delab-text, #141416);
        }
        /* 评论条目的批次标签 */
        .delab-cm-batchtag {
          flex: none;
          max-width: 96px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          padding: 0 5px;
          border-radius: 4px;
          background: var(--delab-sel, rgba(0,0,0,0.06));
          color: var(--delab-text-secondary, #57575e);
        }
        /* 计数徽标：与样式面板里的元素标签同款 */
        .delab-cm-count {
          display: inline-block;
          margin-right: auto;
          padding: 2px 6px;
          border-radius: 4px;
          background: var(--delab-accent-soft, rgba(50,240,140,0.14));
          color: var(--delab-accent, #32f08c);
          font-family: ${MONO};
          font-size: 11px;
          font-weight: 600;
          line-height: 1.6;
        }
        .delab-cm-copy {
          appearance: none;
          font: inherit;
          font-size: 11px;
          line-height: 1;
          padding: 5px 9px;
          border-radius: 6px;
          border: none;
          background: var(--delab-btn-bg, #141416);
          color: var(--delab-btn-text, #ffffff);
          cursor: pointer;
          transition: opacity 0.12s ease;
        }
        .delab-cm-copy:hover { opacity: 0.85; }
        .delab-cm-copy:disabled { opacity: 0.4; cursor: default; }
        .delab-cm-copy[data-secondary='true'] {
          background: transparent;
          color: var(--delab-text-secondary, #57575e);
          border: 1px solid var(--delab-border, rgba(0,0,0,0.12));
        }
        /* 同步全部：次级按钮，和单条同步的云图标同款 */
        .delab-cm-sync-all {
          appearance: none;
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 5px 9px;
          border-radius: 6px;
          border: 1px solid var(--delab-border, rgba(0, 0, 0, 0.08));
          background: transparent;
          color: var(--delab-text-secondary, #57575e);
          font-size: 11px;
          line-height: 1;
          white-space: nowrap;
          cursor: pointer;
          transition: color 0.12s ease, border-color 0.12s ease;
        }
        .delab-cm-sync-all:hover:not(:disabled) {
          border-color: var(--delab-accent, #32f08c);
          color: var(--delab-accent, #32f08c);
        }
        .delab-cm-sync-all:disabled { opacity: 0.4; cursor: default; }
        .delab-cm-list {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          padding: 8px;
        }
        .delab-cm-empty {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100%;
          font-size: 12px;
          color: var(--delab-text-tertiary, #8a8a90);
        }
        .delab-cm-item {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 8px 10px;
          border-radius: 8px;
          cursor: pointer;
          transition: background 0.12s ease;
        }
        .delab-cm-item + .delab-cm-item { margin-top: 2px; }
        .delab-cm-item:hover { background: var(--delab-row-hover, rgba(0,0,0,0.045)); }
        .delab-cm-item[data-active='true'] {
          background: var(--delab-accent-soft, rgba(50,240,140,0.14));
        }
        /* 缩略图容器：角标要压在图片外沿，不能裁切 */
        .delab-cm-media {
          position: relative;
          flex: none;
          width: 44px;
          height: 44px;
        }
        .delab-cm-thumb {
          display: block;
          width: 44px;
          height: 44px;
          padding: 0;
          overflow: hidden;
          border-radius: 6px;
          border: 1px solid var(--delab-border, rgba(0,0,0,0.08));
          background: var(--delab-field-bg, #ffffff);
          cursor: zoom-in;
        }
        .delab-cm-thumb:hover {
          border-color: var(--delab-accent, #32f08c);
        }
        .delab-cm-thumb img {
          display: block;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        /* 无截图时占位，保证列表左边缘对齐 */
        .delab-cm-thumb-empty {
          background: var(--delab-sel, rgba(0,0,0,0.07));
          border-style: dashed;
          cursor: default;
        }
        .delab-cm-main {
          flex: 1;
          min-width: 0;
        }
        .delab-cm-body {
          margin: 0;
          font-size: 12px;
          line-height: 1.55;
          color: var(--delab-text, #141416);
          white-space: pre-wrap;
          word-break: break-word;
        }
        /* 内联编辑：列表条目原地变成输入框 */
        .delab-cm-editor {
          display: block;
          width: 100%;
          box-sizing: border-box;
          resize: none;
          padding: 6px 8px;
          border-radius: 6px;
          border: 1px solid var(--delab-border-strong, rgba(0, 0, 0, 0.16));
          background: var(--delab-field-bg, #ffffff);
          color: var(--delab-text, #141416);
          font-family: inherit;
          font-size: 12px;
          line-height: 1.55;
          outline: none;
        }
        .delab-cm-editor:focus {
          border-color: var(--delab-accent, #32f08c);
        }
        .delab-cm-editor-ops {
          display: flex;
          justify-content: flex-end;
          gap: 6px;
          margin-top: 6px;
        }
        .delab-cm-editor-ops button {
          appearance: none;
          font: inherit;
          font-size: 11px;
          line-height: 1;
          padding: 5px 10px;
          border-radius: 6px;
          border: 1px solid var(--delab-border, rgba(0, 0, 0, 0.08));
          background: transparent;
          color: var(--delab-text-secondary, #57575e);
          cursor: pointer;
        }
        .delab-cm-editor-ops button[data-primary='true'] {
          border-color: transparent;
          background: var(--delab-btn-bg, #141416);
          color: var(--delab-btn-text, #ffffff);
        }
        .delab-cm-editor-ops button:disabled {
          opacity: 0.4;
          cursor: default;
        }
        .delab-cm-meta {
          margin-top: 4px;
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 10px;
          color: var(--delab-text-tertiary, #8a8a90);
        }
        .delab-cm-time {
          flex: none;
        }
        .delab-cm-sep {
          flex: none;
          opacity: 0.6;
        }
        .delab-cm-page {
          flex: 1;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .delab-cm-op {
          appearance: none;
          flex: none;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 20px;
          height: 20px;
          padding: 0;
          border: none;
          border-radius: 4px;
          background: transparent;
          color: var(--delab-text-tertiary, #8a8a90);
          cursor: pointer;
          transition: color 0.12s ease, background 0.12s ease;
        }
        .delab-cm-op:hover {
          color: var(--delab-accent, #32f08c);
          background: var(--delab-sel, rgba(0,0,0,0.07));
        }
        /* 同步状态：待同步 / 同步中 / 已同步 / 失败重试 */
        .delab-cm-sync {
          appearance: none;
          flex: none;
          display: inline-flex;
          align-items: center;
          gap: 3px;
          padding: 1px 6px;
          border-radius: 999px;
          border: 1px solid var(--delab-border, rgba(0,0,0,0.08));
          background: transparent;
          color: var(--delab-text-tertiary, #8a8a90);
          font-size: 9.5px;
          line-height: 1.5;
          white-space: nowrap;
          cursor: pointer;
          transition: color 0.12s ease, border-color 0.12s ease, background 0.12s ease;
        }
        .delab-cm-sync[data-state='idle'] {
          border-color: var(--delab-accent, #32f08c);
          color: var(--delab-accent, #32f08c);
        }
        .delab-cm-sync[data-state='pending'] {
          cursor: default;
          opacity: 0.65;
        }
        .delab-cm-sync[data-state='synced'] {
          border-color: color-mix(in srgb, var(--delab-accent, #32f08c) 30%, transparent);
          background: var(--delab-accent-soft, rgba(50,240,140,0.14));
          color: var(--delab-accent, #32f08c);
          cursor: default;
        }
        .delab-cm-sync[data-state='failed'] {
          border-color: color-mix(in srgb, var(--delab-danger, #e5484d) 40%, transparent);
          color: var(--delab-danger, #e5484d);
        }
      `}</style>

      <div className="delab-cm-batchbar">
        <span className="delab-cm-batchlabel">{t('batch.label')}</span>
        <select
          className="delab-cm-batchselect"
          value={currentId}
          title={currentBatchName}
          onChange={event => switchBatch(event.target.value)}
        >
          {batches.map(batch => (
            <option key={batch.id} value={batch.id}>{batch.name}</option>
          ))}
        </select>
        <button type="button" className="delab-cm-batchbtn" onClick={() => void addBatch()}>
          {t('batch.create')}
        </button>
        <button
          type="button"
          className="delab-cm-batchbtn"
          title={t('batch.manage')}
          aria-label={t('batch.manage')}
          onMouseDown={event => event.stopPropagation()}
          onClick={() => setMenuOpen(open => !open)}
        >
          ⋯
        </button>
        {menuOpen && (
          <div className="delab-cm-batchmenu" onMouseDown={event => event.stopPropagation()}>
            <button type="button" onClick={() => void renameCurrent()}>{t('batch.rename')}</button>
            <button type="button" onClick={() => void removeCurrent()}>{t('batch.delete')}</button>
          </div>
        )}
      </div>

      <div className="delab-cm-toolbar">
        <span className="delab-cm-count">{t('comments.count', { count: visible.length })}</span>
        <button
          type="button"
          className="delab-cm-sync-all"
          onClick={onSyncAll}
          disabled={syncingAll || !visible.length}
        >
          <CloudUploadIcon size={10} />
          {syncingAll ? t('comments.syncingAll') : t('comments.syncAll')}
        </button>
        <button type="button" className="delab-cm-copy" data-secondary="true" onClick={copyTable} disabled={!visible.length}>
          {copiedTable ? t('comments.copied') : t('comments.copyTable')}
        </button>
        <button type="button" className="delab-cm-copy" onClick={onCopyAll} disabled={!visible.length}>
          {t('comments.copyAll')}
        </button>
      </div>

      <div className="delab-cm-list">
        {!visible.length && (
          <div className="delab-cm-empty">{t('comments.empty')}</div>
        )}
        {visible.map(thread => (
          <article
            key={thread.id}
            className="delab-cm-item"
            data-active={thread.id === activeId}
            onClick={() => onLocate(thread.id)}
          >
            <div className="delab-cm-media">
              {thread.snapshot ? (
                <button
                  type="button"
                  className="delab-cm-thumb"
                  title={t('comments.viewLarge')}
                  onClick={event => {
                    event.stopPropagation();
                    onPreview(thread.snapshot!);
                  }}
                >
                  <img src={thread.snapshot} alt="" loading="lazy" />
                </button>
              ) : (
                <div className="delab-cm-thumb delab-cm-thumb-empty" aria-hidden />
              )}
            </div>
            <div className="delab-cm-main">
              {editingId === thread.id ? (
                <div onClick={event => event.stopPropagation()}>
                  <textarea
                    className="delab-cm-editor"
                    autoFocus
                    rows={3}
                    value={draft}
                    onChange={event => setDraft(event.target.value)}
                    onKeyDown={event => {
                      if (event.key === 'Escape') {
                        event.preventDefault();
                        cancelEdit();
                        return;
                      }
                      if (event.key !== 'Enter' || event.shiftKey) return;
                      // 拼音等输入法组词时回车用于上屏，不能当成保存
                      if (event.nativeEvent.isComposing || event.keyCode === 229) return;
                      event.preventDefault();
                      commitEdit();
                    }}
                  />
                  <div className="delab-cm-editor-ops">
                    <button type="button" onClick={cancelEdit}>{t('comments.cancel')}</button>
                    <button
                      type="button"
                      data-primary="true"
                      onClick={commitEdit}
                      disabled={!draft.trim()}
                    >
                      {t('comments.save')}
                    </button>
                  </div>
                </div>
              ) : (
                <p className="delab-cm-body">{thread.body}</p>
              )}
              {editingId !== thread.id && (
                <div className="delab-cm-meta">
                <span className="delab-cm-time">{formatTime(thread.createdAt)}</span>
                {thread.batchName && (
                  <>
                    <span className="delab-cm-sep" aria-hidden>·</span>
                    <span className="delab-cm-batchtag" title={thread.batchName}>{thread.batchName}</span>
                  </>
                )}
                <span className="delab-cm-sep" aria-hidden>·</span>
                <span className="delab-cm-page">{pagePath(thread.url)}</span>
                {syncingIds.includes(thread.id) && !thread.reportedAt ? (
                  <span className="delab-cm-sync" data-state="pending">{t('comments.syncing')}</span>
                ) : thread.reportedAt ? (
                  <span
                    className="delab-cm-sync"
                    data-state="synced"
                    title={thread.remoteRecordId ? `record_id: ${thread.remoteRecordId}` : t('comments.synced')}
                  >
                    {t('comments.synced')}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="delab-cm-sync"
                    data-state={thread.reportState === 'failed' ? 'failed' : 'idle'}
                    title={thread.reportState === 'failed'
                      ? t('comments.syncFailed', { message: thread.lastReportError?.message ?? t('comments.unknownError') })
                      : t('comments.syncTitle')}
                    onClick={event => { event.stopPropagation(); onSync(thread); }}
                  >
                    <CloudUploadIcon size={9} />
                    {thread.reportState === 'failed' ? t('comments.retry') : t('comments.sync')}
                  </button>
                )}
                <button
                  type="button"
                  className="delab-cm-op"
                  title={t('comments.edit')}
                  aria-label={t('comments.edit')}
                  onClick={event => { event.stopPropagation(); startEdit(thread); }}
                >
                  <PencilIcon size={12} />
                </button>
                <button
                  type="button"
                  className="delab-cm-op"
                  title={t('comments.resolve')}
                  aria-label={t('comments.resolve')}
                  onClick={event => { event.stopPropagation(); onToggleResolve(thread); }}
                >
                  <CircleCheckIcon size={12} />
                </button>
              </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/** 站点级列表里需要区分评论所属页面 */
function pagePath(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

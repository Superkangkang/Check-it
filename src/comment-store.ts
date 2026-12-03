// DeLab Comment Store — 评论持久化与 AI 交接文本

import { ElementIdentity } from './element-identity';
import type { SyncReport } from './sync/providers/types';
import { t } from './i18n';

export interface CommentThread {
  id: string;
  /** 页面键：站点 origin，评论按站点归档（页内 tab / 路由跳转不重置） */
  page: string;
  url: string;
  identity: ElementIdentity;
  body: string;
  resolved: boolean;
  createdAt: number;
  /** 评论时的元素区域截图（JPEG dataURL），跨页面定位失效时用于辨认 */
  snapshot?: string;
  /** 评论批次：每轮走查归入一个批次，同步时写入表格 */
  batchId?: string;
  batchName?: string;

  // --- v0.6 企微同步 ---
  /** 最近一次上报结果；pending 只存在内存，不落库 */
  reportState?: 'synced' | 'failed';
  /** 首次上报成功时间 */
  reportedAt?: number;
  /** 企微返回的 record_id */
  remoteRecordId?: string;
  /** 最近一次失败的错误码与信息，成功后清空 */
  lastReportError?: { code: string; message: string; at: number };
  /** 已尝试次数 */
  reportAttempts?: number;
  /** 按同步目标记录的上报结果（键为目标 id） */
  reports?: Record<string, SyncReport>;
}

type CommentMap = Record<string, CommentThread[]>;

export type CommentPatch = Partial<Pick<CommentThread,
  | 'resolved' | 'body'
  | 'reportState' | 'reportedAt' | 'remoteRecordId' | 'lastReportError' | 'reportAttempts'
  | 'reports'
>>;

/** 未解决的评论才展示（「清除」等同于标记已解决） */
export function isVisibleThread(thread: CommentThread): boolean {
  return !thread.resolved;
}


const STORAGE_KEY = 'delab-comments';

// --- 评论批次 ---

export interface CommentBatch {
  id: string;
  name: string;
  createdAt: number;
}

export const BATCH_LIST_KEY = 'delab-batches';
export const BATCH_CURRENT_KEY = 'delab-current-batch';

const DEFAULT_BATCH_ID = 'default';

function defaultBatch(): CommentBatch {
  return { id: DEFAULT_BATCH_ID, name: t('batch.default'), createdAt: 0 };
}

export async function readBatchState(): Promise<{ batches: CommentBatch[]; currentId: string }> {
  let batches: CommentBatch[] = [];
  let currentId = DEFAULT_BATCH_ID;
  try {
    const result = await chrome.storage.local.get([BATCH_LIST_KEY, BATCH_CURRENT_KEY]);
    const stored = result[BATCH_LIST_KEY];
    if (Array.isArray(stored)) {
      batches = stored.filter((item): item is CommentBatch =>
        Boolean(item) && typeof item.id === 'string' && typeof item.name === 'string');
    }
    if (typeof result[BATCH_CURRENT_KEY] === 'string') currentId = result[BATCH_CURRENT_KEY];
  } catch { /* ignore */ }

  if (!batches.length) batches = [defaultBatch()];
  if (!batches.some(batch => batch.id === currentId)) currentId = batches[0].id;
  return { batches, currentId };
}

async function writeBatchState(batches: CommentBatch[], currentId: string): Promise<void> {
  await chrome.storage.local.set({ [BATCH_LIST_KEY]: batches, [BATCH_CURRENT_KEY]: currentId });
}

/** 当前批次：新建评论时归属到这里 */
export async function currentBatch(): Promise<CommentBatch> {
  const { batches, currentId } = await readBatchState();
  return batches.find(batch => batch.id === currentId) ?? batches[0];
}

export async function setCurrentBatch(id: string): Promise<void> {
  const { batches } = await readBatchState();
  if (!batches.some(batch => batch.id === id)) return;
  await writeBatchState(batches, id);
}

/** 新建批次并切换为当前批次 */
export async function createBatch(name: string): Promise<CommentBatch> {
  const { batches } = await readBatchState();
  const batch: CommentBatch = {
    id: `b_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: name.trim() || t('batch.default'),
    createdAt: Date.now(),
  };
  await writeBatchState([...batches, batch], batch.id);
  return batch;
}

export async function renameBatch(id: string, name: string): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;
  const { batches, currentId } = await readBatchState();
  await writeBatchState(
    batches.map(batch => (batch.id === id ? { ...batch, name: trimmed } : batch)),
    currentId
  );
}

/** 删除批次；批次里还有评论时拒绝删除，避免评论失去归属 */
export async function deleteBatch(id: string): Promise<boolean> {
  const { batches, currentId } = await readBatchState();
  if (batches.length <= 1) return false;
  const page = pageKey();
  const map = await readAll();
  const hasComments = (map[page] || []).some(thread => (thread.batchId ?? DEFAULT_BATCH_ID) === id);
  if (hasComments) return false;

  const next = batches.filter(batch => batch.id !== id);
  await writeBatchState(next, currentId === id ? next[0].id : currentId);
  return true;
}

export function pageKey(): string {
  return location.origin;
}

export function createThread(identity: ElementIdentity, body: string): CommentThread {
  return {
    id: `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    page: pageKey(),
    url: location.href,
    identity,
    body: body.trim(),
    resolved: false,
    createdAt: Date.now(),
  };
}

async function readAll(): Promise<CommentMap> {
  try {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    const stored = result[STORAGE_KEY];
    return stored && typeof stored === 'object' ? (stored as CommentMap) : {};
  } catch {
    return {};
  }
}

async function writeAll(map: CommentMap): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: map });
}

export async function loadComments(page = pageKey()): Promise<CommentThread[]> {
  const map = await readAll();
  return (map[page] || []).sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveThread(thread: CommentThread): Promise<CommentThread[]> {
  const map = await readAll();
  const list = map[thread.page] || [];
  map[thread.page] = [...list, thread];
  await writeAll(map);
  return map[thread.page];
}

export async function patchThread(
  page: string,
  id: string,
  patch: CommentPatch
): Promise<CommentThread[]> {
  const map = await readAll();
  const list = (map[page] || []).map(item => (item.id === id ? { ...item, ...patch } : item));
  map[page] = list;
  await writeAll(map);
  return list;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 生成给 AI 的 Markdown：只导出未解决的评论，包含完整元素定位 */
export function toMarkdown(threads: CommentThread[], pageUrl: string): string {
  const list = threads.filter(isVisibleThread);

  const lines: string[] = [
    t('markdown.title'),
    '',
    t('markdown.page', { url: pageUrl }),
    t('markdown.exportedAt', { time: formatTime(Date.now()) }),
    t('markdown.count', { count: list.length }),
    '',
    t('markdown.instruction'),
    '',
    '---',
  ];

  list.forEach((thread, index) => {
    const { identity } = thread;
    const cls = identity.classes.trim().split(/\s+/).filter(Boolean).slice(0, 3);
    const title = `${identity.tag}${identity.id ? `#${identity.id}` : ''}${cls.map(c => `.${c}`).join('')}`;

    lines.push('');
    lines.push(`## ${index + 1}. ${title}${identity.text ? `「${identity.text}」` : ''}`);
    lines.push('');
    if (thread.batchName) lines.push(`- ${t('markdown.batch', { name: thread.batchName })}`);
    lines.push(`- ${t('markdown.selector', { selector: identity.selector })}`);
    if (identity.path && identity.path !== identity.selector) {
      lines.push(`- ${t('markdown.domPath', { path: identity.path })}`);
    }
    if (identity.component) {
      lines.push(
        identity.source
          ? `- ${t('markdown.componentSource', { component: identity.component, source: identity.source })}`
          : `- ${t('markdown.component', { component: identity.component })}`
      );
    }
    lines.push(`- ${t('markdown.comment', { body: thread.body })}`);
  });

  lines.push('');
  return lines.join('\n');
}

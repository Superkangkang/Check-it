// 同步目标存储：多 Webhook 管理 + 从 v0.6 单份企微配置迁移

import { WECOM_CONFIG_KEY, normalizeConfig } from '../wecom-sync';
import { PROVIDERS, type SyncProviderId, type SyncTarget } from './providers';

export const SYNC_STATE_KEY = 'delab-sync-targets';

export interface SyncState {
  version: 2;
  /** 默认目标 id（全局唯一）；为空或失效时回落到第一个启用目标 */
  defaultId: string | null;
  targets: SyncTarget[];
}

const EMPTY_STATE: SyncState = { version: 2, defaultId: null, targets: [] };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function newTargetId(): string {
  return `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createTarget(providerId: SyncProviderId): SyncTarget {
  const provider = PROVIDERS[providerId];
  const now = Date.now();
  return {
    id: newTargetId(),
    providerId,
    name: providerId === 'wecom' ? '企业微信表格' : provider.label,
    enabled: true,
    webhookUrl: '',
    fields: {},
    includeSnapshot: true,
    stripQuery: true,
    reporter: '',
    timeoutMs: 10000,
    createdAt: now,
    updatedAt: now,
  };
}

function normalizeTarget(raw: unknown): SyncTarget | null {
  if (!raw || typeof raw !== 'object') return null;
  const source = raw as Partial<SyncTarget> & Record<string, unknown>;
  const providerId = source.providerId as SyncProviderId;
  if (!providerId || !PROVIDERS[providerId]) return null;

  const fields: Record<string, string> = {};
  if (source.fields && typeof source.fields === 'object') {
    for (const [key, value] of Object.entries(source.fields as Record<string, unknown>)) {
      if (typeof value === 'string' && value.trim()) fields[key] = value.trim();
    }
  }

  const now = Date.now();
  return {
    id: typeof source.id === 'string' && source.id ? source.id : newTargetId(),
    providerId,
    name: typeof source.name === 'string' && source.name.trim()
      ? source.name.trim()
      : PROVIDERS[providerId].label,
    enabled: typeof source.enabled === 'boolean' ? source.enabled : true,
    webhookUrl: typeof source.webhookUrl === 'string' ? source.webhookUrl.trim() : '',
    fields,
    includeSnapshot: typeof source.includeSnapshot === 'boolean' ? source.includeSnapshot : true,
    stripQuery: typeof source.stripQuery === 'boolean' ? source.stripQuery : true,
    reporter: typeof source.reporter === 'string' ? source.reporter.trim() : '',
    timeoutMs: typeof source.timeoutMs === 'number' && Number.isFinite(source.timeoutMs)
      ? clamp(Math.round(source.timeoutMs), 3000, 30000)
      : 10000,
    createdAt: typeof source.createdAt === 'number' ? source.createdAt : now,
    updatedAt: typeof source.updatedAt === 'number' ? source.updatedAt : now,
  };
}

function normalizeState(raw: unknown): SyncState {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const targets = Array.isArray(source.targets)
    ? source.targets.map(normalizeTarget).filter((item): item is SyncTarget => Boolean(item))
    : [];
  const defaultId = typeof source.defaultId === 'string' ? source.defaultId : null;
  return {
    version: 2,
    defaultId: defaultId && targets.some(item => item.id === defaultId) ? defaultId : null,
    targets,
  };
}

/** 把 v0.6 的单份企微配置迁移成一条默认目标；迁移成功后删除旧配置，避免重复复活 */
async function migrateLegacyConfig(): Promise<SyncState> {
  try {
    const stored = await chrome.storage.local.get(WECOM_CONFIG_KEY);
    const raw = stored[WECOM_CONFIG_KEY];
    if (!raw) return { ...EMPTY_STATE, targets: [] };

    const config = normalizeConfig(raw);
    const target: SyncTarget = {
      ...createTarget('wecom'),
      name: '企业微信表格',
      enabled: config.enabled,
      webhookUrl: config.webhookUrl,
      fields: config.fields as Record<string, string>,
      includeSnapshot: config.includeSnapshot,
      stripQuery: config.stripQuery,
      reporter: config.reporter,
      timeoutMs: config.timeoutMs,
    };
    await chrome.storage.local.remove(WECOM_CONFIG_KEY).catch(() => {});
    return { version: 2, defaultId: target.id, targets: [target] };
  } catch {
    return { ...EMPTY_STATE, targets: [] };
  }
}

export async function readSyncState(): Promise<SyncState> {
  try {
    const stored = await chrome.storage.local.get(SYNC_STATE_KEY);
    const raw = stored[SYNC_STATE_KEY];
    if (raw) {
      const state = normalizeState(raw);
      // 新存储已存在但为空：仍尝试一次性迁移旧配置（旧配置迁移后会删除，不会重复）
      if (state.targets.length > 0) return state;
      const migrated = await migrateLegacyConfig();
      if (migrated.targets.length > 0) {
        await writeSyncState(migrated);
        return migrated;
      }
      return state;
    }

    const migrated = await migrateLegacyConfig();
    if (migrated.targets.length > 0) {
      await writeSyncState(migrated);
      return migrated;
    }
    return { ...EMPTY_STATE, targets: [] };
  } catch {
    return { ...EMPTY_STATE, targets: [] };
  }
}

export async function writeSyncState(state: SyncState): Promise<void> {
  const next = normalizeState(state);
  await chrome.storage.local.set({ [SYNC_STATE_KEY]: next });
}

export function enabledTargets(state: SyncState | null): SyncTarget[] {
  return state ? state.targets.filter(target => target.enabled) : [];
}

/** 默认目标：优先 defaultId，失效时回落到第一个启用目标 */
export function effectiveDefault(state: SyncState | null): SyncTarget | null {
  if (!state) return null;
  const preferred = state.targets.find(target => target.id === state.defaultId && target.enabled);
  return preferred ?? enabledTargets(state)[0] ?? null;
}

/** 写入目标后修正 defaultId：没有默认时自动选第一个启用目标 */
export function withTarget(state: SyncState, target: SyncTarget): SyncState {
  const exists = state.targets.some(item => item.id === target.id);
  const targets = exists
    ? state.targets.map(item => (item.id === target.id ? target : item))
    : [...state.targets, target];
  let defaultId = state.defaultId;
  if (!defaultId && target.enabled) defaultId = target.id;
  if (defaultId && !targets.some(item => item.id === defaultId)) defaultId = null;
  return { version: 2, defaultId, targets };
}

/** 删除目标；被删的是默认目标时转移到第一个启用目标 */
export function withoutTarget(state: SyncState, id: string): SyncState {
  const targets = state.targets.filter(item => item.id !== id);
  let defaultId = state.defaultId === id ? null : state.defaultId;
  if (!defaultId) defaultId = targets.find(item => item.enabled)?.id ?? null;
  return { version: 2, defaultId, targets };
}

/** 切换启用状态；关闭默认目标时把默认转给其他启用目标 */
export function withTargetEnabled(state: SyncState, id: string, enabled: boolean): SyncState {
  const targets = state.targets.map(item => (
    item.id === id ? { ...item, enabled, updatedAt: Date.now() } : item
  ));
  let defaultId = state.defaultId;
  if (!defaultId || !targets.some(item => item.id === defaultId && item.enabled)) {
    defaultId = targets.find(item => item.enabled)?.id ?? null;
  }
  return { version: 2, defaultId, targets };
}

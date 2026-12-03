// 同步能力抽象：provider（平台适配器）+ 用户配置的同步目标（Webhook）

import type { CommentThread } from '../../comment-store';

export type SyncProviderId = 'wecom' | 'feishu' | 'dingtalk';

/** 平台字段定义（用于提示词、映射解析与匹配状态展示） */
export interface SyncFieldDef {
  key: string;
  label: string;
  /** 智能表格里的字段类型，仅用于提示 */
  type: string;
  required?: boolean;
  /** 常用字段：配置页只展示这几项，其余折叠为可选 */
  primary?: boolean;
  hint?: string;
}

/** 一份可同步到的目标（例如某个企微智能表格 Webhook） */
export interface SyncTarget {
  id: string;
  providerId: SyncProviderId;
  name: string;
  enabled: boolean;
  webhookUrl: string;
  /** 平台字段 key → 表格 FIELD_ID */
  fields: Record<string, string>;
  includeSnapshot: boolean;
  stripQuery: boolean;
  timeoutMs: number;
  createdAt: number;
  updatedAt: number;
}

/** 单条评论在某个目标上的上报结果 */
export interface SyncReport {
  state: 'synced' | 'failed';
  recordId?: string;
  /** 最后一次尝试 / 成功时间 */
  at: number;
  error?: { code: string; message: string; at: number };
  attempts: number;
}

export interface SyncContext {
  pageTitle?: string;
  viewport?: { width: number; height: number };
}

export type SyncResult =
  | { ok: true; recordId: string | null; alreadySynced?: boolean }
  | { ok: false; code: string; message: string; retryable: boolean };

export interface ParsedFieldMap {
  matched: Record<string, string>;
  unmatchedTitles: string[];
  entryCount: number;
  error?: string;
}

/** 平台适配器：新增飞书 / 钉钉时实现这一组能力并注册即可 */
export interface SyncProvider {
  id: SyncProviderId;
  label: string;
  /** 当前是否可用（未接入的平台在添加菜单里置灰） */
  available: boolean;
  /** 建表提示词（用目标的名称生成，保证表格名与配置一致） */
  buildPrompt(target: SyncTarget): string;
  fieldDefs: SyncFieldDef[];
  /** 校验整份配置；key 为 'webhookUrl' / 'timeoutMs' / `field:${fieldKey}` */
  validate(target: SyncTarget): Record<string, string>;
  maskWebhook(url: string): string;
  /** 粘贴的字段列表 → 字段映射 */
  parseFieldMap(text: string): ParsedFieldMap;
  /** 评论 → Webhook 记录；内容为空时返回 null */
  buildValues(
    target: SyncTarget,
    thread: CommentThread,
    context: SyncContext
  ): Record<string, unknown> | null;
  /** 配置页「发送测试记录」 */
  buildTestValues(target: SyncTarget): Record<string, unknown>;
  post(target: SyncTarget, values: Record<string, unknown>): Promise<SyncResult>;
}

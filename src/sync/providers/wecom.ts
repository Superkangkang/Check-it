// 企业微信智能表格适配器：包装现有 wecom-sync 逻辑

import {
  WECOM_FIELD_DEFS,
  WECOM_SHEET_PROMPT,
  buildRecordValues,
  buildTestValues,
  maskWebhook,
  parseFieldMapText,
  postRecords,
  validateConfig,
  type WecomConfig,
} from '../../wecom-sync';
import type { SyncProvider, SyncTarget } from './types';

/** 把通用目标转换成 wecom-sync 使用的配置结构 */
function toConfig(target: SyncTarget): WecomConfig {
  return {
    version: 1,
    enabled: target.enabled,
    webhookUrl: target.webhookUrl,
    fields: target.fields,
    includeSnapshot: target.includeSnapshot,
    stripQuery: target.stripQuery,
    reporter: target.reporter,
    timeoutMs: target.timeoutMs,
  };
}

export const wecomProvider: SyncProvider = {
  id: 'wecom',
  label: '企业微信',
  available: true,
  fieldDefs: WECOM_FIELD_DEFS,

  buildPrompt(target) {
    const name = target.name.trim() || 'Inspect Lab 走查记录';
    return WECOM_SHEET_PROMPT.replace('表格名称叫「Inspect Lab 走查记录」', `表格名称叫「${name}」`);
  },

  validate(target) {
    return validateConfig(toConfig(target)).errors;
  },

  maskWebhook,

  parseFieldMap(text) {
    const result = parseFieldMapText(text);
    const matched: Record<string, string> = {};
    for (const [key, value] of Object.entries(result.matched)) {
      if (value) matched[key] = value;
    }
    return {
      matched,
      unmatchedTitles: result.unmatchedTitles,
      entryCount: result.entryCount,
      error: result.error,
    };
  },

  buildValues(target, thread, context) {
    return buildRecordValues(thread, context, toConfig(target));
  },

  buildTestValues(target) {
    return buildTestValues(toConfig(target));
  },

  post(target, values) {
    return postRecords(toConfig(target), [values]);
  },
};

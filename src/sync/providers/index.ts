// 同步平台注册表：新增平台时实现 SyncProvider 并在这里注册

import { wecomProvider } from './wecom';
import type { SyncProvider, SyncProviderId } from './types';
import { providerLabel, t } from '../../i18n';

/** 占位平台：菜单里展示「即将支持」，不可创建目标 */
function placeholder(id: SyncProviderId, label: string): SyncProvider {
  return {
    id,
    label,
    available: false,
    buildPrompt: () => '',
    fieldDefs: [],
    validate: () => ({}),
    maskWebhook: url => url,
    parseFieldMap: () => ({
      matched: {},
      unmatchedTitles: [],
      entryCount: 0,
      error: t('provider.unavailable', { label: providerLabel(id) }),
    }),
    buildValues: () => null,
    buildTestValues: () => ({}),
    post: async () => ({
      ok: false,
      code: 'provider_unavailable',
      message: t('provider.unavailable', { label: providerLabel(id) }),
      retryable: false,
    }),
  };
}

export const PROVIDERS: Record<SyncProviderId, SyncProvider> = {
  wecom: wecomProvider,
  feishu: placeholder('feishu', '飞书'),
  dingtalk: placeholder('dingtalk', '钉钉'),
};

export const PROVIDER_LIST: SyncProvider[] = [
  PROVIDERS.wecom,
  PROVIDERS.feishu,
  PROVIDERS.dingtalk,
];

export * from './types';

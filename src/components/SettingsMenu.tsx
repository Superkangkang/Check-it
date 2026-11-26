// 设置入口：右上角齿轮，点击直接打开设置中心（不再展开下拉菜单）

import type { CSSProperties } from 'react';
import { GearIcon } from './Icon';
import { useI18n } from '../i18n';

const iconBtn: CSSProperties = {
  appearance: 'none',
  background: 'transparent',
  border: 'none',
  borderRadius: 6,
  cursor: 'pointer',
  padding: 5,
  color: 'var(--delab-text-secondary, #57575e)',
  lineHeight: 1,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  transition: 'background 0.12s ease, color 0.12s ease',
};

export function SettingsMenu({ onConfigure }: { onConfigure: () => void }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={onConfigure}
      title={t('settings.title')}
      aria-label={t('settings.title')}
      style={iconBtn}
      onMouseEnter={e => {
        e.currentTarget.style.background = 'var(--delab-row-hover, rgba(0,0,0,0.045))';
        e.currentTarget.style.color = 'var(--delab-text, #141416)';
      }}
      onMouseLeave={e => {
        e.currentTarget.style.background = 'transparent';
        e.currentTarget.style.color = 'var(--delab-text-secondary, #57575e)';
      }}
    >
      <GearIcon size={15} />
    </button>
  );
}

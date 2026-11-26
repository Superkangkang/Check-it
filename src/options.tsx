// DeLab Options — 设置中心整页形态（内容复用 SettingsCenter）

import { createRoot } from 'react-dom/client';
import { SANS } from './theme';
import { injectFonts } from './fonts';
import { SettingsCenter } from './components/SettingsCenter';
import { initI18n, useI18n } from './i18n';

injectFonts();
void initI18n();

function OptionsApp() {
  const { t } = useI18n();

  return (
    <div className="dl-ops">
      <style>{`
        html, body { margin: 0; min-height: 100%; }
        #root { min-height: 100%; }
        .dl-ops {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          background: var(--delab-bg, #f5f5f6);
          color: var(--delab-text, #141416);
          font-family: ${SANS};
          font-size: 13px;
          -webkit-font-smoothing: antialiased;
        }
        .dl-ops * { box-sizing: border-box; }
        .dl-ops-top {
          position: sticky;
          top: 0;
          z-index: 5;
          display: flex;
          align-items: center;
          gap: 10px;
          height: 52px;
          padding: 0 20px;
          border-bottom: 1px solid var(--delab-border, rgba(0,0,0,0.08));
          background: color-mix(in srgb, var(--delab-bg, #f5f5f6) 88%, transparent);
          backdrop-filter: blur(12px);
        }
        .dl-ops-logo {
          width: 22px;
          height: 22px;
          border-radius: 6px;
          display: block;
        }
        .dl-ops-name {
          font-size: 12px;
          font-weight: 600;
          letter-spacing: -0.01em;
        }
        .dl-ops-crumb {
          font-size: 11px;
          color: var(--delab-text-tertiary, #8a8a90);
        }
        .dl-ops-main { flex: 1 1 auto; display: flex; flex-direction: column; min-height: 0; }
      `}</style>

      <header className="dl-ops-top">
        <img className="dl-ops-logo" src={chrome.runtime.getURL('icons/icon-128.png')} alt="" />
        <span className="dl-ops-name">Inspect Lab</span>
        <span className="dl-ops-crumb">/ {t('settings.title')}</span>
      </header>

      <main className="dl-ops-main">
        <SettingsCenter variant="page" />
      </main>
    </div>
  );
}

const container = document.getElementById('root');
if (container) createRoot(container).render(<OptionsApp />);

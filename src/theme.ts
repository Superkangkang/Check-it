// DeLab 主题管理器 — 参考 getgradients.com 的双主题设计语言
// 近黑 / 暖灰底、发丝级边框、品牌绿点缀、黑白反转主按钮

export type Theme = 'light' | 'dark';

/** UI 无衬线字体（getgradients 同款系统栈） */
export const SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Inter', system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif";

/** 数值 / 代码 / 标签用等宽字体（随扩展打包） */
export const MONO = "'JetBrains Mono', 'SF Mono', Menlo, monospace";

/**
 * 全局颜色规范
 *
 * 层级（由低到高）：
 *   bg       页面 / 面板底色，设置中心与配置弹窗也用这一层
 *   elevated 浮在面板之上的卡片（菜单、气泡、设置中心头部）
 *   field    输入框 / 文本域底色，永远比所在表面再亮（暗色）/ 再白（亮色）一档
 *
 * 规则：
 *   1. 组件只引用语义变量，不写具体色值；需要透明度时用 color-mix 基于语义色生成。
 *   2. 悬停统一用 row-hover（整行）或 field-hover + field-border（输入框）。
 *   3. 选中 / 次级按钮 / 下拉选择器底用 sel，悬停升到 border 一档；主按钮用 btn-bg / btn-text。
 *   4. 状态色只用 accent（成功 / 强调）、warning、danger，柔和底由 color-mix 生成。
 */
const CSS_VARIABLES: Record<Theme, Record<string, string>> = {
  light: {
    // 表面
    '--delab-bg': '#f5f5f6',
    '--delab-elevated': '#ffffff',
    '--delab-row-hover': 'rgba(0, 0, 0, 0.045)',
    '--delab-sel': 'rgba(0, 0, 0, 0.07)',
    '--delab-overlay': 'rgba(0, 0, 0, 0.32)',
    // 文本
    '--delab-text': '#141416',
    '--delab-text-secondary': '#57575e',
    '--delab-text-tertiary': '#8a8a90',
    // 边框
    '--delab-border': 'rgba(0, 0, 0, 0.08)',
    '--delab-border-strong': 'rgba(0, 0, 0, 0.16)',
    // 输入字段
    '--delab-field-bg': '#ffffff',
    '--delab-field-hover': '#f3f3f5',
    '--delab-field-border': 'rgba(0, 0, 0, 0.12)',
    // 品牌绿（成功 / 强调）
    '--delab-accent': '#0eb668',
    '--delab-accent-contrast': '#0b0b0c',
    '--delab-accent-soft': 'rgba(14, 182, 104, 0.14)',
    // 主按钮：黑底白字（对应站点 Export 按钮）
    '--delab-btn-bg': '#141416',
    '--delab-btn-text': '#ffffff',
    // 状态
    '--delab-danger': '#e5484d',
    '--delab-warning': '#b7791f',
    // 阴影
    '--delab-shadow': '0 2px 8px -1px rgba(0, 0, 0, 0.10), 0 12px 32px -4px rgba(0, 0, 0, 0.18)',
    // 浮在页面内容之上的卡片（面板 / 评论弹层）：多一层描边 + 更远的投影，避免与页面混在一起
    '--delab-shadow-float': '0 0 0 1px rgba(0, 0, 0, 0.05), 0 8px 20px -4px rgba(0, 0, 0, 0.16), 0 24px 56px -12px rgba(0, 0, 0, 0.26)',
    // 页面浮层（toast / 标签等贴页面元素的玻璃面）
    '--delab-glass-bg': 'rgba(255, 255, 255, 0.92)',
    '--delab-glass-text': '#141416',
    '--delab-glass-dim': '#57575e',
    '--delab-glass-border': 'rgba(0, 0, 0, 0.10)',
  },
  dark: {
    // 表面
    '--delab-bg': '#0b0b0c',
    '--delab-elevated': '#171718',
    '--delab-row-hover': 'rgba(255, 255, 255, 0.05)',
    '--delab-sel': 'rgba(255, 255, 255, 0.09)',
    '--delab-overlay': 'rgba(0, 0, 0, 0.56)',
    // 文本
    '--delab-text': '#ececee',
    '--delab-text-secondary': '#a1a1a6',
    '--delab-text-tertiary': '#6e6e73',
    // 边框
    '--delab-border': 'rgba(255, 255, 255, 0.08)',
    '--delab-border-strong': 'rgba(255, 255, 255, 0.14)',
    // 输入字段
    '--delab-field-bg': '#1a1a1c',
    '--delab-field-hover': '#232325',
    '--delab-field-border': 'rgba(255, 255, 255, 0.14)',
    // 品牌绿（成功 / 强调）
    '--delab-accent': '#32f08c',
    '--delab-accent-contrast': '#0b0b0c',
    '--delab-accent-soft': 'rgba(50, 240, 140, 0.14)',
    // 主按钮：白底黑字
    '--delab-btn-bg': '#ececee',
    '--delab-btn-text': '#0b0b0c',
    // 状态
    '--delab-danger': '#f65a5a',
    '--delab-warning': '#e3b341',
    // 阴影
    '--delab-shadow': '0 2px 8px -1px rgba(0, 0, 0, 0.40), 0 12px 32px -4px rgba(0, 0, 0, 0.60)',
    // 深色页面靠一圈浅色描边区分边界，纯黑影几乎看不出层次
    '--delab-shadow-float': '0 0 0 1px rgba(255, 255, 255, 0.08), 0 8px 20px -4px rgba(0, 0, 0, 0.55), 0 24px 56px -12px rgba(0, 0, 0, 0.75)',
    // 页面浮层
    '--delab-glass-bg': 'rgba(23, 23, 24, 0.94)',
    '--delab-glass-text': '#ececee',
    '--delab-glass-dim': '#a1a1a6',
    '--delab-glass-border': 'rgba(255, 255, 255, 0.12)',
  },
};

export class ThemeManager {
  private currentTheme: Theme;
  private target: HTMLElement;

  /** 同一文档内所有 ThemeManager 实例共享的变更通知（设置页与工作区各持一个实例） */
  private static listeners = new Set<() => void>();

  constructor(target?: HTMLElement) {
    this.target = target || document.documentElement;
    this.currentTheme = this.loadTheme();
    this.applyTheme();
  }

  setTarget(target: HTMLElement) {
    this.target = target;
    this.applyTheme();
  }

  /** 订阅主题变化；返回取消订阅函数 */
  subscribe(listener: () => void): () => void {
    ThemeManager.listeners.add(listener);
    return () => { ThemeManager.listeners.delete(listener); };
  }

  private notify() {
    ThemeManager.listeners.forEach(listener => listener());
  }

  private loadTheme(): Theme {
    const stored = localStorage.getItem('delab-theme');
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  private applyTheme() {
    const variables = CSS_VARIABLES[this.currentTheme];
    for (const [key, value] of Object.entries(variables)) {
      this.target.style.setProperty(key, value);
    }
  }

  /** 显式设置主题（设置页下拉用） */
  setTheme(theme: Theme) {
    if (theme === this.getTheme()) return;
    this.currentTheme = theme;
    try { localStorage.setItem('delab-theme', theme); } catch { /* ignore */ }
    this.applyTheme();
    this.notify();
  }

  toggle() {
    this.setTheme(this.getTheme() === 'light' ? 'dark' : 'light');
  }

  isDark(): boolean {
    return this.getTheme() === 'dark';
  }

  getTheme(): Theme {
    try {
      const stored = localStorage.getItem('delab-theme');
      if (stored === 'dark' || stored === 'light') this.currentTheme = stored;
    } catch { /* ignore */ }
    return this.currentTheme;
  }
}

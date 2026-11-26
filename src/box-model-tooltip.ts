// DeLab Glass Label — 选中元素下方展示标签名

const GAP = 8;
const HEIGHT = 22;
/** 贴视口边缘时保留的呼吸距离 */
const MARGIN = 6;

export class GlassLabel {
  private el: HTMLElement | null = null;
  private parent: ShadowRoot | HTMLElement;
  private target: Element | null = null;
  private _visible = false;
  private _pinned = false; // 点击后固定
  private frame = 0;

  constructor(parent: ShadowRoot | HTMLElement) {
    this.parent = parent;
    this.create();
    window.addEventListener('scroll', this.schedule, true);
    window.addEventListener('resize', this.schedule);
  }

  private create() {
    const el = document.createElement('div');
    el.id = 'delab-glass-label';
    el.style.cssText = `
      position: fixed;
      pointer-events: none;
      z-index: 2147483641;
      font-family: 'JetBrains Mono', 'SF Mono', Menlo, monospace;
      font-size: 10px;
      font-weight: 600;
      letter-spacing: 0.02em;
      line-height: 1;
      height: ${HEIGHT}px;
      display: none;
      align-items: center;
      padding: 0 8px;
      border-radius: 6px;
      white-space: nowrap;
      opacity: 0;
      transition: opacity 0.15s ease;
      background: var(--delab-accent, #32f08c);
      color: var(--delab-accent-contrast, #0b0b0c);
      box-shadow: 0 4px 16px rgba(0,0,0,0.2);
    `;
    this.parent.appendChild(el);
    this.el = el;
  }

  /** 选中后显示标签名（只展示标签本身） */
  show(target: Element) {
    if (!this.el) return;
    this.target = target;
    this.el.textContent = target.tagName.toLowerCase();

    const first = !this._visible;
    if (first) {
      this._visible = true;
      this.el.style.display = 'flex';
    }
    // 先显示再量宽度：夹视口边界时要知道真实尺寸
    this.place();

    if (first) {
      requestAnimationFrame(() => {
        if (this.el) this.el.style.opacity = '1';
      });
    }
  }

  /** 标签当前宽度，供评论按钮紧随其后 */
  width(): number {
    return this.el?.offsetWidth ?? 0;
  }

  /** 标签左边缘相对目标元素的偏移：标签被夹到视口内时，评论按钮跟着走 */
  offsetX(target: Element): number {
    if (!this.el) return 0;
    return this.el.getBoundingClientRect().left - target.getBoundingClientRect().left;
  }

  hide() {
    this.target = null;
    if (!this.el) return;
    if (this._pinned) return; // 选中固定时保持显示
    this._visible = false;
    this.el.style.opacity = '0';
    setTimeout(() => {
      if (!this._visible && this.el) this.el.style.display = 'none';
    }, 150);
  }

  /** 点击后固定标签 */
  pin(target: Element) {
    if (!this.el) return;
    this._pinned = true;
    this.show(target);
  }

  /** 取消固定 */
  unpin() {
    this._pinned = false;
    this.hide();
  }

  destroy() {
    window.removeEventListener('scroll', this.schedule, true);
    window.removeEventListener('resize', this.schedule);
    if (this.frame) cancelAnimationFrame(this.frame);
    if (this.el) { this.el.remove(); this.el = null; }
  }

  /** 滚动 / 尺寸变化时重新贴合目标元素 */
  private schedule = () => {
    if (!this.target || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.place();
    });
  };

  private place() {
    const target = this.target;
    const el = this.el;
    if (!el || !target || !target.isConnected) return;

    const rect = target.getBoundingClientRect();

    // 元素整个滚出视口：跟随离开，不做边界吸附
    if (rect.bottom <= 0 || rect.top >= window.innerHeight ||
        rect.right <= 0 || rect.left >= window.innerWidth) {
      el.style.left = `${Math.round(rect.left)}px`;
      el.style.top = `${Math.round(rect.bottom + GAP)}px`;
      return;
    }

    // 元素贴在视口边缘时，标签翻到上方 / 夹在视口内，避免看不见也点不到
    const width = el.offsetWidth || 60;
    const left = clamp(rect.left, MARGIN, window.innerWidth - width - MARGIN);
    let top = rect.bottom + GAP;
    if (top + HEIGHT > window.innerHeight - MARGIN) top = rect.top - HEIGHT - GAP;
    top = clamp(top, MARGIN, window.innerHeight - HEIGHT - MARGIN);

    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }
}

/** 夹在 [min, max] 之间；视口比控件还小时退化为 min */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, Math.max(min, max)));
}

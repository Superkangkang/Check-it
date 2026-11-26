// DeLab Comment Popover — 页面内评论弹层（输入 / 查看）

import { CommentThread } from './comment-store';
import type { SyncTarget } from './sync/providers';
import { SANS, MONO } from './theme';
import { t, getLocale } from './i18n';

export interface PopoverActions {
  onSubmit: (body: string) => void;
  onToggleResolve: (thread: CommentThread) => void;
  /** 修改一条已有评论的正文 */
  onEdit: (thread: CommentThread, body: string) => void;
  /** 同步这条评论到指定目标（不传则默认目标） */
  onSync: (thread: CommentThread, targetId?: string) => void;
  /** 未配置时打开插件内的企微同步设置 */
  onOpenSettings: () => void;
  /** 复制全部未解决评论给 AI */
  onCopyAll: () => void;
  /** 查看评论截图大图 */
  onPreviewImage: (dataUrl: string) => void;
  /** 弹层被关闭（Esc / 点击外部 / 关闭按钮） */
  onDismiss: () => void;
}

const WIDTH = 300;
const GAP = 8;

/** 头部图标按钮用的 48 格描边图形 */
const icon = (paths: string) =>
  `<svg width="13" height="13" viewBox="0 0 48 48" fill="none" stroke="currentColor"
    stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON_COPY = icon('<path d="M21.9381 17.9258H37.9876C40.2036 17.9258 42 19.7222 42 21.9382V37.9877C42 40.2037 40.2036 42.0001 37.9876 42.0001H21.9381C19.7221 42.0001 17.9257 40.2037 17.9257 37.9877V21.9382C17.9257 19.7222 19.7221 17.9258 21.9381 17.9258Z"/><path d="M12.0186 32.0805H10.0124C8.94823 32.0805 7.92767 31.6578 7.1752 30.9053C6.42273 30.1528 6 29.1323 6 28.0681V10.0124C6 8.94823 6.42273 7.92767 7.1752 7.1752C7.92767 6.42273 8.94823 6 10.0124 6H28.0681C29.1323 6 30.1528 6.42273 30.9053 7.1752C31.6578 7.92767 32.0805 8.94823 32.0805 10.0124V12.0186"/>');
const ICON_RESOLVE = icon('<path d="M42 24C42 33.9411 33.9411 42 24 42C14.0589 42 6 33.9411 6 24C6 14.0589 14.0589 6 24 6C33.9411 6 42 14.0589 42 24Z"/><path d="M17 24L22 29L31 20"/>');
const ICON_CLOSE = icon('<path d="M38 10L10 38"/><path d="M10 10L38 38"/>');
const ICON_EDIT = icon('<path d="M30 6L42 18L18 42H6V30L30 6Z"/><path d="M24 12L36 24"/>');
const ICON_SYNC = icon('<path d="M14 34C9.6 34 6 30.4 6 26c0-4 3-7.4 6.9-7.9C14.4 13.9 18.7 11 23.6 11c5.2 0 9.7 3.2 11.3 7.8 4.3.2 7.7 3.7 7.7 8.1 0 4.4-3.6 8-8 8"/><path d="M24 42V24"/><path d="m18 30 6-6 6 6"/>');

function formatTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export class CommentPopover {
  private card: HTMLElement;
  private header: HTMLElement;
  private title: HTMLElement;
  private ops: HTMLElement;
  private body: HTMLElement;
  private actions: PopoverActions;
  private target: Element | null = null;
  private opened = false;
  private frame = 0;
  /** 当前启用的同步目标（由 content script 注入） */
  private syncTargets: SyncTarget[] = [];
  private defaultTargetId: string | null = null;

  /** 目标配置变化时更新弹层里的同步菜单 */
  setSyncTargets(targets: SyncTarget[], defaultId: string | null) {
    this.syncTargets = targets;
    this.defaultTargetId = defaultId;
  }

  constructor(root: ShadowRoot, actions: PopoverActions) {
    this.actions = actions;

    this.card = document.createElement('div');
    this.card.id = 'delab-comment-popover';
    this.card.style.cssText = `
      position: fixed;
      width: ${WIDTH}px;
      display: none;
      flex-direction: column;
      background: var(--delab-elevated, #ffffff);
      color: var(--delab-text, #141416);
      border: 1px solid var(--delab-border-strong, rgba(0, 0, 0, 0.16));
      border-radius: 12px;
      box-shadow: var(--delab-shadow-float, 0 0 0 1px rgba(0, 0, 0, 0.05), 0 8px 20px -4px rgba(0, 0, 0, 0.16), 0 24px 56px -12px rgba(0, 0, 0, 0.26));
      font-family: ${SANS};
      z-index: 2147483646;
      overflow: hidden;
    `;

    this.header = document.createElement('div');
    this.header.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 8px 6px 10px;
      border-bottom: 1px solid var(--delab-border, rgba(0, 0, 0, 0.08));
    `;

    this.title = document.createElement('span');
    this.title.style.cssText = `
      flex: 1;
      min-width: 0;
      font-family: ${MONO};
      font-size: 10px;
      color: var(--delab-text-tertiary, #8a8a90);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    `;

    // 右上角图标操作区，内容随当前评论重建
    this.ops = document.createElement('div');
    this.ops.style.cssText = 'display: flex; align-items: center; gap: 2px; flex: none;';

    this.header.append(this.title, this.ops);

    this.body = document.createElement('div');
    this.body.style.cssText = 'padding: 10px;';

    this.card.append(this.header, this.body);
    root.appendChild(this.card);

    window.addEventListener('scroll', this.schedulePosition, true);
    window.addEventListener('resize', this.schedulePosition);
    document.addEventListener('mousedown', this.handleOutside, true);
  }

  /** 输入框：回车提交，Shift+Enter 换行，输入法组词时回车留给输入法 */
  private composerField(value: string, onCommit: (body: string) => void, onCancel: () => void) {
    const textarea = document.createElement('textarea');
    textarea.rows = 3;
    textarea.value = value;
    textarea.placeholder = t('overlay.placeholder');
    textarea.style.cssText = `
      display: block;
      width: 100%;
      height: 88px;
      box-sizing: border-box;
      resize: none;
      padding: 10px 12px;
      border: none;
      border-radius: 0;
      background: transparent;
      color: var(--delab-text, #141416);
      font-family: ${SANS};
      font-size: 12px;
      line-height: 1.5;
      outline: none;
    `;

    // 拼音等输入法组词时按回车是「上屏」，这一下不能当成提交
    let composing = false;
    textarea.addEventListener('compositionstart', () => { composing = true; });
    textarea.addEventListener('compositionend', () => { composing = false; });

    textarea.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        // 输入态下 Esc 由输入框自己收起，避免被全局快捷键提前拦下
        event.preventDefault();
        event.stopPropagation();
        onCancel();
        return;
      }
      if (event.key !== 'Enter' || event.shiftKey) return;
      // composing / isComposing / keyCode 229 覆盖 Chrome、Safari 与新输入法的差异
      if (composing || event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      onCommit(textarea.value);
    });

    return textarea;
  }

  /** 点击图标后弹出的纯输入框：整个容器就是输入区 */
  openComposer(target: Element) {
    this.mount(target);
    this.header.style.display = 'none';
    this.card.style.border = 'none';
    this.body.style.padding = '0';
    this.body.replaceChildren();

    const textarea = this.composerField('', body => {
      const value = body.trim();
      if (!value) return;
      this.actions.onSubmit(value);
    }, () => this.dismiss());

    this.body.appendChild(textarea);
    this.show();
    textarea.focus();
  }

  /** 点击页面上的气泡展开已有评论 */
  openThread(target: Element, thread: CommentThread, syncing = false) {
    this.mount(target);
    this.header.style.display = 'flex';
    this.card.style.border = '1px solid var(--delab-border-strong, rgba(0, 0, 0, 0.16))';
    this.body.style.padding = '10px';
    this.body.replaceChildren();

    // 头部只留时间，操作用图标放在右上角
    this.title.textContent = formatTime(thread.createdAt);
    this.title.title = '';
    this.ops.replaceChildren(
      this.iconButton(ICON_COPY, t('overlay.copyForAi'), () => this.actions.onCopyAll()),
      this.iconButton(ICON_EDIT, t('overlay.edit'), () => this.showEditor(thread, syncing)),
      // 已解决评论在气泡与列表中均不可达（等同删除），这里只会是「标记解决」
      this.iconButton(ICON_RESOLVE, t('overlay.markResolved'), () => this.actions.onToggleResolve(thread)),
      this.syncButton(thread, syncing),
      this.iconButton(ICON_CLOSE, t('overlay.close'), () => this.dismiss())
    );

    const text = document.createElement('div');
    text.textContent = thread.body;
    text.style.cssText = 'font-size: 12px; line-height: 1.55; white-space: pre-wrap; word-break: break-word;';
    this.body.append(text);

    // 元素区域截图：定位失效时帮助确认评论对象
    if (thread.snapshot) {
      const shot = document.createElement('img');
      shot.src = thread.snapshot;
      shot.alt = '';
      shot.title = t('overlay.viewLarge');
      shot.style.cssText = `
        display: block;
        width: 100%;
        max-height: 132px;
        object-fit: cover;
        margin-top: 8px;
        border-radius: 8px;
        border: 1px solid var(--delab-border, rgba(0, 0, 0, 0.08));
        background: var(--delab-field-bg, #ffffff);
        cursor: zoom-in;
      `;
      shot.addEventListener('click', event => {
        event.stopPropagation();
        this.actions.onPreviewImage(thread.snapshot!);
      });
      this.body.append(shot);
    }

    this.show();
  }

  isOpen(): boolean {
    return this.opened;
  }

  /** 把只读正文换成输入框：回车保存，Esc 取消 */
  private showEditor(thread: CommentThread, syncing: boolean) {
    const target = this.target;
    if (!target) return;

    this.body.replaceChildren();
    this.ops.replaceChildren(
      this.iconButton(ICON_CLOSE, t('overlay.close'), () => this.dismiss())
    );

    const back = () => this.openThread(target, thread, syncing);

    const textarea = this.composerField(thread.body, body => {
      const value = body.trim();
      if (!value || value === thread.body) {
        back();
        return;
      }
      this.actions.onEdit(thread, value);
    }, back);

    // 弹层本身已有内边距，这里去掉输入框自带的，保持文字对齐
    textarea.style.padding = '0';
    textarea.style.height = '76px';

    const hint = document.createElement('div');
    hint.textContent = t('overlay.editHint');
    hint.style.cssText = 'margin-top:6px;font-size:10px;color:var(--delab-text-tertiary,#8a8a90);';

    this.body.append(textarea, hint);
    textarea.focus();
    textarea.setSelectionRange(textarea.value.length, textarea.value.length);
  }

  close() {
    this.opened = false;
    this.card.style.display = 'none';
    this.target = null;
  }

  destroy() {
    window.removeEventListener('scroll', this.schedulePosition, true);
    window.removeEventListener('resize', this.schedulePosition);
    document.removeEventListener('mousedown', this.handleOutside, true);
    if (this.frame) cancelAnimationFrame(this.frame);
    this.card.remove();
  }

  /** 关闭并把控制权交回调用方 */
  private dismiss() {
    this.close();
    this.actions.onDismiss();
  }

  private mount(target: Element) {
    this.target = target;
    // 靠后挂载，保证与浮窗面板同层级时压在面板之上
    this.card.parentElement?.appendChild(this.card);
  }

  private show() {
    this.opened = true;
    this.card.style.display = 'flex';
    this.card.style.visibility = 'hidden';
    // 同步定位，避免后台标签页 rAF 被节流时一直停留在隐藏状态
    this.position();
    this.card.style.visibility = 'visible';
  }

  private position() {
    if (!this.target) return;
    const rect = this.target.getBoundingClientRect();
    const height = this.card.offsetHeight || 120;

    let left = rect.left;
    let top = rect.bottom + GAP;
    if (top + height + GAP > window.innerHeight) {
      top = rect.top - height - GAP;
    }
    left = Math.max(GAP, Math.min(left, window.innerWidth - WIDTH - GAP));
    top = Math.max(GAP, Math.min(top, window.innerHeight - height - GAP));

    this.card.style.left = `${Math.round(left)}px`;
    this.card.style.top = `${Math.round(top)}px`;
  }

  private schedulePosition = () => {
    if (!this.opened || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.position();
    });
  };

  private handleOutside = (event: MouseEvent) => {
    if (!this.opened) return;
    const path = event.composedPath();
    if (path.includes(this.card)) return;
    // 大图预览开着时，点遮罩只关大图，不收起评论弹层
    if (path.some(node => (node as HTMLElement)?.id === 'delab-lightbox')) return;
    // 点在「评论」按钮上时由按钮自己处理，不算点外部
    const onButton = path.some(node => (node as HTMLElement)?.id === 'delab-comment-button');
    if (onButton) return;
    this.dismiss();
  };

  /** 右上角同步图标：默认目标的状态；多目标时点开先选目标 */
  private syncButton(thread: CommentThread, syncing: boolean): HTMLButtonElement {
    const effective = this.syncTargets.find(target => target.id === this.defaultTargetId)
      ?? this.syncTargets[0]
      ?? null;
    const report = effective
      ? thread.reports?.[effective.id]
        ?? (effective.id === this.defaultTargetId && thread.reportedAt
          ? {
              state: 'synced' as const,
              recordId: thread.remoteRecordId,
              at: thread.reportedAt,
              error: thread.reportState === 'failed' && thread.lastReportError
                ? thread.lastReportError
                : undefined,
            }
          : undefined)
      : undefined;

    const synced = report?.state === 'synced';
    const failed = !synced && report?.state === 'failed';
    const configError = failed && /^config_/.test(report?.error?.code ?? '');
    const pending = syncing && !synced;

    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = ICON_SYNC;
    button.disabled = pending || synced;

    const targetName = effective
      ? (getLocale() === 'zh-CN' ? `「${effective.name}」` : effective.name)
      : '';
    const label = synced
      ? t('overlay.synced', { target: targetName || t('overlay.syncNone') })
        + (report?.at ? ` · ${formatTime(report.at)}` : '')
        + (report?.recordId ? ` · ${report.recordId}` : '')
      : pending
        ? t('overlay.syncPending', { target: targetName })
        : failed
          ? t('overlay.syncFail', {
              target: targetName,
              message: report?.error?.message ?? t('comments.unknownError'),
            }) + t('overlay.syncFailHint', {
              action: configError ? t('overlay.actionSettings') : t('overlay.actionRetry'),
            })
          : effective
            ? (this.syncTargets.length > 1
                ? t('overlay.syncPickTarget', { target: targetName })
                : t('overlay.syncToTarget', { target: targetName }))
            : t('overlay.syncNone');
    button.title = label;
    button.setAttribute('aria-label', label);

    const color = synced
      ? 'var(--delab-accent, #0eb668)'
      : failed
        ? 'var(--delab-danger, #e5484d)'
        : 'var(--delab-text-tertiary, #8a8a90)';

    button.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      padding: 0;
      border: none;
      border-radius: 5px;
      background: transparent;
      color: ${color};
      opacity: ${pending ? '0.55' : '1'};
      cursor: ${pending || synced ? 'default' : 'pointer'};
      transition: color 0.12s ease, background 0.12s ease;
    `;

    if (!pending && !synced) {
      button.addEventListener('mouseenter', () => {
        button.style.background = 'var(--delab-row-hover, rgba(0, 0, 0, 0.045))';
      });
      button.addEventListener('mouseleave', () => {
        button.style.background = 'transparent';
      });
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        if (configError) this.actions.onOpenSettings();
        else if (this.syncTargets.length > 1) this.showTargetChooser(thread);
        else this.actions.onSync(thread, effective?.id);
      });
    }

    return button;
  }

  /** 多目标时在弹层里选择本次发送到哪份表格 */
  private showTargetChooser(thread: CommentThread) {
    this.body.querySelector('[data-sync-chooser]')?.remove();

    const box = document.createElement('div');
    box.setAttribute('data-sync-chooser', '');
    box.style.cssText = `
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px solid var(--delab-border, rgba(0, 0, 0, 0.08));
      font-family: ${SANS};
    `;

    const label = document.createElement('span');
    label.textContent = t('overlay.sendTo');
    label.style.cssText = 'font-size: 10px; color: var(--delab-text-tertiary, #8a8a90);';
    box.append(label);

    this.syncTargets.forEach(target => {
      const isDefault = target.id === this.defaultTargetId;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = isDefault ? `${target.name}${t('overlay.defaultBadge')}` : target.name;
      button.style.cssText = `
        appearance: none;
        max-width: 150px;
        padding: 3px 8px;
        border-radius: 999px;
        border: 1px solid var(--delab-border, rgba(0, 0, 0, 0.08));
        background: ${isDefault ? 'var(--delab-accent-soft, rgba(14,182,104,0.14))' : 'transparent'};
        color: ${isDefault ? 'var(--delab-accent, #0eb668)' : 'var(--delab-text-secondary, #57575e)'};
        font-family: ${SANS};
        font-size: 10px;
        cursor: pointer;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      `;
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        box.remove();
        this.actions.onSync(thread, target.id);
      });
      box.append(button);
    });

    this.body.append(box);
  }

  /** 头部右上角的图标操作按钮 */
  private iconButton(svg: string, label: string, onClick: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.innerHTML = svg;
    button.style.cssText = `
      display: flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      padding: 0;
      border: none;
      border-radius: 5px;
      background: transparent;
      color: var(--delab-text-tertiary, #8a8a90);
      cursor: pointer;
      transition: color 0.12s ease, background 0.12s ease;
    `;
    button.addEventListener('mouseenter', () => {
      button.style.background = 'var(--delab-row-hover, rgba(0, 0, 0, 0.045))';
      button.style.color = 'var(--delab-text, #141416)';
    });
    button.addEventListener('mouseleave', () => {
      button.style.background = 'transparent';
      button.style.color = 'var(--delab-text-tertiary, #8a8a90)';
    });
    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      onClick();
    });
    return button;
  }
}

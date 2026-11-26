// DeLab 面板预览入口（开发用）
// 不依赖任何 chrome.* API，把面板挂到普通网页上，方便快速调 UI

import { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { FloatingPanel } from './components/FloatingPanel';
import { ThemeProvider, SANS } from './theme-context';
import { ShadowHost } from './shadow-dom';
import { StyleExtractor, countModifiedControls } from './style-extractor';
import { EditSession } from './edit-session';
import { CommentPopover } from './comment-popover';
import { CommentButton } from './comment-button';
import { CommentPins } from './comment-pins';
import { GlassLabel } from './box-model-tooltip';
import { BoxModelOverlay } from './box-model-overlay';
import { PointerCursor } from './pointer';
import { CommentThread, toMarkdown } from './comment-store';
import { describeElement, resolveElement } from './element-identity';
import { initI18n } from './i18n';

void initI18n();

const extractor = new StyleExtractor();

// 与生产一致：面板挂在 shadow root 内，隔离页面样式
const host = new ShadowHost();
const container = document.createElement('div');
container.id = 'delab-floating-root';
host.getRoot().appendChild(container);

const sessions = new WeakMap<Element, EditSession>();
function sessionOf(el: Element): EditSession {
  let s = sessions.get(el);
  if (!s) {
    s = new EditSession(el as HTMLElement);
    sessions.set(el, s);
  }
  return s;
}

type PanelData = React.ComponentProps<typeof FloatingPanel>['data'];

function payloadFor(target: Element, session: EditSession | null): PanelData {
  const groups = extractor.extract(target, session);
  return {
    tagName: target.tagName.toLowerCase(),
    id: target.id || '',
    classes: target.getAttribute('class') ?? '',
    groups,
    boxModel: extractor.getBoxModel(target),
    // 按面板展示的独立控件计数，而不是 css 属性记录数
    modifiedCount: countModifiedControls(groups),
  };
}

function App() {
  const [targets] = useState<Element[]>(() => Array.from(document.querySelectorAll('[data-mock]')));
  const [index, setIndex] = useState(0);
  const [data, setData] = useState<PanelData>(() => payloadFor(targets[0], null));
  const [visible, setVisible] = useState(true);
  const [threads, setThreads] = useState<CommentThread[]>([]);

  const target = targets[index];
  const selectedRef = useRef<Element>(targets[0]);
  selectedRef.current = target;

  const threadsRef = useRef<CommentThread[]>(threads);
  threadsRef.current = threads;

  const popoverRef = useRef<CommentPopover | null>(null);
  const buttonRef = useRef<CommentButton | null>(null);
  const pinsRef = useRef<CommentPins | null>(null);
  const labelRef = useRef<GlassLabel | null>(null);
  const overlayRef = useRef<BoxModelOverlay | null>(null);

  const refresh = (el: Element = targets[index]) => {
    setData(payloadFor(el, sessionOf(el)));
    overlayRef.current?.show(el);
  };

  /** 元素标签 + 评论按钮：与插件一致，标签被夹进视口时按钮跟着标签走 */
  const showChrome = (el: Element | null) => {
    if (!el) return;
    const label = labelRef.current;
    label?.show(el);
    const offset = (label?.offsetX(el) ?? 0) + (label?.width() ?? 0) + 6;
    buttonRef.current?.show(el, offset);
  };

  // 盒子模型浮层：预览页常驻显示，方便对照虚线颜色
  useEffect(() => {
    const overlay = new BoxModelOverlay(host.getRoot());
    overlayRef.current = overlay;
    overlay.show(targets[0]);
    return () => {
      overlay.destroy();
      overlayRef.current = null;
    };
  }, [targets]);

  // 页内指针 + 评论按钮 + 评论弹层（与插件行为一致）
  useEffect(() => {
    const pointer = new PointerCursor(host.getRoot());
    pointer.enable();
    host.setCursorHidden(true);
    const cursorStyle = document.createElement('style');
    cursorStyle.textContent = 'html, html body * { cursor: none !important; }';
    document.head.appendChild(cursorStyle);

    const button = new CommentButton(host.getRoot(), () => {
      const el = selectedRef.current;
      if (!el) return;
      button.hide();
      popoverRef.current?.openComposer(el);
    });
    buttonRef.current = button;

    // 评论气泡：点开已有评论，行为与插件一致
    const pins = new CommentPins(host.getRoot());
    pinsRef.current = pins;

    // 元素标签：贴在选中元素下方
    const label = new GlassLabel(host.getRoot());
    labelRef.current = label;

    const popover = new CommentPopover(host.getRoot(), {
      onSubmit: body => {
        const el = selectedRef.current;
        if (!el) return;
        const thread: CommentThread = {
          id: `preview_${Date.now()}`,
          page: location.pathname,
          url: location.href,
          identity: describeElement(el),
          body,
          resolved: false,
          createdAt: Date.now(),
        };
        setThreads(prev => [...prev, thread]);
        popover.close();
        showChrome(el);
      },
      onToggleResolve: thread => {
        setThreads(prev => prev.map(item => (
          item.id === thread.id ? { ...item, resolved: !item.resolved } : item
        )));
        popover.close();
      },
      onEdit: (thread, body) => {
        const next = { ...thread, body };
        setThreads(prev => prev.map(item => (item.id === thread.id ? next : item)));
        const el = resolveElement(thread.identity);
        if (el) popover.openThread(el, next);
      },
      // 预览页不连企微，只演示交互，不发出请求
      onSync: () => {},
      onOpenSettings: () => {},
      // 预览页的 mock 评论没有截图，大图预览仅在生产插件里生效
      onPreviewImage: () => {},
      onCopyAll: () => { void navigator.clipboard?.writeText(toMarkdown(threadsRef.current, location.href)); },
      onDismiss: () => {
        const el = selectedRef.current;
        if (el) showChrome(el);
      },
    });
    popoverRef.current = popover;

    return () => {
      popover.destroy();
      button.destroy();
      pins.destroy();
      label.destroy();
      pointer.destroy();
      popoverRef.current = null;
      buttonRef.current = null;
      pinsRef.current = null;
      labelRef.current = null;
      cursorStyle.remove();
    };
  }, []);

  // 评论增删改后重绘页面气泡
  useEffect(() => {
    pinsRef.current?.render(
      threads
        .filter(thread => !thread.resolved)
        .map(thread => ({
          id: thread.id,
          identity: thread.identity,
          active: false,
          onClick: (id: string) => {
            const item = threadsRef.current.find(entry => entry.id === id);
            if (!item) return;
            const el = resolveElement(item.identity);
            if (!el) return;
            buttonRef.current?.hide();
            popoverRef.current?.openThread(el, item);
          },
        }))
    );
  }, [threads]);

  // 预览页没有插件的快捷键逻辑，单独补一个 Esc 关闭弹层
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (!popoverRef.current?.isOpen()) return;
      popoverRef.current.close();
      buttonRef.current?.hide();
      showChrome(selectedRef.current);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, []);

  // 切换 mock 元素时把评论按钮和盒子模型浮层挂到当前元素
  useEffect(() => {
    showChrome(targets[index]);
    overlayRef.current?.show(targets[index]);
  }, [index, targets]);

  // 预览条是页面里的普通 DOM，通过自定义事件驱动
  useEffect(() => {
    const handler = (e: Event) => {
      const action = (e as CustomEvent<string>).detail;
      if (action === 'reset') {
        sessionOf(target).resetAll();
        refresh();
        return;
      }
      const i = targets.findIndex(t => t.getAttribute('data-mock') === action);
      if (i >= 0) {
        setIndex(i);
        refresh(targets[i]);
        document.querySelectorAll('#delab-preview-bar button[data-target]').forEach(b => {
          b.classList.toggle('active', b.getAttribute('data-target') === action);
        });
      }
    };
    window.addEventListener('delab-preview', handler);
    return () => window.removeEventListener('delab-preview', handler);
  }, [targets, index]);

  return (
    <ThemeProvider>
      <FloatingPanel
        data={data}
        mode="content"
        visible={visible}
        onClose={() => setVisible(false)}
        onCommit={(prop, value) => {
          if (!sessionOf(target).apply(prop, value)) return false;
          requestAnimationFrame(() => refresh());
          return true;
        }}
        onReset={(prop) => {
          sessionOf(target).reset(prop);
          requestAnimationFrame(() => refresh());
        }}
        onResetAll={() => {
          sessionOf(target).resetAll();
          requestAnimationFrame(() => refresh());
        }}
      />
    </ThemeProvider>
  );
}

createRoot(container).render(<App />);

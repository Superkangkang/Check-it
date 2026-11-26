// DeLab Hairline figure — Hairline 图形的 React 宿主
// kernel 由 hairline-kernel.js 在页面加载时提供（window.HL），此处只负责建 svg、挂载与清理

import * as React from 'react';
import { useEffect, useRef } from 'react';

export interface HairlineRead {
  textContent: string;
}

export interface HairlineSpec {
  name: string;
  means: string;
  rules: number[];
  range: [number, number, number];
  mount: (
    ctx: { stage: HTMLElement; svg: SVGSVGElement; read: HairlineRead },
    value: number,
  ) => { set: (value: number) => void; destroy: () => void };
}

interface HairlineGlobal {
  inject: (target: Document | ShadowRoot) => void;
  mk: (tag: string, attrs: Record<string, string>, parent: Element) => any;
}

/** 图形引擎是否就绪；没有则回退到旧的图标空状态 */
export const hasHairline = () => typeof window !== 'undefined' && !!(window as any).HL;

export function HairlineFigure({ figure, label, width = 296 }: {
  figure: HairlineSpec;
  label: string;
  width?: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const HL = (window as any).HL as HairlineGlobal | undefined;
    if (!host || !HL) return;

    HL.inject(document);

    const stage = document.createElement('div');
    stage.setAttribute('data-hairline', figure.name);
    stage.setAttribute('role', 'img');
    stage.setAttribute('aria-label', label);
    host.appendChild(stage);

    const svg = HL.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, stage) as SVGSVGElement;

    let text = '';
    const read: HairlineRead = {
      get textContent() { return text; },
      set textContent(value: string) { text = String(value ?? ''); },
    };

    const drawn = figure.mount({ stage, svg, read }, figure.range[1]);

    return () => {
      drawn.destroy();
      host.replaceChildren();
    };
  }, [figure, label]);

  return (
    <div
      ref={hostRef}
      className="delab-hairline"
      style={{
        width: '100%',
        maxWidth: width,
        margin: '0 auto',
        '--hairline-plate': 'var(--delab-bg)',
        '--hairline-hi': 'var(--delab-accent)',
        '--hairline-edge': 'var(--delab-text-secondary)',
        '--hairline-mid': 'var(--delab-text-tertiary)',
        '--hairline-lo': 'var(--delab-border)',
        '--hairline-stroke': '0.9',
      } as React.CSSProperties}
    />
  );
}

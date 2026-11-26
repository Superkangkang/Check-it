// DeLab Layout Controls — 对齐 Figma 自动布局的方向分段、宽高尺寸与对齐九宫格

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SizeMode } from '../style-extractor';
import { fieldShell, fieldInput, fieldAffix, splitUnit, formatNumber } from './field-base';
import { MenuPanel } from './Dropdown';
import { FieldGlyph } from './Icon';
import { useI18n, type MessageKey } from '../i18n';

interface LayoutControlsProps {
  display: string;
  direction: string;
  /** flex-wrap 当前值，用于换行开关 */
  wrap: string;
  justify: string;
  align: string;
  /** flex / grid 的间距，两端 / 环绕 / 均分时显示 auto */
  gap: string;
  width: string;
  height: string;
  widthMode: SizeMode;
  heightMode: SizeMode;
  widthParent: 'row' | 'column' | 'block';
  heightParent: 'row' | 'column' | 'block';
  onCommit: (prop: string, value: string) => boolean;
}

/** display 由分组标题右侧的选择器负责，这里只保留 flex / grid 的布局控件 */
const DIRECTIONS: Array<{ value: string; icon: ReactNode; labelKey: MessageKey }> = [
  {
    value: 'row',
    icon: (<><rect x="9" y="9" width="12" height="30" rx="4" /><rect x="27" y="9" width="12" height="30" rx="4" /></>),
    labelKey: 'panel.row',
  },
  {
    value: 'column',
    icon: (<><rect x="9" y="9" width="30" height="12" rx="4" /><rect x="9" y="27" width="30" height="12" rx="4" /></>),
    labelKey: 'panel.column',
  },
];

/** 主轴分布类值：这些值下 gap 由浏览器自动撑开，输入框显示 auto */
const DISTRIBUTIONS = ['space-between', 'space-around', 'space-evenly'];

/** 九宫格 0 / 1 / 2 对应的 flex 值 */
const ALIGN_STEPS = ['flex-start', 'center', 'flex-end'];

/** 归一 CSS 计算值到九宫格的列（0 左 / 1 中 / 2 右），分布类返回 -1 */
function colIndex(justify: string): number {
  const v = justify.trim();
  if (/^(flex-start|start|left|normal)$/.test(v)) return 0;
  if (v === 'center') return 1;
  if (/^(flex-end|end|right)$/.test(v)) return 2;
  return -1;
}

/** 归一交叉轴对齐到九宫格的行（0 上 / 1 中 / 2 下），stretch / baseline 返回 -1 */
function rowIndex(align: string): number {
  const v = align.trim();
  if (/^(flex-start|start)$/.test(v)) return 0;
  if (v === 'center') return 1;
  if (/^(flex-end|end)$/.test(v)) return 2;
  return -1;
}

const labelStyle: React.CSSProperties = {
  display: 'block', marginBottom: 4,
  fontSize: 10, lineHeight: '14px',
  color: 'var(--delab-text-tertiary, #8a8a90)',
};

export function LayoutControls({
  display, direction, wrap, justify, align, gap,
  width, height, widthMode, heightMode, widthParent, heightParent, onCommit,
}: LayoutControlsProps) {
  const { t, locale } = useI18n();
  const isFlex = /inline-flex|^flex$/.test(display.trim());
  const isGrid = /inline-grid|^grid$/.test(display.trim());
  const managed = isFlex || isGrid;
  const wrapped = wrap.trim().startsWith('wrap');

  // 九宫格是「元素在容器里的视觉位置」，纵排时主轴变成垂直方向，
  // 行对应 justify、列对应 align，需要换轴；反向排列再镜像一次。
  const isColumn = isFlex && direction.trim().startsWith('column');
  const reversed = isFlex && direction.trim().endsWith('reverse');

  const mainIndex = colIndex(justify);   // 主轴（justify）落在哪个位置
  const crossIndex = rowIndex(align);    // 交叉轴（align）落在哪个位置
  const mainVisual = mainIndex === -1 || !reversed ? mainIndex : 2 - mainIndex;

  const col = isColumn ? crossIndex : mainVisual;   // 水平：0 左 / 1 中 / 2 右
  const row = isColumn ? mainVisual : crossIndex;   // 垂直：0 上 / 1 中 / 2 下

  const autoGap = DISTRIBUTIONS.includes(justify.trim());
  // 未设置间距时 computed 值是 normal，按 0 展示
  const gapValue = gap.trim() === 'normal' || !gap.trim() ? '0' : gap.trim();

  const setDirection = (value: string) => {
    // 方向只对 flex 生效，顺带把 display 切到 flex
    if (!isFlex) onCommit('display', display.startsWith('inline') ? 'inline-flex' : 'flex');
    onCommit('flex-direction', value);
  };

  const setCell = (r: number, c: number) => {
    const mainVisual = isColumn ? r : c;
    const crossVisual = isColumn ? c : r;
    const main = ALIGN_STEPS[reversed ? 2 - mainVisual : mainVisual];
    onCommit('justify-content', main);
    onCommit('align-items', ALIGN_STEPS[crossVisual]);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {/* 宽高：数值输入 + 右侧尺寸模式（固定 / 适应 / 填充） */}
      <div style={{ display: 'flex', gap: 8 }}>
        <SizeRow axis="width" parent={widthParent} value={width} mode={widthMode} onCommit={onCommit} />
        <SizeRow axis="height" parent={heightParent} value={height} mode={heightMode} onCommit={onCommit} />
      </div>

      {/* 对齐：flex / grid 容器才有意义 */}
      {managed && (
        <div style={{ display: 'flex', alignItems: 'stretch', gap: 8 }}>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <span style={labelStyle}>{t('panel.alignLabel')}</span>
            {/* 线框包裹九宫格：宽度撑满左列，高度与右列（direction + gap）对齐 */}
            <div style={{
              flex: 1, minHeight: 0,
              display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gridTemplateRows: 'repeat(3, 1fr)', gap: 2,
              padding: 3, borderRadius: 8, boxSizing: 'border-box',
              border: '1px solid var(--delab-border, rgba(0,0,0,0.08))',
              background: 'var(--delab-field-bg, #ffffff)',
            }}>
              {[0, 1, 2].map(r => [0, 1, 2].map(c => {
                const strong = !autoGap && col === c && row === r;
                // 交叉轴对齐是 stretch / baseline 时无法落格，先弱高亮主轴所在列
                const weak = !autoGap && !strong && row === -1 && col === c;
                // 间距 auto：主轴被分布接管，交叉轴选中的整条都画成元素块，
                // 一排三个块正好表示元素被撑开分布
                const distributed = autoGap && (isColumn ? c === col : r === row);
                const filled = strong || weak || distributed;
                const rowWord = [t('panel.top'), t('panel.center'), t('panel.bottom')][r];
                const colWord = [t('panel.left'), t('panel.center'), t('panel.right')][c];
                const label = locale === 'zh-CN' ? `${rowWord}${colWord}` : `${rowWord} ${colWord}`;
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    title={autoGap
                      ? t(isColumn ? 'panel.alignTitleH' : 'panel.alignTitleV', {
                          value: locale === 'zh-CN' ? label.slice(-1) : label,
                        })
                      : label}
                    aria-label={label}
                    onClick={() => {
                      // 分布态下主轴已被 space-between 占用，只能调交叉轴
                      if (autoGap) onCommit('align-items', ALIGN_STEPS[isColumn ? c : r]);
                      else setCell(r, c);
                    }}
                    style={{
                      width: '100%', height: '100%', padding: 0,
                      border: 'none', borderRadius: 4, background: 'transparent',
                      cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    {/* 选中位置用实心块，其余是位置点；横排分布时块转成竖条 */}
                    <span style={{
                      width: filled ? (autoGap && !isColumn ? 8 : 14) : 4,
                      height: filled ? (autoGap && !isColumn ? 14 : 8) : 4,
                      borderRadius: filled ? 2 : 999,
                      background: filled
                        ? 'var(--delab-text, #141416)'
                        : 'var(--delab-text-tertiary, #8a8a90)',
                      opacity: weak ? 0.4 : 1,
                      transition: 'all 0.12s ease',
                    }} />
                  </button>
                );
              }))}
            </div>
          </div>

          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {isFlex && (
              <div>
                <span style={labelStyle}>{t('panel.directionLabel')}</span>
                <div style={{
                  display: 'flex', gap: 2, padding: 2, borderRadius: 8,
                  background: 'var(--delab-sel, rgba(0, 0, 0, 0.07))',
                }}>
                  {DIRECTIONS.map(item => {
                    const active = direction.trim() === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        title={t(item.labelKey)}
                        aria-label={t(item.labelKey)}
                        onClick={() => setDirection(item.value)}
                        style={{
                          flex: 1, height: 24, padding: 0,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          border: 'none', borderRadius: 6, cursor: 'pointer',
                          background: active ? 'var(--delab-btn-bg, #141416)' : 'transparent',
                          color: active ? 'var(--delab-btn-text, #ffffff)' : 'var(--delab-text-secondary, #57575e)',
                          transition: 'background 0.12s ease, color 0.12s ease',
                        }}
                      >
                        <svg width="12" height="12" viewBox="0 0 48 48" fill="none" stroke="currentColor"
                          strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          {item.icon}
                        </svg>
                      </button>
                    );
                  })}
                  {/* 换行开关，对应 Figma 自动布局方向里的「换行」 */}
                  <button
                    type="button"
                    title={wrapped ? t('panel.unwrap') : t('panel.wrap')}
                    aria-label={wrapped ? t('panel.unwrap') : t('panel.wrap')}
                    onClick={() => onCommit('flex-wrap', wrapped ? 'nowrap' : 'wrap')}
                    style={{
                      flex: 1, height: 24, padding: 0,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      border: 'none', borderRadius: 6, cursor: 'pointer',
                      background: wrapped ? 'var(--delab-btn-bg, #141416)' : 'transparent',
                      color: wrapped ? 'var(--delab-btn-text, #ffffff)' : 'var(--delab-text-secondary, #57575e)',
                      transition: 'background 0.12s ease, color 0.12s ease',
                    }}
                  >
                    <svg width="12" height="12" viewBox="0 0 48 48" fill="none" stroke="currentColor"
                      strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M30.6 12.5C35.7724 12.5 40 16.6686 40 21.9C40 27.1091 35.7729 31.3 30.6 31.3L8.66667 31.3" />
                      <path d="M17 39L8.66671 31.3L17 23.5" />
                    </svg>
                  </button>
                </div>
              </div>
            )}
            <GapField gap={gapValue} auto={autoGap} onCommit={onCommit} />
          </div>
        </div>
      )}
    </div>
  );
}

/** gap 输入框：取值为两端 / 环绕 / 均分时显示 auto，可切回固定间距或直接输入数值 */
function GapField({ gap, auto, onCommit }: {
  gap: string;
  auto: boolean;
  onCommit: (prop: string, value: string) => boolean;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [hover, setHover] = useState(false);
  const value = draft ?? (auto ? 'auto' : gap);
  const parts = splitUnit(value);
  // 编辑中给个 px 提示，提交时统一补单位
  const suffix = draft !== null
    ? (/^-?\d*\.?\d*$/.test(draft) ? 'px' : '')
    : parts.unit;

  const commit = (raw: string) => {
    setDraft(null);
    const v = raw.trim();
    if (!v) return;
    if (v.toLowerCase() === 'auto') {
      onCommit('justify-content', 'space-between');
      return;
    }
    onCommit('gap', /^-?\d+(?:\.\d+)?$/.test(v) ? `${v}px` : v);
    // 手动填了间距就退出自动分布，否则两者会叠加
    if (auto) onCommit('justify-content', 'flex-start');
  };

  return (
    <>
      <span style={labelStyle}>{t('panel.gapLabel')}</span>
      <div
        style={{ display: 'flex' }}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
      >
        <div style={{ ...fieldShell({ focused, hover }), paddingRight: 2 }}>
          <input
            value={draft ?? formatNumber(parts.number)}
            placeholder="0"
            spellCheck={false}
            onChange={e => setDraft(e.target.value)}
            onFocus={e => { setFocused(true); e.target.select(); }}
            onBlur={e => { setFocused(false); commit(e.target.value); }}
            onKeyDown={e => {
              e.stopPropagation();
              if (e.key === 'Enter') { commit(e.currentTarget.value); e.currentTarget.blur(); }
              else if (e.key === 'Escape') { setDraft(null); e.currentTarget.blur(); }
            }}
            style={fieldInput}
          />
          {suffix && <span style={fieldAffix}>{suffix}</span>}
          <button
            type="button"
            title={auto ? t('panel.gapFixed') : t('panel.gapAuto')}
            onClick={() => {
              setDraft(null);
              onCommit('justify-content', auto ? 'flex-start' : 'space-between');
            }}
            style={{
              flex: 'none', height: 22, padding: '0 7px',
              border: 'none', borderRadius: 5, cursor: 'pointer',
              fontFamily: 'inherit', fontSize: 10, fontWeight: 500,
              background: auto ? 'var(--delab-btn-bg, #141416)' : 'transparent',
              color: auto ? 'var(--delab-btn-text, #ffffff)' : 'var(--delab-text-secondary, #57575e)',
              transition: 'background 0.12s ease, color 0.12s ease',
            }}
          >
            {t('panel.auto')}
          </button>
        </div>
      </div>
    </>
  );
}

/**
 * 宽 / 高输入：数值 + 右侧尺寸模式（对应 Figma 的 Fixed / Hug / Fill）
 * 模式菜单挂在按钮下方，用 fixed 定位避免被面板滚动区裁掉
 */
function SizeRow({ axis, parent, value, mode, onCommit }: {
  axis: 'width' | 'height';
  /** 父级布局方向，决定 Fill 走 flex 还是百分比 */
  parent: 'row' | 'column' | 'block';
  value: string;
  mode: SizeMode;
  onCommit: (prop: string, value: string) => boolean;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [hover, setHover] = useState(false);
  const [menu, setMenu] = useState<{ left: number; top: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const current = value.trim();
  const { number, unit: valueUnit } = splitUnit(current);
  // 未固定尺寸时没有单位；编辑数字期间先按 px 提示
  const suffix = draft !== null
    ? (/^-?\d*\.?\d*$/.test(draft) ? valueUnit || 'px' : '')
    : valueUnit;
  const flexProp = axis === 'width' ? 'flex' : 'align-self';
  const flexReset = axis === 'width' ? '0 1 auto' : 'auto';

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    document.addEventListener('mousedown', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('mousedown', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [menu]);

  // 固定 → 写具体像素；适应 → fit-content；填充 → 父级是 flex 主轴用 flex，其余用百分比
  const setMode = (next: SizeMode) => {
    setMenu(null);
    if (next === 'hug') {
      onCommit(axis, 'fit-content');
      onCommit(flexProp, flexReset);
      return;
    }
    if (next === 'fill') {
      const mainAxis = axis === 'width' ? parent === 'row' : parent === 'column';
      if (mainAxis) {
        // 主轴撑满：先清掉固定尺寸，再交给 flex-grow
        onCommit(axis, 'auto');
        onCommit('flex', '1 1 0');
      } else if (axis === 'width') {
        onCommit('width', '100%');
        onCommit('flex', flexReset);
      } else {
        onCommit('height', '100%');
        onCommit('align-self', parent === 'row' ? 'stretch' : 'auto');
      }
      return;
    }
    const n = parseFloat(current);
    onCommit(axis, Number.isFinite(n) ? `${Math.round(n)}px` : current);
    onCommit(flexProp, flexReset);
  };

  const commit = (raw: string) => {
    setDraft(null);
    const v = raw.trim();
    if (!v) return;
    onCommit(axis, /^-?\d*\.?\d+$/.test(v) ? `${v}px` : v);
    // 手填数值即视为固定尺寸，顺手清掉撑满设置
    if (mode !== 'fixed') onCommit(flexProp, flexReset);
  };

  const openMenu = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    setMenu({ left: Math.max(8, r.right - 168), top: r.bottom + 4 });
  };

  const items = [
    {
      value: 'fixed' as SizeMode,
      label: t(axis === 'width' ? 'panel.fixedWidth' : 'panel.fixedHeight', {
        value: formatNumber(number),
      }),
    },
    { value: 'hug' as SizeMode, label: t('panel.hugContent') },
    { value: 'fill' as SizeMode, label: t('panel.fillContainer') },
  ];

  const axisLabel = t(axis === 'width' ? 'panel.width' : 'panel.height');
  const modeText = {
    fixed: t('panel.sizeFixed'),
    hug: t('panel.sizeHug'),
    fill: t('panel.sizeFill'),
  }[mode];

  return (
    <div
      style={{ ...fieldShell({ focused, hover }), padding: '0 4px 0 7px' }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <span style={fieldAffix} title={axisLabel}>
        <FieldGlyph name={axis === 'width' ? 'width' : 'height'} title={axisLabel} />
      </span>
      <input
        value={draft ?? formatNumber(number)}
        spellCheck={false}
        onChange={e => setDraft(e.target.value)}
        onFocus={e => { setFocused(true); e.target.select(); }}
        onBlur={e => { setFocused(false); commit(e.target.value); }}
        onKeyDown={e => {
          e.stopPropagation();
          if (e.key === 'Enter') { commit(e.currentTarget.value); e.currentTarget.blur(); }
          else if (e.key === 'Escape') { setDraft(null); e.currentTarget.blur(); }
        }}
        style={fieldInput}
      />
      {suffix && <span style={fieldAffix}>{suffix}</span>}
      <button
        ref={btnRef}
        type="button"
        title={t('panel.sizeMode')}
        onClick={() => (menu ? setMenu(null) : openMenu())}
        style={{
          flexShrink: 0, height: 22, padding: '0 4px',
          display: 'flex', alignItems: 'center', gap: 2,
          border: 'none', borderRadius: 4, background: 'transparent', cursor: 'pointer',
          fontFamily: 'inherit', fontSize: 10,
          color: 'var(--delab-text-secondary, #57575e)',
        }}
      >
        {modeText}
        <svg width="10" height="10" viewBox="0 0 48 48" fill="none" stroke="currentColor"
          strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M14 20L24 30L34 20" />
        </svg>
      </button>

      {menu && (
        <MenuPanel
          left={menu.left}
          top={menu.top}
          width={168}
          items={items}
          value={mode}
          onPick={v => setMode(v as SizeMode)}
        />
      )}
    </div>
  );
}

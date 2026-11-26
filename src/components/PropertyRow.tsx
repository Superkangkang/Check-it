// DeLab Property Row - React component

import { useState, useCallback, useMemo, useEffect } from 'react';
import {
  StyleProperty, ColorFormat, formatColor, getAlpha, withAlpha,
} from '../style-extractor';
import { PropertyField, FieldSpec } from './PropertyField';
import { fieldShell, fieldInput, fieldAffix } from './field-base';
import { normalizeInput } from '../property-controls';
import { ResetIcon, FieldGlyph, FieldIconName } from './Icon';
import { useI18n, designLabel, type MessageKey } from '../i18n';

/** margin / padding 四个方向：字母标签换成「方框 + 单边」图标 */
const SIDE_META: Record<string, { icon: FieldIconName; labelKey: MessageKey }> = {
  T: { icon: 'pad-top', labelKey: 'panel.top' },
  R: { icon: 'pad-right', labelKey: 'panel.right' },
  B: { icon: 'pad-bottom', labelKey: 'panel.bottom' },
  L: { icon: 'pad-left', labelKey: 'panel.left' },
};

/** border-radius 四个角：按 style-extractor 的 part.label（↖ ↗ ↘ ↙）映射角图标 */
const CORNER_META: Record<string, { icon: FieldIconName; labelKey: MessageKey }> = {
  '\u2196': { icon: 'radius-tl', labelKey: 'panel.topLeft' },
  '\u2197': { icon: 'radius-tr', labelKey: 'panel.topRight' },
  '\u2198': { icon: 'radius-br', labelKey: 'panel.bottomRight' },
  '\u2199': { icon: 'radius-bl', labelKey: 'panel.bottomLeft' },
};

interface PropertyRowProps {
  property: StyleProperty;
  isColorGroup: boolean;
  colorFormat: ColorFormat;
  /** Write a declaration to the inspected element; returns false when rejected */
  onCommit: (prop: string, value: string) => boolean;
  /** Revert a single property to its pre-edit value */
  onReset: (prop: string) => void;
}

export function PropertyRow({ property, isColorGroup, colorFormat, onCommit, onReset }: PropertyRowProps) {
  const { t } = useI18n();
  const [hover, setHover] = useState(false);

  const specs: FieldSpec[] = useMemo(() => {
    if (property.parts && property.parts.length > 0) {
      return property.parts.map(part => {
        const side = SIDE_META[part.label];
        const corner = CORNER_META[part.label];
        return {
          value: part.value,
          cssProp: part.cssProp,
          control: part.control,
          unit: part.unit,
          options: part.options,
          modified: part.modified,
          prefix: side
            ? <FieldGlyph name={side.icon} title={t(side.labelKey)} />
            : corner
              ? <FieldGlyph name={corner.icon} title={t(corner.labelKey)} />
              : part.label,
        };
      });
    }
    // 不透明度：面板内按百分比展示与编辑，写入时换算回 0–1
    if (property.name === 'opacity') {
      const pct = Math.round((parseFloat(property.value) || 0) * 100);
      return [{
        value: `${pct}%`,
        cssProp: 'opacity',
        control: 'number',
        unit: '%',
        modified: property.modified,
        prefix: <FieldGlyph name="opacity" title={t('panel.opacity')} />,
      }];
    }
    return [{
      value: property.value,
      cssProp: property.cssProps[0],
      control: property.control,
      unit: property.unit,
      options: property.options,
      readOnly: property.readOnly,
      modified: property.modified,
      prefix: property.name === 'border-radius'
        ? <FieldGlyph name="radius" title={t('panel.radius')} />
        : undefined,
      format: isColorGroup ? (v: string) => formatColor(v, colorFormat) : undefined,
    }];
  }, [property, isColorGroup, colorFormat, t]);

  /** 多值属性：一个标签 + 2 列输入格 */
  const isMulti = specs.length > 1;

  // margin / padding：默认合并成「垂直」「水平」两个框，可展开成四个方向
  const boxParts = property.parts && property.parts.length === 4
    && (property.name === 'margin' || property.name === 'padding')
    ? property.parts
    : null;

  // border-radius：默认合并成单个统一圆角，可展开成四个角
  const radiusParts = property.name === 'border-radius' && property.parts?.length === 4
    ? property.parts
    : null;
  const [expanded, setExpanded] = useState(false);

  /** 提交：不透明度按百分比换回 0–1，其余原样写入 */
  const commitField = useCallback((cssProp: string, value: string): boolean => {
    if (cssProp !== 'opacity') return onCommit(cssProp, value);
    const n = parseFloat(value);
    if (!Number.isFinite(n)) return false;
    return onCommit('opacity', String(Math.min(100, Math.max(0, n)) / 100));
  }, [onCommit]);

  /** 合并态圆角：按 CSS 简写规则把 1–4 个值分派到四个角，保证高亮与重置和展开态一致 */
  const commitRadiusAll = useCallback((raw: string): boolean => {
    if (!radiusParts) return false;
    const tokens = raw.split(',').map(t => t.trim()).filter(Boolean);
    if (tokens.length === 0 || tokens.length > 4) return false;
    const values = tokens.map(t => normalizeInput(t, 'px'));
    if (values.some(v => !v)) return false;
    const corners = values.length === 1 ? [values[0], values[0], values[0], values[0]]
      : values.length === 2 ? [values[0], values[1], values[0], values[1]]
        : values.length === 3 ? [values[0], values[1], values[2], values[1]]
          : values;
    // radiusParts 顺序为 左上 / 右上 / 右下 / 左下
    let ok = true;
    radiusParts.forEach((part, i) => {
      if (!onCommit(part.cssProp, corners[i])) ok = false;
    });
    return ok;
  }, [onCommit, radiusParts]);

  const handleReset = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (property.parts && property.parts.length > 0) {
      property.parts.forEach(part => onReset(part.cssProp));
    } else {
      onReset(property.cssProps[0]);
    }
  }, [onReset, property.parts, property.cssProps]);

  /**
   * 合并态提交：单个值同时写两侧；「上, 下」两个值时分别写。
   * 单位在输入框里作为后缀展示，这里负责补回。
   */
  const commitPair = (first: string, second: string, raw: string): boolean => {
    const tokens = raw.split(',').map(t => t.trim()).filter(Boolean);
    if (tokens.length === 0 || tokens.length > 2) return false;
    const values = tokens.map(t => (/^-?\d*\.?\d+(px|%)?$/.test(t) ? normalizeInput(t, 'px') : ''));
    if (values.some(v => !v)) return false;
    const [a, b] = values.length === 2 ? values : [values[0], values[0]];
    onCommit(first, a);
    onCommit(second, b);
    return true;
  };

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        flex: 1, minWidth: 0,
        display: 'flex', flexDirection: 'column', gap: 4,
        position: 'relative',
      }}
    >
      {/* 标签行：名称 + 尺寸三态 + hover 时的重置 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, minHeight: 14 }}>
        <span
          title={property.modified ? `original: ${property.original ?? 'stylesheet value'}` : property.name}
          style={{
            flex: 1, minWidth: 0,
            fontSize: 10, lineHeight: '14px',
            color: 'var(--delab-text-tertiary, #8a8a90)',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}
        >
          {designLabel(property.name)}
        </span>
        {(boxParts || radiusParts) && (
          <button
            type="button"
            title={expanded
              ? (radiusParts ? t('panel.mergeRadius') : t('panel.mergeSides'))
              : (radiusParts ? t('panel.splitRadius') : t('panel.splitSides'))}
            aria-label={expanded
              ? (radiusParts ? t('panel.mergeRadius') : t('panel.mergeSides'))
              : (radiusParts ? t('panel.splitRadius') : t('panel.splitSides'))}
            onClick={() => setExpanded(v => !v)}
            style={{
              flexShrink: 0, width: 16, height: 16, padding: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: 'none', borderRadius: 3, background: 'transparent', cursor: 'pointer',
              color: expanded
                ? 'var(--delab-accent, #32f08c)'
                : 'var(--delab-text-tertiary, #8a8a90)',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 48 48" fill="none" stroke="currentColor"
              strokeWidth={3} strokeLinejoin="round" aria-hidden>
              <rect x="5.5" y="6" width="36" height="36" rx="7.38462" />
              <path d="M17.0385 12.7693H29.9615" />
              <path d="M17.0385 35.2307H29.9615" />
              <path d="M12.2692 17.5385L12.2692 30.4615" />
              <path d="M34.7308 17.5385L34.7308 30.4615" />
            </svg>
          </button>
        )}
        {hover && property.modified && (
          <IconButton title={t('panel.resetToOriginal')} onClick={handleReset}>
            <ResetIcon size={11} />
          </IconButton>
        )}
      </div>

      {radiusParts ? (
        <div style={expanded
          ? { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }
          : { display: 'flex', gap: 8 }}>
          {expanded
            ? specs.map(spec => (
                <PropertyField key={spec.cssProp} spec={spec} onCommit={commitField} />
              ))
            : (
              <PropertyField
                spec={{
                  // 合并态用整体 shorthand，四角不一致时显示多值
                  value: property.value,
                  cssProp: 'border-radius',
                  control: 'length',
                  unit: 'px',
                  modified: property.modified,
                  prefix: <FieldGlyph name="radius" title={t('panel.radius')} />,
                }}
                onCommit={(_, value) => commitRadiusAll(value)}
              />
            )}
        </div>
      ) : boxParts && !expanded ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {/* 垂直：同时写 top / bottom；两侧不等时显示「上, 下」 */}
          <PropertyField
            spec={{
              value: pairValue(boxParts[0].value, boxParts[2].value),
              cssProp: `${property.name}-vertical`,
              control: 'length', unit: 'px',
              // 只按「上下」两个方向是否被改过来高亮
              modified: !!(boxParts[0].modified || boxParts[2].modified),
              prefix: <FieldGlyph name="vertical" title={t('panel.vertical')} />,
            }}
            onCommit={(_, value) => commitPair(boxParts[0].cssProp, boxParts[2].cssProp, value)}
          />
          {/* 水平：同时写 right / left；两侧不等时显示「右, 左」 */}
          <PropertyField
            spec={{
              value: pairValue(boxParts[1].value, boxParts[3].value),
              cssProp: `${property.name}-horizontal`,
              control: 'length', unit: 'px',
              modified: !!(boxParts[1].modified || boxParts[3].modified),
              prefix: <FieldGlyph name="horizontal" title={t('panel.horizontal')} />,
            }}
            onCommit={(_, value) => commitPair(boxParts[1].cssProp, boxParts[3].cssProp, value)}
          />
        </div>
      ) : (
      <div style={isMulti
        ? { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }
        : { display: 'flex', gap: 8 }}>
        {specs.map(spec => (
          <PropertyField key={spec.cssProp} spec={spec} onCommit={commitField} />
        ))}
        {/* 颜色行额外提供透明度百分比，对应 Figma 填充行右侧的 100% */}
        {!isMulti && property.isColor && (
          <AlphaField
            color={property.value}
            onCommit={value => onCommit(property.cssProps[0], value)}
          />
        )}
      </div>
      )}
    </div>
  );
}

/** 两个方向的值相等时只显示一个，不等时显示「第一个, 第二个」 */
function pairValue(first: string, second: string): string {
  return first === second ? first : `${first}, ${second}`;
}

/** 颜色透明度输入：显示/编辑百分比，写回时转成 #rrggbbaa */
function AlphaField({ color, onCommit }: { color: string; onCommit: (value: string) => void }) {
  const { t } = useI18n();
  const pct = Math.round(getAlpha(color) * 100);
  const [draft, setDraft] = useState(`${pct}`);
  const [focused, setFocused] = useState(false);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(`${pct}`);
  }, [pct, focused]);

  const commit = () => {
    const n = parseFloat(draft);
    if (Number.isFinite(n)) {
      onCommit(withAlpha(color, Math.max(0, Math.min(100, n)) / 100));
    }
    setFocused(false);
  };

  return (
    <div
      style={{
        ...fieldShell({ focused, hover }),
        flex: 'none', width: 54, justifyContent: 'flex-end',
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <input
        value={focused ? draft : `${pct}`}
        onFocus={e => { setFocused(true); setDraft(`${pct}`); e.target.select(); }}
        onChange={e => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={e => {
          e.stopPropagation();
          if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); }
          else if (e.key === 'Escape') { e.preventDefault(); setDraft(`${pct}`); e.currentTarget.blur(); }
        }}
        spellCheck={false}
        title={t('panel.alpha')}
        style={{ ...fieldInput, textAlign: 'right' }}
      />
      <span style={fieldAffix}>%</span>
    </div>
  );
}

function IconButton({ title, onClick, children }: {
  title: string;
  onClick: (e: React.MouseEvent) => void;
  children: React.ReactNode;
}) {
  return (
    <button
      title={title}
      onClick={onClick}
      style={{
        background: 'none', border: 'none', padding: 0, cursor: 'pointer',
        color: 'var(--delab-text-tertiary, #8a8a90)', display: 'inline-flex',
        alignItems: 'center', borderRadius: 3, width: 14, height: 14,
        flexShrink: 0,
      }}
    >
      {children}
    </button>
  );
}

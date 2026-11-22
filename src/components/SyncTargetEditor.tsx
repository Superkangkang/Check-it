// 同步目标编辑页：表单式布局，少分割线、少说明文案，必填项带 *

import { useEffect, useMemo, useRef, useState } from 'react';
import { MONO, SANS } from '../theme';
import { CloudUploadIcon, CloseIcon } from './Icon';
import { PROVIDERS, type SyncResult, type SyncTarget } from '../sync/providers';

function writeClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const area = document.createElement('textarea');
  area.value = text;
  area.style.cssText = 'position: fixed; top: 0; left: 0; opacity: 0;';
  document.body.appendChild(area);
  area.select();
  document.execCommand('copy');
  area.remove();
  return Promise.resolve();
}

export function SyncTargetEditor({
  target, isNew, modal = false, onSave, onCancel,
}: {
  target: SyncTarget;
  isNew: boolean;
  /** 独立弹窗形态：右上角提供关闭按钮 */
  modal?: boolean;
  onSave: (target: SyncTarget) => void;
  onCancel: () => void;
}) {
  const provider = PROVIDERS[target.providerId];
  const [draft, setDraft] = useState<SyncTarget>(target);
  const [showErrors, setShowErrors] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; title: string; detail?: string } | null>(null);
  const [importText, setImportText] = useState('');
  const [importResult, setImportResult] = useState<{ tone: 'ok' | 'warn' | 'error'; text: string } | null>(null);
  const [promptCopied, setPromptCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setDraft(target);
    setShowErrors(false);
    setTestResult(null);
    setImportResult(null);
    setImportText('');
  }, [target]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    if (copyTimer.current) clearTimeout(copyTimer.current);
  }, []);

  const errors = useMemo(() => provider.validate(draft), [provider, draft]);
  const nameError = draft.name.trim() ? undefined : '请填写名称';
  const errorCount = Object.keys(errors).length + (nameError ? 1 : 0);
  const matchedCount = provider.fieldDefs.filter(def => Boolean(draft.fields[def.key])).length;
  const mappingComplete = provider.fieldDefs.length > 0 && matchedCount === provider.fieldDefs.length;

  const notify = (text: string) => {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  const update = <K extends keyof SyncTarget>(key: K, value: SyncTarget[K]) => {
    setTestResult(null);
    setDraft(prev => ({ ...prev, [key]: value }));
  };

  const copyPrompt = async () => {
    try {
      await writeClipboard(provider.buildPrompt(draft));
      setPromptCopied(true);
      notify('提示词已复制');
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setPromptCopied(false), 2200);
    } catch {
      notify('复制失败，请手动选中复制');
    }
  };

  const applyFieldMap = () => {
    const result = provider.parseFieldMap(importText);
    if (result.error) {
      setImportResult({ tone: 'error', text: result.error });
      return;
    }

    const keys = Object.keys(result.matched);
    if (!keys.length) {
      setImportResult({ tone: 'error', text: '没有可匹配的字段，请检查粘贴内容' });
      return;
    }

    setTestResult(null);
    setDraft(prev => ({ ...prev, fields: { ...prev.fields, ...result.matched } }));
    setImportResult(null);

    const total = new Set([...Object.keys(draft.fields), ...keys]).size;
    if (result.unmatchedTitles.length) {
      const names = result.unmatchedTitles.slice(0, 6).join('、');
      const more = result.unmatchedTitles.length > 6 ? ' 等' : '';
      setImportResult({ tone: 'warn', text: `已匹配 ${keys.length} 项；未识别：${names}${more}` });
    } else if (total < provider.fieldDefs.length) {
      setImportResult({ tone: 'warn', text: `已匹配 ${keys.length} 项，还缺 ${provider.fieldDefs.length - total} 项` });
    } else {
      setImportResult({ tone: 'ok', text: `已匹配 ${keys.length} 项` });
    }
  };

  const clearMapping = () => {
    setImportText('');
    setImportResult(null);
    setDraft(prev => ({ ...prev, fields: {} }));
  };

  const test = async () => {
    setShowErrors(true);
    setTestResult(null);
    if (!draft.enabled) {
      notify('请先启用该同步文档');
      return;
    }
    if (errorCount > 0) {
      notify('请先修正标红的配置项');
      return;
    }
    setTesting(true);
    try {
      const result = await chrome.runtime.sendMessage({
        type: 'SYNC_TEST_TARGET',
        target: draft,
      }) as SyncResult | undefined;

      if (!result) {
        setTestResult({ ok: false, title: '后台无响应' });
      } else if (result.ok) {
        setTestResult({
          ok: true,
          title: '测试记录已写入',
          detail: result.recordId ? `record_id: ${result.recordId}` : undefined,
        });
      } else {
        setTestResult({ ok: false, title: `写入失败（${result.code}）`, detail: result.message });
      }
    } catch {
      setTestResult({ ok: false, title: '发送失败' });
    } finally {
      setTesting(false);
    }
  };

  const save = () => {
    setShowErrors(true);
    if (errorCount > 0 && draft.enabled) {
      notify('请先修正标红的配置项');
      return;
    }
    onSave({ ...draft, updatedAt: Date.now() });
  };

  return (
    <div className="dl-ste">
      <style>{`
        .dl-ste {
          color: var(--delab-text, #141416); font-family: ${SANS};
          font-size: 12px; height: 100%; display: flex; flex-direction: column; min-height: 0;
          /* 弹窗底色为卡片层（elevated），输入区回落到页面底色，保证层级与对比 */
          --delab-field-bg: var(--delab-bg, #f5f5f6);
          --delab-field-hover: color-mix(in srgb, var(--delab-bg, #f5f5f6) 88%, var(--delab-text, #141416) 12%);
          --delab-field-border: var(--delab-border, rgba(0,0,0,0.08));
        }
        .dl-ste * { box-sizing: border-box; }
        .dl-ste-top {
          flex: none; display: flex; align-items: center; gap: 8px;
          padding: 12px 16px 6px;
        }
        .dl-ste-title { font-size: 14px; font-weight: 600; letter-spacing: -0.01em; }
        .dl-ste-platform {
          margin-left: 2px; padding: 1px 6px; border-radius: 999px; font-size: 10px;
          color: var(--delab-text-secondary, #57575e); background: var(--delab-sel, rgba(0,0,0,0.07));
        }
        .dl-ste-close {
          appearance: none; margin-left: auto; width: 24px; height: 24px; display: inline-flex;
          align-items: center; justify-content: center; padding: 0;
          border: none; border-radius: 5px; background: transparent;
          color: var(--delab-text-secondary, #57575e); cursor: pointer;
        }
        .dl-ste-close:hover { background: var(--delab-row-hover, rgba(0,0,0,0.045)); color: var(--delab-text, #141416); }
        .dl-ste-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; padding: 10px 16px 4px; }
        .dl-ste-field { margin-bottom: 16px; }
        .dl-ste-label { display: flex; align-items: center; gap: 6px; margin-bottom: 7px; font-size: 12px; font-weight: 600; }
        .dl-ste-req { color: var(--delab-danger, #e5484d); font-weight: 600; }
        .dl-ste-desc { margin-top: 2px; font-size: 10.5px; line-height: 1.5; color: var(--delab-text-tertiary, #8a8a90); }
        .dl-ste-input-wrap { position: relative; display: flex; align-items: center; }
        .dl-ste-input {
          width: 100%; height: 34px; padding: 0 10px; border-radius: 8px;
          border: 1px solid transparent;
          background: var(--delab-field-bg, #ffffff); color: var(--delab-text, #141416);
          font-family: ${MONO}; font-size: 11px; outline: none;
          transition: border-color 0.12s ease, background 0.12s ease;
        }
        .dl-ste-input:hover { background: var(--delab-field-hover, #f3f3f5); }
        .dl-ste-input:focus { border-color: var(--delab-accent, #0eb668); background: var(--delab-field-bg, #ffffff); }
        .dl-ste-input[data-error='true'] { border-color: var(--delab-danger, #e5484d); }
        .dl-ste-input::placeholder { color: var(--delab-text-tertiary, #8a8a90); }
        .dl-ste-input-wrap .dl-ste-input { padding-right: 34px; }
        .dl-ste-eye {
          position: absolute; right: 4px; width: 26px; height: 26px; display: inline-flex;
          align-items: center; justify-content: center; padding: 0; border: none;
          border-radius: 5px; background: transparent; color: var(--delab-text-tertiary, #8a8a90); cursor: pointer;
        }
        .dl-ste-eye:hover { color: var(--delab-text, #141416); }
        .dl-ste-error { margin-top: 4px; font-size: 10.5px; color: var(--delab-danger, #e5484d); }
        .dl-ste-hint { margin-top: 4px; font-size: 10.5px; color: var(--delab-text-tertiary, #8a8a90); word-break: break-all; }
        .dl-ste-prompt-wrap { position: relative; }
        .dl-ste-prompt {
          margin: 0; max-height: 96px; overflow: auto; padding: 9px 36px 9px 10px;
          border-radius: 8px; background: var(--delab-field-bg, #ffffff);
          color: var(--delab-text-secondary, #57575e);
          font-family: ${MONO}; font-size: 10px; line-height: 1.6; white-space: pre-wrap; word-break: break-word;
        }
        .dl-ste-copy {
          position: absolute; top: 6px; right: 6px; width: 22px; height: 22px;
          display: inline-flex; align-items: center; justify-content: center; padding: 0;
          border-radius: 5px; border: 1px solid var(--delab-border, rgba(0,0,0,0.08));
          background: var(--delab-elevated, #ffffff); color: var(--delab-text-secondary, #57575e);
          cursor: pointer; box-shadow: 0 1px 2px rgba(0,0,0,0.08);
        }
        .dl-ste-copy:hover { color: var(--delab-text, #141416); }
        .dl-ste-copy[data-copied='true'] { color: var(--delab-accent, #0eb668); }
        .dl-ste-textarea-wrap { position: relative; }
        .dl-ste-textarea {
          display: block; width: 100%; min-height: 108px; resize: vertical; padding: 9px 10px 40px;
          border-radius: 8px; border: 1px solid transparent;
          background: var(--delab-field-bg, #ffffff); color: var(--delab-text, #141416);
          font-family: ${MONO}; font-size: 10px; line-height: 1.6; outline: none;
        }
        .dl-ste-textarea-actions {
          position: absolute; right: 6px; bottom: 6px; display: flex; gap: 4px;
        }
        .dl-ste-textarea-actions .dl-ste-btn {
          height: 24px; padding: 0 8px; font-size: 10.5px; border-radius: 5px;
          background: var(--delab-elevated, #ffffff);
        }
        .dl-ste-textarea:hover { background: var(--delab-field-hover, #f3f3f5); }
        .dl-ste-textarea:focus { border-color: var(--delab-accent, #0eb668); background: var(--delab-field-bg, #ffffff); }
        .dl-ste-textarea::placeholder { color: var(--delab-text-tertiary, #8a8a90); }
        .dl-ste-actions { display: flex; align-items: center; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
        .dl-ste-btn {
          appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
          height: 30px; padding: 0 12px; border-radius: 7px;
          border: 1px solid var(--delab-border, rgba(0,0,0,0.08));
          background: var(--delab-field-bg, #ffffff); color: var(--delab-text, #141416);
          font-family: ${SANS}; font-size: 11px; font-weight: 600; cursor: pointer;
          transition: background 0.12s ease, opacity 0.12s ease;
        }
        .dl-ste-btn:hover { background: var(--delab-row-hover, rgba(0,0,0,0.045)); }
        .dl-ste-btn[data-primary='true'] { border-color: transparent; background: var(--delab-btn-bg, #141416); color: var(--delab-btn-text, #ffffff); }
        .dl-ste-btn[data-primary='true']:hover { opacity: 0.88; }
        .dl-ste-btn[data-danger='true'] { color: var(--delab-danger, #e5484d); border-color: transparent; background: transparent; padding-left: 6px; padding-right: 6px; }
        .dl-ste-btn[data-danger='true']:hover { background: rgba(229,72,77,0.08); }
        .dl-ste-btn:disabled { opacity: 0.55; cursor: default; }
        .dl-ste-result {
          display: flex; flex-direction: column; gap: 2px; margin-top: 8px;
          padding: 7px 9px; border-radius: 6px; font-size: 10.5px; line-height: 1.6;
          background: var(--delab-field-bg, #ffffff); color: var(--delab-text-secondary, #57575e);
        }
        .dl-ste-result[data-ok='true'] { background: var(--delab-accent-soft, rgba(14,182,104,0.1)); color: var(--delab-accent, #0eb668); }
        .dl-ste-result[data-ok='false'] { background: rgba(229,72,77,0.08); color: var(--delab-danger, #e5484d); }
        .dl-ste-import-result {
          margin-top: 6px; padding: 6px 8px; border-radius: 6px; font-size: 10.5px; line-height: 1.6;
          background: var(--delab-field-bg, #ffffff); color: var(--delab-text-secondary, #57575e);
        }
        .dl-ste-import-result[data-tone='ok'] { background: var(--delab-accent-soft, rgba(14,182,104,0.1)); color: var(--delab-accent, #0eb668); }
        .dl-ste-import-result[data-tone='warn'] { background: rgba(183,121,31,0.1); color: #b7791f; }
        .dl-ste-import-result[data-tone='error'] { background: rgba(229,72,77,0.08); color: var(--delab-danger, #e5484d); }
        .dl-ste-field-head { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; }
        .dl-ste-field-head .dl-ste-label { margin-bottom: 0; }
        .dl-ste-mapchip { position: relative; margin-left: auto; flex: none; display: flex; align-items: center; outline: none; cursor: default; }
        .dl-ste-chip {
          display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 999px;
          font-size: 10px; font-weight: 600; line-height: 1.7; white-space: nowrap;
          color: var(--delab-text-tertiary, #8a8a90); background: var(--delab-sel, rgba(0,0,0,0.07));
        }
        .dl-ste-chip[data-tone='ok'] { color: var(--delab-accent, #0eb668); background: var(--delab-accent-soft, rgba(14,182,104,0.14)); }
        .dl-ste-map-pop {
          display: none; position: absolute; right: 0; top: calc(100% + 6px); z-index: 5;
          width: 252px; padding: 6px; border-radius: 8px;
          background: var(--delab-elevated, #ffffff);
          box-shadow: var(--delab-shadow, 0 12px 32px rgba(0,0,0,0.24));
        }
        .dl-ste-mapchip:hover .dl-ste-map-pop, .dl-ste-mapchip:focus-within .dl-ste-map-pop { display: block; }
        .dl-ste-map-row { display: flex; align-items: center; gap: 8px; padding: 3px 4px; border-radius: 4px; font-size: 10.5px; }
        .dl-ste-map-row:hover { background: var(--delab-row-hover, rgba(0,0,0,0.045)); }
        .dl-ste-map-name { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; gap: 4px; }
        .dl-ste-map-id { font-family: ${MONO}; font-size: 9.5px; color: var(--delab-text-secondary, #57575e); white-space: nowrap; }
        .dl-ste-map-miss { font-size: 9.5px; color: var(--delab-text-tertiary, #8a8a90); white-space: nowrap; }
        .dl-ste-map-row[data-missing='true'] .dl-ste-map-miss { color: var(--delab-danger, #e5484d); }
        .dl-ste-advanced { margin: 2px 0 8px; }
        .dl-ste-advanced > summary {
          list-style: none; display: flex; align-items: center; gap: 6px;
          padding: 8px 0; font-size: 12px; font-weight: 600;
          color: var(--delab-text-secondary, #57575e); cursor: pointer; user-select: none;
        }
        .dl-ste-advanced > summary::-webkit-details-marker { display: none; }
        .dl-ste-advanced > summary svg { transition: transform 0.15s ease; color: var(--delab-text-tertiary, #8a8a90); }
        .dl-ste-advanced[open] > summary svg { transform: rotate(90deg); }
        .dl-ste-advanced-inner { padding: 2px 0 4px; }
        .dl-ste-row {
          display: flex; align-items: center; justify-content: space-between; gap: 12px;
          padding: 8px 0;
        }
        .dl-ste-check { display: inline-flex; align-items: center; gap: 7px; flex: none; font-size: 11px; cursor: pointer; }
        .dl-ste-check input { accent-color: var(--delab-accent, #0eb668); }
        .dl-ste-inline-input { width: 180px; }
        .dl-ste-footer {
          flex: none; display: flex; align-items: center; gap: 8px;
          padding: 10px 16px 14px;
        }
        .dl-ste-footer .dl-ste-btn[data-primary='true'] { margin-left: auto; }
        .dl-ste-toast {
          position: fixed; left: 50%; bottom: 40px; transform: translateX(-50%);
          padding: 8px 14px; border-radius: 8px; z-index: 20; pointer-events: none;
          background: var(--delab-glass-bg, rgba(23,23,24,0.94)); color: var(--delab-glass-text, #ececee);
          font-size: 11px; white-space: nowrap;
        }
      `}</style>

      <div className="dl-ste-top">
        <span className="dl-ste-title">{isNew ? '添加文档' : '编辑文档'}</span>
        <span className="dl-ste-platform">{provider.label}</span>
        {modal && (
          <button type="button" className="dl-ste-close" onClick={onCancel} title="关闭" aria-label="关闭">
            <CloseIcon size={13} />
          </button>
        )}
      </div>

      <div className="dl-ste-body">
        <div className="dl-ste-field">
          <div className="dl-ste-label"><span className="dl-ste-req">*</span>名称</div>
          <input
            className="dl-ste-input"
            style={{ fontFamily: SANS }}
            value={draft.name}
            onChange={event => update('name', event.target.value)}
            placeholder="例如：走查-主表"
            data-error={showErrors && Boolean(nameError)}
          />
          {showErrors && nameError && <div className="dl-ste-error">{nameError}</div>}
        </div>

        <div className="dl-ste-field">
          <div className="dl-ste-label">建表提示词</div>
          <div className="dl-ste-prompt-wrap">
            <pre className="dl-ste-prompt">{provider.buildPrompt(draft)}</pre>
            <button
              type="button"
              className="dl-ste-copy"
              data-copied={promptCopied}
              onClick={copyPrompt}
              title={promptCopied ? '已复制' : '复制提示词'}
              aria-label="复制提示词"
            >
              {promptCopied ? (
                <svg width="12" height="12" viewBox="0 0 48 48" fill="none" stroke="currentColor"
                  strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10 25L20 35L38 15" />
                </svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 48 48" fill="none" stroke="currentColor"
                  strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="16" y="16" width="26" height="26" rx="4" />
                  <path d="M32 16V10a4 4 0 0 0-4-4H10a4 4 0 0 0-4 4v18a4 4 0 0 0 4 4h6" />
                </svg>
              )}
            </button>
          </div>
        </div>

        <div className="dl-ste-field">
          <div className="dl-ste-label"><span className="dl-ste-req">*</span>Webhook 地址</div>
          <div className="dl-ste-input-wrap">
            <input
              className="dl-ste-input"
              type={showSecret ? 'text' : 'password'}
              value={draft.webhookUrl}
              onChange={event => update('webhookUrl', event.target.value)}
              placeholder="https://qyapi.weixin.qq.com/cgi-bin/wedoc/smartsheet/webhook?key=..."
              spellCheck={false}
              autoComplete="off"
              data-error={showErrors && Boolean(errors.webhookUrl)}
            />
            <button
              type="button"
              className="dl-ste-eye"
              title={showSecret ? '隐藏' : '显示完整地址'}
              onClick={() => setShowSecret(value => !value)}
            >
              <svg width="14" height="14" viewBox="0 0 48 48" fill="none" stroke="currentColor"
                strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 24C4 24 10 10 24 10C38 10 44 24 44 24C44 24 38 38 24 38C10 38 4 24 4 24Z" />
                <circle cx="24" cy="24" r="5" />
              </svg>
            </button>
          </div>
          {showErrors && errors.webhookUrl && (
            <div className="dl-ste-error">{errors.webhookUrl}</div>
          )}
        </div>

        <div className="dl-ste-field">
          <div className="dl-ste-field-head">
            <div className="dl-ste-label"><span className="dl-ste-req">*</span>字段映射</div>
            <div className="dl-ste-mapchip" tabIndex={0} aria-label={`已匹配 ${matchedCount} / ${provider.fieldDefs.length}`}>
              <span className="dl-ste-chip" data-tone={mappingComplete ? 'ok' : 'muted'}>
                {matchedCount}/{provider.fieldDefs.length}
              </span>
              <div className="dl-ste-map-pop">
                {provider.fieldDefs.map(def => {
                  const fieldId = draft.fields[def.key];
                  const missing = !fieldId;
                  return (
                    <div className="dl-ste-map-row" key={def.key} data-missing={missing}>
                      <span className="dl-ste-map-name">
                        {def.required && <span className="dl-ste-req">*</span>}
                        {def.label}
                      </span>
                      {fieldId
                        ? <span className="dl-ste-map-id">{fieldId}</span>
                        : <span className="dl-ste-map-miss">
                            {showErrors && def.required ? '缺少必填映射' : '未匹配'}
                          </span>}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="dl-ste-textarea-wrap">
            <textarea
              className="dl-ste-textarea"
              value={importText}
              onChange={event => {
                setImportText(event.target.value);
                setImportResult(null);
              }}
              placeholder={'粘贴字段列表或示例数据，例如：\n评论内容    f0e1ac'}
              spellCheck={false}
            />
            <div className="dl-ste-textarea-actions">
              <button type="button" className="dl-ste-btn" onClick={applyFieldMap}>解析映射</button>
              <button type="button" className="dl-ste-btn" onClick={clearMapping}>清空</button>
            </div>
          </div>

          {importResult && (
            <div className="dl-ste-import-result" data-tone={importResult.tone}>
              {importResult.text}
            </div>
          )}
        </div>

        <details className="dl-ste-advanced">
          <summary>
            <svg width="9" height="9" viewBox="0 0 48 48" fill="none" stroke="currentColor"
              strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M18 10L32 24L18 38" />
            </svg>
            高级选项
          </summary>
          <div className="dl-ste-advanced-inner">
            <div className="dl-ste-row">
              <span className="dl-ste-label" style={{ marginBottom: 0 }}>包含截图</span>
              <label className="dl-ste-check">
                <input
                  type="checkbox"
                  checked={draft.includeSnapshot}
                  onChange={event => update('includeSnapshot', event.target.checked)}
                />
                开启
              </label>
            </div>
            <div className="dl-ste-row">
              <span className="dl-ste-label" style={{ marginBottom: 0 }}>链接去除 query / hash</span>
              <label className="dl-ste-check">
                <input
                  type="checkbox"
                  checked={draft.stripQuery}
                  onChange={event => update('stripQuery', event.target.checked)}
                />
                开启
              </label>
            </div>
            <div className="dl-ste-row">
              <span className="dl-ste-label" style={{ marginBottom: 0 }}>上报人</span>
              <input
                className="dl-ste-input dl-ste-inline-input"
                style={{ fontFamily: SANS }}
                value={draft.reporter}
                onChange={event => update('reporter', event.target.value)}
                placeholder="默认留空"
                maxLength={40}
              />
            </div>
            <div className="dl-ste-row">
              <span className="dl-ste-label" style={{ marginBottom: 0 }}>请求超时</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  className="dl-ste-input"
                  type="number"
                  min={3}
                  max={30}
                  step={1}
                  style={{ width: 72 }}
                  value={Math.round(draft.timeoutMs / 1000)}
                  onChange={event => {
                    const seconds = Number(event.target.value);
                    if (Number.isFinite(seconds)) update('timeoutMs', seconds * 1000);
                  }}
                  onBlur={() => {
                    const seconds = Math.round(draft.timeoutMs / 1000);
                    update('timeoutMs', Math.min(30, Math.max(3, seconds)) * 1000);
                  }}
                />
                <span className="dl-ste-desc" style={{ marginTop: 0 }}>秒</span>
              </div>
            </div>
          </div>
        </details>

        {testResult && (
          <div className="dl-ste-result" data-ok={testResult.ok}>
            <b>{testResult.title}</b>
            {testResult.detail && <span>{testResult.detail}</span>}
          </div>
        )}
      </div>

      <div className="dl-ste-footer">
        <button type="button" className="dl-ste-btn" onClick={test} disabled={testing}>
          <CloudUploadIcon size={12} />
          {testing ? '测试中…' : '测试'}
        </button>
        <button type="button" className="dl-ste-btn" data-primary="true" onClick={save}>
          保存
        </button>
      </div>

      {toast && <div className="dl-ste-toast">{toast}</div>}
    </div>
  );
}

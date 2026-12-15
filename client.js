window.__ModuleLoader__.load({
  id: 'dsh-session-delete',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const { useEffect, useRef, useState } = React

    const API_PATH = '/dsh-session-delete'
    const STYLE_ID = 'dsh-session-delete-style'
    const OPEN_EVENT = 'dsh-session-delete:open'

    let pluginCtx = null

    const CSS = `
.dsd-rowbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  cursor: pointer;
  flex: none;
  transition: background 0.12s ease, color 0.12s ease;
}
.dsd-rowbtn:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93025) 12%, transparent);
  color: var(--dsw-alias-state-error-primary, #d93025);
}
.dsd-rowbtn:disabled {
  opacity: 0.38;
  cursor: default;
}
.dsd-rowbtn svg {
  width: 15px;
  height: 15px;
  display: block;
}

.dsd-footer {
  display: flex;
  align-items: center;
  width: 100%;
  min-width: 0;
}
.dsd-footer-btn {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 42px;
  padding: 0 10px 0 8px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #1f2328);
  font-family: inherit;
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.12s ease;
}
.dsd-footer-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.05));
}
.dsd-footer-btn.rail {
  width: 36px;
  height: 36px;
  padding: 0;
  justify-content: center;
  border-radius: 10px;
}
.dsd-footer-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
.dsd-footer-label {
  flex: 1;
  min-width: 0;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dsd-footer-count {
  flex: none;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d6bfe) 14%, transparent);
  color: var(--dsw-alias-brand-primary, #4d6bfe);
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
}
.dsd-footer-btn.rail .dsd-footer-count {
  position: absolute;
  top: 1px;
  right: 0;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  font-size: 9px;
  line-height: 14px;
}

.dsd-overlay {
  position: fixed;
  inset: 0;
  z-index: 10000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(0, 0, 0, 0.44);
  -webkit-backdrop-filter: blur(2px);
  backdrop-filter: blur(2px);
  animation: dsd-fade 0.14s ease-out;
}
.dsd-dialog {
  width: min(440px, 100%);
  max-height: 88vh;
  overflow: auto;
  padding: 20px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.08));
  border-radius: 16px;
  background: var(--dsw-alias-bg-layer-1, #ffffff);
  color: var(--dsw-alias-label-primary, #1f2328);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.45;
  animation: dsd-pop 0.16s ease-out;
}
.dsd-dialog-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 14px;
}
.dsd-dialog-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d6bfe) 12%, transparent);
  color: var(--dsw-alias-brand-primary, #4d6bfe);
}
.dsd-dialog-icon.danger {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93025) 12%, transparent);
  color: var(--dsw-alias-state-error-primary, #d93025);
}
.dsd-dialog-heading {
  flex: 1;
  min-width: 0;
}
.dsd-dialog-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--dsw-alias-label-primary, #1f2328);
}
.dsd-dialog-sub {
  margin-top: 3px;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary, #5b6068);
  font-size: 12px;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsd-dialog-desc {
  margin: 0 0 12px;
  color: var(--dsw-alias-label-secondary, #5b6068);
  font-size: 12px;
  line-height: 1.65;
}
.dsd-dialog-body {
  min-width: 0;
}
.dsd-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dsd-option {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 11px 12px;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.08));
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-2, #f7f8fa);
  color: var(--dsw-alias-label-primary, #1f2328);
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.12s ease, background 0.12s ease, transform 0.12s ease;
}
.dsd-option:hover:not(:disabled) {
  border-color: var(--dsw-alias-brand-primary, #4d6bfe);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d6bfe) 6%, var(--dsw-alias-bg-layer-2, #f7f8fa));
}
.dsd-option.danger:hover:not(:disabled) {
  border-color: var(--dsw-alias-state-error-primary, #d93025);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93025) 6%, var(--dsw-alias-bg-layer-2, #f7f8fa));
}
.dsd-option:disabled {
  opacity: 0.55;
  cursor: default;
}
.dsd-option-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 9px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d6bfe) 12%, transparent);
  color: var(--dsw-alias-brand-primary, #4d6bfe);
}
.dsd-option.danger .dsd-option-icon {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93025) 12%, transparent);
  color: var(--dsw-alias-state-error-primary, #d93025);
}
.dsd-option-body {
  flex: 1;
  min-width: 0;
}
.dsd-option-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--dsw-alias-label-primary, #1f2328);
}
.dsd-option-desc {
  display: block;
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary, #5b6068);
  font-size: 11.5px;
  line-height: 1.55;
}
.dsd-option-badge {
  display: inline-block;
  padding: 1px 5px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d6bfe) 12%, transparent);
  color: var(--dsw-alias-brand-primary, #4d6bfe);
  font-size: 10px;
  font-weight: 500;
  line-height: 1.5;
}
.dsd-option-badge.danger {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93025) 12%, transparent);
  color: var(--dsw-alias-state-error-primary, #d93025);
}
.dsd-warn {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93025) 22%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93025) 8%, transparent);
  color: var(--dsw-alias-state-error-primary, #d93025);
  font-size: 12px;
  line-height: 1.6;
}
.dsd-warn svg {
  flex: none;
  margin-top: 2px;
}
.dsd-error {
  margin-top: 12px;
  padding: 9px 11px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93025) 24%, transparent);
  border-radius: 9px;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93025) 8%, transparent);
  color: var(--dsw-alias-state-error-primary, #d93025);
  font-size: 12px;
  line-height: 1.55;
  word-break: break-word;
}
.dsd-busy {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 14px 0 2px;
  color: var(--dsw-alias-label-secondary, #5b6068);
  font-size: 12.5px;
}
.dsd-dialog-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
}
.dsd-dialog-actions:empty {
  display: none;
}
.dsd-spinner {
  display: inline-block;
  width: 14px;
  height: 14px;
  flex: none;
  border: 2px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.16));
  border-top-color: var(--dsw-alias-brand-primary, #4d6bfe);
  border-radius: 50%;
  animation: dsd-spin 0.8s linear infinite;
}

.dsd-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 7px 13px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.14));
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #1f2328);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.12s ease, border-color 0.12s ease, opacity 0.12s ease;
}
.dsd-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.05));
}
.dsd-btn:disabled {
  opacity: 0.5;
  cursor: default;
}
.dsd-btn.danger {
  border-color: var(--dsw-alias-state-error-primary, #d93025);
  background: var(--dsw-alias-state-error-primary, #d93025);
  color: #ffffff;
}
.dsd-btn.danger:hover:not(:disabled) {
  filter: brightness(0.94);
  background: var(--dsw-alias-state-error-primary, #d93025);
}
.dsd-btn.danger-outline {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93025) 32%, transparent);
  color: var(--dsw-alias-state-error-primary, #d93025);
}
.dsd-btn.danger-outline:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93025) 8%, transparent);
}
.dsd-btn.primary {
  border-color: var(--dsw-alias-brand-primary, #4d6bfe);
  background: var(--dsw-alias-brand-primary, #4d6bfe);
  color: #ffffff;
}

.dsd-close,
.dsd-iconbtn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #5b6068);
  cursor: pointer;
  flex: none;
  transition: background 0.12s ease, color 0.12s ease;
}
.dsd-close:hover:not(:disabled),
.dsd-iconbtn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.05));
  color: var(--dsw-alias-label-primary, #1f2328);
}
.dsd-close:disabled,
.dsd-iconbtn:disabled {
  opacity: 0.4;
  cursor: default;
}

.dsd-panel {
  display: flex;
  flex-direction: column;
  width: min(620px, 100%);
  max-height: 84vh;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.08));
  border-radius: 16px;
  background: var(--dsw-alias-bg-layer-1, #ffffff);
  color: var(--dsw-alias-label-primary, #1f2328);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.28);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.45;
  animation: dsd-pop 0.16s ease-out;
}
.dsd-panel-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px 12px;
}
.dsd-panel-heading {
  flex: 1;
  min-width: 0;
}
.dsd-panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--dsw-alias-label-primary, #1f2328);
}
.dsd-panel-count {
  display: inline-block;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d6bfe) 12%, transparent);
  color: var(--dsw-alias-brand-primary, #4d6bfe);
  font-size: 11px;
  font-weight: 600;
  line-height: 20px;
  text-align: center;
}
.dsd-panel-desc {
  margin: 4px 0 0;
  color: var(--dsw-alias-label-secondary, #5b6068);
  font-size: 12px;
  line-height: 1.6;
}
.dsd-panel-head-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: none;
}
.dsd-panel-body {
  flex: 1;
  min-height: 112px;
  max-height: 52vh;
  overflow-y: auto;
  padding: 0 20px 8px;
}
.dsd-panel-body .dsd-error {
  margin: 6px 0 8px;
}
.dsd-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 42px 0;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 12px;
  text-align: center;
}
.dsd-panel-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 20px;
  border-top: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.08));
  background: var(--dsw-alias-bg-layer-2, #fafbfc);
}
.dsd-panel-foot-note {
  flex: 1;
  min-width: 0;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 11px;
  line-height: 1.5;
}
.dsd-entry {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid var(--dsw-alias-border-l1, rgba(0, 0, 0, 0.07));
}
.dsd-entry:last-child {
  border-bottom: 0;
}
.dsd-entry-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  flex: none;
  border-radius: 9px;
  background: var(--dsw-alias-bg-layer-2, #f5f6f8);
  color: var(--dsw-alias-label-secondary, #5b6068);
}
.dsd-entry-main {
  flex: 1;
  min-width: 0;
}
.dsd-entry-title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  color: var(--dsw-alias-label-primary, #1f2328);
  font-size: 13px;
  font-weight: 550;
  line-height: 1.45;
  word-break: break-word;
}
.dsd-entry-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  margin-top: 4px;
  color: var(--dsw-alias-label-tertiary, #8a8f98);
  font-size: 11px;
  line-height: 1.55;
}
.dsd-entry-cwd {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsd-entry-note {
  margin-top: 5px;
  color: var(--dsw-alias-state-warn-primary, #b26a00);
  font-size: 11px;
  line-height: 1.5;
}
.dsd-entry-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 6px;
  flex: none;
  max-width: 48%;
}
.dsd-tag {
  display: inline-block;
  padding: 1px 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d6bfe) 12%, transparent);
  color: var(--dsw-alias-brand-primary, #4d6bfe);
  font-size: 10px;
  font-weight: 500;
  line-height: 1.6;
  white-space: nowrap;
}
.dsd-tag.warn {
  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #b26a00) 13%, transparent);
  color: var(--dsw-alias-state-warn-primary, #b26a00);
}
.dsd-mini-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 5px 9px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.14));
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, #5b6068);
  font-family: inherit;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease, opacity 0.12s ease;
}
.dsd-mini-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(0, 0, 0, 0.05));
  color: var(--dsw-alias-label-primary, #1f2328);
}
.dsd-mini-btn:disabled {
  opacity: 0.45;
  cursor: default;
}
.dsd-mini-btn.primary {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d6bfe) 38%, transparent);
  color: var(--dsw-alias-brand-primary, #4d6bfe);
}
.dsd-mini-btn.primary:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #4d6bfe) 9%, transparent);
  color: var(--dsw-alias-brand-primary, #4d6bfe);
}
.dsd-mini-btn.danger {
  border-color: var(--dsw-alias-state-error-primary, #d93025);
  background: var(--dsw-alias-state-error-primary, #d93025);
  color: #ffffff;
}
.dsd-mini-btn.danger:hover:not(:disabled) {
  background: var(--dsw-alias-state-error-primary, #d93025);
  color: #ffffff;
  filter: brightness(0.94);
}
.dsd-mini-btn.danger-outline {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93025) 30%, transparent);
  color: var(--dsw-alias-state-error-primary, #d93025);
}
.dsd-mini-btn.danger-outline:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #d93025) 8%, transparent);
  color: var(--dsw-alias-state-error-primary, #d93025);
}
.dsd-confirm-inline {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 6px;
  color: var(--dsw-alias-label-secondary, #5b6068);
  font-size: 11px;
  line-height: 1.5;
}
.dsd-confirm-text {
  color: var(--dsw-alias-state-error-primary, #d93025);
  font-size: 11px;
  white-space: nowrap;
}

.dsd-toast {
  position: fixed;
  left: 50%;
  bottom: 28px;
  z-index: 10050;
  transform: translateX(-50%);
  max-width: min(420px, calc(100vw - 32px));
  padding: 9px 16px;
  border-radius: 10px;
  background: var(--dsw-alias-label-primary, #1f2328);
  color: var(--dsw-alias-bg-layer-1, #ffffff);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.22);
  font-family: inherit;
  font-size: 12.5px;
  line-height: 1.5;
  text-align: center;
  pointer-events: none;
  animation: dsd-toast-in 0.18s ease-out;
}
.dsd-toast.dsd-toast-error {
  background: var(--dsw-alias-state-error-primary, #d93025);
  color: #ffffff;
}
.dsd-toast.dsd-toast-success {
  background: var(--dsw-alias-label-primary, #1f2328);
  color: var(--dsw-alias-bg-layer-1, #ffffff);
}

@media (max-width: 560px) {
  .dsd-overlay {
    padding: 12px;
  }
  .dsd-dialog,
  .dsd-panel {
    border-radius: 14px;
  }
  .dsd-dialog {
    padding: 16px;
  }
  .dsd-panel-head {
    padding: 16px 16px 10px;
  }
  .dsd-panel-body {
    padding: 0 16px 8px;
  }
  .dsd-panel-foot {
    padding: 10px 16px;
    align-items: flex-start;
    flex-direction: column;
  }
  .dsd-entry {
    flex-wrap: wrap;
  }
  .dsd-entry-actions {
    max-width: 100%;
    width: 100%;
    justify-content: flex-start;
    padding-left: 42px;
  }
}

@keyframes dsd-spin {
  to { transform: rotate(360deg); }
}
@keyframes dsd-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
@keyframes dsd-pop {
  from { opacity: 0; transform: translateY(6px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes dsd-toast-in {
  from { opacity: 0; transform: translate(-50%, 8px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}
`

    function ensureStyle() {
      if (typeof document === 'undefined' || !document.head) return
      if (document.getElementById(STYLE_ID)) return
      const style = document.createElement('style')
      style.id = STYLE_ID
      style.textContent = CSS
      document.head.appendChild(style)
    }

    function getService(name) {
      try {
        return pluginCtx?.get?.(name) ?? null
      } catch {
        return null
      }
    }

    function computeCurrentSessionId() {
      try {
        const sessions = getService('sessions')
        const list = sessions?.list
        const snapshot = typeof list?.getSnapshot === 'function' ? list.getSnapshot() : null
        const byId = snapshot?.byId || {}
        for (const row of Object.values(byId)) {
          if (row && Number(row.retainedBy?.mainView ?? 0) > 0) return String(row.id ?? '')
        }
      } catch {
        // current-session detection is best effort
      }
      return ''
    }

    function getSessionSnapshot() {
      try {
        const sessions = getService('sessions')
        const list = sessions?.list
        return typeof list?.getSnapshot === 'function' ? list.getSnapshot() : null
      } catch {
        return null
      }
    }

    function isBlankSessionRow(sessionId) {
      try {
        const byId = getSessionSnapshot()?.byId || {}
        return byId[sessionId]?.blank === true
      } catch {
        return false
      }
    }

    function isSessionRowPresent(sessionId) {
      try {
        const byId = getSessionSnapshot()?.byId
        return Boolean(byId && Object.prototype.hasOwnProperty.call(byId, sessionId))
      } catch {
        return false
      }
    }

    async function waitForSessionRowGone(sessionId, timeoutMs = 2000) {
      const startedAt = Date.now()
      while (Date.now() - startedAt < timeoutMs) {
        if (!isSessionRowPresent(sessionId)) return true
        await new Promise((resolve) => setTimeout(resolve, 40))
      }
      return !isSessionRowPresent(sessionId)
    }

    async function waitForSessionRowAdded(sessionId, timeoutMs = 800) {
      const startedAt = Date.now()
      while (Date.now() - startedAt < timeoutMs) {
        if (isSessionRowPresent(sessionId)) return true
        await new Promise((resolve) => setTimeout(resolve, 40))
      }
      return isSessionRowPresent(sessionId)
    }

    // A trashed session can still be live in the host process (its agent stays
    // open so it can be restored in place). The host list therefore includes it
    // again after a page reload; hide rows that belong to a trash entry.
    async function hideRowsForTrashedSessions() {
      try {
        const data = await callApi('list')
        const entries = Array.isArray(data?.entries) ? data.entries : []
        if (entries.length === 0) return
        const sessions = getService('sessions')
        if (!sessions || typeof sessions.handleSessionRemoved !== 'function') return
        for (const entry of entries) {
          const sessionId = typeof entry?.sessionId === 'string' ? entry.sessionId : ''
          if (!sessionId || !isSessionRowPresent(sessionId)) continue
          try {
            sessions.handleSessionRemoved(sessionId)
          } catch {
            // best effort
          }
        }
      } catch {
        // Listing is best effort; api-session events remain the primary path.
      }
    }

    function isBusyStep(step) {
      return step === 'trash-busy' || step === 'direct-busy'
    }

    function formatTime(value) {
      const n = Number(value)
      if (!Number.isFinite(n) || n <= 0) return ''
      const date = new Date(n)
      if (Number.isNaN(date.getTime())) return ''
      const pad = (part) => String(part).padStart(2, '0')
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
    }

    function formatBytes(value) {
      const n = Number(value)
      if (!Number.isFinite(n) || n <= 0) return '0 B'
      const units = ['B', 'KB', 'MB', 'GB']
      let size = n
      let unit = 0
      while (size >= 1024 && unit < units.length - 1) {
        size /= 1024
        unit += 1
      }
      const text = unit === 0 || size >= 10 ? String(Math.round(size)) : size.toFixed(1)
      return `${text} ${units[unit]}`
    }

    function restoreBlockedText(reason) {
      switch (reason) {
        case 'target-exists':
          return '原位置已存在同名会话，无法还原。'
        case 'payload-missing':
          return '回收站中的会话文件缺失，无法还原。'
        case 'invalid-path':
          return '记录的原始路径无效，无法还原。'
        case 'invalid-meta':
          return '回收站记录已损坏，无法还原。'
        default:
          return '当前无法还原。'
      }
    }

    async function callApi(action, payload = {}) {
      let response
      try {
        response = await fetch(API_PATH, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action, ...payload }),
        })
      } catch {
        throw new Error('无法连接到 DeepSeek Harness，请确认应用仍在运行')
      }
      let data = null
      try {
        data = await response.json()
      } catch {
        data = null
      }
      if (!response.ok || !data || data.ok === false) {
        const fallback =
          response.status === 401
            ? '登录或认证已失效，请刷新页面后重试'
            : `请求失败（HTTP ${response.status}）`
        const error = new Error(data?.error || fallback)
        error.code = data?.code || ''
        error.status = response.status
        throw error
      }
      return data
    }

    async function finishRemoval(wasCurrent, sessionId) {
      // The host emits api-session/removed. Do not refresh the whole list here:
      // session.list still contains a live Session even after its files moved,
      // so refreshing would immediately re-add the row we just removed.
      let gone = await waitForSessionRowGone(sessionId, 700)
      if (!gone) {
        try {
          const sessions = getService('sessions')
          if (sessions && typeof sessions.handleSessionRemoved === 'function') {
            sessions.handleSessionRemoved(sessionId)
          }
        } catch {
          // best effort; fall through to navigation if this was the current row
        }
        await waitForSessionRowGone(sessionId, 700)
      }
      if (!wasCurrent) return
      // The workspace service picks a blank row to reuse when creating a new
      // session. Let the removed row leave the client list first; the host has
      // also archived blank sessions so a stale id can never be reused.
      await waitForSessionRowGone(sessionId, 700)
      try {
        const ui = getService('uiWorkspace')
        if (ui && typeof ui.startSession === 'function') ui.startSession()
      } catch {
        // navigation away from a deleted session is best effort
      }
    }

    function requestDelete(sessionId, displayTitle) {
      try {
        window.dispatchEvent(
          new CustomEvent(OPEN_EVENT, {
            detail: { sessionId: String(sessionId), displayTitle: String(displayTitle || '') },
          }),
        )
      } catch {
        // nothing else to do if the event cannot be dispatched
      }
    }

    function TrashIcon({ size = 16 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
        },
        h('path', { d: 'M3 6h18' }),
        h('path', { d: 'M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6' }),
        h('path', { d: 'M18.5 6l-.9 13.2A2 2 0 0 1 15.6 21H8.4a2 2 0 0 1-2-1.8L5.5 6' }),
        h('path', { d: 'M10 10.5v6M14 10.5v6' }),
      )
    }

    function AlertIcon({ size = 16 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
        },
        h('path', { d: 'M10.3 3.9L2.6 17.2A2 2 0 0 0 4.3 20.2h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z' }),
        h('path', { d: 'M12 9v4.5' }),
        h('path', { d: 'M12 17h.01' }),
      )
    }

    function CloseIcon({ size = 16 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.9,
          strokeLinecap: 'round',
          'aria-hidden': 'true',
        },
        h('path', { d: 'M6 6l12 12M18 6L6 18' }),
      )
    }

    function RefreshIcon({ size = 15 }) {
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.8,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
        },
        h('path', { d: 'M20 11a8 8 0 1 0-2.3 6.1' }),
        h('path', { d: 'M20 4v7h-7' }),
      )
    }

    function TrashEntryRow({ entry, busy, confirmPurge, onRestore, onAskPurge, onCancelPurge, onPurge }) {
      const title = String(entry.title || '').trim() || '未命名会话'
      const blocked = entry.restorable === false
      const blockedText = blocked ? restoreBlockedText(entry.restoreBlocked) : ''
      const restoring = busy === `restore:${entry.entryId}`
      const purging = busy === `purge:${entry.entryId}`

      const meta = []
      if (entry.cwd) {
        meta.push(
          h('span', { key: 'cwd', className: 'dsd-entry-cwd', title: entry.cwd }, entry.cwd),
        )
      }
      if (entry.deletedAt) {
        meta.push(h('span', { key: 'deleted' }, `删除于 ${formatTime(entry.deletedAt)}`))
      }
      if (entry.bytes) meta.push(h('span', { key: 'bytes' }, formatBytes(entry.bytes)))

      const actions = confirmPurge
        ? [
            h('span', { key: 'text', className: 'dsd-confirm-text' }, '永久删除？'),
            h(
              'button',
              {
                key: 'cancel',
                type: 'button',
                className: 'dsd-mini-btn',
                onClick: onCancelPurge,
                disabled: Boolean(busy),
              },
              '取消',
            ),
            h(
              'button',
              {
                key: 'confirm',
                type: 'button',
                className: 'dsd-mini-btn danger',
                onClick: onPurge,
                disabled: Boolean(busy),
              },
              purging ? '删除中…' : '确认删除',
            ),
          ]
        : [
            h(
              'button',
              {
                key: 'restore',
                type: 'button',
                className: 'dsd-mini-btn primary',
                onClick: onRestore,
                disabled: Boolean(busy) || blocked,
                title: blocked ? blockedText : '恢复会话',
              },
              restoring ? '恢复中…' : '恢复',
            ),
            h(
              'button',
              {
                key: 'purge',
                type: 'button',
                className: 'dsd-mini-btn danger-outline',
                onClick: onAskPurge,
                disabled: Boolean(busy),
              },
              '永久删除',
            ),
          ]

      return h(
        'div',
        { className: 'dsd-entry' },
        h('div', { className: 'dsd-entry-icon' }, h(TrashIcon, { size: 15 })),
        h(
          'div',
          { className: 'dsd-entry-main' },
          h(
            'div',
            { className: 'dsd-entry-title' },
            title,
            blocked ? h('span', { className: 'dsd-tag warn' }, '不可还原') : null,
          ),
          meta.length > 0 ? h('div', { className: 'dsd-entry-meta' }, meta) : null,
          blocked ? h('div', { className: 'dsd-entry-note' }, blockedText) : null,
        ),
        h('div', { className: 'dsd-entry-actions' }, actions),
      )
    }

    function DeleteDialog({ dialog, onClose, onTrash, onChooseDirect, onBack, onConfirmDirect }) {
      useEffect(() => {
        ensureStyle()
      }, [])

      const step = dialog.step
      const busy = isBusyStep(step)
      const choose = step === 'choose'
      const confirmDirect = step === 'confirm-direct'
      const directFlow = confirmDirect || step === 'direct-busy'
      const title = String(dialog.title || '').trim() || '未命名会话'

      const overlay = h(
        'div',
        {
          className: 'dsd-overlay',
          role: 'presentation',
          onMouseDown: (event) => {
            if (event.target === event.currentTarget && !busy) onClose()
          },
        },
        h(
          'div',
          {
            className: 'dsd-dialog',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': 'dsd-delete-title',
          },
          h(
            'div',
            { className: 'dsd-dialog-head' },
            h(
              'div',
              { className: 'dsd-dialog-icon' + (directFlow ? ' danger' : '') },
              h(directFlow ? AlertIcon : TrashIcon, { size: 18 }),
            ),
            h(
              'div',
              { className: 'dsd-dialog-heading' },
              h(
                'h2',
                { id: 'dsd-delete-title', className: 'dsd-dialog-title' },
                directFlow ? '永久删除会话' : '删除会话',
              ),
              h(
                'div',
                { className: 'dsd-dialog-sub', title },
                `“${title}”`,
                dialog.isCurrent ? h('span', { className: 'dsd-tag' }, '当前会话') : null,
              ),
            ),
            h(
              'button',
              {
                type: 'button',
                className: 'dsd-close',
                onClick: onClose,
                disabled: busy,
                title: '关闭',
                'aria-label': '关闭',
              },
              h(CloseIcon, { size: 16 }),
            ),
          ),
          h(
            'div',
            { className: 'dsd-dialog-body' },
            choose
              ? h(
                  'p',
                  { className: 'dsd-dialog-desc' },
                  '请选择删除方式。此操作只处理会话记录，不会删除工作目录中的文件。',
                )
              : null,
            choose
              ? h(
                  'div',
                  { className: 'dsd-options' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsd-option',
                      onClick: onTrash,
                      disabled: busy,
                    },
                    h('span', { className: 'dsd-option-icon' }, h(TrashIcon, { size: 16 })),
                    h(
                      'span',
                      { className: 'dsd-option-body' },
                      h(
                        'span',
                        { className: 'dsd-option-head' },
                        '移入回收站',
                        h('span', { className: 'dsd-option-badge' }, '推荐'),
                      ),
                      h(
                        'span',
                        { className: 'dsd-option-desc' },
                        '先保存到回收站，之后可以随时恢复。',
                      ),
                    ),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsd-option danger',
                      onClick: onChooseDirect,
                      disabled: busy,
                    },
                    h('span', { className: 'dsd-option-icon' }, h(AlertIcon, { size: 16 })),
                    h(
                      'span',
                      { className: 'dsd-option-body' },
                      h(
                        'span',
                        { className: 'dsd-option-head' },
                        '直接删除',
                        h('span', { className: 'dsd-option-badge danger' }, '不可恢复'),
                      ),
                      h(
                        'span',
                        { className: 'dsd-option-desc' },
                        '立即永久删除，无法找回。',
                      ),
                    ),
                  ),
                )
              : null,
            confirmDirect
              ? h(
                  'div',
                  { className: 'dsd-warn' },
                  h(AlertIcon, { size: 15 }),
                  h(
                    'span',
                    null,
                    '永久删除后，这个会话的记录将无法恢复。工作目录中的文件不会受影响。',
                  ),
                )
              : null,
            busy
              ? h(
                  'div',
                  { className: 'dsd-busy' },
                  h('span', { className: 'dsd-spinner' }),
                  h(
                    'span',
                    null,
                    step === 'trash-busy' ? '正在移入回收站…' : '正在永久删除…',
                  ),
                )
              : null,
            dialog.error && !busy
              ? h('div', { className: 'dsd-error', role: 'alert' }, dialog.error)
              : null,
          ),
          choose
            ? h(
                'div',
                { className: 'dsd-dialog-actions' },
                h(
                  'button',
                  { type: 'button', className: 'dsd-btn', onClick: onClose, disabled: busy },
                  '取消',
                ),
              )
            : null,
          confirmDirect
            ? h(
                'div',
                { className: 'dsd-dialog-actions' },
                h(
                  'button',
                  { type: 'button', className: 'dsd-btn', onClick: onBack, disabled: busy },
                  '返回',
                ),
                h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsd-btn danger',
                    onClick: onConfirmDirect,
                    disabled: busy,
                  },
                  busy ? '删除中…' : '确认永久删除',
                ),
              )
            : null,
        ),
      )

      return ReactDOM.createPortal(overlay, document.body)
    }

    function TrashPanel({
      state,
      onClose,
      onRefresh,
      onRestore,
      onAskPurge,
      onCancelPurge,
      onPurge,
      onConfirmEmpty,
      onCancelEmpty,
      onPurgeAll,
    }) {
      useEffect(() => {
        ensureStyle()
      }, [])

      const busy = state.busy
      const entries = state.entries || []
      const overlay = h(
        'div',
        {
          className: 'dsd-overlay',
          role: 'presentation',
          onMouseDown: (event) => {
            if (event.target === event.currentTarget && !busy) onClose()
          },
        },
        h(
          'div',
          {
            className: 'dsd-panel',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': 'dsd-trash-title',
          },
          h(
            'div',
            { className: 'dsd-panel-head' },
            h(
              'div',
              { className: 'dsd-panel-heading' },
              h(
                'h2',
                { id: 'dsd-trash-title', className: 'dsd-panel-title' },
                '回收站',
                entries.length > 0
                  ? h('span', { className: 'dsd-panel-count' }, String(entries.length))
                  : null,
              ),
              h(
                'p',
                { className: 'dsd-panel-desc' },
                '移入回收站的会话会保留在这里。还原后会回到原来的工作区；永久删除后无法找回。',
              ),
            ),
            h(
              'div',
              { className: 'dsd-panel-head-actions' },
              h(
                'button',
                {
                  type: 'button',
                  className: 'dsd-iconbtn',
                  onClick: onRefresh,
                  disabled: Boolean(busy) || state.loading,
                  title: '刷新',
                  'aria-label': '刷新回收站',
                },
                h(RefreshIcon, { size: 15 }),
              ),
              h(
                'button',
                {
                  type: 'button',
                  className: 'dsd-close',
                  onClick: onClose,
                  disabled: Boolean(busy),
                  title: '关闭',
                  'aria-label': '关闭回收站',
                },
                h(CloseIcon, { size: 16 }),
              ),
            ),
          ),
          h(
            'div',
            { className: 'dsd-panel-body' },
            state.error ? h('div', { className: 'dsd-error', role: 'alert' }, state.error) : null,
            state.loading && entries.length === 0
              ? h(
                  'div',
                  { className: 'dsd-empty' },
                  h('span', { className: 'dsd-spinner' }),
                  '正在读取回收站…',
                )
              : null,
            !state.loading && !state.error && entries.length === 0
              ? h('div', { className: 'dsd-empty' }, '回收站是空的。')
              : null,
            entries.map((entry) =>
              h(TrashEntryRow, {
                key: entry.entryId,
                entry,
                busy,
                confirmPurge: state.confirmPurge === entry.entryId,
                onRestore: () => onRestore(entry),
                onAskPurge: () => onAskPurge(entry),
                onCancelPurge,
                onPurge: () => onPurge(entry),
              }),
            ),
          ),
          h(
            'div',
            { className: 'dsd-panel-foot' },
            h(
              'span',
              { className: 'dsd-panel-foot-note' },
              entries.length > 0 ? '还原后的会话会回到原工作区。' : '',
            ),
            state.confirmEmpty && entries.length > 0
              ? h(
                  'div',
                  { className: 'dsd-confirm-inline' },
                  h('span', null, `永久删除全部 ${entries.length} 项？`),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsd-mini-btn',
                      onClick: onCancelEmpty,
                      disabled: Boolean(busy),
                    },
                    '取消',
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'dsd-mini-btn danger',
                      onClick: onPurgeAll,
                      disabled: Boolean(busy),
                    },
                    busy === 'all' ? '清空中…' : '确认清空',
                  ),
                )
              : h(
                  'button',
                  {
                    type: 'button',
                    className: 'dsd-btn danger-outline',
                    onClick: onConfirmEmpty,
                    disabled: Boolean(busy) || state.loading || entries.length === 0,
                  },
                  '清空回收站',
                ),
          ),
        ),
      )

      return ReactDOM.createPortal(overlay, document.body)
    }

    function SessionDeleteRowButton(props) {
      const { sessionId, displayTitle, useSessions, useSessionStatus } = props || {}
      useEffect(() => {
        ensureStyle()
      }, [])

      const liveTitle = useSessions((state) => state?.byId?.[sessionId]?.displayTitle)
      const running = useSessionStatus((state) => state?.[sessionId]?.running ?? false)

      if (!sessionId) return null
      const title = String(displayTitle || liveTitle || '').trim()

      return h(
        'button',
        {
          type: 'button',
          className: 'dsd-rowbtn',
          title: running ? '会话正在运行，暂时无法删除' : '删除会话',
          'aria-label': running ? '会话正在运行，暂时无法删除' : '删除会话',
          'aria-haspopup': 'dialog',
          disabled: Boolean(running),
          onClick: (event) => {
            event.preventDefault()
            event.stopPropagation()
            if (running) return
            requestDelete(sessionId, title)
          },
        },
        h(TrashIcon, { size: 15 }),
      )
    }

    function SessionDeleteFooter({ wide }) {
      useEffect(() => {
        ensureStyle()
      }, [])

      const isWide = Boolean(wide)
      const mountedRef = useRef(true)
      const toastTimer = useRef(null)
      const [count, setCount] = useState(0)
      const [dialog, setDialog] = useState(null)
      const [panel, setPanel] = useState({
        open: false,
        loading: false,
        entries: [],
        error: '',
        busy: '',
        confirmPurge: '',
        confirmEmpty: false,
      })
      const [toast, setToast] = useState(null)

      useEffect(() => {
        mountedRef.current = true
        return () => {
          mountedRef.current = false
          if (toastTimer.current) clearTimeout(toastTimer.current)
        }
      }, [])

      async function fetchTrashEntries() {
        const data = await callApi('list')
        const entries = Array.isArray(data?.entries) ? data.entries : []
        if (mountedRef.current) setCount(entries.length)
        return entries
      }

      useEffect(() => {
        let alive = true
        callApi('list')
          .then((data) => {
            if (alive) setCount(Array.isArray(data?.entries) ? data.entries.length : 0)
          })
          .catch(() => {})
        return () => {
          alive = false
        }
      }, [])

      useEffect(() => {
        function onOpen(event) {
          const detail = event?.detail || {}
          const sessionId = typeof detail.sessionId === 'string' ? detail.sessionId : ''
          if (!sessionId) return
          const title = String(detail.displayTitle ?? '').trim()
          setDialog({
            sessionId,
            title,
            isCurrent: computeCurrentSessionId() === sessionId,
            step: 'choose',
            error: '',
          })
        }
        window.addEventListener(OPEN_EVENT, onOpen)
        return () => window.removeEventListener(OPEN_EVENT, onOpen)
      }, [])

      useEffect(() => {
        function onKey(event) {
          if (event.key !== 'Escape') return
          if (dialog && !isBusyStep(dialog.step)) {
            event.preventDefault()
            setDialog(null)
            return
          }
          if (panel.open && !panel.busy) {
            event.preventDefault()
            setPanel((prev) => ({
              ...prev,
              open: false,
              error: '',
              confirmPurge: '',
              confirmEmpty: false,
            }))
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [dialog, panel.open, panel.busy])

      function showToast(text, kind = 'success') {
        setToast({ text, kind })
        if (toastTimer.current) clearTimeout(toastTimer.current)
        toastTimer.current = setTimeout(() => {
          setToast(null)
          toastTimer.current = null
        }, 3000)
      }

      function updatePanel(patch) {
        setPanel((prev) => ({ ...prev, ...patch }))
      }

      async function loadPanelEntries() {
        updatePanel({ loading: true, error: '', confirmPurge: '', confirmEmpty: false })
        try {
          const entries = await fetchTrashEntries()
          if (mountedRef.current) {
            updatePanel({ loading: false, entries, error: '' })
          }
        } catch (error) {
          if (mountedRef.current) {
            updatePanel({ loading: false, error: error?.message || '加载回收站失败' })
          }
        }
      }

      function openPanel() {
        setPanel({
          open: true,
          loading: true,
          entries: [],
          error: '',
          busy: '',
          confirmPurge: '',
          confirmEmpty: false,
        })
        void loadPanelEntries()
      }

      function closePanel() {
        if (panel.busy) return
        setPanel((prev) => ({
          ...prev,
          open: false,
          error: '',
          confirmPurge: '',
          confirmEmpty: false,
        }))
      }

      async function refreshPanelEntries() {
        try {
          const entries = await fetchTrashEntries()
          if (mountedRef.current) updatePanel({ entries, loading: false, error: '' })
          return entries
        } catch (error) {
          if (mountedRef.current) {
            updatePanel({ loading: false, error: error?.message || '加载回收站失败' })
          }
          return null
        }
      }

      function closeDialog() {
        if (dialog && isBusyStep(dialog.step)) return
        setDialog(null)
      }

      async function runTrash() {
        if (!dialog || isBusyStep(dialog.step)) return
      const current = dialog
      setDialog({ ...current, step: 'trash-busy', error: '' })
      try {
        await callApi('trash', {
          sessionId: current.sessionId,
          title: current.title,
          blank: isBlankSessionRow(current.sessionId),
        })
        setDialog(null)
        showToast('会话已移入回收站')
        void fetchTrashEntries().catch(() => {})
        await finishRemoval(current.isCurrent, current.sessionId)
      } catch (error) {
        setDialog({ ...current, step: 'choose', error: error?.message || '移入回收站失败' })
      }
      }

      async function runDirect() {
        if (!dialog || isBusyStep(dialog.step)) return
      const current = dialog
      setDialog({ ...current, step: 'direct-busy', error: '' })
      try {
        await callApi('delete', {
          sessionId: current.sessionId,
          blank: isBlankSessionRow(current.sessionId),
        })
        setDialog(null)
        showToast('会话已永久删除')
        await finishRemoval(current.isCurrent, current.sessionId)
      } catch (error) {
        setDialog({ ...current, step: 'confirm-direct', error: error?.message || '删除失败' })
      }
      }

      async function restoreEntry(entry) {
        if (panel.busy) return
        updatePanel({
          busy: `restore:${entry.entryId}`,
          error: '',
          confirmPurge: '',
          confirmEmpty: false,
        })
        try {
          const result = await callApi('restore', { entryId: entry.entryId })
          const restoredId = String(result?.sessionId || entry.sessionId || '')
          showToast(`已恢复会话“${entry.title || '未命名会话'}”`)
          if (restoredId) {
            const present = await waitForSessionRowAdded(restoredId, 700)
            if (!present && result?.summary) {
              try {
                const sessions = getService('sessions')
                if (sessions && typeof sessions.handleSessionAdded === 'function') {
                  sessions.handleSessionAdded(result.summary)
                }
              } catch {
                // best effort; the api-session/added event may still arrive
              }
            }
          }
          await refreshPanelEntries()
        } catch (error) {
          updatePanel({ error: error?.message || '还原失败' })
        } finally {
          updatePanel({ busy: '' })
        }
      }

      function askPurge(entry) {
        updatePanel({ confirmPurge: entry.entryId, confirmEmpty: false, error: '' })
      }

      function cancelPurge() {
        updatePanel({ confirmPurge: '' })
      }

      async function purgeEntry(entry) {
        if (panel.busy) return
        updatePanel({
          busy: `purge:${entry.entryId}`,
          error: '',
          confirmEmpty: false,
        })
        try {
          const data = await callApi('purge', { entryId: entry.entryId })
          if (Array.isArray(data.failed) && data.failed.length > 0) {
            throw new Error(data.failed[0]?.error || '永久删除失败')
          }
          showToast('已永久删除该会话')
          await refreshPanelEntries()
        } catch (error) {
          updatePanel({ error: error?.message || '永久删除失败' })
        } finally {
          updatePanel({ busy: '', confirmPurge: '' })
        }
      }

      async function purgeAll() {
        if (panel.busy) return
        updatePanel({ busy: 'all', error: '', confirmPurge: '', confirmEmpty: false })
        try {
          const data = await callApi('purge', { all: true })
          const failed = Array.isArray(data.failed) ? data.failed : []
          if (failed.length > 0) {
            showToast(`已删除 ${data.purged?.length ?? 0} 项，${failed.length} 项失败`, 'error')
          } else {
            showToast(`已清空回收站（${data.purged?.length ?? 0} 项）`)
          }
          await refreshPanelEntries()
        } catch (error) {
          updatePanel({ error: error?.message || '清空回收站失败' })
        } finally {
          updatePanel({ busy: '' })
        }
      }

      function chooseDirect() {
        setDialog((prev) =>
          prev ? { ...prev, step: 'confirm-direct', error: '' } : prev,
        )
      }

      function backToChoose() {
        setDialog((prev) => (prev ? { ...prev, step: 'choose', error: '' } : prev))
      }

      return h(
        React.Fragment,
        null,
        h(
          'div',
          { className: 'dsd-footer' },
          h(
            'button',
            {
              type: 'button',
              className: 'dsd-footer-btn' + (isWide ? '' : ' rail'),
              title: '回收站',
              'aria-label': '打开回收站',
              onClick: openPanel,
            },
            h('span', { className: 'dsd-footer-icon' }, h(TrashIcon, { size: 16 })),
            isWide ? h('span', { className: 'dsd-footer-label' }, '回收站') : null,
            count > 0
              ? h(
                  'span',
                  { className: 'dsd-footer-count', 'aria-label': `${count} 项` },
                  count > 99 ? '99+' : String(count),
                )
              : null,
          ),
        ),
        dialog
          ? h(DeleteDialog, {
              dialog,
              onClose: closeDialog,
              onTrash: runTrash,
              onChooseDirect: chooseDirect,
              onBack: backToChoose,
              onConfirmDirect: runDirect,
            })
          : null,
        panel.open
          ? h(TrashPanel, {
              state: panel,
              onClose: closePanel,
              onRefresh: () => {
                if (!panel.busy) void loadPanelEntries()
              },
              onRestore: restoreEntry,
              onAskPurge: askPurge,
              onCancelPurge: cancelPurge,
              onPurge: purgeEntry,
              onConfirmEmpty: () => updatePanel({ confirmEmpty: true, confirmPurge: '', error: '' }),
              onCancelEmpty: () => updatePanel({ confirmEmpty: false }),
              onPurgeAll: purgeAll,
            })
          : null,
        toast
          ? ReactDOM.createPortal(
              h(
                'div',
                {
                  className: 'dsd-toast dsd-toast-' + (toast.kind || 'success'),
                  role: 'status',
                  'aria-live': 'polite',
                },
                toast.text,
              ),
              document.body,
            )
          : null,
      )
    }

    function apply(ctx) {
      pluginCtx = ctx
      ensureStyle()
      if (!ctx || !ctx.slots) return
      const slots = ctx.slots
      slots.inject('sidebar.workspaces.session.row.action', () =>
        slots.register(
          {
            name: 'sidebar.workspaces.session.row.action',
            id: 'dsh-session-delete.delete',
            order: 300,
          },
          SessionDeleteRowButton,
        ),
      )
      slots.inject('sidebar.footer.action', () =>
        slots.register(
          {
            name: 'sidebar.footer.action',
            id: 'dsh-session-delete.trash',
            order: 10,
          },
          SessionDeleteFooter,
        ),
      )
      // Hide trashed rows after a reload while the host still keeps their agent
      // live. Retry briefly so a late initial session-list load is covered too.
      for (const delay of [0, 600, 1800]) {
        try {
          window.setTimeout(() => { void hideRowsForTrashedSessions() }, delay)
        } catch {
          // startup reconciliation is best effort
        }
      }
    }

    return { inject: ['slots'], apply }
  },
})

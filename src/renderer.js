/* ==========================================================================
 * Antigravity Quick Lens — Renderer Module
 * Features:
 *   1. Inline Selection Toolbar: Quick Explain (3 lightweight styles) + Smart Tech Translate
 *   2. Floating Tech Glossary Popover (0-Reflow, identifier splitting, pin/drag, escalate to Side Question)
 *   3. Built-in Multi-API Provider Settings Panel (DeepSeek / Gemini / OpenAI / Claude / Ollama / Custom)
 *   4. Sidebar Resize Scroll-Anchor Stabilizer (locks reading & selection position on reflow)
 * ========================================================================== */
(() => {
  'use strict';

  if (window.__agyQuickLensLoaded) return;
  window.__agyQuickLensLoaded = true;

  const STYLE_STORAGE_KEY = 'agy_quick_lens_explain_style';
  const STYLE_META = {
    concise: { label: '极简速览', desc: '≤100字直给定义与作用（最快）' },
    analogy: { label: '通俗类比', desc: '约150字含贴切类比或微示例' },
    deep: { label: '核心原理', desc: '约200字精炼讲透机制与易混点' },
  };
  const STYLE_KEYS = ['concise', 'analogy', 'deep'];

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function isVisibleElement(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return false;
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0';
  }

  function showToast(msg) {
    const id = 'agy-ql-toast';
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      el.setAttribute('data-agy-ql-ui', 'true');
      el.style.cssText = [
        'position:fixed',
        'right:24px',
        'bottom:24px',
        'z-index:2147483647',
        'padding:8px 14px',
        'border-radius:10px',
        'background:rgba(15,23,42,0.95)',
        'border:1px solid rgba(148,163,184,0.4)',
        'color:#f8fafc',
        'font-size:12.5px',
        'line-height:1.4',
        'box-shadow:0 10px 28px rgba(0,0,0,0.45)',
        'pointer-events:none',
        'opacity:0',
        'transform:translateY(6px)',
        'transition:opacity 160ms ease, transform 160ms ease',
      ].join(';');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    requestAnimationFrame(() => {
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    });
    clearTimeout(el.__hideTimer);
    el.__hideTimer = setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
    }, 1800);
  }

  function injectStyles() {
    if (document.getElementById('agy-ql-style')) return;
    const st = document.createElement('style');
    st.id = 'agy-ql-style';
    st.textContent = `
      .agy-ql-group {
        display: inline-flex;
        align-items: center;
        gap: 1px;
        border-left: 1px solid rgba(255, 255, 255, 0.22);
        margin-left: 3px;
        padding-left: 4px;
        vertical-align: middle;
        flex-shrink: 0;
      }
      .agy-ql-btn,
      .agy-ql-caret,
      .agy-ql-trans-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        height: 26px;
        border: 1px solid transparent;
        background: transparent;
        font-size: 12px;
        font-weight: 500;
        line-height: 1;
        white-space: nowrap;
        cursor: pointer;
        user-select: none;
        transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
      }
      .agy-ql-btn {
        padding: 0 8px;
        border-radius: 6px 2px 2px 6px;
        color: #e9d5ff;
      }
      .agy-ql-caret {
        padding: 0 5px;
        border-radius: 2px 6px 6px 2px;
        color: rgba(216, 180, 254, 0.85);
        font-size: 10px;
      }
      .agy-ql-btn:hover,
      .agy-ql-caret:hover {
        background: rgba(139, 92, 246, 0.3);
        border-color: rgba(192, 132, 252, 0.45);
        color: #ffffff;
      }
      .agy-ql-trans-btn {
        padding: 0 8px;
        margin-left: 4px;
        border-left: 1px solid rgba(255, 255, 255, 0.22);
        border-radius: 0 6px 6px 0;
        color: #bae6fd;
      }
      .agy-ql-trans-btn:hover {
        background: rgba(14, 165, 233, 0.3);
        border-color: rgba(125, 211, 252, 0.45);
        border-radius: 6px;
        color: #ffffff;
      }
      .agy-ql-trans-btn.agy-ql-hidden {
        display: none !important;
      }
      .agy-ql-icon {
        width: 12px;
        height: 12px;
        flex-shrink: 0;
        color: #c4b5fd;
      }
      #agy-ql-style-popover {
        position: fixed;
        z-index: 2147483645;
        min-width: 204px;
        padding: 5px;
        border-radius: 11px;
        background: rgba(15, 23, 42, 0.97);
        border: 1px solid rgba(148, 163, 184, 0.38);
        box-shadow: 0 14px 36px rgba(0, 0, 0, 0.68);
        color: #f1f5f9;
        display: none;
        flex-direction: column;
        gap: 2px;
        user-select: none;
      }
      #agy-ql-style-popover.open {
        display: flex;
      }
      .agy-ql-pop-title {
        padding: 4px 8px 5px;
        font-size: 11px;
        color: #94a3b8;
        border-bottom: 1px solid rgba(148, 163, 184, 0.18);
        margin-bottom: 2px;
      }
      .agy-ql-pop-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        padding: 6px 8px;
        border: none;
        border-radius: 7px;
        background: transparent;
        color: #e2e8f0;
        font-size: 12px;
        text-align: left;
        cursor: pointer;
      }
      .agy-ql-pop-item:hover {
        background: rgba(99, 102, 241, 0.32);
        color: #ffffff;
      }
      .agy-ql-pop-item.active {
        color: #e9d5ff;
        font-weight: 600;
      }
      .agy-ql-pop-desc {
        display: block;
        font-size: 10.5px;
        font-weight: 400;
        color: #94a3b8;
        margin-top: 1px;
      }
      #agy-ql-translate-popover {
        position: fixed;
        z-index: 2147483646;
        width: 330px;
        max-width: calc(100vw - 24px);
        border-radius: 14px;
        background: linear-gradient(160deg, rgba(15, 23, 48, 0.97) 0%, rgba(11, 16, 36, 0.98) 100%);
        border: 1px solid rgba(125, 211, 252, 0.38);
        box-shadow: 0 18px 44px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        color: #f1f5f9;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
        display: none;
        flex-direction: column;
        overflow: hidden;
        backdrop-filter: blur(18px) saturate(150%);
        -webkit-backdrop-filter: blur(18px) saturate(150%);
      }
      #agy-ql-translate-popover.open {
        display: flex;
      }
      .agy-ql-hdr {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 9px 11px 7px;
        border-bottom: 1px solid rgba(148, 163, 184, 0.16);
        background: rgba(30, 41, 78, 0.42);
        cursor: grab;
        user-select: none;
      }
      .agy-ql-hdr:active {
        cursor: grabbing;
      }
      .agy-ql-term-wrap {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        flex: 1;
      }
      .agy-ql-term {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 12.5px;
        font-weight: 600;
        color: #7dd3fc;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .agy-ql-badge {
        font-size: 10px;
        padding: 2px 6px;
        border-radius: 999px;
        background: rgba(139, 92, 246, 0.24);
        border: 1px solid rgba(192, 132, 252, 0.38);
        color: #e9d5ff;
        flex-shrink: 0;
      }
      .agy-ql-badge.kind-term {
        background: rgba(14, 165, 233, 0.2);
        border-color: rgba(125, 211, 252, 0.4);
        color: #bae6fd;
      }
      .agy-ql-badge.kind-abbr {
        background: rgba(245, 158, 11, 0.2);
        border-color: rgba(251, 191, 36, 0.45);
        color: #fde68a;
      }
      .agy-ql-fullname {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 11.5px;
        line-height: 1.4;
        padding: 4px 8px;
        border-radius: 8px;
        background: rgba(30, 41, 88, 0.52);
        border: 1px solid rgba(125, 211, 252, 0.24);
        color: #e0f2fe;
        word-break: break-word;
      }
      .agy-ql-fullname-tag {
        font-size: 10px;
        color: #7dd3fc;
        flex-shrink: 0;
        letter-spacing: 0.02em;
      }
      .agy-ql-fullname-text {
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-weight: 500;
        color: #f0f9ff;
        flex: 1;
        min-width: 0;
      }
      .agy-ql-speak-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 22px;
        height: 22px;
        border: 1px solid transparent;
        border-radius: 6px;
        background: rgba(56, 189, 248, 0.12);
        color: #7dd3fc;
        cursor: pointer;
        flex-shrink: 0;
        padding: 0;
        transition: background 140ms ease, color 140ms ease, border-color 140ms ease, transform 120ms ease;
      }
      .agy-ql-speak-btn:hover {
        background: rgba(56, 189, 248, 0.28);
        border-color: rgba(125, 211, 252, 0.45);
        color: #ffffff;
      }
      .agy-ql-speak-btn.speaking {
        background: rgba(56, 189, 248, 0.36);
        border-color: rgba(125, 211, 252, 0.72);
        color: #ffffff;
      }
      .agy-ql-speak-btn.mini {
        width: 20px;
        height: 20px;
      }
      .agy-ql-phonetic-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-top: -2px;
      }
      .agy-ql-phonetic-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 7px 2px 5px;
        border-radius: 999px;
        border: 1px solid rgba(125, 211, 252, 0.24);
        background: rgba(14, 165, 233, 0.1);
        color: #bae6fd;
        font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        font-size: 11.5px;
        cursor: pointer;
      }
      .agy-ql-phonetic-pill:hover,
      .agy-ql-phonetic-pill.speaking {
        background: rgba(56, 189, 248, 0.26);
        border-color: rgba(125, 211, 252, 0.6);
        color: #ffffff;
      }
      .agy-ql-accent-toggle {
        display: inline-flex;
        align-items: center;
        border-radius: 999px;
        padding: 1px;
        background: rgba(15, 23, 52, 0.72);
        border: 1px solid rgba(148, 163, 184, 0.24);
        flex-shrink: 0;
      }
      .agy-ql-accent-opt {
        border: none;
        background: transparent;
        color: #94a3b8;
        font-size: 10.5px;
        padding: 1px 6px;
        border-radius: 999px;
        cursor: pointer;
      }
      .agy-ql-accent-opt.active {
        background: rgba(56, 189, 248, 0.28);
        color: #e0f2fe;
        font-weight: 600;
      }
      .agy-ql-hdr-actions {
        display: flex;
        align-items: center;
        gap: 2px;
        flex-shrink: 0;
      }
      .agy-ql-icon-btn {
        width: 22px;
        height: 22px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        border: none;
        border-radius: 6px;
        background: transparent;
        color: #94a3b8;
        font-size: 12px;
        cursor: pointer;
      }
      .agy-ql-icon-btn:hover {
        background: rgba(148, 163, 184, 0.2);
        color: #ffffff;
      }
      .agy-ql-icon-btn.active {
        background: rgba(56, 189, 248, 0.22);
        color: #7dd3fc;
      }
      .agy-ql-body {
        padding: 10px 12px 9px;
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .agy-ql-zh {
        font-size: 15.5px;
        font-weight: 600;
        color: #ffffff;
        line-height: 1.4;
        word-break: break-word;
      }
      .agy-ql-parts {
        font-size: 11.5px;
        line-height: 1.45;
        color: #cbd5e1;
        padding: 5px 8px;
        border-radius: 8px;
        background: rgba(15, 23, 52, 0.72);
        border: 1px solid rgba(125, 211, 252, 0.16);
        word-break: break-word;
      }
      .agy-ql-note {
        font-size: 12px;
        line-height: 1.5;
        color: #b6c5e0;
        word-break: break-word;
      }
      .agy-ql-error {
        font-size: 12px;
        line-height: 1.5;
        color: #fca5a5;
        padding: 6px 8px;
        border-radius: 8px;
        background: rgba(127, 29, 29, 0.28);
        border: 1px solid rgba(248, 113, 113, 0.35);
      }
      .agy-ql-shimmer {
        height: 16px;
        border-radius: 6px;
        background: linear-gradient(90deg, rgba(148, 163, 184, 0.12) 25%, rgba(125, 211, 252, 0.24) 50%, rgba(148, 163, 184, 0.12) 75%);
        background-size: 200% 100%;
        animation: agyQlShimmer 1.1s linear infinite;
      }
      .agy-ql-shimmer.short {
        width: 68%;
        height: 12px;
      }
      @keyframes agyQlShimmer {
        0% { background-position: 200% 0; }
        100% { background-position: -200% 0; }
      }
      .agy-ql-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        padding: 6px 10px 8px;
        border-top: 1px solid rgba(148, 163, 184, 0.14);
        background: rgba(8, 12, 30, 0.44);
      }
      .agy-ql-foot-left {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .agy-ql-act {
        border: 1px solid rgba(148, 163, 184, 0.24);
        border-radius: 7px;
        background: rgba(30, 41, 82, 0.45);
        color: #cbd5e1;
        font-size: 11px;
        padding: 3px 8px;
        cursor: pointer;
        user-select: none;
      }
      .agy-ql-act:hover {
        background: rgba(99, 102, 241, 0.32);
        border-color: rgba(168, 130, 255, 0.48);
        color: #ffffff;
      }
      .agy-ql-act.primary {
        background: linear-gradient(135deg, rgba(109, 40, 217, 0.48), rgba(56, 189, 248, 0.28));
        border-color: rgba(192, 132, 252, 0.48);
        color: #f5f3ff;
      }
      .agy-ql-form {
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .agy-ql-field {
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
      .agy-ql-field label {
        font-size: 11px;
        color: #94a3b8;
      }
      .agy-ql-field input,
      .agy-ql-field select {
        width: 100%;
        box-sizing: border-box;
        padding: 5px 8px;
        border-radius: 7px;
        border: 1px solid rgba(148, 163, 184, 0.28);
        background: rgba(9, 14, 34, 0.88);
        color: #f1f5f9;
        font-size: 12px;
        outline: none;
      }
      .agy-ql-field input:focus,
      .agy-ql-field select:focus {
        border-color: rgba(125, 211, 252, 0.72);
      }
      .agy-ql-status-line {
        font-size: 11px;
        line-height: 1.4;
        color: #94a3b8;
      }
      .agy-ql-status-line.ok {
        color: #86efac;
      }
      .agy-ql-status-line.err {
        color: #fca5a5;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  // =========================================================================
  // 1. Sidebar Resize Scroll-Anchor Stabilizer
  // =========================================================================
  function setupScrollAnchorStabilizer() {
    if (window.__agyQuickLensScrollLock) return window.__agyQuickLensScrollLock;

    const VIEWPORT_SELECTOR = '[data-testid="autoscroll-viewport"]';
    const BLOCK_SELECTOR = 'p, li, pre, h1, h2, h3, h4, h5, h6, blockquote, tr, [data-testid*="message"]';
    const vpStates = new WeakMap();
    const trackedViewports = new Set();

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const getContentColumn = (vp) => vp?.querySelector(':scope > div.mx-auto.w-full') || vp?.firstElementChild || vp;
    const isAtBottom = (vp) => (vp.scrollHeight - vp.scrollTop - vp.clientHeight) <= 44;

    function captureSelectionAnchor(vp, state) {
      try {
        const sel = window.getSelection();
        if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return false;
        if (!(sel.toString() || '').trim()) return false;
        const range = sel.getRangeAt(0);
        const common = range.commonAncestorContainer;
        const el = common && common.nodeType === 1 ? common : common?.parentElement;
        if (!el || !vp.contains(el)) return false;

        const vpRect = vp.getBoundingClientRect();
        if (vpRect.height <= 20) return false;
        const rRect = range.getBoundingClientRect();
        const blockEl = el.closest(BLOCK_SELECTOR) || el;
        const refTop = rRect && (rRect.height > 0 || rRect.width > 0) ? rRect.top : blockEl.getBoundingClientRect().top;
        const targetRelTop = clamp(refTop - vpRect.top, 16, Math.max(24, vpRect.height - 24));

        state.selectionAnchor = {
          range: range.cloneRange(),
          blockEl,
          targetRelTop,
          expiresAt: Date.now() + 7000,
        };
        return true;
      } catch (_) {
        return false;
      }
    }

    function captureReadingAnchor(vp, state) {
      if (!vp || !vp.isConnected) return;
      if (performance.now() < state.ignoreScrollUntil || state.compensating) return;

      const vpRect = vp.getBoundingClientRect();
      if (vpRect.width < 120 || vpRect.height < 80) return;

      const atBottom = isAtBottom(vp);
      const readingLineY = vpRect.top + vpRect.height * 0.30;
      const blocks = vp.querySelectorAll(BLOCK_SELECTOR);
      let bestContaining = null;
      let bestContainingH = Infinity;
      let bestNearest = null;
      let bestNearestDist = Infinity;

      for (let i = 0; i < blocks.length; i++) {
        const el = blocks[i];
        const r = el.getBoundingClientRect();
        if (r.height < 6 || r.width < 20) continue;
        if (r.bottom < vpRect.top + 4) continue;
        if (r.top > vpRect.bottom - 4) break;
        if (r.top <= readingLineY && r.bottom >= readingLineY) {
          if (r.height < bestContainingH) {
            bestContainingH = r.height;
            bestContaining = { el, rect: r };
          }
        } else {
          const dist = r.top > readingLineY ? r.top - readingLineY : readingLineY - r.bottom;
          if (dist < bestNearestDist) {
            bestNearestDist = dist;
            bestNearest = { el, rect: r };
          }
        }
      }

      const chosen = bestContaining || bestNearest;
      if (!chosen) {
        state.readingAnchor = { el: null, intraRatio: 0, targetLineRel: vpRect.height * 0.30, wasAtBottom: atBottom };
        return;
      }
      const { el, rect } = chosen;
      state.readingAnchor = {
        el,
        intraRatio: bestContaining ? clamp((readingLineY - rect.top) / Math.max(rect.height, 1), 0, 1) : 0,
        targetLineRel: bestContaining
          ? readingLineY - vpRect.top
          : clamp(rect.top - vpRect.top, 8, Math.max(16, vpRect.height - 16)),
        wasAtBottom: atBottom,
      };
    }

    function compensateViewport(vp, state) {
      if (!vp || !vp.isConnected || state.userInterrupted) return;
      const vpRect = vp.getBoundingClientRect();
      if (vpRect.height < 60) return;

      const selAnchor = state.selectionAnchor;
      if (selAnchor && Date.now() <= selAnchor.expiresAt) {
        let curTop = null;
        try {
          if (selAnchor.range?.startContainer?.isConnected) {
            const rr = selAnchor.range.getBoundingClientRect();
            if (rr && (rr.height > 0 || rr.width > 0)) curTop = rr.top;
          }
        } catch (_) {}
        if (curTop === null && selAnchor.blockEl?.isConnected) {
          curTop = selAnchor.blockEl.getBoundingClientRect().top;
        }
        if (curTop !== null) {
          const delta = (curTop - vpRect.top) - selAnchor.targetRelTop;
          if (Math.abs(delta) >= 0.75) {
            state.ignoreScrollUntil = performance.now() + 60;
            vp.scrollTop += delta;
          }
          return;
        }
      }

      const readAnchor = state.readingAnchor;
      if (!readAnchor) return;
      if (readAnchor.wasAtBottom) {
        const targetBottom = Math.max(0, vp.scrollHeight - vp.clientHeight);
        if (Math.abs(vp.scrollTop - targetBottom) >= 1) {
          state.ignoreScrollUntil = performance.now() + 60;
          vp.scrollTop = targetBottom;
        }
        return;
      }
      if (readAnchor.el?.isConnected) {
        const curRect = readAnchor.el.getBoundingClientRect();
        if (curRect.height > 0 || curRect.width > 0) {
          const curLineY = curRect.top + curRect.height * readAnchor.intraRatio;
          const delta = (curLineY - vpRect.top) - readAnchor.targetLineRel;
          if (Math.abs(delta) >= 0.75) {
            state.ignoreScrollUntil = performance.now() + 60;
            vp.scrollTop += delta;
          }
        }
      }
    }

    function startCompensationLoop(vp, state, durationMs = 340) {
      if (!vp || !vp.isConnected) return;
      state.userInterrupted = false;
      state.compensating = true;
      state.compensateUntil = Math.max(state.compensateUntil || 0, performance.now() + durationMs);
      compensateViewport(vp, state);
      if (state.rafId) return;

      const tick = () => {
        state.rafId = 0;
        if (!vp.isConnected || state.userInterrupted) {
          state.compensating = false;
          return;
        }
        compensateViewport(vp, state);
        if (performance.now() < state.compensateUntil) {
          state.rafId = requestAnimationFrame(tick);
        } else {
          state.compensating = false;
          state.ignoreScrollUntil = performance.now() + 40;
          setTimeout(() => {
            if (vp.isConnected && !state.compensating) captureReadingAnchor(vp, state);
          }, 60);
        }
      };
      state.rafId = requestAnimationFrame(tick);
    }

    function attachViewport(vp) {
      if (!vp || vpStates.has(vp)) return;
      const col = getContentColumn(vp);
      const state = {
        vp,
        lastVpWidth: Math.round(vp.clientWidth),
        lastColWidth: Math.round(col ? col.clientWidth : vp.clientWidth),
        readingAnchor: null,
        selectionAnchor: null,
        compensating: false,
        compensateUntil: 0,
        ignoreScrollUntil: 0,
        userInterrupted: false,
        rafId: 0,
        scrollCaptureRaf: 0,
        ro: null,
      };
      vpStates.set(vp, state);
      trackedViewports.add(vp);

      const interruptByUser = () => {
        if (state.compensating) {
          state.userInterrupted = true;
          state.compensating = false;
          state.compensateUntil = 0;
          if (state.rafId) {
            cancelAnimationFrame(state.rafId);
            state.rafId = 0;
          }
        }
        state.selectionAnchor = null;
      };

      vp.addEventListener('wheel', interruptByUser, { passive: true });
      vp.addEventListener('touchstart', interruptByUser, { passive: true });
      vp.addEventListener('scroll', () => {
        if (performance.now() < state.ignoreScrollUntil || state.compensating) return;
        if (state.scrollCaptureRaf) return;
        state.scrollCaptureRaf = requestAnimationFrame(() => {
          state.scrollCaptureRaf = 0;
          captureReadingAnchor(vp, state);
        });
      }, { passive: true });

      if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(() => {
          if (!vp.isConnected) return;
          const curVpW = Math.round(vp.clientWidth);
          const curCol = getContentColumn(vp);
          const curColW = Math.round(curCol ? curCol.clientWidth : curVpW);
          const changed = Math.abs(curVpW - state.lastVpWidth) >= 1 || Math.abs(curColW - state.lastColWidth) >= 1;
          state.lastVpWidth = curVpW;
          state.lastColWidth = curColW;
          if (changed) startCompensationLoop(vp, state, 320);
        });
        ro.observe(vp);
        if (col && col !== vp) ro.observe(col);
        state.ro = ro;
      }
      captureReadingAnchor(vp, state);
    }

    function scanViewports() {
      for (const vp of Array.from(trackedViewports)) {
        if (!vp.isConnected) {
          const st = vpStates.get(vp);
          if (st?.ro) st.ro.disconnect();
          if (st?.rafId) cancelAnimationFrame(st.rafId);
          trackedViewports.delete(vp);
        }
      }
      document.querySelectorAll(VIEWPORT_SELECTOR).forEach(attachViewport);
    }

    function snapshotAll(preferSelection = false) {
      scanViewports();
      trackedViewports.forEach((vp) => {
        const st = vpStates.get(vp);
        if (!st) return;
        if (preferSelection) captureSelectionAnchor(vp, st);
        if (!st.compensating) captureReadingAnchor(vp, st);
      });
    }

    document.addEventListener('contextmenu', () => snapshotAll(true), true);
    document.addEventListener('mouseup', () => {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && (sel.toString() || '').trim()) snapshotAll(true);
    }, true);
    document.addEventListener('mousedown', (e) => {
      if (e.target && e.target.closest && !e.target.closest(VIEWPORT_SELECTOR)) snapshotAll(false);
    }, true);

    window.addEventListener('agy-quick-lens-side-opening', () => {
      snapshotAll(true);
      trackedViewports.forEach((vp) => {
        const st = vpStates.get(vp);
        if (st) startCompensationLoop(vp, st, 480);
      });
    });

    const controller = {
      scan: scanViewports,
      lockSelectionForSidePanel: () => {
        snapshotAll(true);
        trackedViewports.forEach((vp) => {
          const st = vpStates.get(vp);
          if (st) startCompensationLoop(vp, st, 520);
        });
      },
    };
    window.__agyQuickLensScrollLock = controller;
    scanViewports();
    setTimeout(scanViewports, 800);
    setTimeout(scanViewports, 2500);
    return controller;
  }

  // =========================================================================
  // 2. Quick Explain + Quick Tech Translate + Built-in Provider Settings UI
  // =========================================================================
  function setupQuickLens(scrollLock) {
    let currentStyle = 'concise';
    let cachedPublicConfig = null;
    try {
      const saved = localStorage.getItem(STYLE_STORAGE_KEY);
      if (saved && Object.prototype.hasOwnProperty.call(STYLE_META, saved)) currentStyle = saved;
    } catch (_) {}

    const bridge = () => window.agyQuickLensBridge || null;

    async function syncConfigFromMain() {
      try {
        const api = bridge();
        if (!api || typeof api.getConfig !== 'function') return null;
        const res = await api.getConfig();
        if (res && res.ok && res.config) {
          cachedPublicConfig = res.config;
          const st = res.config.explainStyle;
          if (st && Object.prototype.hasOwnProperty.call(STYLE_META, st)) {
            currentStyle = st;
            try { localStorage.setItem(STYLE_STORAGE_KEY, st); } catch (_) {}
            refreshToolbarTitles();
          }
          return res.config;
        }
      } catch (_) {}
      return null;
    }

    function saveExplainStyle(style) {
      if (!Object.prototype.hasOwnProperty.call(STYLE_META, style)) return;
      currentStyle = style;
      try { localStorage.setItem(STYLE_STORAGE_KEY, style); } catch (_) {}
      const api = bridge();
      if (api && typeof api.saveConfig === 'function') {
        api.saveConfig({ explainStyle: style }).catch(() => {});
      }
      refreshToolbarTitles();
    }

    function buildExplainPrompt(style, selectedText) {
      const isLong = (selectedText || '').trim().length > 70;
      if (style === 'analogy') {
        return isLong
          ? '结合当前语境，用约160字通俗解读这段内容，并举一个贴切的类比或极简例子帮助理解。直接输出，不要客套。'
          : '结合当前语境，用约150字通俗解释这个概念：1)一句话定义；2)一个贴切的生活类比或极简例子；3)在此处的意义。直接输出，不要客套。';
      }
      if (style === 'deep') {
        return isLong
          ? '结合当前语境，用约220字精炼拆解这段内容背后的核心原理、解决的痛点与关键细节。要点化输出，省略客套。'
          : '结合当前语境，用约200字精炼讲清这个技术概念：1)本质机制；2)解决的核心痛点及易混点；3)在当前方案中的角色。要点化输出，省略客套。';
      }
      return isLong
        ? '结合当前语境，用不超过120字直给通俗解读这段内容的核心意思与作用。不要开场白和冗余铺垫。'
        : '结合当前语境，用不超过100字直给解释这个概念：1)一句话白话定义；2)在此处的作用。不要开场白和冗余铺垫。';
    }

    let lastSelectionText = '';
    let preContextMainEditors = new WeakSet();
    let activeJobCleanup = null;

    function isEditableElement(el) {
      if (!el || el.nodeType !== 1) return false;
      if (el.tagName === 'TEXTAREA') return !el.disabled && !el.readOnly;
      if (el.tagName === 'INPUT') {
        const t = (el.type || 'text').toLowerCase();
        return (t === 'text' || t === 'search') && !el.disabled && !el.readOnly;
      }
      return el.getAttribute('contenteditable') === 'true' || el.getAttribute('data-lexical-editor') === 'true' || el.isContentEditable;
    }

    function isInsideRightSidePanel(el) {
      if (!el || !el.closest) return false;
      return !!el.closest(
        '[data-side-panel-body], [data-aux-pane-open="true"], [data-testid="aux-pane-split"] > div:last-child, [data-testid*="side-question"], [aria-label*="Side Question"], [aria-label*="侧边提问"]'
      );
    }

    function collectMainChatEditors() {
      const set = new WeakSet();
      document.querySelectorAll('[data-testid="conversation-view"]').forEach((cv) => {
        cv.querySelectorAll('textarea, [contenteditable="true"], [data-lexical-editor="true"]').forEach((el) => {
          if (!isInsideRightSidePanel(el)) set.add(el);
        });
      });
      document.querySelectorAll('#antigravity\\.agentSidePanelInputBox [contenteditable="true"], #antigravity\\.agentSidePanelInputBox textarea').forEach((el) => {
        if (!isInsideRightSidePanel(el)) set.add(el);
      });
      return set;
    }

    function findSideQuestionEditor() {
      const active = document.activeElement;
      if (isEditableElement(active) && isVisibleElement(active) && !preContextMainEditors.has(active)) {
        return active;
      }
      const sideScopes = document.querySelectorAll(
        '[data-testid*="side-question"], [data-side-panel-body], [data-aux-pane-open="true"], [data-testid="aux-pane-split"] > div:last-child, aside:not(.bg-sidebar), [role="dialog"]:not(.settings-modal-container)'
      );
      for (const scope of sideScopes) {
        if (!isVisibleElement(scope)) continue;
        const candidates = scope.querySelectorAll('[contenteditable="true"], [data-lexical-editor="true"], textarea, input[type="text"]');
        for (let i = candidates.length - 1; i >= 0; i--) {
          const el = candidates[i];
          if (isEditableElement(el) && isVisibleElement(el) && !preContextMainEditors.has(el)) return el;
        }
      }
      const allEditors = document.querySelectorAll('[contenteditable="true"], [data-lexical-editor="true"], textarea');
      for (let i = allEditors.length - 1; i >= 0; i--) {
        const el = allEditors[i];
        if (isEditableElement(el) && isVisibleElement(el) && !preContextMainEditors.has(el)) return el;
      }
      return null;
    }

    function readEditorText(el) {
      if (!el) return '';
      if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') return (el.value || '').trim();
      return (el.innerText || el.textContent || '').trim();
    }

    function injectTextIntoEditor(el, text) {
      try { el.focus(); } catch (_) {}
      if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
        const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
        const prev = el.value || '';
        const nextVal = prev.trim() ? `${prev.trim()} ${text}` : text;
        if (setter) setter.call(el, nextVal);
        else el.value = nextVal;
        try {
          el.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'insertText', data: text }));
        } catch (_) {
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }
        el.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      }
      try {
        const sel = window.getSelection();
        if (sel) {
          const range = document.createRange();
          range.selectNodeContents(el);
          range.collapse(false);
          sel.removeAllRanges();
          sel.addRange(range);
        }
      } catch (_) {}

      let inserted = false;
      try { inserted = !!document.execCommand('insertText', false, text); } catch (_) {}
      const marker = text.slice(0, 12);
      if (!inserted || !readEditorText(el).includes(marker)) {
        try {
          const dt = new DataTransfer();
          dt.setData('text/plain', text);
          el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
        } catch (_) {}
      }
      if (!readEditorText(el).includes(marker)) {
        try {
          el.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, cancelable: true, inputType: 'insertText', data: text }));
        } catch (_) {}
        if (!readEditorText(el).includes(marker)) {
          el.appendChild(document.createTextNode(text));
          el.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
      return readEditorText(el).includes(marker);
    }

    function findSendButtonNear(el) {
      let cur = el.parentElement;
      for (let d = 0; cur && d < 7; d++, cur = cur.parentElement) {
        if (cur.matches && cur.matches('[data-testid="conversation-view"], body, html')) break;
        const btns = cur.querySelectorAll(
          'button[data-testid="send-button"], button[aria-label*="Send"], button[aria-label*="发送"], button[title*="Send"], button[title*="发送"], button[type="submit"]'
        );
        for (const btn of btns) {
          if (!btn.disabled && btn.getAttribute('aria-disabled') !== 'true' && isVisibleElement(btn)) return btn;
        }
      }
      return null;
    }

    function dispatchEnterKey(el) {
      const opts = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true, composed: true };
      el.dispatchEvent(new KeyboardEvent('keydown', opts));
      el.dispatchEvent(new KeyboardEvent('keypress', opts));
      el.dispatchEvent(new KeyboardEvent('keyup', opts));
    }

    function startExplainAutoSubmitJob(style, selText, styleChanged = false, styleLabel = '') {
      const validStyle = Object.prototype.hasOwnProperty.call(STYLE_META, style) ? style : 'concise';
      const promptText = buildExplainPrompt(validStyle, selText);

      scrollLock?.lockSelectionForSidePanel();
      if (styleChanged) {
        showToast(`已切换解释风格为「${styleLabel || STYLE_META[validStyle].label}」并开始解释`);
      }
      if (typeof activeJobCleanup === 'function') {
        activeJobCleanup();
        activeJobCleanup = null;
      }

      let finished = false;
      const deadline = Date.now() + 3600;
      let pollTimer = null;
      let domObs = null;

      const cleanup = () => {
        finished = true;
        if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
        if (domObs) { domObs.disconnect(); domObs = null; }
      };
      activeJobCleanup = cleanup;

      const tryFillAndSubmit = () => {
        if (finished) return;
        if (Date.now() > deadline) { cleanup(); return; }
        const editor = findSideQuestionEditor();
        if (!editor) return;
        cleanup();

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            if (!editor.isConnected) return;
            if (!injectTextIntoEditor(editor, promptText)) return;
            const marker = promptText.slice(0, 12);
            setTimeout(() => {
              if (!editor.isConnected) return;
              const btn = findSendButtonNear(editor);
              if (btn) {
                btn.click();
                setTimeout(() => {
                  if (editor.isConnected && readEditorText(editor).includes(marker)) dispatchEnterKey(editor);
                }, 180);
              } else {
                dispatchEnterKey(editor);
                setTimeout(() => {
                  if (editor.isConnected && readEditorText(editor).includes(marker)) {
                    const retryBtn = findSendButtonNear(editor);
                    if (retryBtn) retryBtn.click();
                  }
                }, 180);
              }
            }, 65);
          });
        });
      };

      if (document.body) {
        domObs = new MutationObserver(tryFillAndSubmit);
        domObs.observe(document.body, { childList: true, subtree: true });
      }
      pollTimer = setInterval(tryFillAndSubmit, 45);
      setTimeout(tryFillAndSubmit, 30);
    }

    function triggerExplainViaBtwButton(btwBtn, style, styleChanged = false) {
      closeStylePopover();
      let selText = '';
      try {
        const sel = window.getSelection();
        selText = sel ? (sel.toString() || '').trim() : '';
      } catch (_) {}
      if (!selText) selText = lastSelectionText;

      preContextMainEditors = collectMainChatEditors();
      startExplainAutoSubmitJob(style, selText, styleChanged, STYLE_META[style]?.label || '');

      if (btwBtn && btwBtn.isConnected) {
        try {
          btwBtn.click();
          setTimeout(() => {
            if (!findSideQuestionEditor()) {
              if (btwBtn.isConnected) {
                btwBtn.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
                btwBtn.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
              } else {
                document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', code: 'KeyE', ctrlKey: true, bubbles: true, cancelable: true }));
              }
            }
          }, 110);
        } catch (_) {}
      }
    }

    // --- Style Switcher Popover ---
    let stylePopoverEl = null;
    let activeBtwBtn = null;

    function closeStylePopover() {
      if (stylePopoverEl) stylePopoverEl.classList.remove('open');
      activeBtwBtn = null;
    }

    function openStylePopover(anchorEl, btwBtn) {
      if (!stylePopoverEl || !stylePopoverEl.isConnected) {
        stylePopoverEl = document.createElement('div');
        stylePopoverEl.id = 'agy-ql-style-popover';
        stylePopoverEl.setAttribute('data-agy-ql-ui', 'true');
        const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
        stylePopoverEl.addEventListener('mousedown', stop);
        stylePopoverEl.addEventListener('pointerdown', stop);
        document.body.appendChild(stylePopoverEl);
      }
      activeBtwBtn = btwBtn;
      stylePopoverEl.innerHTML = '<div class="agy-ql-pop-title">选择解释风格（点击立即解释）</div>';

      STYLE_KEYS.forEach((key) => {
        const meta = STYLE_META[key];
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'agy-ql-pop-item' + (key === currentStyle ? ' active' : '');
        item.innerHTML = `
          <span>
            <span>${meta.label}</span>
            <span class="agy-ql-pop-desc">${meta.desc}</span>
          </span>
          <span style="color:#c084fc">${key === currentStyle ? '✓' : ''}</span>
        `;
        item.addEventListener('mousedown', (e) => { e.preventDefault(); e.stopPropagation(); });
        item.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const changed = key !== currentStyle;
          saveExplainStyle(key);
          triggerExplainViaBtwButton(activeBtwBtn, key, changed);
        });
        stylePopoverEl.appendChild(item);
      });

      stylePopoverEl.classList.add('open');
      const r = anchorEl.getBoundingClientRect();
      const popW = stylePopoverEl.offsetWidth || 204;
      const popH = stylePopoverEl.offsetHeight || 132;
      let left = Math.max(10, Math.min(window.innerWidth - popW - 10, r.left - popW + r.width));
      let top = r.bottom + 6;
      if (top + popH > window.innerHeight - 10) top = Math.max(10, r.top - popH - 6);
      stylePopoverEl.style.left = `${Math.round(left)}px`;
      stylePopoverEl.style.top = `${Math.round(top)}px`;
    }

    function refreshToolbarTitles() {
      const label = STYLE_META[currentStyle]?.label || '极简速览';
      document.querySelectorAll('.agy-ql-btn[data-agy-ql-ui="true"]').forEach((b) => {
        b.title = `极速解释（当前：${label}，点击右侧 ▾ 可切换）`;
      });
    }

    // --- Quick Tech Translate Popover + Multi-API Settings Panel ---
    function isTranslatableEnglish(text) {
      const s = (text || '').trim();
      return s.length > 0 && s.length <= 120 && /[A-Za-z]/.test(s);
    }

    function splitLocalIdentifier(raw) {
      const s = String(raw || '').trim();
      if (!s) return [];
      const cleaned = s
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
        .replace(/[_\-./:\\]+/g, ' ')
        .trim();
      const tokens = cleaned.split(/\s+/).filter(Boolean);
      return tokens.length >= 2 ? tokens : [];
    }

    function extractSelectionContext(range) {
      try {
        if (!range) return '';
        const common = range.commonAncestorContainer;
        const el = common && common.nodeType === 1 ? common : common?.parentElement;
        const block = el?.closest?.('p, li, pre, code, blockquote, td, h1, h2, h3, h4, div') || el;
        const full = block ? (block.innerText || block.textContent || '').replace(/\s+/g, ' ').trim() : '';
        if (!full) return '';
        if (full.length <= 220) return full;
        const term = range.toString().trim();
        const idx = term ? full.indexOf(term) : -1;
        if (idx === -1) return full.slice(0, 220);
        return full.slice(Math.max(0, idx - 85), Math.min(full.length, idx + term.length + 115));
      } catch (_) {
        return '';
      }
    }

    let transPopEl = null;
    let transPinned = false;
    let transViewMode = 'translate'; // 'translate' | 'settings'
    let transSeq = 0;
    let transState = { term: '', context: '', range: null, btwBtn: null, result: null };

    function closeTranslatePopover(force = false) {
      if (!transPopEl) return;
      if (transPinned && !force) return;
      transPopEl.classList.remove('open');
      transViewMode = 'translate';
      if (force) transPinned = false;
    }

    function ensureTranslatePopover() {
      if (transPopEl && transPopEl.isConnected) return transPopEl;
      transPopEl = document.createElement('div');
      transPopEl.id = 'agy-ql-translate-popover';
      transPopEl.setAttribute('data-agy-ql-ui', 'true');
      transPopEl.addEventListener('mousedown', (e) => e.stopPropagation());
      document.body.appendChild(transPopEl);
      return transPopEl;
    }

    function bindDrag(pop, hdr) {
      if (!hdr || hdr.__dragBound) return;
      hdr.__dragBound = true;
      hdr.addEventListener('mousedown', (e) => {
        if (e.target?.closest?.('button')) return;
        e.preventDefault();
        const sx = e.clientX;
        const sy = e.clientY;
        const r = pop.getBoundingClientRect();
        const onMove = (me) => {
          const nl = Math.max(8, Math.min(window.innerWidth - pop.offsetWidth - 8, r.left + me.clientX - sx));
          const nt = Math.max(8, Math.min(window.innerHeight - pop.offsetHeight - 8, r.top + me.clientY - sy));
          pop.style.left = `${Math.round(nl)}px`;
          pop.style.top = `${Math.round(nt)}px`;
        };
        const onUp = () => {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
        };
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });
    }

    function escalateToSideExplain() {
      const savedRange = transState.range;
      const savedTerm = transState.term;
      const savedBtwBtn = transState.btwBtn;
      const savedQuoteBtn = transState.quoteBtn;
      const inSidePanel = !!transState.inSidePanel;
      closeTranslatePopover(true);
      try {
        if (savedRange?.startContainer?.isConnected) {
          const sel = window.getSelection();
          if (sel) {
            sel.removeAllRanges();
            sel.addRange(savedRange.cloneRange());
          }
        }
      } catch (_) {}
      if (savedBtwBtn && savedBtwBtn.isConnected) {
        triggerExplainViaBtwButton(savedBtwBtn, currentStyle, false);
        return;
      }
      if (inSidePanel) {
        preContextMainEditors = collectMainChatEditors();
        startExplainAutoSubmitJob(currentStyle, savedTerm, false, '');
        if (savedQuoteBtn && savedQuoteBtn.isConnected) {
          try { savedQuoteBtn.click(); } catch (_) {}
        } else {
          setTimeout(() => {
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', code: 'KeyL', ctrlKey: true, bubbles: true, cancelable: true }));
          }, 20);
        }
        return;
      }
      preContextMainEditors = collectMainChatEditors();
      startExplainAutoSubmitJob(currentStyle, savedTerm, false, '');
      setTimeout(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', code: 'KeyE', ctrlKey: true, bubbles: true, cancelable: true }));
      }, 20);
    }

    async function renderSettingsView() {
      const pop = ensureTranslatePopover();
      transViewMode = 'settings';
      const cfg = (await syncConfigFromMain()) || cachedPublicConfig || {
        presets: [
          { id: 'deepseek', label: 'DeepSeek', protocol: 'openai-compatible', baseUrl: 'https://api.deepseek.com/chat/completions', model: 'deepseek-chat' },
          { id: 'gemini', label: 'Google Gemini', protocol: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent', model: 'gemini-2.0-flash-lite' },
          { id: 'openai', label: 'OpenAI', protocol: 'openai-compatible', baseUrl: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' },
          { id: 'anthropic', label: 'Anthropic Claude', protocol: 'anthropic', baseUrl: 'https://api.anthropic.com/v1/messages', model: 'claude-3-5-haiku-latest' },
          { id: 'ollama', label: 'Ollama (Local)', protocol: 'openai-compatible', baseUrl: 'http://127.0.0.1:11434/v1/chat/completions', model: 'qwen2.5:7b' },
          { id: 'custom', label: 'Custom Endpoint / Adapter', protocol: 'openai-compatible', baseUrl: '', model: '' },
        ],
        translate: { provider: 'deepseek', protocol: 'openai-compatible', baseUrl: '', model: '', hasApiKey: false, maskedApiKey: '', customAdapterPath: '' },
      };

      const t = cfg.translate || {};
      const presets = cfg.presets || [];
      const presetOptions = presets
        .map((p) => `<option value="${escapeHtml(p.id)}" ${p.id === t.provider ? 'selected' : ''}>${escapeHtml(p.label)}</option>`)
        .join('');

      pop.innerHTML = `
        <div class="agy-ql-hdr">
          <div class="agy-ql-term-wrap">
            <span class="agy-ql-term">⚙ 翻译 API 接口配置</span>
          </div>
          <div class="agy-ql-hdr-actions">
            <button type="button" class="agy-ql-icon-btn" data-ql-act="back" title="返回翻译">↩</button>
            <button type="button" class="agy-ql-icon-btn" data-ql-act="close" title="关闭">✕</button>
          </div>
        </div>
        <div class="agy-ql-body">
          <div class="agy-ql-form">
            <div class="agy-ql-field">
              <label>服务商预设 (Provider)</label>
              <select id="agy-ql-f-provider">${presetOptions}</select>
            </div>
            <div class="agy-ql-field">
              <label>协议类型 (Protocol)</label>
              <select id="agy-ql-f-protocol">
                <option value="openai-compatible" ${t.protocol === 'openai-compatible' ? 'selected' : ''}>OpenAI Compatible (DeepSeek / OpenAI / Ollama / 中转)</option>
                <option value="gemini" ${t.protocol === 'gemini' ? 'selected' : ''}>Google Gemini REST API</option>
                <option value="anthropic" ${t.protocol === 'anthropic' ? 'selected' : ''}>Anthropic Messages API</option>
                <option value="custom-adapter" ${t.protocol === 'custom-adapter' ? 'selected' : ''}>Custom JS Adapter (自定义本地适配器)</option>
              </select>
            </div>
            <div class="agy-ql-field">
              <label>API Endpoint URL</label>
              <input id="agy-ql-f-url" type="text" value="${escapeHtml(t.baseUrl || '')}" placeholder="https://api.deepseek.com/chat/completions" />
            </div>
            <div class="agy-ql-field">
              <label>Model</label>
              <input id="agy-ql-f-model" type="text" value="${escapeHtml(t.model || '')}" placeholder="deepseek-chat" />
            </div>
            <div class="agy-ql-field">
              <label>API Key ${t.hasApiKey ? `(当前已配置: ${escapeHtml(t.maskedApiKey)}，留空则保留)` : '(支持环境变量回退)'}</label>
              <input id="agy-ql-f-key" type="password" value="" placeholder="${t.hasApiKey ? '留空保持当前 Key 不变' : '填入 API Key（本地 Ollama 可留空）'}" />
            </div>
            <div class="agy-ql-field" id="agy-ql-f-adapter-wrap" style="display:${t.protocol === 'custom-adapter' ? 'flex' : 'none'}">
              <label>Custom Adapter JS Path (.cjs)</label>
              <input id="agy-ql-f-adapter" type="text" value="${escapeHtml(t.customAdapterPath || '')}" placeholder="/path/to/custom-provider.cjs" />
            </div>
            <div id="agy-ql-f-status" class="agy-ql-status-line">配置文件：~/.gemini/config/quick_lens.json</div>
          </div>
        </div>
        <div class="agy-ql-footer">
          <div class="agy-ql-foot-left">
            <button type="button" class="agy-ql-act" data-ql-act="test">⚡ 测试连接</button>
            <button type="button" class="agy-ql-act" data-ql-act="clear-cache">清缓存</button>
          </div>
          <button type="button" class="agy-ql-act primary" data-ql-act="save">保存并翻译</button>
        </div>
      `;

      bindDrag(pop, pop.querySelector('.agy-ql-hdr'));

      const selProvider = pop.querySelector('#agy-ql-f-provider');
      const selProtocol = pop.querySelector('#agy-ql-f-protocol');
      const inpUrl = pop.querySelector('#agy-ql-f-url');
      const inpModel = pop.querySelector('#agy-ql-f-model');
      const inpKey = pop.querySelector('#agy-ql-f-key');
      const inpAdapter = pop.querySelector('#agy-ql-f-adapter');
      const adapterWrap = pop.querySelector('#agy-ql-f-adapter-wrap');
      const statusEl = pop.querySelector('#agy-ql-f-status');

      selProvider?.addEventListener('change', () => {
        const chosen = presets.find((p) => p.id === selProvider.value);
        if (chosen && chosen.id !== 'custom') {
          if (selProtocol) selProtocol.value = chosen.protocol || 'openai-compatible';
          if (inpUrl) inpUrl.value = chosen.baseUrl || '';
          if (inpModel) inpModel.value = chosen.model || '';
          if (adapterWrap) adapterWrap.style.display = selProtocol.value === 'custom-adapter' ? 'flex' : 'none';
        }
      });

      selProtocol?.addEventListener('change', () => {
        if (adapterWrap) adapterWrap.style.display = selProtocol.value === 'custom-adapter' ? 'flex' : 'none';
      });

      const readFormPatch = () => {
        const chosenPreset = presets.find((p) => p.id === selProvider?.value);
        const patch = {
          provider: selProvider?.value || 'custom',
          protocol: selProtocol?.value || 'openai-compatible',
          baseUrl: (inpUrl?.value || '').trim(),
          model: (inpModel?.value || '').trim(),
          jsonMode: chosenPreset ? chosenPreset.jsonMode !== false : true,
          customAdapterPath: (inpAdapter?.value || '').trim(),
        };
        const rawKey = (inpKey?.value || '').trim();
        if (rawKey) patch.apiKey = rawKey;
        return patch;
      };

      pop.querySelector('[data-ql-act="close"]')?.addEventListener('click', () => closeTranslatePopover(true));
      pop.querySelector('[data-ql-act="back"]')?.addEventListener('click', () => {
        transViewMode = 'translate';
        if (transState.result) renderTranslateView('result', { data: transState.result });
        else if (transState.term) runTranslate(false);
        else closeTranslatePopover(true);
      });

      pop.querySelector('[data-ql-act="clear-cache"]')?.addEventListener('click', async () => {
        await bridge()?.clearCache?.();
        if (statusEl) {
          statusEl.className = 'agy-ql-status-line ok';
          statusEl.textContent = '✓ 已清空本地术语缓存';
        }
      });

      pop.querySelector('[data-ql-act="test"]')?.addEventListener('click', async () => {
        if (statusEl) {
          statusEl.className = 'agy-ql-status-line';
          statusEl.textContent = '正在测试接口连通性...';
        }
        const res = await bridge()?.testProvider?.(readFormPatch());
        if (res && res.ok) {
          if (statusEl) {
            statusEl.className = 'agy-ql-status-line ok';
            statusEl.textContent = `✓ 连接成功 (${res.latencyMs || 0}ms)：${res.data?.term_zh || 'OK'}`;
          }
        } else if (statusEl) {
          statusEl.className = 'agy-ql-status-line err';
          statusEl.textContent = `✕ ${res?.error || '测试失败'}`;
        }
      });

      pop.querySelector('[data-ql-act="save"]')?.addEventListener('click', async () => {
        const res = await bridge()?.saveConfig?.({ translate: readFormPatch() });
        if (res && res.ok) {
          cachedPublicConfig = res.config;
          showToast('翻译 API 配置已保存');
          transViewMode = 'translate';
          if (transState.term) runTranslate(true);
          else closeTranslatePopover(true);
        } else if (statusEl) {
          statusEl.className = 'agy-ql-status-line err';
          statusEl.textContent = `保存失败：${res?.error || '未知错误'}`;
        }
      });
    }

    // --- Dual-Engine English Pronunciation (Dictionary Audio + Web Speech Fallback) ---
    const ACCENT_STORAGE_KEY = 'agy_quick_lens_accent';
    let currentAccent = 'us';
    try {
      const savedAcc = localStorage.getItem(ACCENT_STORAGE_KEY);
      if (savedAcc === 'us' || savedAcc === 'uk') currentAccent = savedAcc;
    } catch (_) {}

    const WORD_ACRONYMS = new Set([
      'JSON', 'CORS', 'AJAX', 'CUDA', 'YAML', 'TOML', 'SASS', 'WASM',
      'REST', 'BLOB', 'FIFO', 'LIFO', 'UNIX', 'LINUX', 'REGEX', 'PING',
      'GZIP', 'SQL', 'NOSQL', 'SCALA', 'REDIS', 'NGINX', 'DOCKER', 'REACT'
    ]);
    const SPEAKER_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';
    let activeAudio = null;
    let speakSeq = 0;

    function prepareSpeakableText(rawText, isFullName = false) {
      const s = String(rawText || '').trim();
      if (!s) return '';
      if (isFullName) return s;
      const tokens = splitLocalIdentifier(s);
      if (tokens.length >= 2) return tokens.join(' ');
      if (/^[A-Z]{2,5}$/.test(s) && !WORD_ACRONYMS.has(s)) return s.split('').join(' ');
      return s;
    }

    function stopPronunciation() {
      speakSeq++;
      if (activeAudio) {
        try { activeAudio.pause(); activeAudio.currentTime = 0; } catch (_) {}
        activeAudio = null;
      }
      try { window.speechSynthesis?.cancel(); } catch (_) {}
      document.querySelectorAll('#agy-ql-translate-popover .speaking').forEach((el) => el.classList.remove('speaking'));
    }

    function speakViaWebSpeech(text, accent, btnEl, seq) {
      try {
        if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
          btnEl?.classList.remove('speaking');
          return;
        }
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const lang = accent === 'uk' ? 'en-GB' : 'en-US';
        utter.lang = lang;
        utter.rate = text.includes(' ') ? 0.92 : 0.96;
        const voices = window.speechSynthesis.getVoices() || [];
        const pick = voices.find((v) => v.lang && v.lang.toLowerCase() === lang.toLowerCase() && /aria|jenny|guy|sonia|google|natural/i.test(v.name || ''))
          || voices.find((v) => v.lang && v.lang.toLowerCase() === lang.toLowerCase())
          || voices.find((v) => v.lang && /^en/i.test(v.lang));
        if (pick) utter.voice = pick;
        const done = () => { if (seq === speakSeq) btnEl?.classList.remove('speaking'); };
        utter.onend = done;
        utter.onerror = done;
        window.speechSynthesis.speak(utter);
      } catch (_) {
        btnEl?.classList.remove('speaking');
      }
    }

    async function speakTerm(rawText, options = {}) {
      const speakText = prepareSpeakableText(rawText, !!options.isFullName);
      if (!speakText) return;
      const accent = options.accent === 'uk' ? 'uk' : (options.accent === 'us' ? 'us' : currentAccent);
      const btnEl = options.btnEl || null;

      stopPronunciation();
      const seq = speakSeq;
      btnEl?.classList.add('speaking');

      try {
        const api = bridge();
        if (api && typeof api.pronounce === 'function') {
          const res = await api.pronounce({ text: speakText, accent });
          if (seq !== speakSeq) return;
          if (res && res.ok && res.dataUrl) {
            const audio = new Audio(res.dataUrl);
            activeAudio = audio;
            const cleanup = () => {
              if (activeAudio === audio) activeAudio = null;
              if (seq === speakSeq) btnEl?.classList.remove('speaking');
            };
            audio.onended = cleanup;
            audio.onerror = () => {
              cleanup();
              if (seq === speakSeq) {
                btnEl?.classList.add('speaking');
                speakViaWebSpeech(speakText, accent, btnEl, seq);
              }
            };
            try {
              await audio.play();
              return;
            } catch (_) {
              cleanup();
            }
          }
        }
      } catch (_) {}

      if (seq === speakSeq) {
        btnEl?.classList.add('speaking');
        speakViaWebSpeech(speakText, accent, btnEl, seq);
      }
    }

    function renderTranslateView(mode, payload = {}) {
      if (transViewMode === 'settings') return;
      const pop = ensureTranslatePopover();
      const term = transState.term;
      const localTokens = payload.tokens || splitLocalIdentifier(term);
      const isLoading = mode === 'loading';
      const isError = mode === 'error';
      const data = payload.data || null;
      const cached = !!payload.cached;

      const kindText = isLoading
        ? (localTokens.length >= 2 ? '代码变量' : '解析中')
        : (data?.kind || (localTokens.length >= 2 ? '代码变量' : '技术术语'));
      const badgeCls = kindText === '代码变量'
        ? 'agy-ql-badge'
        : (kindText === '英文缩写' ? 'agy-ql-badge kind-abbr' : 'agy-ql-badge kind-term');

      let bodyHtml = '';
      if (isLoading) {
        const preview = localTokens.length >= 2 ? `<div class="agy-ql-parts">拆词：${escapeHtml(localTokens.join(' · '))}</div>` : '';
        bodyHtml = `<div class="agy-ql-shimmer"></div>${preview}<div class="agy-ql-shimmer short"></div>`;
      } else if (isError) {
        bodyHtml = `<div class="agy-ql-error">${escapeHtml(payload.error || '翻译失败')}</div>`;
      } else if (data) {
        const phoneticText = (data.phonetic || '').trim();
        const phoneticRowHtml = `
          <div class="agy-ql-phonetic-row">
            <button type="button" class="agy-ql-phonetic-pill" data-ql-act="speak-term" title="点击听发音">
              ${SPEAKER_SVG}
              <span>${escapeHtml(phoneticText || '点击跟读')}</span>
            </button>
            <span class="agy-ql-accent-toggle" title="切换美音 / 英音">
              <button type="button" class="agy-ql-accent-opt ${currentAccent === 'us' ? 'active' : ''}" data-ql-accent="us">美</button>
              <button type="button" class="agy-ql-accent-opt ${currentAccent === 'uk' ? 'active' : ''}" data-ql-accent="uk">英</button>
            </span>
          </div>
        `;
        const fullNameHtml = data.full_name && data.full_name.toLowerCase() !== term.toLowerCase()
          ? `<div class="agy-ql-fullname"><span class="agy-ql-fullname-tag">全称</span><span class="agy-ql-fullname-text">${escapeHtml(data.full_name)}</span><button type="button" class="agy-ql-speak-btn mini" data-ql-act="speak-fullname" title="朗读完整英文全称">${SPEAKER_SVG}</button></div>`
          : '';
        bodyHtml = `
          <div class="agy-ql-zh">${escapeHtml(data.term_zh)}</div>
          ${phoneticRowHtml}
          ${fullNameHtml}
          ${data.parts ? `<div class="agy-ql-parts">${escapeHtml(data.parts)}</div>` : ''}
          ${data.context_note ? `<div class="agy-ql-note">${escapeHtml(data.context_note)}</div>` : ''}
        `;
      }

      pop.innerHTML = `
        <div class="agy-ql-hdr">
          <div class="agy-ql-term-wrap">
            <span class="agy-ql-term" title="${escapeHtml(term)}">${escapeHtml(term)}</span>
            <button type="button" class="agy-ql-speak-btn" data-ql-act="speak-header" title="朗读发音">${SPEAKER_SVG}</button>
            <span class="${badgeCls}">${escapeHtml(kindText)}</span>
            ${cached ? '<span style="color:#fbbf24;font-size:11px" title="本地词库缓存 (0ms)">⚡</span>' : ''}
          </div>
          <div class="agy-ql-hdr-actions">
            <button type="button" class="agy-ql-icon-btn" data-ql-act="settings" title="配置翻译 API 接口">⚙</button>
            <button type="button" class="agy-ql-icon-btn ${transPinned ? 'active' : ''}" data-ql-act="pin" title="${transPinned ? '取消钉住' : '钉住并拖动'}">📌</button>
            <button type="button" class="agy-ql-icon-btn" data-ql-act="close" title="关闭 (Esc)">✕</button>
          </div>
        </div>
        <div class="agy-ql-body">${bodyHtml}</div>
        <div class="agy-ql-footer">
          <div class="agy-ql-foot-left">
            <button type="button" class="agy-ql-act" data-ql-act="copy" ${!data ? 'disabled' : ''}>复制</button>
            <button type="button" class="agy-ql-act" data-ql-act="refresh" title="结合当前语境重新翻译">↻ 重译</button>
          </div>
          <button type="button" class="agy-ql-act primary" data-ql-act="explain">${transState.inSidePanel ? '✦ 侧栏继续解释' : '✦ 转侧栏解释'}</button>
        </div>
      `;

      bindDrag(pop, pop.querySelector('.agy-ql-hdr'));
      pop.querySelector('[data-ql-act="close"]')?.addEventListener('click', () => {
        stopPronunciation();
        closeTranslatePopover(true);
      });
      pop.querySelector('[data-ql-act="settings"]')?.addEventListener('click', () => {
        stopPronunciation();
        renderSettingsView();
      });
      pop.querySelector('[data-ql-act="pin"]')?.addEventListener('click', (e) => {
        transPinned = !transPinned;
        e.currentTarget.classList.toggle('active', transPinned);
      });
      pop.querySelector('[data-ql-act="speak-header"]')?.addEventListener('click', (e) => {
        speakTerm(term, { accent: currentAccent, btnEl: e.currentTarget });
      });
      pop.querySelector('[data-ql-act="speak-term"]')?.addEventListener('click', (e) => {
        speakTerm(term, { accent: currentAccent, btnEl: e.currentTarget });
      });
      pop.querySelector('[data-ql-act="speak-fullname"]')?.addEventListener('click', (e) => {
        if (transState.result?.full_name) {
          speakTerm(transState.result.full_name, { accent: currentAccent, btnEl: e.currentTarget, isFullName: true });
        }
      });
      pop.querySelectorAll('[data-ql-accent]').forEach((accBtn) => {
        accBtn.addEventListener('click', (e) => {
          const nextAcc = e.currentTarget.getAttribute('data-ql-accent') === 'uk' ? 'uk' : 'us';
          currentAccent = nextAcc;
          try { localStorage.setItem(ACCENT_STORAGE_KEY, nextAcc); } catch (_) {}
          pop.querySelectorAll('[data-ql-accent]').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-ql-accent') === nextAcc);
          });
          const pill = pop.querySelector('[data-ql-act="speak-term"]') || pop.querySelector('[data-ql-act="speak-header"]');
          speakTerm(term, { accent: nextAcc, btnEl: pill });
        });
      });
      pop.querySelector('[data-ql-act="copy"]')?.addEventListener('click', () => {
        if (!transState.result?.term_zh) return;
        navigator.clipboard?.writeText(transState.result.term_zh).catch(() => {});
        showToast(`已复制译文：${transState.result.term_zh}`);
      });
      pop.querySelector('[data-ql-act="refresh"]')?.addEventListener('click', () => runTranslate(true));
      pop.querySelector('[data-ql-act="explain"]')?.addEventListener('click', () => {
        stopPronunciation();
        escalateToSideExplain();
      });
    }

    async function runTranslate(forceRefresh = false) {
      const seq = ++transSeq;
      renderTranslateView('loading', { tokens: splitLocalIdentifier(transState.term) });
      try {
        const api = bridge();
        if (!api || typeof api.translate !== 'function') {
          if (seq !== transSeq) return;
          renderTranslateView('error', { error: '插件主进程桥接未就绪，请重启 Antigravity。' });
          return;
        }
        const res = await api.translate({ text: transState.term, context: transState.context, forceRefresh });
        if (seq !== transSeq) return;
        if (!res || !res.ok) {
          renderTranslateView('error', { error: res?.error || '翻译失败' });
          return;
        }
        transState.result = res.data;
        renderTranslateView('result', res);
      } catch (err) {
        if (seq !== transSeq) return;
        renderTranslateView('error', { error: `翻译异常：${err?.message || err}` });
      }
    }

    function openTranslateFromSelection(anchorBtn, btwBtn, quoteBtn = null) {
      closeStylePopover();
      transViewMode = 'translate';
      let selText = '';
      let range = null;
      let anchorRect = null;
      let inSidePanel = false;
      try {
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
          selText = (sel.toString() || '').trim();
          range = sel.getRangeAt(0).cloneRange();
          const common = range.commonAncestorContainer;
          const el = common && common.nodeType === 1 ? common : common?.parentElement;
          if (el && isInsideRightSidePanel(el)) inSidePanel = true;
          const rr = range.getBoundingClientRect();
          if (rr && (rr.width > 0 || rr.height > 0)) anchorRect = rr;
        }
      } catch (_) {}
      if (!btwBtn && quoteBtn) inSidePanel = true;
      if (!selText) selText = lastSelectionText;
      if (!selText) return;
      if (!anchorRect && anchorBtn?.isConnected) anchorRect = anchorBtn.getBoundingClientRect();
      if (!anchorRect) anchorRect = { left: window.innerWidth * 0.4, top: window.innerHeight * 0.35, bottom: window.innerHeight * 0.38, width: 60, height: 20 };

      transState = {
        term: selText,
        context: extractSelectionContext(range),
        range,
        btwBtn: btwBtn || null,
        quoteBtn: quoteBtn || null,
        inSidePanel,
        result: null,
      };
      const pop = ensureTranslatePopover();
      pop.classList.add('open');
      renderTranslateView('loading', { tokens: splitLocalIdentifier(selText) });

      const popW = pop.offsetWidth || 330;
      const popH = pop.offsetHeight || 160;
      let left = Math.max(12, Math.min(window.innerWidth - popW - 12, anchorRect.left));
      let top = anchorRect.bottom + 10;
      if (top + popH > window.innerHeight - 14) top = Math.max(12, anchorRect.top - popH - 10);
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;

      runTranslate(false);
    }

    // --- Inline Selection Floating Toolbar Detection & Injection ---
    const BTW_BTN_RE = /^(?:通过\s*\/\s*btw\s*提问|Ask(?:\s+|\s*\/\s*)btw|针对所选内容发起侧边提问|Side\s*Question(?:\s*Selection)?|侧边提问|在侧栏提问)(?:\s*(?:Ctrl|Cmd|Alt|Shift|Meta|Option|⌘|⌥|⌃|⇧)[+\w\s]*)?$/i;
    const QUOTE_BTN_RE = /^(?:引用|Quote)(?:\s*(?:Ctrl|Cmd|Alt|Shift|Meta|Option|⌘|⌥|⌃|⇧)[+\w\s]*)?$/i;

    function isSelectionToolbarBtn(btn) {
      if (!btn || btn.nodeType !== 1) return false;
      if (btn.hasAttribute('data-agy-ql-ui') || btn.closest('[data-agy-ql-ui]')) return false;
      if (btn.closest('.bg-sidebar, .settings-modal-container, [data-testid="chat-input-container"], #antigravity\\.agentSidePanelInputBox')) return false;

      const txt = (btn.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt || txt.length > 48 || !BTW_BTN_RE.test(txt) || !isVisibleElement(btn)) return false;

      const parent = btn.parentElement;
      if (!parent) return false;

      const hasQuoteIn = (scope) => {
        if (!scope || scope === document.body) return false;
        const nodes = scope.querySelectorAll('button, [role="button"], [role="menuitem"]');
        if (nodes.length < 2 || nodes.length > 10) return false;
        for (const nb of nodes) {
          if (nb !== btn && QUOTE_BTN_RE.test((nb.textContent || '').replace(/\s+/g, ' ').trim())) return true;
        }
        return false;
      };
      if (hasQuoteIn(parent) || hasQuoteIn(parent.parentElement)) return true;

      const sel = window.getSelection();
      if (!(sel && !sel.isCollapsed && (sel.toString() || '').trim())) return false;
      let cur = btn;
      for (let d = 0; cur && cur !== document.body && d < 8; d++, cur = cur.parentElement) {
        const pos = getComputedStyle(cur).position;
        if (pos === 'fixed' || pos === 'absolute') return true;
      }
      return false;
    }

    function injectButtonsNextTo(btwBtn) {
      let anchor = btwBtn;
      let container = btwBtn.parentElement;
      if (!container) return;
      if (container.children.length === 1 && container.parentElement && container.parentElement !== document.body) {
        const grand = container.parentElement;
        const nearby = grand.querySelectorAll('button, [role="button"], [role="menuitem"]');
        if (nearby.length >= 2 && nearby.length <= 10) {
          anchor = container;
          container = grand;
        }
      }
      if (container.querySelector('.agy-ql-group[data-agy-ql-ui="true"]')) return;

      if (!btwBtn.__agyQlAnchorHooked) {
        btwBtn.__agyQlAnchorHooked = true;
        btwBtn.addEventListener('mousedown', () => scrollLock?.lockSelectionForSidePanel(), true);
      }

      const group = document.createElement('span');
      group.className = 'agy-ql-group';
      group.setAttribute('data-agy-ql-ui', 'true');

      const keepSelection = (e) => { e.preventDefault(); e.stopPropagation(); };

      const mainBtn = document.createElement('button');
      mainBtn.type = 'button';
      mainBtn.className = 'agy-ql-btn';
      mainBtn.setAttribute('data-agy-ql-ui', 'true');
      mainBtn.title = `极速解释（当前：${STYLE_META[currentStyle]?.label || '极简速览'}，点击右侧 ▾ 可切换）`;
      mainBtn.innerHTML = '<svg class="agy-ql-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"/></svg><span>极速解释</span>';
      mainBtn.addEventListener('mousedown', keepSelection);
      mainBtn.addEventListener('pointerdown', keepSelection);
      mainBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        triggerExplainViaBtwButton(btwBtn, currentStyle, false);
      });

      const caretBtn = document.createElement('button');
      caretBtn.type = 'button';
      caretBtn.className = 'agy-ql-caret';
      caretBtn.setAttribute('data-agy-ql-ui', 'true');
      caretBtn.title = '切换解释风格';
      caretBtn.textContent = '▾';
      caretBtn.addEventListener('mousedown', keepSelection);
      caretBtn.addEventListener('pointerdown', keepSelection);
      caretBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (stylePopoverEl?.classList.contains('open') && activeBtwBtn === btwBtn) closeStylePopover();
        else openStylePopover(caretBtn, btwBtn);
      });

      const transBtn = document.createElement('button');
      transBtn.type = 'button';
      transBtn.className = 'agy-ql-trans-btn' + (isTranslatableEnglish(lastSelectionText) ? '' : ' agy-ql-hidden');
      transBtn.setAttribute('data-agy-ql-ui', 'true');
      transBtn.title = '极速翻译（技术意译·读懂代码变量）';
      transBtn.textContent = '译';
      transBtn.addEventListener('mousedown', keepSelection);
      transBtn.addEventListener('pointerdown', keepSelection);
      transBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openTranslateFromSelection(transBtn, btwBtn);
      });

      group.appendChild(mainBtn);
      group.appendChild(caretBtn);
      group.appendChild(transBtn);
      anchor.insertAdjacentElement('afterend', group);
    }

    function isStandaloneQuoteToolbarBtn(btn) {
      if (!btn || btn.nodeType !== 1) return false;
      if (btn.hasAttribute('data-agy-ql-ui') || btn.closest('[data-agy-ql-ui]')) return false;
      if (btn.closest('.bg-sidebar, .settings-modal-container, [data-testid="chat-input-container"], #antigravity\\.agentSidePanelInputBox')) return false;

      const txt = (btn.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt || txt.length > 36 || !QUOTE_BTN_RE.test(txt) || !isVisibleElement(btn)) return false;

      const sel = window.getSelection();
      if (!(sel && !sel.isCollapsed && (sel.toString() || '').trim())) return false;

      let inFloating = false;
      let cur = btn;
      for (let d = 0; cur && cur !== document.body && d < 8; d++, cur = cur.parentElement) {
        const pos = getComputedStyle(cur).position;
        if (pos === 'fixed' || pos === 'absolute') {
          inFloating = true;
          break;
        }
      }
      if (!inFloating) return false;

      const scope = btn.parentElement?.parentElement && btn.parentElement.parentElement !== document.body
        ? btn.parentElement.parentElement
        : btn.parentElement;
      if (scope) {
        if (scope.querySelector('[data-agy-ql-ui="true"]')) return false;
        const nodes = scope.querySelectorAll('button, [role="button"], [role="menuitem"]');
        for (const nb of nodes) {
          if (nb !== btn && BTW_BTN_RE.test((nb.textContent || '').replace(/\s+/g, ' ').trim())) return false;
        }
      }
      return true;
    }

    function injectStandaloneTranslateNextTo(quoteBtn) {
      let anchor = quoteBtn;
      let container = quoteBtn.parentElement;
      if (!container) return;
      if (container.children.length === 1 && container.parentElement && container.parentElement !== document.body) {
        const grand = container.parentElement;
        if (grand.querySelectorAll('button, [role="button"], [role="menuitem"]').length <= 6) {
          anchor = container;
          container = grand;
        }
      }
      if (container.querySelector('[data-agy-ql-ui="true"]')) return;

      const keepSelection = (e) => { e.preventDefault(); e.stopPropagation(); };
      const transBtn = document.createElement('button');
      transBtn.type = 'button';
      transBtn.className = 'agy-ql-trans-btn' + (isTranslatableEnglish(lastSelectionText) ? '' : ' agy-ql-hidden');
      transBtn.setAttribute('data-agy-ql-ui', 'true');
      transBtn.title = '极速翻译（技术意译·读懂代码变量）';
      transBtn.textContent = '译';
      transBtn.addEventListener('mousedown', keepSelection);
      transBtn.addEventListener('pointerdown', keepSelection);
      transBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openTranslateFromSelection(transBtn, null, quoteBtn);
      });
      anchor.insertAdjacentElement('afterend', transBtn);
    }

    function scanSelectionToolbar() {
      const buttons = document.querySelectorAll('button, [role="button"], [role="menuitem"]');
      for (let i = buttons.length - 1; i >= 0; i--) {
        if (isSelectionToolbarBtn(buttons[i])) injectButtonsNextTo(buttons[i]);
      }
      for (let i = buttons.length - 1; i >= 0; i--) {
        if (isStandaloneQuoteToolbarBtn(buttons[i])) injectStandaloneTranslateNextTo(buttons[i]);
      }
      const showTrans = isTranslatableEnglish(lastSelectionText);
      document.querySelectorAll('.agy-ql-trans-btn[data-agy-ql-ui="true"]').forEach((b) => {
        b.classList.toggle('agy-ql-hidden', !showTrans);
      });
    }

    let watchObs = null;
    let watchTimer = null;

    function stopWatch() {
      if (watchObs) { watchObs.disconnect(); watchObs = null; }
      if (watchTimer) { clearTimeout(watchTimer); watchTimer = null; }
    }

    function triggerWatch() {
      let selText = '';
      try {
        const sel = window.getSelection();
        selText = sel && !sel.isCollapsed ? (sel.toString() || '').trim() : '';
      } catch (_) {}
      if (!selText) {
        closeStylePopover();
        stopWatch();
        return;
      }
      lastSelectionText = selText;
      scanSelectionToolbar();
      setTimeout(scanSelectionToolbar, 40);
      setTimeout(scanSelectionToolbar, 140);
      if (!watchObs && document.body) {
        watchObs = new MutationObserver(scanSelectionToolbar);
        watchObs.observe(document.body, { childList: true, subtree: true });
      }
      if (watchTimer) clearTimeout(watchTimer);
      watchTimer = setTimeout(stopWatch, 900);
    }

    document.addEventListener('mouseup', (e) => {
      if (e.target?.closest?.('[data-agy-ql-ui]')) return;
      requestAnimationFrame(triggerWatch);
    }, true);

    document.addEventListener('keyup', (e) => {
      if (e.key === 'Escape') {
        closeStylePopover();
        closeTranslatePopover(true);
        return;
      }
      if (e.shiftKey || e.key === 'Shift') requestAnimationFrame(triggerWatch);
    }, true);

    let selTimer = null;
    document.addEventListener('selectionchange', () => {
      if (selTimer) clearTimeout(selTimer);
      selTimer = setTimeout(triggerWatch, 30);
    });

    document.addEventListener('mousedown', (e) => {
      if (stylePopoverEl?.classList.contains('open') && !e.target?.closest?.('[data-agy-ql-ui]')) {
        closeStylePopover();
      }
      if (transPopEl?.classList.contains('open') && !transPinned && !e.target?.closest?.('[data-agy-ql-ui]')) {
        closeTranslatePopover(false);
      }
    }, true);

    document.addEventListener('contextmenu', () => {
      try {
        const sel = window.getSelection();
        lastSelectionText = sel ? (sel.toString() || '').trim() : '';
      } catch (_) {
        lastSelectionText = '';
      }
      preContextMainEditors = collectMainChatEditors();
    }, true);

    window.addEventListener('agy-quick-lens-explain', (evt) => {
      const detail = (evt && evt.detail) || {};
      const style = detail.style || currentStyle || 'concise';
      if (Object.prototype.hasOwnProperty.call(STYLE_META, style)) {
        currentStyle = style;
        try { localStorage.setItem(STYLE_STORAGE_KEY, style); } catch (_) {}
      }
      startExplainAutoSubmitJob(style, lastSelectionText, !!detail.styleChanged, detail.styleLabel || '');
    });

    syncConfigFromMain();
  }

  function bootstrap() {
    injectStyles();
    const scrollLock = setupScrollAnchorStabilizer();
    setupQuickLens(scrollLock);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();

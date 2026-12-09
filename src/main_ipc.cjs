'use strict';

/**
 * Antigravity Quick Lens — Electron Main Process IPC & Context Menu Hook
 * Registers quick-lens:* IPC channels and injects native context-menu items next to Side Question.
 */

const fs = require('node:fs');
const path = require('node:path');
const providers = require('./providers.cjs');

const EXPLAIN_STYLES = {
  concise: { label: '极简速览', menuLabel: '极简速览（最快·推荐）' },
  analogy: { label: '通俗类比', menuLabel: '通俗类比（直观易懂）' },
  deep: { label: '核心原理', menuLabel: '核心原理（技术深析）' },
};

function registerQuickLensIpc(electronMod) {
  const ipcMain = electronMod && electronMod.ipcMain;
  if (!ipcMain || ipcMain.__agyQuickLensRegistered) return;
  ipcMain.__agyQuickLensRegistered = true;

  const rendererPath = path.join(__dirname, 'renderer.js');

  ipcMain.handle('quick-lens:read-renderer', async () => {
    try {
      if (fs.existsSync(rendererPath)) {
        return fs.readFileSync(rendererPath, 'utf-8');
      }
    } catch (_) {}
    return '';
  });

  ipcMain.handle('quick-lens:get-config', async () => {
    return { ok: true, config: providers.getPublicConfig() };
  });

  ipcMain.handle('quick-lens:save-config', async (_event, patch) => {
    try {
      providers.writeConfig(patch || {});
      return { ok: true, config: providers.getPublicConfig() };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle('quick-lens:translate', async (_event, payload) => {
    return providers.translateTerm(payload || {});
  });

  ipcMain.handle('quick-lens:pronounce', async (_event, payload) => {
    return providers.fetchPronunciation(payload || {});
  });

  ipcMain.handle('quick-lens:test-provider', async (_event, candidateCfg) => {
    return providers.translateTerm(
      {
        text: 'idempotent_retry_guard',
        context: 'Ensure the network call uses an idempotent_retry_guard to prevent duplicate writes.',
        forceRefresh: true,
      },
      candidateCfg || {}
    );
  });

  ipcMain.handle('quick-lens:clear-cache', async () => {
    return providers.clearCache();
  });

  // Wrap window:show-context-menu so users can also trigger Quick Explain from native right-click menu
  if (typeof ipcMain.handle === 'function' && !ipcMain.__agyQuickLensMenuHooked) {
    const origHandle = ipcMain.handle.bind(ipcMain);
    ipcMain.handle = function (channel, listener) {
      if (channel === 'window:show-context-menu' && typeof listener === 'function') {
        const wrapped = async (event, items, ...rest) => {
          if (!Array.isArray(items) || items.length === 0) {
            return listener(event, items, ...rest);
          }
          const sideQIdx = items.findIndex((it) => {
            if (!it || typeof it !== 'object') return false;
            const lbl = typeof it.label === 'string' ? it.label.trim() : '';
            const id = typeof it.id === 'string' ? it.id : '';
            return (
              lbl === 'Side Question Selection' ||
              lbl === 'Side Question' ||
              lbl === 'Ask /btw' ||
              lbl === 'Ask in Side Panel' ||
              lbl === '针对所选内容发起侧边提问' ||
              lbl === '侧边提问' ||
              lbl === '通过 /btw 提问' ||
              /side[-_ ]?question/i.test(id) ||
              /side question/i.test(lbl) ||
              /^ask(?:\s+|\s*\/\s*)btw\b/i.test(lbl)
            );
          });
          if (sideQIdx === -1 || items.some((it) => it && it.id === '__agy_ql_explain__')) {
            return listener(event, items, ...rest);
          }

          const sideQItem = items[sideQIdx];
          const cfg = providers.readConfig();
          const currentStyle = Object.prototype.hasOwnProperty.call(EXPLAIN_STYLES, cfg.explainStyle)
            ? cfg.explainStyle
            : 'concise';
          const styleMeta = EXPLAIN_STYLES[currentStyle];

          const augmented = items.slice();
          augmented.splice(
            sideQIdx + 1,
            0,
            {
              id: '__agy_ql_explain__',
              label: `Quick Explain (${styleMeta.label})`,
              type: 'normal',
              disabled: !!sideQItem.disabled,
            },
            {
              id: '__agy_ql_style_menu__',
              label: 'Explain Style',
              type: 'submenu',
              disabled: !!sideQItem.disabled,
              submenu: Object.keys(EXPLAIN_STYLES).map((key) => ({
                id: `__agy_ql_style__:${key}`,
                label: EXPLAIN_STYLES[key].menuLabel,
                type: 'radio',
                checked: key === currentStyle,
              })),
            }
          );

          const chosenId = await listener(event, augmented, ...rest);
          if (chosenId === '__agy_ql_explain__') {
            try {
              event?.sender?.send('quick-lens:trigger-explain', {
                style: currentStyle,
                styleChanged: false,
                triggeredAt: Date.now(),
              });
            } catch (_) {}
            return sideQItem.id;
          }
          if (typeof chosenId === 'string' && chosenId.startsWith('__agy_ql_style__:')) {
            const nextStyle = chosenId.slice('__agy_ql_style__:'.length);
            const validStyle = Object.prototype.hasOwnProperty.call(EXPLAIN_STYLES, nextStyle) ? nextStyle : 'concise';
            providers.writeConfig({ explainStyle: validStyle });
            try {
              event?.sender?.send('quick-lens:trigger-explain', {
                style: validStyle,
                styleChanged: true,
                styleLabel: EXPLAIN_STYLES[validStyle].label,
                triggeredAt: Date.now(),
              });
            } catch (_) {}
            return sideQItem.id;
          }
          if (chosenId && chosenId === sideQItem.id) {
            try {
              event?.sender?.send('quick-lens:side-panel-opening', { triggeredAt: Date.now() });
            } catch (_) {}
          }
          return chosenId;
        };
        return origHandle(channel, wrapped);
      }
      return origHandle(channel, listener);
    };
    ipcMain.__agyQuickLensMenuHooked = true;
  }
}

module.exports = {
  registerQuickLensIpc,
};

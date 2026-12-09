'use strict';

/**
 * Antigravity Quick Lens — Electron Preload Bridge
 * Exposes window.agyQuickLensBridge to the renderer and injects renderer.js safely.
 */

function initQuickLensPreload(electronMod) {
  if (!electronMod || !electronMod.ipcRenderer) return;
  const { ipcRenderer, contextBridge } = electronMod;

  try {
    if (contextBridge && typeof contextBridge.exposeInMainWorld === 'function') {
      contextBridge.exposeInMainWorld('agyQuickLensBridge', {
        getConfig: () => ipcRenderer.invoke('quick-lens:get-config'),
        saveConfig: (patch) => ipcRenderer.invoke('quick-lens:save-config', patch),
        translate: (payload) => ipcRenderer.invoke('quick-lens:translate', payload),
        pronounce: (payload) => ipcRenderer.invoke('quick-lens:pronounce', payload),
        testProvider: (candidateCfg) => ipcRenderer.invoke('quick-lens:test-provider', candidateCfg),
        clearCache: () => ipcRenderer.invoke('quick-lens:clear-cache'),
      });
    }
  } catch (_) {}

  try {
    ipcRenderer.on('quick-lens:trigger-explain', (_e, payload) => {
      try {
        window.dispatchEvent(new CustomEvent('agy-quick-lens-explain', { detail: payload || {} }));
      } catch (_) {}
    });
    ipcRenderer.on('quick-lens:side-panel-opening', (_e, payload) => {
      try {
        window.dispatchEvent(new CustomEvent('agy-quick-lens-side-opening', { detail: payload || {} }));
      } catch (_) {}
    });
  } catch (_) {}

  try {
    ipcRenderer
      .invoke('quick-lens:read-renderer')
      .then((jsCode) => {
        if (!jsCode) return;
        const mount = () => {
          const old = document.getElementById('agy-quick-lens-renderer');
          if (old) old.remove();
          const el = document.createElement('script');
          el.id = 'agy-quick-lens-renderer';
          el.textContent = jsCode;
          (document.head || document.documentElement).appendChild(el);
        };
        if (document.documentElement) {
          mount();
        } else {
          document.addEventListener('DOMContentLoaded', mount, { once: true });
        }
      })
      .catch(() => {});
  } catch (_) {}
}

module.exports = {
  initQuickLensPreload,
};

'use strict';

/**
 * Antigravity Quick Lens — Pluggable Multi-API Translation Engine
 * Supports OpenAI-Compatible (DeepSeek, OpenAI, SiliconFlow, OpenRouter, Ollama, custom gateways),
 * Google Gemini REST API, Anthropic Messages API, and custom JS provider adapters.
 */

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const https = require('node:https');

const keepAliveHttpsAgent = new https.Agent({ keepAlive: true, maxSockets: 6 });
const keepAliveHttpAgent = new http.Agent({ keepAlive: true, maxSockets: 6 });

const CACHE_MAX_ENTRIES = 1500;

const PROVIDER_PRESETS = {
  deepseek: {
    id: 'deepseek',
    label: 'DeepSeek',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.deepseek.com/chat/completions',
    model: 'deepseek-chat',
    envKey: 'DEEPSEEK_API_KEY',
    requiresApiKey: true,
    jsonMode: true,
  },
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    protocol: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
    model: 'gemini-2.0-flash-lite',
    envKey: 'GEMINI_API_KEY',
    requiresApiKey: true,
    jsonMode: true,
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.openai.com/v1/chat/completions',
    model: 'gpt-4o-mini',
    envKey: 'OPENAI_API_KEY',
    requiresApiKey: true,
    jsonMode: true,
  },
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic Claude',
    protocol: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1/messages',
    model: 'claude-3-5-haiku-latest',
    envKey: 'ANTHROPIC_API_KEY',
    requiresApiKey: true,
    jsonMode: false,
  },
  siliconflow: {
    id: 'siliconflow',
    label: 'SiliconFlow (硅基流动)',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.siliconflow.cn/v1/chat/completions',
    model: 'Qwen/Qwen2.5-7B-Instruct',
    envKey: 'SILICONFLOW_API_KEY',
    requiresApiKey: true,
    jsonMode: true,
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    protocol: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1/chat/completions',
    model: 'google/gemini-2.0-flash-001',
    envKey: 'OPENROUTER_API_KEY',
    requiresApiKey: true,
    jsonMode: true,
  },
  ollama: {
    id: 'ollama',
    label: 'Ollama / Local OpenAI-Compatible',
    protocol: 'openai-compatible',
    baseUrl: 'http://127.0.0.1:11434/v1/chat/completions',
    model: 'qwen2.5:7b',
    envKey: '',
    requiresApiKey: false,
    jsonMode: false,
  },
  custom: {
    id: 'custom',
    label: 'Custom Endpoint / Adapter',
    protocol: 'openai-compatible',
    baseUrl: '',
    model: '',
    envKey: 'QUICK_LENS_API_KEY',
    requiresApiKey: false,
    jsonMode: true,
  },
};

const SYSTEM_PROMPT =
  '你是资深程序员技术词典。将选中的英文技术词/缩写/代码变量/短语精准意译为地道中文，严禁生硬机翻。' +
  '只输出严格JSON：{"term_zh":"精准中文技术译名(简短)",' +
  '"phonetic":"英文单词/术语/缩写的IPA音标(如 /haɪˈdreɪʃən/ 或 /ˌviː piː ˈɛs/)，复合变量可留空",' +
  '"full_name":"若为英文缩写或简写则给出完整英文全称(如 Virtual Private Server)，否则空字符串",' +
  '"kind":"代码变量|英文缩写|技术术语|英文短语",' +
  '"parts":"仅复合变量/下划线/驼峰时给出拆词如 a(义)·b(义)，否则空字符串",' +
  '"context_note":"结合语境的1句白话说明(<=28字)"}';

function getConfigDir() {
  return path.join(process.env.USERPROFILE || process.env.HOME || '', '.gemini', 'config');
}

function getConfigPath() {
  return path.join(getConfigDir(), 'quick_lens.json');
}

function getCachePath() {
  return path.join(getConfigDir(), 'quick_lens_cache.json');
}

function getDefaultConfig() {
  const preset = PROVIDER_PRESETS.deepseek;
  return {
    explainStyle: 'concise',
    translate: {
      enabled: true,
      provider: preset.id,
      protocol: preset.protocol,
      baseUrl: preset.baseUrl,
      model: preset.model,
      apiKey: '',
      timeoutMs: 10000,
      jsonMode: preset.jsonMode,
      headers: {},
      extraBody: {},
      customAdapterPath: '',
    },
  };
}

function readConfig() {
  const defaults = getDefaultConfig();
  try {
    const p = getConfigPath();
    if (fs.existsSync(p)) {
      const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const merged = {
          explainStyle: typeof parsed.explainStyle === 'string' ? parsed.explainStyle : defaults.explainStyle,
          translate: Object.assign({}, defaults.translate, parsed.translate || {}),
        };
        return merged;
      }
    }
  } catch (_) {}
  return defaults;
}

function writeConfig(patch) {
  const current = readConfig();
  const next = {
    explainStyle: typeof patch?.explainStyle === 'string' ? patch.explainStyle : current.explainStyle,
    translate: Object.assign({}, current.translate),
  };

  if (patch && patch.translate && typeof patch.translate === 'object') {
    const t = patch.translate;
    const fields = ['enabled', 'provider', 'protocol', 'baseUrl', 'model', 'timeoutMs', 'jsonMode', 'headers', 'extraBody', 'customAdapterPath'];
    for (const f of fields) {
      if (Object.prototype.hasOwnProperty.call(t, f) && t[f] !== undefined) {
        next.translate[f] = t[f];
      }
    }
    if (typeof t.apiKey === 'string') {
      const trimmed = t.apiKey.trim();
      // Empty string keeps existing key unless clearApiKey is explicitly true
      if (trimmed) {
        next.translate.apiKey = trimmed;
      } else if (t.clearApiKey === true) {
        next.translate.apiKey = '';
      }
    }
  }

  const dir = getConfigDir();
  const p = getConfigPath();
  const tmp = p + '.tmp';
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + '\n', 'utf-8');
  fs.renameSync(tmp, p);
  return next;
}

function maskApiKey(key) {
  const s = String(key || '').trim();
  if (!s) return '';
  if (s.length <= 8) return '****';
  return `${s.slice(0, 4)}****${s.slice(-4)}`;
}

function resolveEffectiveApiKey(translateCfg) {
  const direct = typeof translateCfg?.apiKey === 'string' ? translateCfg.apiKey.trim() : '';
  if (direct) return direct;
  if (process.env.QUICK_LENS_API_KEY) return String(process.env.QUICK_LENS_API_KEY).trim();
  const preset = PROVIDER_PRESETS[translateCfg?.provider] || null;
  if (preset && preset.envKey && process.env[preset.envKey]) {
    return String(process.env[preset.envKey]).trim();
  }
  return '';
}

function getPublicConfig() {
  const cfg = readConfig();
  const effectiveKey = resolveEffectiveApiKey(cfg.translate);
  return {
    explainStyle: cfg.explainStyle,
    configPath: getConfigPath(),
    presets: Object.values(PROVIDER_PRESETS),
    translate: {
      enabled: cfg.translate.enabled !== false,
      provider: cfg.translate.provider || 'deepseek',
      protocol: cfg.translate.protocol || 'openai-compatible',
      baseUrl: cfg.translate.baseUrl || '',
      model: cfg.translate.model || '',
      timeoutMs: Number(cfg.translate.timeoutMs) || 10000,
      jsonMode: cfg.translate.jsonMode !== false,
      customAdapterPath: cfg.translate.customAdapterPath || '',
      hasApiKey: Boolean(effectiveKey),
      maskedApiKey: maskApiKey(effectiveKey),
    },
  };
}

function splitTechIdentifier(raw) {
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

function parseJsonResult(rawText, fallbackTerm, tokens) {
  const content = String(rawText || '').trim();
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  const obj = JSON.parse(jsonMatch ? jsonMatch[0] : content);
  return {
    term_zh: typeof obj.term_zh === 'string' && obj.term_zh.trim() ? obj.term_zh.trim() : fallbackTerm,
    phonetic: typeof obj.phonetic === 'string' ? obj.phonetic.trim() : '',
    full_name: typeof obj.full_name === 'string' ? obj.full_name.trim() : '',
    kind: typeof obj.kind === 'string' && obj.kind.trim() ? obj.kind.trim() : (tokens.length >= 2 ? '代码变量' : '技术术语'),
    parts: typeof obj.parts === 'string' ? obj.parts.trim() : '',
    context_note: typeof obj.context_note === 'string' ? obj.context_note.trim() : '',
  };
}

function buildUserPrompt(rawTerm, tokens, contextText) {
  const lines = [`选中词: ${rawTerm}`];
  if (tokens.length >= 2) lines.push(`拆词提示: ${tokens.join(' / ')}`);
  if (contextText) lines.push(`语境: ${contextText}`);
  return lines.join('\n');
}

function postJson(urlString, headers, bodyObj, timeoutMs = 10000) {
  const urlObj = new URL(urlString);
  const isHttps = urlObj.protocol === 'https:';
  const transport = isHttps ? https : http;
  const payload = JSON.stringify(bodyObj);
  const reqHeaders = Object.assign(
    {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload),
    },
    headers || {}
  );

  return new Promise((resolve) => {
    const req = transport.request(
      {
        hostname: urlObj.hostname,
        port: urlObj.port || (isHttps ? 443 : 80),
        path: `${urlObj.pathname}${urlObj.search}`,
        method: 'POST',
        agent: isHttps ? keepAliveHttpsAgent : keepAliveHttpAgent,
        headers: reqHeaders,
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          if (body.length < 512 * 1024) body += chunk;
        });
        res.on('end', () => {
          resolve({ statusCode: res.statusCode || 0, body });
        });
      }
    );
    req.on('error', (err) => resolve({ statusCode: 0, error: err.message }));
    req.setTimeout(timeoutMs, () => req.destroy(new Error(`Request timeout (${timeoutMs}ms)`)));
    req.end(payload);
  });
}

function extractHttpError(statusCode, body) {
  let detail = `HTTP ${statusCode}`;
  try {
    const errJson = JSON.parse(body);
    if (errJson?.error?.message) detail = errJson.error.message;
    else if (typeof errJson?.message === 'string') detail = errJson.message;
  } catch (_) {}
  return detail;
}

function buildProviderRequest(translateCfg, apiKey, userPrompt) {
  const preset = PROVIDER_PRESETS[translateCfg.provider] || PROVIDER_PRESETS.custom;
  const protocol = translateCfg.protocol || preset.protocol || 'openai-compatible';
  const model = (translateCfg.model || preset.model || '').trim();
  const baseUrlRaw = (translateCfg.baseUrl || preset.baseUrl || '').trim();
  const customHeaders = translateCfg.headers && typeof translateCfg.headers === 'object' ? translateCfg.headers : {};
  const extraBody = translateCfg.extraBody && typeof translateCfg.extraBody === 'object' ? translateCfg.extraBody : {};

  if (protocol === 'gemini') {
    const endpoint = baseUrlRaw.includes('{model}')
      ? baseUrlRaw.replace(/\{model\}/g, encodeURIComponent(model || 'gemini-2.0-flash-lite'))
      : baseUrlRaw;
    const headers = Object.assign({}, customHeaders);
    if (apiKey) headers['x-goog-api-key'] = apiKey;
    const body = Object.assign(
      {
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 200,
          responseMimeType: 'application/json',
        },
      },
      extraBody
    );
    return { protocol, url: endpoint, headers, body };
  }

  if (protocol === 'anthropic') {
    const headers = Object.assign(
      {
        'anthropic-version': '2023-06-01',
      },
      customHeaders
    );
    if (apiKey) headers['x-api-key'] = apiKey;
    const body = Object.assign(
      {
        model: model || 'claude-3-5-haiku-latest',
        max_tokens: 200,
        temperature: 0.1,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userPrompt }],
      },
      extraBody
    );
    return { protocol, url: baseUrlRaw, headers, body };
  }

  // Default: openai-compatible
  const headers = Object.assign({}, customHeaders);
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  const body = Object.assign(
    {
      model: model || 'deepseek-chat',
      temperature: 0.1,
      max_tokens: 180,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
    },
    translateCfg.jsonMode !== false ? { response_format: { type: 'json_object' } } : {},
    extraBody
  );
  return { protocol: 'openai-compatible', url: baseUrlRaw, headers, body };
}

function extractProviderContent(protocol, parsedBody) {
  if (protocol === 'gemini') {
    const parts = parsedBody?.candidates?.[0]?.content?.parts;
    if (Array.isArray(parts)) {
      return parts.map((p) => p?.text || '').join('');
    }
    return '';
  }
  if (protocol === 'anthropic') {
    const blocks = parsedBody?.content;
    if (Array.isArray(blocks)) {
      return blocks.map((b) => (b?.type === 'text' ? b.text : '')).join('');
    }
    return '';
  }
  return parsedBody?.choices?.[0]?.message?.content || '';
}

// --- Local LRU Glossary Cache ---
let memCache = null;

function loadCache() {
  if (memCache) return memCache;
  memCache = new Map();
  try {
    const p = getCachePath();
    if (fs.existsSync(p)) {
      const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const [k, v] of Object.entries(parsed)) {
          if (v && typeof v === 'object' && typeof v.term_zh === 'string') {
            memCache.set(k, v);
          }
        }
      }
    }
  } catch (_) {}
  return memCache;
}

function saveCache() {
  if (!memCache) return;
  try {
    while (memCache.size > CACHE_MAX_ENTRIES) {
      const oldest = memCache.keys().next().value;
      if (oldest === undefined) break;
      memCache.delete(oldest);
    }
    const dir = getConfigDir();
    const p = getCachePath();
    const tmp = p + '.tmp';
    fs.mkdirSync(dir, { recursive: true });
    const obj = {};
    for (const [k, v] of memCache.entries()) obj[k] = v;
    fs.writeFileSync(tmp, JSON.stringify(obj, null, 2) + '\n', 'utf-8');
    fs.renameSync(tmp, p);
  } catch (_) {}
}

function clearCache() {
  memCache = new Map();
  try {
    const p = getCachePath();
    if (fs.existsSync(p)) fs.unlinkSync(p);
  } catch (_) {}
  return { ok: true };
}

async function translateTerm(payload = {}, overrideTranslateCfg = null) {
  const rawTerm = typeof payload.text === 'string' ? payload.text.trim() : '';
  if (!rawTerm) return { ok: false, error: '未检测到选中文本' };
  if (rawTerm.length > 160) return { ok: false, error: '选中内容过长，请使用「极速解释」' };

  const contextText = typeof payload.context === 'string' ? payload.context.trim().slice(0, 260) : '';
  const forceRefresh = !!payload.forceRefresh;
  const tokens = splitTechIdentifier(rawTerm);
  const cacheKey = rawTerm.replace(/\s+/g, ' ').trim().toLowerCase();

  const cache = loadCache();
  if (!forceRefresh && !overrideTranslateCfg && cache.has(cacheKey)) {
    const hit = cache.get(cacheKey);
    if (hit && Object.prototype.hasOwnProperty.call(hit, 'full_name') && Object.prototype.hasOwnProperty.call(hit, 'phonetic')) {
      cache.delete(cacheKey);
      cache.set(cacheKey, hit);
      return { ok: true, cached: true, tokens, data: hit };
    }
  }

  const cfg = readConfig();
  const tCfg = overrideTranslateCfg ? Object.assign({}, cfg.translate, overrideTranslateCfg) : cfg.translate;
  const apiKey = resolveEffectiveApiKey(tCfg);
  const preset = PROVIDER_PRESETS[tCfg.provider] || PROVIDER_PRESETS.custom;
  const protocol = tCfg.protocol || preset.protocol || 'openai-compatible';
  const userPrompt = buildUserPrompt(rawTerm, tokens, contextText);
  const t0 = Date.now();

  // Pluggable Custom JS Adapter Hook
  if (protocol === 'custom-adapter' || (tCfg.customAdapterPath && tCfg.customAdapterPath.trim())) {
    const adapterPath = path.resolve(tCfg.customAdapterPath.trim());
    if (!fs.existsSync(adapterPath)) {
      return { ok: false, error: `未找到自定义适配器文件：${adapterPath}` };
    }
    try {
      delete require.cache[require.resolve(adapterPath)];
      const mod = require(adapterPath);
      const fn = typeof mod === 'function' ? mod : mod?.translate;
      if (typeof fn !== 'function') {
        return { ok: false, error: '自定义适配器必须导出 translate(ctx) 函数' };
      }
      const out = await fn({
        text: rawTerm,
        tokens,
        context: contextText,
        config: Object.assign({}, tCfg, { apiKey }),
        systemPrompt: SYSTEM_PROMPT,
        userPrompt,
      });
      if (!out || typeof out.term_zh !== 'string') {
        return { ok: false, error: '自定义适配器返回格式缺少 term_zh 字段' };
      }
      const normalized = {
        term_zh: out.term_zh.trim(),
        phonetic: typeof out.phonetic === 'string' ? out.phonetic.trim() : '',
        full_name: typeof out.full_name === 'string' ? out.full_name.trim() : '',
        kind: typeof out.kind === 'string' && out.kind.trim() ? out.kind.trim() : (tokens.length >= 2 ? '代码变量' : '技术术语'),
        parts: typeof out.parts === 'string' ? out.parts.trim() : '',
        context_note: typeof out.context_note === 'string' ? out.context_note.trim() : '',
      };
      if (!overrideTranslateCfg) {
        cache.delete(cacheKey);
        cache.set(cacheKey, normalized);
        saveCache();
      }
      return { ok: true, cached: false, latencyMs: Date.now() - t0, tokens, data: normalized };
    } catch (err) {
      return { ok: false, error: `自定义适配器执行失败：${err.message}` };
    }
  }

  if (preset.requiresApiKey && !apiKey) {
    return {
      ok: false,
      code: 'NO_API_KEY',
      error: `尚未配置 ${preset.label} API Key，请点击右上角 ⚙ 设置您的翻译接口。`,
    };
  }

  const reqSpec = buildProviderRequest(tCfg, apiKey, userPrompt);
  if (!reqSpec.url) {
    return { ok: false, code: 'NO_URL', error: '尚未配置 API Endpoint URL，请点击右上角 ⚙ 完成设置。' };
  }

  const timeoutMs = Math.max(2000, Math.min(30000, Number(tCfg.timeoutMs) || 10000));
  const httpRes = await postJson(reqSpec.url, reqSpec.headers, reqSpec.body, timeoutMs);
  if (httpRes.error) {
    return { ok: false, error: `网络连接失败：${httpRes.error}` };
  }
  if (httpRes.statusCode < 200 || httpRes.statusCode >= 300) {
    return { ok: false, error: `API 异常：${extractHttpError(httpRes.statusCode, httpRes.body)}` };
  }

  try {
    const parsed = JSON.parse(httpRes.body);
    const content = extractProviderContent(reqSpec.protocol, parsed);
    const normalized = parseJsonResult(content, rawTerm, tokens);
    if (!overrideTranslateCfg) {
      cache.delete(cacheKey);
      cache.set(cacheKey, normalized);
      saveCache();
    }
    return { ok: true, cached: false, latencyMs: Date.now() - t0, tokens, data: normalized };
  } catch (err) {
    return { ok: false, error: `解析响应失败：${err.message}` };
  }
}

// --- Pronunciation Audio Proxy (US / UK Dictionary Audio + 200-entry LRU Memory Cache) ---
const audioCache = new Map();
const AUDIO_CACHE_MAX = 200;

async function fetchPronunciation(payload = {}) {
  const rawText = typeof payload.text === 'string' ? payload.text.trim() : '';
  if (!rawText) return { ok: false, error: 'Missing text to pronounce' };
  const text = rawText.slice(0, 120);
  const accent = payload.accent === 'uk' ? 'uk' : 'us';
  const typeCode = accent === 'uk' ? 1 : 2;
  const audioKey = `${accent}:${text.toLowerCase()}`;

  if (audioCache.has(audioKey)) {
    const hitUrl = audioCache.get(audioKey);
    audioCache.delete(audioKey);
    audioCache.set(audioKey, hitUrl);
    return { ok: true, cached: true, dataUrl: hitUrl };
  }

  const audioUrl = `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(text)}&type=${typeCode}`;
  const res = await new Promise((resolve) => {
    const req = https.get(
      audioUrl,
      {
        agent: keepAliveHttpsAgent,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      },
      (resp) => {
        if (resp.statusCode < 200 || resp.statusCode >= 300) {
          resp.resume();
          resolve({ ok: false, error: `HTTP ${resp.statusCode}` });
          return;
        }
        const chunks = [];
        let total = 0;
        resp.on('data', (chunk) => {
          total += chunk.length;
          if (total <= 512 * 1024) chunks.push(chunk);
        });
        resp.on('end', () => {
          const buf = Buffer.concat(chunks);
          const ct = String(resp.headers['content-type'] || 'audio/mpeg').split(';')[0].trim();
          if (buf.length < 200 || !ct.startsWith('audio/')) {
            resolve({ ok: false, error: 'Invalid audio payload' });
            return;
          }
          resolve({ ok: true, dataUrl: `data:${ct};base64,${buf.toString('base64')}` });
        });
      }
    );
    req.on('error', (err) => resolve({ ok: false, error: err.message }));
    req.setTimeout(5000, () => req.destroy(new Error('Pronounce timeout')));
  });

  if (!res.ok) return res;
  audioCache.set(audioKey, res.dataUrl);
  while (audioCache.size > AUDIO_CACHE_MAX) {
    const oldest = audioCache.keys().next().value;
    if (oldest === undefined) break;
    audioCache.delete(oldest);
  }
  return { ok: true, cached: false, dataUrl: res.dataUrl };
}

module.exports = {
  PROVIDER_PRESETS,
  SYSTEM_PROMPT,
  readConfig,
  writeConfig,
  getPublicConfig,
  splitTechIdentifier,
  buildProviderRequest,
  extractProviderContent,
  parseJsonResult,
  translateTerm,
  fetchPronunciation,
  clearCache,
};

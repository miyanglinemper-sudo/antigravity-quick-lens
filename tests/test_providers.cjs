'use strict';

const assert = require('node:assert');
const providers = require('../src/providers.cjs');

// 1. Identifier splitting tests
assert.deepStrictEqual(providers.splitTechIdentifier('prev_aux_open_state'), ['prev', 'aux', 'open', 'state']);
assert.deepStrictEqual(providers.splitTechIdentifier('scrollAnchorStabilizer'), ['scroll', 'Anchor', 'Stabilizer']);
assert.deepStrictEqual(providers.splitTechIdentifier('HTTPRequestHandler'), ['HTTP', 'Request', 'Handler']);
assert.deepStrictEqual(providers.splitTechIdentifier('autoscroll-viewport'), ['autoscroll', 'viewport']);
assert.deepStrictEqual(providers.splitTechIdentifier('hydration'), []);

// 2. Multi-protocol request builder tests (OpenAI-Compatible, Gemini, Anthropic)
const deepseekReq = providers.buildProviderRequest(
  { provider: 'deepseek', protocol: 'openai-compatible', baseUrl: 'https://api.deepseek.com/chat/completions', model: 'deepseek-chat', jsonMode: true },
  'test-key',
  '选中词: hydration'
);
assert.strictEqual(deepseekReq.headers.Authorization, 'Bearer test-key');
assert.strictEqual(deepseekReq.body.response_format.type, 'json_object');

const geminiReq = providers.buildProviderRequest(
  { provider: 'gemini', protocol: 'gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent', model: 'gemini-2.0-flash-lite' },
  'test-gemini-key',
  '选中词: hydration'
);
assert.strictEqual(geminiReq.url, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-lite:generateContent');
assert.strictEqual(geminiReq.headers['x-goog-api-key'], 'test-gemini-key');
assert.strictEqual(geminiReq.body.generationConfig.responseMimeType, 'application/json');

const claudeReq = providers.buildProviderRequest(
  { provider: 'anthropic', protocol: 'anthropic', baseUrl: 'https://api.anthropic.com/v1/messages', model: 'claude-3-5-haiku-latest' },
  'test-claude-key',
  '选中词: hydration'
);
assert.strictEqual(claudeReq.headers['x-api-key'], 'test-claude-key');
assert.strictEqual(claudeReq.headers['anthropic-version'], '2023-06-01');

// 3. Response extraction & JSON normalization
const sampleJson = '{"term_zh":"虚拟专用服务器","phonetic":"/ˌviː piː ˈɛs/","full_name":"Virtual Private Server","kind":"英文缩写","parts":"","context_note":"可远程租用的虚拟化主机"}';
assert.strictEqual(providers.extractProviderContent('openai-compatible', { choices: [{ message: { content: sampleJson } }] }), sampleJson);
assert.strictEqual(providers.extractProviderContent('gemini', { candidates: [{ content: { parts: [{ text: sampleJson }] } }] }), sampleJson);
assert.strictEqual(providers.extractProviderContent('anthropic', { content: [{ type: 'text', text: sampleJson }] }), sampleJson);

const parsed = providers.parseJsonResult('```json\n' + sampleJson + '\n```', 'VPS', []);
assert.strictEqual(parsed.term_zh, '虚拟专用服务器');
assert.strictEqual(parsed.phonetic, '/ˌviː piː ˈɛs/');
assert.strictEqual(parsed.full_name, 'Virtual Private Server');
assert.strictEqual(parsed.kind, '英文缩写');

// 4. Zero-space selection button regex tests
const BTW_BTN_RE = /^(?:通过\s*\/\s*btw\s*提问|Ask(?:\s+|\s*\/\s*)btw|针对所选内容发起侧边提问|Side\s*Question(?:\s*Selection)?|侧边提问|在侧栏提问)(?:\s*(?:Ctrl|Cmd|Alt|Shift|Meta|Option|⌘|⌥|⌃|⇧)[+\w\s]*)?$/i;
const QUOTE_BTN_RE = /^(?:引用|Quote)(?:\s*(?:Ctrl|Cmd|Alt|Shift|Meta|Option|⌘|⌥|⌃|⇧)[+\w\s]*)?$/i;

for (const s of ['侧边提问Ctrl+E', '侧边提问 Ctrl+E', 'Side QuestionCtrl+E', 'Side Question Ctrl+E', 'Ask /btwCtrl+E']) {
  assert.ok(BTW_BTN_RE.test(s), `Expected BTW_BTN_RE to match: ${s}`);
}
for (const s of ['引用Ctrl+L', '引用 Ctrl+L', 'QuoteCtrl+L', 'Quote Ctrl+L']) {
  assert.ok(QUOTE_BTN_RE.test(s), `Expected QUOTE_BTN_RE to match: ${s}`);
}

console.log('ALL_QUICK_LENS_UNIT_TESTS_PASSED');

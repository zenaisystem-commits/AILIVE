/** Phase 1 – Studio Settings & Security Gate Test: V2/Ollama/Social/EventDriven settings + allowMindSocialDialogue */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { defaultSettings, validateSettings, saveStudioSettings, loadStudioSettings, menuProfileEnv } from '../../tools/studio/project-settings.mjs';
import { admitHttpRequest } from './http-authority.mjs';

const ROOT = resolve(import.meta.dirname, '../..');

test('project-settings supports Phase 1 opt-in fields and generates clean child env without leaking to offline', () => {
  const dir = mkdtempSync(join(tmpdir(), 'alw-p1-studio-'));
  try {
    const def = defaultSettings();
    assert.equal(def.worldProfile, 'V1');
    assert.equal(def.mindProvider, 'GEMINI');
    assert.equal(def.enableSocialDialogue, false);
    assert.equal(def.eventDrivenTrigger, false);

    const v2Settings = {
      ...def,
      worldProfile: 'V2',
      mindProvider: 'OLLAMA',
      ollamaModel: 'llama3.1:8b',
      enableSocialDialogue: true,
      eventDrivenTrigger: true
    };
    saveStudioSettings(dir, v2Settings);
    assert.deepEqual(loadStudioSettings(dir), v2Settings);

    const liveEnv = menuProfileEnv('live', v2Settings);
    assert.equal(liveEnv.ALW_ALPHA_HOME_V2, '1');
    assert.equal(liveEnv.ALW_MIND_PROVIDER, 'ollama');
    assert.equal(liveEnv.ALW_OLLAMA_MODEL, 'llama3.1:8b');
    assert.equal(liveEnv.ALW_SOCIAL_DIALOGUE, '1');
    assert.equal(liveEnv.ALW_MIND_EVENT_DRIVEN, '1');

    const offlineEnv = menuProfileEnv('offline', v2Settings);
    assert.equal(offlineEnv.ALW_ALPHA_HOME_V2, undefined);
    assert.equal(offlineEnv.ALW_MIND_PROVIDER, undefined);

    for (const bad of [{ worldProfile: 'V3' }, { mindProvider: 'OPENAI' }, { ollamaModel: '' }, { enableSocialDialogue: 'yes' }, { eventDrivenTrigger: 1 }]) {
      assert.throws(() => validateSettings({ ...v2Settings, ...bad }), /INVALID_STUDIO_SETTINGS/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('http-authority gates Mind social endpoints strictly behind allowMindSocialDialogue', () => {
  const token = 'op-token-0123456789012345';
  const mindToken = 'mind-token-0123456789012345';
  const admit = (method, target, allowSocial) => admitHttpRequest({
    method, target, headers: { host: '127.0.0.1:4242', authorization: `Bearer ${mindToken}` },
    port: 4242, token, mindToken, observationOnly: true, allowMindSocialDialogue: allowSocial
  });

  // Off by default: denied
  assert.equal(admit('GET', '/api/cognition/social-ready', false).status, 403);
  assert.equal(admit('GET', '/api/cognition/social-relation?personId=lea&partnerId=tim&expectedVersion=1', false).status, 403);
  assert.equal(admit('GET', '/api/cognition/conversation-history?personId=lea&expectedVersion=1', false).status, 403);
  assert.equal(admit('POST', '/api/cognition/speak', false).status, 403);

  // Opted-in: permitted for Mind role only
  assert.equal(admit('GET', '/api/cognition/social-ready', true).role, 'mind');
  assert.equal(admit('GET', '/api/cognition/social-relation?personId=lea&partnerId=tim&expectedVersion=1', true).role, 'mind');
  assert.equal(admit('GET', '/api/cognition/conversation-history?personId=lea&expectedVersion=1', true).role, 'mind');
  assert.equal(admit('POST', '/api/cognition/speak', true).role, 'mind');
  assert.equal(admit('POST', '/api/cognition/social-ready', true).status, 403); // wrong method still denied
  assert.equal(admit('POST', '/api/advance', true).status, 403); // world mutation still denied
});

test('menu.html and menu.js wire every defaultSettings field by matching element ID', () => {
  const html = readFileSync(join(ROOT, 'tools/studio/menu.html'), 'utf8');
  const js = readFileSync(join(ROOT, 'tools/studio/menu.js'), 'utf8');
  for (const field of Object.keys(defaultSettings())) {
    if (field === 'schema') continue;
    assert.ok(html.includes(`id="${field}"`), `menu.html missing id="${field}"`);
    assert.ok(js.includes(`'${field}'`), `menu.js missing profileField '${field}'`);
  }
  assert.ok(html.includes('id="ollamaCheck"') && js.includes('ollamaCheck'));
});

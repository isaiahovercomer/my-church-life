import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const src = readFileSync(new URL('../public/i18n.js', import.meta.url), 'utf8');
const ctx = {};
vm.runInNewContext(src, ctx);
const { I18N } = ctx;

describe('language detection', () => {
  const cases = [
    [['zh-TW', 'en-US'], 'en-US', 'zh'],
    [['zh-HK'], undefined, 'zh'],
    [['zh-CN'], undefined, 'zh'],
    [['zh'], undefined, 'zh'],
    [['zh-Hant-TW'], undefined, 'zh'],
    [['en-US', 'zh-TW'], 'en-US', 'en'],
    [['ja-JP', 'zh-TW'], 'ja-JP', 'en'],
    [['fr'], undefined, 'en'],
    [[], 'zh-TW', 'zh'],
    [undefined, 'zh-tw', 'zh'],
    [undefined, 'de-DE', 'en'],
    [undefined, undefined, 'en']
  ];
  for (const [languages, language, want] of cases) {
    it(`languages=${JSON.stringify(languages)} language=${language} → ${want}`, () => {
      assert.equal(I18N.detectLang(null, languages, language), want);
    });
  }

  it('remembered manual choice wins over system language', () => {
    assert.equal(I18N.detectLang('en', ['zh-TW'], 'zh-TW'), 'en');
    assert.equal(I18N.detectLang('zh', ['en-US'], 'en-US'), 'zh');
    assert.equal(I18N.detectLang('xx', ['en-US'], 'en-US'), 'en');
  });
});

describe('translations', () => {
  it('translate falls back to Chinese and fills placeholders', () => {
    assert.equal(I18N.translate('zh', '{name}，平安！', { name: '王' }), '王，平安！');
    assert.equal(I18N.translate('en', '{name}，平安！', { name: 'Ann' }), 'Peace to you, Ann!');
    assert.equal(I18N.translate('zh', '代禱|type'), '代禱');
    assert.equal(I18N.translate('en', '代禱|type'), 'Prayer');
    assert.equal(I18N.translate('en', '沒有這個字'), '沒有這個字');
    assert.equal(I18N.month('en', 12), 'Dec');
    assert.equal(I18N.month('zh', 12), '12 月');
  });

  it('every literal t() key in index.html has an English entry', () => {
    const keys = [...html.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\n/g, '\n').replace(/\\'/g, "'"));
    assert.ok(keys.length > 150, 'expected many translated strings, got ' + keys.length);
    const missing = [...new Set(keys)].filter(k => !Object.hasOwn(I18N.EN, k));
    assert.deepEqual(missing, []);
  });

  it('dynamic labels (nav, menu, platforms, RSVP, overview, log types) have English entries', () => {
    const arrays = [
      /\['今日','追求','新增','牧養','配搭'\]/,
      /modules=\[([^\]]+)\]/,
      /\[\['新增接觸'[^\n]+?\]\]\.map/,
      /\['今日待打卡共讀'[^\]]+\]/,
      /\['晨光弟兄，平安'[^\]]+\]/,
      /rsvpLabels=\{[^}]+\}/
    ];
    const keys = arrays.flatMap(re => {
      const m = html.match(re);
      assert.ok(m, 'pattern not found: ' + re);
      return [...m[0].matchAll(/'([^'()]*[一-鿿][^'()]*)'/g)].map(x => x[1]);
    });
    for (const type of ['接觸', '家聚會', '開展', '代禱', '問候信草稿', '邀約草稿']) keys.push(type + '|type');
    for (const stat of ['接觸', '家聚會', '開展']) keys.push(stat + '|stat');
    const missing = keys.filter(k => !Object.hasOwn(I18N.EN, k));
    assert.deepEqual(missing, []);
  });

  it('English strings are English and safe to inject as HTML', () => {
    for (const [k, v] of Object.entries(I18N.EN)) {
      assert.doesNotMatch(v, /[一-鿿]/, k);
      assert.doesNotMatch(v, /[<>&"]/, k);
    }
  });

  it('keeps Taiwan Gospel Book Room wording (no 裡 / 什麼)', () => {
    assert.doesNotMatch(src + html, /裡|什麼/);
  });

  it('page loads i18n.js and offers a 中 / EN toggle', () => {
    assert.match(html, /<script src="\/i18n\.js"><\/script>/);
    assert.match(html, /id="lang"[^>]*onclick="toggleLang\(\)"/);
    assert.match(html, /localStorage\.setItem\(I18N\.STORE/);
  });
});

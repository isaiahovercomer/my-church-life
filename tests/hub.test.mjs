import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { platforms, normalizeItems, summarize } from '../functions/_lib/platforms.js';
import { onRequestPost } from '../functions/api/hub.js';
import { onRequestGet as healthGet } from '../functions/api/health.js';

const FAKE_TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJVMTIzNDU2In0.signature_part';
const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function makeJsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

function makeHubRequest(body, origin = 'https://my-church-life.pages.dev') {
  const headers = { 'Content-Type': 'application/json' };
  if (origin !== null) headers.Origin = origin;
  return new Request('https://my-church-life.pages.dev/api/hub', {
    method: 'POST',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body)
  });
}

function defaultUpstreamPayloads() {
  return {
    outreach: {
      ok: true,
      me: { displayName: '晨光弟兄' },
      teams: [{ id: 't1', title: '校園開展第一隊', start: '2026-12-20' }]
    },
    readTogether: {
      ok: true,
      plans: [
        { id: 'p1', title: '約翰福音共讀', today: { done: false, label: '第 15 章' } },
        { id: 'p2', title: '晨興聖言', today: { done: true, label: '第一週' } }
      ]
    },
    signup: {
      ok: true,
      events: [
        { id: 's1', title: '週末愛筵', date: '2026-12-26', count: 12, mine: true },
        { id: 's2', title: '他人活動', date: '2026-12-27', count: 5, mine: false }
      ]
    },
    linkCard: {
      ok: true,
      cards: [
        { id: 'c1', title: '福音邀請卡', desc: '週五晚上相調', mine: true },
        { id: 'c2', title: '他人圖卡', desc: '不應顯示', mine: false }
      ]
    },
    loveLetter: {
      ok: true,
      acts: [
        { id: 'a1', title: '年終感恩行動', open: true, mine: true, coadmin: false },
        { id: 'a2', title: '小排代禱牆', open: false, mine: false, coadmin: true },
        { id: 'a3', title: '他人行動', open: true, mine: false, coadmin: false }
      ]
    },
    weeklyReport: {
      ok: true,
      projects: [{ id: 'w1', title: '大專服事週報', mineDone: false }]
    },
    calendar: {
      ok: true,
      today: '2026-12-20',
      me: { userId: 'U123456', displayName: '晨光弟兄', name: '晨光', isAdmin: false },
      prefs: { calendarId: '', calendarName: '' },
      events: [
        {
          id: 'ev_yes',
          title: '大專愛筵',
          date: '2026-12-26',
          endDate: '',
          startTime: '19:30',
          endTime: '',
          allDay: false,
          location: '會所三樓',
          mine: false,
          myStatus: 'yes'
        },
        {
          id: 'ev_mine',
          title: '全召會相調',
          date: '2026-12-27',
          endDate: '',
          startTime: '',
          endTime: '',
          allDay: true,
          location: '',
          mine: true,
          myStatus: ''
        },
        {
          id: 'ev_maybe',
          title: '讀經小排',
          date: '2026-12-28',
          endDate: '',
          startTime: '20:00',
          endTime: '21:30',
          allDay: false,
          location: '弟兄之家',
          mine: false,
          myStatus: 'maybe'
        },
        {
          id: 'ev_no',
          title: '戶外踏青',
          date: '2026-12-29',
          endDate: '',
          startTime: '09:00',
          endTime: '',
          allDay: false,
          location: '陽明山',
          mine: false,
          myStatus: 'no'
        },
        {
          id: 'ev_pending',
          title: '跨年禱告聚會',
          date: '2026-12-31',
          endDate: '',
          startTime: '21:00',
          endTime: '',
          allDay: false,
          location: '',
          mine: false,
          myStatus: ''
        },
        {
          id: 'ev_multiday',
          title: '冬季訓練',
          date: '2026-12-18',
          endDate: '2026-12-22',
          startTime: '',
          endTime: '',
          allDay: true,
          location: '中部相調中心',
          mine: false,
          myStatus: 'yes'
        },
        {
          id: 'ev_past',
          title: '已結束聚會',
          date: '2026-12-19',
          endDate: '',
          startTime: '19:30',
          endTime: '',
          allDay: false,
          location: '會所一樓',
          mine: true,
          myStatus: 'yes'
        }
      ],
      created: [],
      responded: [],
      all: null
    }
  };
}

function mockAllUpstreams(overrides = {}) {
  const payloads = defaultUpstreamPayloads();
  const byUrl = new Map(platforms.map(p => [p.url, p.key]));
  globalThis.fetch = async (url, opts) => {
    const key = byUrl.get(String(url));
    assert.ok(key, `unexpected fetch URL: ${url}`);
    assert.equal(opts.method, 'POST');
    if (typeof overrides[key] === 'function') return overrides[key](url, opts);
    if (key in overrides) return overrides[key];
    return makeJsonResponse(payloads[key]);
  };
}

describe('platforms configuration', () => {
  it('defines 7 platforms with line-calendar as the 7th', () => {
    assert.equal(platforms.length, 7);
    const cal = platforms[6];
    assert.deepEqual(cal, {
      key: 'calendar',
      name: 'LINE 活動行事曆',
      url: 'https://line-calendar.pages.dev/api',
      liffId: '2012412693-gxXVcDPK',
      action: 'home',
      field: 'events',
      route: 'e'
    });
  });

  it('normalizes calendar items with upcoming filter, details, RSVP statuses, and deep links', () => {
    const cal = platforms[6];
    const data = defaultUpstreamPayloads().calendar;
    const items = normalizeItems(cal, data);

    assert.equal(items.length, 6);
    assert.equal(items.some(i => i.id === 'ev_past'), false);

    assert.equal(items[0].id, 'ev_yes');
    assert.equal(items[0].title, '大專愛筵');
    assert.equal(items[0].detail, '12/26（六） 19:30 · 會所三樓 · 我的回覆：參加');
    assert.equal(items[0].status, 'yes');
    assert.equal(items[0].url, 'https://liff.line.me/2012412693-gxXVcDPK?e=ev_yes');

    assert.equal(items[1].id, 'ev_mine');
    assert.equal(items[1].detail, '12/27（日） 全天 · 我主辦');
    assert.equal(items[1].status, 'mine');
    assert.equal(items[1].url, 'https://liff.line.me/2012412693-gxXVcDPK?e=ev_mine');

    assert.equal(items[2].id, 'ev_maybe');
    assert.equal(items[2].detail, '12/28（一） 20:00–21:30 · 弟兄之家 · 我的回覆：待定');
    assert.equal(items[2].status, 'maybe');

    assert.equal(items[3].id, 'ev_no');
    assert.equal(items[3].detail, '12/29（二） 09:00 · 陽明山 · 我的回覆：不參加');
    assert.equal(items[3].status, 'no');

    assert.equal(items[4].id, 'ev_pending');
    assert.equal(items[4].detail, '12/31（四） 21:00 · 尚未回覆');
    assert.equal(items[4].status, '');

    assert.equal(items[5].id, 'ev_multiday');
    assert.equal(items[5].detail, '12/18（五）–12/22（二） 全天 · 中部相調中心 · 我的回覆：參加');
    assert.equal(items[5].status, 'yes');
  });

  it('uses Asia/Taipei today fallback when data.today is omitted', () => {
    const cal = platforms[6];
    const items = normalizeItems(cal, {
      events: [
        { id: 'future', title: '未來活動', date: '2099-01-01', allDay: true, location: '', mine: false, myStatus: '' },
        { id: 'old', title: '過去活動', date: '2000-01-01', allDay: true, location: '', mine: false, myStatus: '' }
      ]
    });
    assert.deepEqual(items.map(i => i.id), ['future']);
  });
});

describe('POST /api/hub', () => {
  it('fetches all 7 platforms and returns normalized calendar items and summary', async () => {
    mockAllUpstreams();
    const res = await onRequestPost({ request: makeHubRequest({ idToken: FAKE_TOKEN }) });
    assert.equal(res.status, 200);
    const body = await res.json();

    assert.equal(body.ok, true);
    assert.equal(Object.keys(body.platforms).length, 7);
    for (const p of platforms) {
      assert.equal(body.platforms[p.key].ok, true, `${p.key} should be ok`);
    }

    assert.equal(body.platforms.calendar.count, 6);
    assert.equal(body.platforms.calendar.displayName, '晨光弟兄');
    assert.equal(body.platforms.calendar.items[0].url, 'https://liff.line.me/2012412693-gxXVcDPK?e=ev_yes');
    assert.equal(body.platforms.calendar.items[0].detail, '12/26（六） 19:30 · 會所三樓 · 我的回覆：參加');

    // Existing 6 platforms output intact:
    // outreach(1) + readTogether(2) + signup(1 mine) + linkCard(1 mine) + loveLetter(2 mine/coadmin) + weeklyReport(1) + calendar(6) = 14
    assert.equal(body.summary.totalItems, 14);
    assert.equal(body.summary.readingPending, 1);
    assert.equal(body.summary.reportPending, 1);
    assert.equal(body.summary.activeCount, 1);
    assert.equal(body.summary.upcomingEvents, 6);
    assert.equal(body.summary.rsvpPending, 1);
  });

  it('supports querying calendar individually via platform param', async () => {
    let called = 0;
    mockAllUpstreams({
      calendar: () => {
        called++;
        return makeJsonResponse(defaultUpstreamPayloads().calendar);
      }
    });
    const res = await onRequestPost({ request: makeHubRequest({ idToken: FAKE_TOKEN, platform: 'calendar' }) });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(called, 1);
    assert.deepEqual(Object.keys(body.platforms), ['calendar']);
    assert.equal(body.platforms.calendar.ok, true);
    assert.equal(body.summary.upcomingEvents, 6);
    assert.equal(body.summary.rsvpPending, 1);
  });

  it('degrades gracefully when line-calendar returns ok:false or HTTP error', async () => {
    mockAllUpstreams({
      calendar: makeJsonResponse({ ok: false, error: 'LINE 身分驗證失敗' }, 200)
    });
    const res = await onRequestPost({ request: makeHubRequest({ idToken: FAKE_TOKEN }) });
    assert.equal(res.status, 200);
    const body = await res.json();

    assert.equal(body.ok, true);
    assert.equal(body.platforms.calendar.ok, false);
    assert.deepEqual(body.platforms.calendar.items, []);
    assert.equal(body.platforms.calendar.count, 0);
    assert.equal(body.summary.upcomingEvents, 0);
    assert.equal(body.summary.rsvpPending, 0);

    for (const p of platforms.slice(0, 6)) {
      assert.equal(body.platforms[p.key].ok, true, `${p.key} should still succeed`);
    }
  });

  it('degrades gracefully when line-calendar fetch throws an exception', async () => {
    mockAllUpstreams({
      calendar: () => { throw new Error('network timeout'); }
    });
    const res = await onRequestPost({ request: makeHubRequest({ idToken: FAKE_TOKEN }) });
    assert.equal(res.status, 200);
    const body = await res.json();

    assert.equal(body.ok, true);
    assert.equal(body.platforms.calendar.ok, false);
    assert.deepEqual(body.platforms.calendar.items, []);
    for (const p of platforms.slice(0, 6)) {
      assert.equal(body.platforms[p.key].ok, true, `${p.key} should still succeed`);
    }
  });

  it('rejects disallowed Origin with 403', async () => {
    const res = await onRequestPost({
      request: makeHubRequest({ idToken: FAKE_TOKEN }, 'https://evil.example.com')
    });
    assert.equal(res.status, 403);
  });

  it('rejects invalid idToken with 400', async () => {
    const res1 = await onRequestPost({ request: makeHubRequest({ idToken: 'not-a-jwt' }) });
    assert.equal(res1.status, 400);

    const res2 = await onRequestPost({ request: makeHubRequest({}) });
    assert.equal(res2.status, 400);
  });

  it('rejects unknown platform with 400', async () => {
    const res = await onRequestPost({
      request: makeHubRequest({ idToken: FAKE_TOKEN, platform: 'nonexistent' })
    });
    assert.equal(res.status, 400);
  });

  it('rejects malformed JSON body with 400', async () => {
    const res = await onRequestPost({ request: makeHubRequest('{bad json') });
    assert.equal(res.status, 400);
  });
});

describe('GET /api/health', () => {
  it('returns platforms: 7', async () => {
    const res = healthGet();
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, {
      ok: true,
      liffId: '2012412693-K2VCP44U',
      channelId: '2012412693',
      platforms: 7
    });
  });
});

describe('frontend public/index.html', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');

  it('includes line-calendar LIFF ID and 7-platform UI elements', () => {
    assert.match(html, /2012412693-gxXVcDPK/);
    assert.match(html, /LINE 活動行事曆/);
    assert.match(html, /七個 LINE 平台快速入口/);
    assert.match(html, /今日七站總覽/);
    assert.match(html, /活動行事曆/);
    assert.match(html, /＋ 建立活動/);
    assert.match(html, /管理我的活動/);
    assert.doesNotMatch(html, /六個 LINE 平台|今日六站總覽|讀取六站/);
  });

  it('contains syntactically valid inline JavaScript', () => {
    const match = html.match(/<script>([\s\S]*?)<\/script>/);
    assert.ok(match, 'inline script should exist');
    assert.doesNotThrow(() => new Function(match[1]));
  });
});

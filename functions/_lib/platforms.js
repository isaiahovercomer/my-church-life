export const platforms = [
  { key:'outreach', name:'開展隊記錄彙整代禱平台', url:'https://script.google.com/macros/s/AKfycbwReI86HH_MunOwHiBdGuu6bHsJzoZtPep8bsX5IqNelgG5OC7MV9AozfQZ33ITIWgg/exec', liffId:'2012412693-u3yd2OOT', action:'home', field:'teams', route:'t' },
  { key:'readTogether', name:'聖經書報共同追求', url:'https://line-read-together.pages.dev/api', liffId:'2012412693-N5PzMPFM', action:'myPlans', field:'plans', route:'p' },
  { key:'signup', name:'活動登記圖卡', url:'https://script.google.com/macros/s/AKfycbxJPtVlZ84kzeCKEDv_UnWth4H1t4LPI5BnPuQMWn6Fpah_OhQgVhRScq5P7IHLMq8RTw/exec', liffId:'2012412693-a7phfbWa', action:'listEvents', field:'events', route:'share' },
  { key:'linkCard', name:'網頁圖卡平台', url:'https://script.google.com/macros/s/AKfycbwnemyGlcpGm-TLjulgIgGQ2F7hfSJS8PwP_paprJ5DAt9IPST57h2iwkHkAvAcdAx1/exec', liffId:'2012412693-IKxGZtWK', action:'listCards', field:'cards', route:'share' },
  { key:'loveLetter', name:'流通神聖的愛', url:'https://script.google.com/macros/s/AKfycbyRPDBwkXP07TJgbR-Q9L1h5uOJshcB138artDDfGuztX9DEtcDA4J4_UMqDqdESndH/exec', liffId:'2012412693-IhnpCNtr', action:'home', field:'acts', route:'act' },
  { key:'weeklyReport', name:'全時間工作回報', url:'https://script.google.com/macros/s/AKfycby0_P6aL5zURgr1j8a9aPbcSqda-2t5mvRTO0YQwj2ACHe-QIybW18Uy8bLx78DmQf8iQ/exec', liffId:'2012412693-oJoL0N7l', action:'home', field:'projects', route:'p' },
  { key:'calendar', name:'LINE 活動行事曆', url:'https://line-calendar.pages.dev/api', liffId:'2012412693-gxXVcDPK', action:'home', field:'events', route:'e' }
];
const text = value => typeof value === 'string' || typeof value === 'number' ? String(value) : '';
const WEEKDAYS = '日一二三四五六';
const taipeiToday = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
function formatCalDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return s;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return `${+m[2]}/${+m[3]}（${WEEKDAYS[d.getUTCDay()]}）`;
}
export function normalizeItems(platform, data) {
  if (!Array.isArray(data?.[platform.field])) throw new Error('invalid response');
  const today = platform.key === 'calendar' ? (/^\d{4}-\d{2}-\d{2}$/.test(text(data.today)) ? text(data.today) : taipeiToday()) : '';
  return data[platform.field].filter(r => {
    if (!r || !r.id) return false;
    if (platform.key === 'signup' || platform.key === 'linkCard') return r.mine;
    if (platform.key === 'loveLetter') return r.mine || r.coadmin;
    if (platform.key === 'calendar') {
      const end = text(r.endDate).trim() || text(r.date).trim();
      return !!end && end >= today;
    }
    return true;
  }).map(r => {
    let detail = '', status = '', badge, extra;
    switch (platform.key) {
      case 'outreach': detail = text(r.start); break;
      case 'readTogether': detail = r.today ? `${r.today.done ? '已讀' : '今日'} · ${text(r.today.label)}` : '今日無進度'; status = r.today ? (r.today.done ? 'done' : 'pending') : ''; break;
      case 'signup': detail = `${text(r.date)} · ${text(r.count)} 人登記`; break;
      case 'linkCard': detail = text(r.desc); break;
      case 'loveLetter': detail = r.open ? '開放中' : '已結束'; status = r.open ? 'active' : 'closed'; break;
      case 'weeklyReport': detail = r.mineDone ? '本週已回報' : '本週未回報'; status = r.mineDone ? 'done' : 'pending'; break;
      case 'calendar': {
        const date = text(r.date).trim();
        const endDate = text(r.endDate).trim();
        const startTime = text(r.startTime).trim();
        const endTime = text(r.endTime).trim();
        const location = text(r.location).trim();
        const dateLabel = endDate && date && endDate > date ? `${formatCalDate(date)}–${formatCalDate(endDate)}` : formatCalDate(date);
        const timeLabel = r.allDay ? '全天' : (startTime ? (endTime ? `${startTime}–${endTime}` : startTime) : '');
        const when = dateLabel && timeLabel ? `${dateLabel} ${timeLabel}` : (dateLabel || timeLabel);
        const myStatus = text(r.myStatus).trim();
        let rsvpDetail;
        if (myStatus === 'yes') { status = 'yes'; rsvpDetail = '我的回覆：參加'; }
        else if (myStatus === 'maybe') { status = 'maybe'; rsvpDetail = '我的回覆：待定'; }
        else if (myStatus === 'no') { status = 'no'; rsvpDetail = '我的回覆：不參加'; }
        else if (r.mine) { status = 'mine'; rsvpDetail = '我主辦'; }
        else { status = ''; rsvpDetail = '尚未回覆'; }
        detail = [when, location, rsvpDetail].filter(Boolean).join(' · ');
        extra = { date, endDate, time: timeLabel, location, allDay: !!r.allDay };
        break;
      }
    }
    if (r.coadmin && !r.mine && platform.key === 'loveLetter') badge = '共同管理';
    return { id:text(r.id), title:text(r.title), detail, status, url:`https://liff.line.me/${platform.liffId}?${new URLSearchParams({[platform.route]:text(r.id)})}`, ...(badge ? {badge} : {}), ...(extra || {}) };
  });
}
export function summarize(results) {
  const items = Object.values(results).flatMap(r => r.ok ? r.items : []);
  const calItems = results.calendar?.ok ? results.calendar.items : [];
  return {
    totalItems:items.length,
    readingPending:(results.readTogether?.items || []).filter(i => i.status === 'pending').length,
    reportPending:(results.weeklyReport?.items || []).filter(i => i.status === 'pending').length,
    activeCount:items.filter(i => i.status === 'active').length,
    upcomingEvents:calItems.length,
    rsvpPending:calItems.filter(i => i.status === '').length
  };
}

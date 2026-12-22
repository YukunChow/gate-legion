// 开放数据域：好友和群友的头像、昵称、分数只能在这里读到，主程序拿不到。这里自己画榜单、自己处理滚动
const cv = wx.getSharedCanvas(), k = cv.getContext('2d');
const C = { or: '#ff7a1a', or2: '#ffb02e', tx: '#eaf1fb', mu: '#8fa3c0', p: '#182336', me: '#5a3212' }, ROW = 56;
let v = null, rows = [], note = '', off = 0, vel = 0, drag = null, me = null, seq = 0, dirty = false, tip = '';
const pics = {}, fmt = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ',');
function pic(u) { if (!u) return null; let i = pics[u]; if (!i) { i = pics[u] = wx.createImage(); i.onload = () => { i.ok = true; dirty = true; }; i.src = u; } return i.ok ? i : null; }
const cut = (x, y, w, h, c) => { k.beginPath(); k.moveTo(x + c, y); k.lineTo(x + w, y); k.lineTo(x + w, y + h - c); k.lineTo(x + w - c, y + h); k.lineTo(x, y + h); k.lineTo(x, y + c); k.closePath(); };
const text = (s, x, y, px, c, a, b) => { k.font = `${b === false ? '' : 'bold '}${px}px sans-serif`; k.textAlign = a || 'left'; k.textBaseline = 'alphabetic'; k.fillStyle = c; k.fillText(s, x, y + px * 0.37); };
const clip = (s, px, w) => { k.font = `bold ${px}px sans-serif`; if (k.measureText(s).width <= w) return s; const a = Array.from(s); while (a.length && k.measureText(a.join('') + '…').width > w) a.pop(); return a.join('') + '…'; };
const maxOff = () => Math.max(0, rows.length * ROW - (v.h - (tip ? 34 : 0)));
function draw() {
  if (!v) return; const w = v.w, h = v.h, lh = h - (tip ? 34 : 0); k.setTransform(v.s, 0, 0, v.s, 0, 0); k.clearRect(0, 0, w, h);
  if (note) { note.split('\n').forEach((l, i, a) => text(l, w / 2, h / 2 + (i - (a.length - 1) / 2) * 24, i ? 13 : 16, i ? C.mu : C.tx, 'center', !i)); return; }
  k.save(); k.beginPath(); k.rect(0, 0, w, lh); k.clip();
  rows.forEach((r, i) => {
    const y = i * ROW - off; if (y > lh || y < -ROW) return; const mine = r.me; cut(0, y, w, ROW - 6, 10); k.fillStyle = mine ? C.me : C.p; k.fill(); const m = y + (ROW - 6) / 2, top = i < 3; if (mine) { k.fillStyle = C.or; k.fillRect(0, y + 10, 3, ROW - 16); }
    text(String(i + 1), 26, m, top ? 22 : 17, top ? ['#ffd23a', '#d5e0ee', '#e0955a'][i] : C.mu, 'center'); const p = pic(r.pic); k.save(); cut(48, m - 18, 36, 36, 8); k.clip(); if (p) k.drawImage(p, 48, m - 18, 36, 36); else { k.fillStyle = '#2c3a53'; k.fillRect(48, m - 18, 36, 36); } k.restore();
    const s = fmt(r.score); text(s, w - 14, m, 19, mine ? '#fff' : C.or2, 'right'); const sw = k.measureText(s).width; text(clip(r.name + (mine ? '（我）' : ''), 15, w - 110 - sw), 96, m, 15, C.tx);
  });
  k.restore(); if (maxOff() > 0) { const bh = Math.max(24, lh * lh / (rows.length * ROW)); k.fillStyle = 'rgba(255,255,255,.25)'; k.fillRect(w - 2, (lh - bh) * off / maxOff(), 2, bh); } if (tip) text(tip, w / 2, h - 15, 13, C.or2, 'center');
}
/** 自己的头像昵称，用来在榜里认出自己 */
const self = cb => me ? cb() : wx.getUserInfo({ openIdList: ['selfOpenId'], lang: 'zh_CN', success: r => { me = r.data[0]; cb(); }, fail: () => cb() });
function load() {
  const id = ++seq, V = v; rows = []; off = vel = 0; tip = ''; note = '正在读取榜单'; dirty = true;
  if (V.tab === 'group' && !V.ticket) { note = '还看不到本群排名\n把战书发到群里，再从群里的卡片点进来'; return; }
  const ok = res => { if (id !== seq) return; self(() => {
    if (id !== seq) return; rows = (res.data || []).map(u => { let d = null; try { d = JSON.parse((u.KVDataList.find(x => x.key === 'endless') || {}).value); } catch (e) { /* 没上传过本周成绩 */ } const isMe = !!me && (u.openid || u.openId) === (me.openId || me.openid || ' ') || !!me && u.avatarUrl === me.avatarUrl && (u.nickname || u.nickName) === me.nickName; return d && d.no === V.no ? { name: u.nickname || u.nickName || '微信好友', pic: u.avatarUrl, score: d.wxgame.score, me: isMe } : null; }).filter(Boolean);
    const m = rows.find(r => r.me); if (m && V.best > m.score) m.score = V.best; else if (!m && V.best > 0 && me) rows.push({ name: me.nickName, pic: me.avatarUrl, score: V.best, me: true }); // 刚打出的分数上传有延迟，先用本机的
    rows.sort((a, b) => b.score - a.score); const i = rows.findIndex(r => r.me); note = rows.length ? '' : V.tab === 'group' ? '本群这周还没有人上榜\n打一局无尽，做第一个' : '这周还没有人上榜\n打一局无尽，做第一个';
    if (i > 0) tip = `再多 ${fmt(rows[i - 1].score - rows[i].score + 1)} 分就能超过 ${clip(rows[i - 1].name, 13, 110)}`; else if (i === 0 && rows.length > 1) tip = `你领先 ${clip(rows[1].name, 13, 110)} ${fmt(rows[0].score - rows[1].score)} 分`; if (i > 3) off = Math.min(maxOff(), (i - 2) * ROW); dirty = true; }); };
  const fail = e => { if (id !== seq) return; note = /auth|deny|denied|scope|permission/i.test(e.errMsg || '') ? '没有开启“朋友信息”权限\n点右上角 ··· → 设置，打开后就能看到好友榜' : '榜单没读出来\n检查网络后重新进入本页'; dirty = true; };
  if (V.tab === 'group') wx.getGroupCloudStorage({ shareTicket: V.ticket, keyList: ['endless'], success: ok, fail }); else wx.getFriendCloudStorage({ keyList: ['endless'], success: ok, fail });
}
wx.onMessage(m => { if (m.cmd === 'show') { v = m; load(); } else if (m.cmd === 'hide') { v = null; seq++; drag = null; } });
wx.onTouchStart(e => { const t = e.changedTouches[0]; if (!v || !t || drag) return; const x = t.clientX, y = t.clientY; if (x < v.x || x > v.x + v.w || y < v.y || y > v.y + v.h) return; drag = { id: t.identifier, y, t: Date.now() }; vel = 0; });
wx.onTouchMove(e => { if (!v || !drag) return; for (const t of e.changedTouches) if (t.identifier === drag.id) { const d = drag.y - t.clientY, n = Date.now(); off = Math.max(0, Math.min(maxOff(), off + d)); vel = d / Math.max(8, n - drag.t) * 16; drag.y = t.clientY; drag.t = n; dirty = true; } });
const up = e => { if (drag) for (const t of e.changedTouches) if (t.identifier === drag.id) drag = null; }; wx.onTouchEnd(up); wx.onTouchCancel(up);
(function loop() { requestAnimationFrame(loop); if (!v) return; if (!drag && Math.abs(vel) > 0.2) { off = Math.max(0, Math.min(maxOff(), off + vel)); vel *= 0.95; dirty = true; } if (dirty) { dirty = false; draw(); } })();

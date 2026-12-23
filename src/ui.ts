// ============ 界面：标题 / 关卡 / 军械库 / 战功 / 战斗 HUD / 结算 ============
import { I } from './icons'; import { audio } from './audio'; import { haptic, vib } from './haptics'; import { save, persist, wipe, rollDay, STA_MAX } from './store'; import { ads } from './services'; import { fmt, pts, short, skillNext, upSkill, clock, zoneOf, code, reward, cleared, starSum, MERITS, DAILY, stamina, spend, refill, staNote, staInfo, reviveMax, canUpgrade, canClaim, isClaimed, sorted, type Merit, TIPS, upgrade, buy, claim, settle, intro, markMet, snap, gapNow, gapPast, whereOf, nextUp, perksOf, type Gap, type Result } from './progress'; import { Game, type Hud } from './game';
import { WEAPONS, WEAPON_IDS, WEAPON_PRICE, SKILLS, SKILL_IDS, SKILL_MAX, SKILL_PERK, SKILL_UP, skillCost, TALENTS, talentCost, ZONES, STAGES, BOSSES, VERSION, bossOf, threatOf, newFoes, FOES, PERKS, PERK_MAX, perkDesc, type PerkId, type SkillId, type WeaponId } from './data'; import { reviveMen, type Sim, type BossState } from './sim';
const $ = <T extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T, B = import.meta.env.BASE_URL + 'assets/ui/';
const stars = (n: number) => `<span class="stars">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}">${I.star}</i>`).join('')}</span>`;
const btn = (cls: string, act: string, html: string, dis = false) => `<button class="btn ${cls}" data-act="${act}" ${dis ? 'disabled' : ''}><span>${html}</span></button>`;
/** 背后是战场的界面：不换音乐 */
const OVER = ['pause', 'pick', 'win', 'lose', 'endlessover', 'revive'];

export class UI implements Hud {
  g!: Game; private scr = ''; private zone = 1; private sel = 1; private tab: 'talent' | 'weapon' | 'skill' = 'talent'; private last: Record<string, string> = {}; private toastT = 0; private lastCombo = 0; private skillReady = false; private menShown = 0; private from = 'title';
  constructor(private root: HTMLElement) {
    root.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-act]'); if (!b || (b as HTMLButtonElement).disabled) return; const [a, v] = b.dataset.act!.split(':'); audio.unlock(); haptic('tap'); audio.play(a === 'go' || a === 'endless' ? 'confirm' : 'click', 0.8); this.act(a, v); });
    // 技能键用 pointerdown：另一只手指正在拖动时，手机不会派发 click
    root.addEventListener('pointerdown', e => { if ((e.target as HTMLElement).closest('#sk')) { audio.unlock(); this.g.skill(); } });
    root.addEventListener('input', e => { const i = e.target as HTMLInputElement; if (i.dataset.vol) { save.set[i.dataset.vol as 'sfx'] = Number(i.value) / 100; i.style.setProperty('--v', i.value + '%'); audio.vol(save.set.sfx, save.set.music); persist(); } });
    this.sel = Math.min(STAGES, save.stage); this.zone = zoneOf(this.sel); this.pop.id = 'pop'; this.pop.hidden = true; root.append(this.pop);
    setInterval(() => { const e = $('#screen .sta'); if (!e) return; const h = this.sta(); if (h !== this.staH) e.outerHTML = this.staH = h; }, 1000);
  }
  // ---------------------------------------------------------------- 路由
  private set(k: string, sel: string, v: string, html = false) { if (this.last[k] === v) return; this.last[k] = v; const e = $(sel); if (e) { if (html) e.innerHTML = v; else e.textContent = v; } }
  show(name: string) {
    rollDay(); this.scr = name; this.last = {}; this.root.dataset.scr = name; const f = (this as unknown as Record<string, () => string>)['v_' + name]; $('#screen').innerHTML = f ? f.call(this) : ''; $('#screen').className = 'scr ' + name; $('#hud').hidden = name !== '' ; if (name && !OVER.includes(name) && !(name === 'settings' && this.from === 'pause')) void audio.music('title');
  }
  private act(a: string, v = '') {
    const g = this.g;
    switch (a) {
      case 'title': case 'map': case 'armory': case 'merit': if (g.mode === 'over') g.mode = 'menu'; this.show(a); break;
      case 'settings': this.from = this.scr === 'pause' ? 'pause' : 'title'; this.show('settings'); break; case 'setback': this.show(this.from); break;
      case 'zone': this.zone = +v; this.sel = Math.max((this.zone - 1) * 5 + 1, Math.min(this.zone * 5, save.stage)); this.show('map'); break; case 'stage': this.sel = +v; this.show('map'); break; case 'tab': this.tab = v as 'talent'; this.show('armory'); break;
      case 'go': void this.run(v ? +v : this.sel); break; case 'endless': void this.run('endless'); break;
      case 'resume': this.show(''); g.pause(false); break; case 'retry': void this.run(g.level?.endless ? 'endless' : g.level?.stage ?? 1); break; case 'quit': audio.duck(false); if (g.level?.endless && g.sim.kills) { g.mode = 'over'; this.finish(false); } else { this.close(); g.mode = 'menu'; this.show('title'); } break;
      case 'take': if (performance.now() - this.pickAt > 350 && g.take(v as PerkId)) { audio.play('weapon'); haptic('good'); this.show(''); } break;
      case 'revive': void ads.play('revive').then(ok => { if (!ok) return; this.revived++; g.revive(); this.enter(); }); break; case 'settle': this.finish(false); break;
      case 'sta': void this.staAsk().then(ok => { if (ok) this.show(this.scr); }); break; case 'popok': case 'popno': { const f = this.popDone; this.popDone = null; this.pop.hidden = true; f?.(a === 'popok'); break; }
      case 'pause': if (g.mode === 'play') { g.pause(true); this.show('pause'); } break;
      case 'up': if (upgrade(v)) this.upped(); break; case 'buy': if (buy(v as WeaponId)) { audio.play('weapon'); haptic('good'); this.show('armory'); } break;
      case 'equip': save.weapon = v as WeaponId; persist(); audio.play('weapon', 0.7); this.show('armory'); break; case 'pick': save.skill = v as SkillId; persist(); this.show('armory'); break;
      case 'sup': if (upSkill(v as SkillId)) this.upped(); break;
      case 'claim': if (claim(v)) { audio.play('reward'); haptic('good'); this.show('merit'); } break;
      case 'vib': save.set.vib = vib.on = !save.set.vib; persist(); haptic('good'); this.show('settings'); break; case 'q': save.set.q = +v; persist(); g.setQuality(+v); this.show('settings'); break;
      case 'wipe': if (v === '1') { wipe(); this.sel = this.zone = 1; this.show('title'); } else $('#wipe').innerHTML = btn('red sm', 'wipe:1', '确认清除全部进度'); break;
    }
  }
  /** 开一局：没体力先问要不要回满，真正开打了才扣 */
  private async run(s: number | 'endless') {
    if (this.busy) return; this.busy = true;
    try {
      if (stamina() < 1 && !await this.staAsk()) return; this.close(); audio.duck(false); if (s !== 'endless') { this.sel = s; this.zone = zoneOf(s); } this.revived = 0; this.beat = false;
      for (;;) try { await this.g.start(s); break; } catch (e) { console.warn(e); if (!await this.ask({ title: '战区没下载下来', text: '检查一下网络，再试一次。\n体力还没有扣。', ok: '重试', no: '返回基地' })) { this.show('title'); return; } }
      this.live = true; spend(); this.enter();
    } finally { this.busy = false; }
  }
  private busy = false; /** 这一局还没结算 */ private live = false; /** 这一局已经超过最高分 */ private beat = false;
  /** 中途不打了：已经打下的战果照样结算 */
  private close() { if (!this.live) return; this.live = false; const s = this.g.sim, lv = this.g.level!; if (s.kills) settle(s, lv, !lv.endless && s.boss?.mode === 'dead'); }
  /** 切到后台：暂停，并把战果先存一份，被系统杀掉也不会白打 */
  hide() { const g = this.g; if (g.mode === 'play') { g.pause(true); this.show('pause'); } if (this.live) snap(g.sim, g.level!); else persist(); }
  // ---------------------------------------------------------------- 弹窗和体力
  private pop = document.createElement('div'); private popDone: ((v: boolean) => void) | null = null; private staH = '';
  ask(d: { title: string; text: string; ok: string; no?: string; ic?: string }) { this.popDone?.(false); this.pop.innerHTML = `<div class="veil"></div><div class="panel"><h2>${d.title}</h2><p class="txt">${d.text.replace(/\n/g, '<br>')}</p>${btn('go slim', 'popok', `${d.ic ?? ''}<strong>${d.ok}</strong>`)}${d.no ? btn('alt slim', 'popno', `<strong>${d.no}</strong>`) : ''}</div>`; this.pop.hidden = false; return new Promise<boolean>(r => { this.popDone = r; }); }
  /** 体力弹窗。回满了返回 true */
  private async staAsk() { const d = staInfo(); if (!d.ok) { await this.ask({ ...d, ok: '知道了' }); return false; } if (!await this.ask({ ...d, no: '再等等', ic: ads.on ? I.play : '' })) return false; if (stamina() < 1) { if (!await ads.play('stamina')) return false; refill(); } audio.play('reward'); haptic('good'); return true; }
  /** 体力条，放在开始按钮上面 */
  private sta() { const n = stamina(); return `<button class="sta${n ? '' : ' out'}" data-act="sta">${I.bolt}<b>体力</b><span class="pips">${Array.from({ length: STA_MAX }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span><small>${staNote()}</small></button>`; }
  enter() { this.show(''); this.hudInit(); }
  loading(on: boolean) { if (on) $('#wait small').textContent = TIPS[Math.floor(Math.random() * TIPS.length)]; this.root.classList.toggle('loading', on); }

  // ---------------------------------------------------------------- 菜单
  private top(title = '', en = '', back = 'title') { return `<header class="top">${title ? `<button class="ib" data-act="${back}">${I.back}</button><h2>${title}<small>${en}</small></h2>` : '<i></i>'}<div class="coin">${I.coin}<b>${fmt(save.coins)}</b></div>${title ? '' : `<button class="ib" data-act="settings">${I.gear}</button>`}</header>`; }
  v_title() {
    const s = Math.min(STAGES, save.stage), z = ZONES[zoneOf(s) - 1], can = canUpgrade(), got = canClaim();
    return `<div class="cover"><img src="${B}cover.webp" alt=""></div><div class="shade"></div>${this.top()}<img class="logo" src="${B}logo.webp" alt="Gate Legion"><p class="tag"><i></i>穿过闸门 · 集结军团 · 碾碎虫潮<i></i></p>
    <div class="dock">${this.staH = this.sta()}${btn('go', 'go:' + s, `<em>${code(s)}</em><strong>出 击</strong><small>${z.name}</small>`)}
      ${btn('go inf', 'endless', `<em>${I.inf}</em><strong>无 尽</strong><small>${cleared() < 1 ? '通关 1-1 开启' : save.best ? `最高<b>${pts(save.best.score)}</b>` : '看你能撑多久'}</small>`, cleared() < 1)}
      <div class="row">${btn('alt' + (can ? ' dot' : ''), 'armory', `${I.atk}<strong>军械库</strong><small>${can ? '可强化' : '武器 · 天赋'}</small>`)}${btn('alt', 'map', `${I.map}<strong>战区</strong><small>${starSum()} / 45 星</small>`)}${btn('alt' + (got ? ' dot' : ''), 'merit', `${I.trophy}<strong>战功</strong><small>${save.claimed.length} / ${MERITS.length}</small>`)}</div></div>`;
  }
  v_map() {
    const z = ZONES[this.zone - 1], first = (this.zone - 1) * 5 + 1, s = this.sel, locked = s > save.stage, b = BOSSES[bossOf(s)];
    return `${this.top('战区', 'SECTORS')}<nav class="tabs">${ZONES.map(q => `<button data-act="zone:${q.id}" class="${q.id === this.zone ? 'on' : ''}"><b>${q.name}</b><small>${q.sub}</small></button>`).join('')}</nav>
    <div class="vista"><img src="${B}zone${this.zone}.webp" alt=""><div><h3>${z.name}</h3><p>${z.desc}</p></div></div>
    <div class="path">${[0, 1, 2, 3, 4].map(i => { const n = first + i, lk = n > save.stage; return `<button data-act="stage:${n}" class="node ${n === s ? 'on' : ''} ${lk ? 'lk' : ''} ${save.stars[n] ? 'ok' : ''}"><b>${lk ? I.lock : code(n)}</b>${stars(save.stars[n] ?? 0)}</button>`; }).join('')}</div>
    <div class="card brief"><img src="${B}bs_${b.id}.webp" alt=""><div><small>目标首领</small><h3>${b.name}</h3><p>${b.title}</p><dl><dt>主要敌情</dt><dd class="thr">${threatOf(s)}</dd><dt>通关奖励</dt><dd>${I.coin}${fmt(reward(s))}</dd><dt>出战武器</dt><dd style="color:${WEAPONS[save.weapon].css}">${WEAPONS[save.weapon].name}</dd><dt>战术技能</dt><dd style="color:${SKILLS[save.skill].css}">${SKILLS[save.skill].name}</dd></dl></div>${newFoes(s).length ? `<div class="nf">${newFoes(s).map(k => `<div><img src="${B}foe_${FOES[k].id}.webp" alt=""><p><small>新敌人</small><b>${FOES[k].name}</b></p></div>`).join('')}</div>` : ''}</div>
    <div class="foot">${this.staH = this.sta()}${btn('alt slim', 'armory', `${I.atk}<strong>整备</strong>`)}${btn('go slim', 'go:' + s, locked ? '<strong>未解锁</strong>' : `<em>${code(s)}</em><strong>出 击</strong>`, locked)}</div>`;
  }
  v_armory() {
    const T = [['talent', '强化', 'UPGRADE'], ['weapon', '武器', 'WEAPONS'], ['skill', '技能', 'TACTICS']]; let body = '';
    if (this.tab === 'talent') body = TALENTS.map(t => { const l = save.tal[t.id], mx = l >= t.max, c = talentCost(t, l); return `<div class="card tal"><i class="ic">${I[t.icon]}</i><div><h4>${t.name}<em>Lv.${l}</em></h4><p>${t.desc(l)}${mx ? '' : `<u>${t.desc(l + 1).match(/\d+%?/)![0]}</u>`}</p><div class="pips">${Array.from({ length: t.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div>${mx ? '<b class="max">已满级</b>' : btn('buy', 'up:' + t.id, `${I.coin}${fmt(c)}`, save.coins < c)}</div>`; }).join('');
    if (this.tab === 'weapon') body = WEAPON_IDS.map(id => { const w = WEAPONS[id], own = save.owned.includes(id), on = save.weapon === id, bar = (n: string, v: number) => `<li><span>${n}</span><i style="--v:${Math.min(100, v)}%"></i></li>`; return `<div class="card wpn ${on ? 'on' : ''}" style="--c:${w.css}"><img src="${B}ic_${id}.webp" alt=""><div class="inf"><h4>${w.name}<em>${w.tag}</em></h4><p>${w.desc}</p><ul>${bar('伤害', w.dmg * (w.id === 'scatter' ? 3 : 1) * 14)}${bar('射速', w.rate * 18)}${bar('清场', [38, 72, 80, 96, 88][WEAPON_IDS.indexOf(id)])}</ul></div>${on ? `<b class="max">${I.check}出战中</b>` : own ? btn('alt eq', 'equip:' + id, '装备') : btn('buy', 'buy:' + id, `${I.coin}${fmt(WEAPON_PRICE[id])}`, save.coins < WEAPON_PRICE[id])}<dl class="wup">${w.up.map(([n, d], i) => `<dt>Lv.${i ? 5 : 3}</dt><dd><b>${n}</b>${d}</dd>`).join('')}</dl></div>`; }).join('') + '<p class="note">这里选择开局武器。战场上每捡一个武器补给都会升一级，换枪也不掉级。</p>';
    if (this.tab === 'skill') body = SKILL_IDS.map(id => { const s = SKILLS[id], on = save.skill === id; const l = save.skl[id], mx = l >= SKILL_MAX, c = skillCost(l), pk = l >= SKILL_PERK, [now, nx] = skillNext(id); return `<div class="card skl ${on ? 'on' : ''}" style="--c:${s.css}"><i class="ic big">${I[id]}</i><div><h4>${s.name}<em>Lv.${l + 1}</em></h4><p>${s.desc}</p></div>${on ? `<b class="max">${I.check}已携带</b>` : btn('alt eq', 'pick:' + id, '携带')}<div class="sup"><div><p>${now}${mx ? '' : `<u>${nx}</u>`}</p><div class="pips">${Array.from({ length: SKILL_MAX }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div><p class="perk ${pk ? 'on' : ''}">${pk ? I.check : I.lock}${pk ? '' : `Lv.${SKILL_PERK + 1} 解锁：`}${SKILL_UP[id].perk}</p></div>${mx ? '<b class="max">已满级</b>' : btn('buy', 'sup:' + id, `${I.coin}${fmt(c)}`, save.coins < c)}</div></div>`; }).join('') + '<p class="note">击杀敌人积攒能量，满后点击右下角按钮释放。</p>';
    return `${this.top('军械库', 'ARMORY')}<nav class="tabs">${T.map(([k, n, e]) => `<button data-act="tab:${k}" class="${k === this.tab ? 'on' : ''}"><b>${n}</b><small>${e}</small></button>`).join('')}</nav><div class="list">${body}</div>`;
  }
  v_merit() { return `${this.top('战功', 'MERITS')}<div class="list"><h3 class="sec">每日任务<small>每天 0 点刷新</small></h3>${sorted(DAILY).map(m => this.merit(m)).join('')}<h3 class="sec">战功</h3>${sorted(MERITS).map(m => this.merit(m)).join('')}</div>`; }
  private merit(m: Merit) { const c = Math.min(m.goal, m.cur()), done = isClaimed(m); return `<div class="card mer ${done ? 'done' : ''}"><div><h4>${m.name}</h4><div class="bar"><i style="width:${c / m.goal * 100}%"></i></div><small>${fmt(c)} / ${fmt(m.goal)}</small></div>${done ? `<b class="max">${I.check}已领取</b>` : btn('buy', 'claim:' + m.id, `${I.coin}${fmt(m.coin)}`, c < m.goal)}</div>`; }
  /** 买完强化：军械库整页刷新，结算页只换那一行 */
  private upped() { audio.play('reward'); haptic('good'); const e = $('#screen .up1'); if (this.scr === 'armory' || !e) this.show(this.scr); else e.outerHTML = this.upRow(); }
  /** 结算页的快速强化 */
  private upRow() { const u = nextUp(); if (!u) return '<div class="up1"></div>'; return `<div class="up1${u.lack ? ' no' : ''}"><i class="ic">${I[u.icon]}</i><p><b>${u.name}<em>Lv.${u.lv}</em></b><small>${u.from} <u>${u.to}</u></small></p>${u.lack ? `<span>还差${I.coin}${fmt(u.lack)}</span>` : btn('buy', `${u.kind}:${u.id}`, `${I.coin}${fmt(u.cost)}`)}</div>`; }
  private gap(d: Gap) { return `<p class="gap${d.hot ? ' hot' : ''}">${d.text}</p>`; }
  /** 本局选过的战术模块 */
  private perkRow() { const a = perksOf(this.g.sim); return a.length ? `<div class="pks">${a.map(p => `<i style="--c:${p.css}">${I[p.icon]}<b>${p.l}</b></i>`).join('')}</div>` : ''; }
  pick(ids: PerkId[]) { this.ids = ids; this.pickAt = performance.now(); /* 防止正在点技能的手指误选 */ this.show('pick'); audio.play('confirm', 0.7); } private ids: PerkId[] = []; private pickAt = 0;
  v_pick() { const s = this.g.sim; return `<div class="veil"></div><div class="picks"><h2>选一项战术<small>${s.bosses ? `已击破 ${s.bosses} 个首领` : '只在这一局生效'}</small></h2>${this.ids.map((id, i) => { const p = PERKS[id], l = (s.perks[id] ?? 0) + 1; return `<button class="card pk" style="--c:${p.css};--i:${i}" data-act="take:${id}"><i class="ic big">${I[p.icon]}</i><div><h4>${p.name}${l > 1 ? '<em>升级</em>' : ''}</h4><p>${perkDesc(id, l)}</p><div class="pips">${Array.from({ length: PERK_MAX }, (_, q) => `<i class="${q < l ? 'on' : ''}"></i>`).join('')}</div></div></button>`; }).join('')}${this.perkRow()}</div>`; }
  v_settings() {
    const s = save.set, r = (k: 'sfx' | 'music', n: string) => `<label class="sl"><span>${n}</span><input type="range" min="0" max="100" data-vol="${k}" value="${s[k] * 100}" style="--v:${s[k] * 100}%"></label>`;
    return `${this.top('设置', 'SETTINGS', 'setback')}<div class="list"><div class="card set">${r('sfx', '音效')}${r('music', '音乐')}</div><div class="card set"><div class="ln"><span>手机震动<small>${vib.ios ? 'iPhone 只有轻触反馈，需 iOS 17.4 以上' : vib.ok ? '击杀、爆炸、受击时反馈' : '当前浏览器没有开放震动接口'}</small></span><button class="sw ${s.vib && vib.ok ? 'on' : ''}" data-act="vib" ${vib.ok ? '' : 'disabled'}><i></i></button></div></div><div class="card set"><div class="ln"><span>画质<small>自动模式会按手机性能调节</small></span></div><div class="seg">${[[-1, '自动'], [2, '高'], [1, '中'], [0, '省电']].map(([q, n]) => `<button data-act="q:${q}" class="${s.q === q ? 'on' : ''}">${n}</button>`).join('')}</div></div>${this.from === 'pause' ? '' : `<div class="card set" id="wipe">${btn('alt sm', 'wipe', '清除存档')}</div>`}<p class="note">Gate Legion ${VERSION}</p></div>`;
  }
  v_pause() { const g = this.g; return `<div class="veil"></div><div class="panel"><h2>暂停<small>PAUSED</small></h2><p class="sub">${g.level?.endless ? '无尽模式' : `${code(g.level!.stage)} ${ZONES[g.level!.zone - 1].name}`}</p>${this.perkRow()}${btn('go slim', 'resume', '<strong>继续战斗</strong>')}${btn('alt slim', 'retry', '<strong>重新开始</strong><small>体力 −1</small>')}${btn('alt slim', 'settings', '<strong>设置</strong>')}${btn('alt slim', 'quit', g.level?.endless ? '<strong>结束本局</strong><small>计入成绩</small>' : '<strong>返回基地</strong>')}</div>`; }

  // ---------------------------------------------------------------- 结算
  private res!: Result; /** 本局复活过几次 */ private revived = 0;
  private gain() { return `<div class="gain">${I.coin}<b>+${fmt(this.res.coin)}</b><span class="${stamina() ? '' : 'out'}">${I.bolt}<small>体力</small>${stamina()} / ${STA_MAX}</span></div>`; }
  /** 次数没用完时，战败先给复活机会；接了广告但手上没有能播的就跳过 */
  over(win: boolean) { if (!win && ads.ready && this.revived < reviveMax(this.g.level!)) setTimeout(() => { if (this.g.mode === 'over') this.show('revive'); }, 100); else this.finish(win); }
  v_revive() { const s = this.g.sim, lv = this.g.level!; return `<div class="veil red"></div><div class="panel lose"><h2>军团溃散<small>LEGION LOST</small></h2><p class="sub">${lv.endless ? `无尽模式 ${pts(s.score)} 分` : `${code(lv.stage)} ${whereOf(s)}`}</p>${this.gap(gapNow(s, lv))}<div class="rv">${I.squad}<b>+${reviveMen(s.maxMen)}</b><span>召集援军再战<small>附带 3 秒无敌<br>${lv.endless ? `本局还能复活 ${reviveMax(lv) - this.revived} 次` : '每局 1 次'}</small></span></div>${btn('go slim', 'revive', ads.on ? `${I.play}<strong>看广告复活</strong>` : '<strong>立刻复活</strong>')}${btn('alt slim', 'settle', '<strong>直接结算</strong>')}</div>`; }
  private finish(win: boolean) {
    const lv = this.g.level!; this.live = false; this.res = settle(this.g.sim, lv, win); if (win && !lv.endless) { this.sel = Math.min(STAGES, lv.stage + 1); this.zone = zoneOf(this.sel); }
    void audio.music(''); if (win) { audio.play('reward'); haptic('win'); } setTimeout(() => { if (this.g.mode === 'over') this.show(lv.endless ? 'endlessover' : win ? 'win' : 'lose'); }, win ? 250 : 100);
  }
  private stat(a: [string, string][]) { return `<dl class="stat">${a.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`; }
  v_win() { const s = this.g.sim, lv = this.g.level!, last = lv.stage >= STAGES; return `<div class="veil"></div><div class="panel win"><h2>防线突破<small>SECTOR CLEARED</small></h2><p class="sub">${code(lv.stage)} ${ZONES[lv.zone - 1].name}</p><div class="big3">${stars(this.res.star)}</div>${this.gap(gapPast(s, lv, this.res, true))}${this.stat([['击毁', fmt(s.kills)], ['幸存兵力', `${s.men}`], ['最高连杀', fmt(s.bestCombo)], ['用时', clock(s.time)]])}${this.gain()}${this.upRow()}${last ? btn('go slim', 'endless', '<strong>挑战无尽</strong>') : btn('go slim', 'go:' + (lv.stage + 1), `<em>${code(lv.stage + 1)}</em><strong>下一关</strong>`)}<div class="row2">${btn('alt slim', 'armory', '<strong>强化</strong>')}${btn('alt slim', 'title', '<strong>基地</strong>')}</div></div>`; }
  v_lose() { const s = this.g.sim, lv = this.g.level!; return `<div class="veil red"></div><div class="panel lose"><h2>军团溃散<small>LEGION LOST</small></h2><p class="sub">${code(lv.stage)} ${whereOf(s)}</p><div class="bar wide"><i style="width:${s.boss ? 100 : s.progress * 100}%"></i></div>${this.gap(gapPast(s, lv, this.res, false))}${this.stat([['击毁', fmt(s.kills)], ['兵力峰值', `${s.maxMen}`], ['最高连杀', fmt(s.bestCombo)], ['用时', clock(s.time)]])}${this.gain()}${this.upRow()}${btn('go slim', 'retry', '<strong>再次出击</strong>')}<div class="row2">${btn('alt slim', 'armory', '<strong>强化</strong>')}${btn('alt slim', 'title', '<strong>基地</strong>')}</div></div>`; }
  v_endlessover() { const s = this.g.sim; return `<div class="veil"></div><div class="panel"><h2>无尽远征<small>ENDLESS RUN</small></h2><div class="score">${pts(s.score)}</div>${this.gap(gapPast(s, this.g.level!, this.res, false))}${this.stat([['击毁', fmt(s.kills)], ['击破首领', `${s.bosses}`], ['兵力峰值', `${s.maxMen}`], ['坚持', clock(s.time)]])}${this.perkRow()}${this.gain()}${this.upRow()}${btn('go slim', 'endless', '<strong>再来一次</strong>')}<div class="row2">${btn('alt slim', 'armory', '<strong>强化</strong>')}${btn('alt slim', 'title', '<strong>基地</strong>')}</div></div>`; }

  // ---------------------------------------------------------------- 战斗 HUD（全部放在天空区域和屏幕边缘，不遮挡路面）
  private hudInit() {
    const lv = this.g.level!, sk = SKILLS[save.skill], far = lv.endless ? 0 : save.far[lv.stage] ?? 0, best = lv.endless ? save.best?.score ?? 0 : 0, marks = lv.endless ? '' : (far > 0.05 && far < 1 ? `<s style="left:${far * 100}%"></s>` : '') + lv.events.filter(e => e.t === 'gate').map(e => `<i style="left:${e.d / lv.length * 100}%"></i>`).join(''); this.last = {}; this.lastCombo = 0; this.skillReady = false; this.menShown = this.g.sim.men;
    $('#hud').innerHTML = `<button class="ib pz" data-act="pause">${I.pause}</button><div class="prog${lv.endless ? ' pt' : ''}"><b>${lv.endless ? '无尽' : code(lv.stage)}</b><div class="track"><u id="pg"></u>${marks}<em>${I.skull}</em></div></div><div class="kills${lv.endless ? ' pt' : ''}">${lv.endless ? I.trophy : I.skull}<b id="kl">0</b>${best ? `<small id="rc">最高 ${pts(best)}</small>` : ''}</div>
      <div class="bossbar" id="bb" hidden><img id="bi" alt=""><div><b id="bn"></b><div class="hp"><u id="bh2"></u><i id="bh"></i></div></div></div>
      <div class="weap" id="wp"></div><div class="combo" id="cb"></div><div class="meet" id="mt" hidden></div><div class="toast" id="ts"></div><div class="hpb" id="mn"><div class="hn">${I.squad}<b></b><em id="md"></em><span class="fp" id="fp"><small>火力</small><strong id="fv"></strong></span></div><div class="hb"><u id="mu"></u><i id="mi"></i></div></div><div class="edge" id="ed"></div>
      <button class="skill" id="sk" style="--c:${sk.css}"><svg viewBox="0 0 100 100"><path class="bg" d="M50 4l40 23v46L50 96 10 73V27z"/><path class="fg" id="sf" pathLength="100" d="M50 4l40 23v46L50 96 10 73V27z"/></svg><i>${I[save.skill]}</i><small>${sk.name}</small></button>${save.seen ? '' : `<div class="guide" id="gd">${I.hand}<b>左右拖动 带队走位</b><small>亮哪边就进哪扇门，红门是减益</small></div>`}`; const b = this.g.sim.boss; if (b && b.mode !== 'dead') this.boss('enter', b); this.mq = []; clearTimeout(this.mT);
  }
  tick(s: Sim) {
    if (!this.beat && s.lv.endless && save.best && s.score > save.best.score) { this.beat = true; const e = $('#rc'); if (e) { e.textContent = '新纪录'; e.className = 'on'; } this.toast('超过最高分', '#ffd23a'); audio.play('reward'); haptic('win'); }
    const w = s.weapon; this.set('k', '#kl', s.lv.endless ? pts(s.score) : fmt(s.kills)); this.set('w', '#wp', `<b style="color:${w.css}">${w.name}</b><span>${'<i class="on"></i>'.repeat(s.tier)}${'<i></i>'.repeat(5 - s.tier)}</span>`, true);
    const pg = $('#pg'); if (pg) pg.style.width = (s.progress * 100).toFixed(1) + '%'; const m = $('#mn'); if (m) { if (this.menShown !== s.men) { m.classList.remove('up', 'dn'); void m.offsetWidth; m.classList.add(s.men > this.menShown ? 'up' : 'dn'); this.menShown = s.men; } if (this.last.m !== String(s.men)) this.menBar(s, m); this.set('m', '#mn b', String(s.men)); }
    if (s.combo >= 20 && s.combo !== this.lastCombo) { const c = $('#cb'); c.innerHTML = `<b>${s.combo}</b><small>连杀</small>`; if (s.combo - this.lastCombo > 5 || s.combo % 10 === 0) { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } c.classList.add('on'); this.lastCombo = s.combo; } else if (s.combo < 20 && this.lastCombo) { this.lastCombo = 0; $('#cb').classList.remove('on'); }
    this.fireTick(s);
    const act = s.skillT > 0, d = s.sk.dur, v = act ? s.skillT / d * 100 : s.energy; const sf = $('#sf'); if (sf) sf.setAttribute('stroke-dasharray', `${v.toFixed(1)} 100`); const rd = !act && s.energy >= 100; if (rd !== this.skillReady) { this.skillReady = rd; $('#sk').classList.toggle('rd', rd); if (rd) { audio.play('confirm', 0.6); haptic('good'); } } $('#sk')?.classList.toggle('act', act);
    const b = s.boss, bb = $('#bb'); if (b && bb) { $('#bh').style.width = Math.max(0, b.foe.hp / b.foe.max * 100) + '%'; $('#bh2').style.width = Math.max(0, b.shown / b.foe.max * 100) + '%'; } else if (bb && !bb.hidden) bb.hidden = true;
    $('#ed')?.classList.toggle('warn', s.warn > 0); if (s.warn > 0) this.set('wn', '#ts', '虫潮来袭'), this.toastCls('warn'); else if (this.last.wn) { delete this.last.wn; $('#ts').className = 'toast'; }
    const gd = $('#gd'); if (gd && s.time > 5) { gd.remove(); }
  }
  /** 初次遇到的怪：天空区域弹一张小卡片，名字加一句打法 */
  private mq: number[] = []; private mT = 0;
  meet(k: number) { if (this.g.sim.boss || !intro(k)) return; markMet(k); this.mq.push(k); if ($('#mt')?.hidden) this.nextMeet(); }
  private nextMeet() { const e = $('#mt'), k = this.mq.shift(); if (!e) return; e.hidden = k === undefined || !!this.g.sim.boss; if (k === undefined || e.hidden) return; const f = FOES[k]; e.innerHTML = `<img src="${B}foe_${f.id}.webp" alt=""><div><b><small>新敌人</small>${f.name}</b><p>${f.tip}</p></div>`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); audio.play('alarm', 0.5); this.mT = window.setTimeout(() => this.nextMeet(), 3600); }
  /** 火力读数：数字滚动到新值，涨跌明显时弹一下 */
  private fv = 0; private fTo = 0;
  private fireTick(s: Sim) {
    const f = s.firepower, e = $('#fp'); if (!e) return; if (!this.last.fv) this.fv = this.fTo = f; if (Math.abs(f / (this.fTo || 1) - 1) > 0.04) { e.classList.remove('up', 'dn'); void e.offsetWidth; e.classList.add(f > this.fTo ? 'up' : 'dn'); this.fTo = f; }
    this.fv += (f - this.fv) * 0.2; if (Math.abs(f - this.fv) < 1) this.fv = f; this.set('fv', '#fv', short(this.fv)); e.classList.toggle('od', s.skillT > 0 && s.sk.rate > 1);
  }
  /** 总兵力 = 总血量：大数字 + 血条（满格是本局峰值），掉血有拖影和累计扣除量 */
  private dl = 0; private dlT = 0;
  private menBar(s: Sim, m: HTMLElement) {
    const old = +(this.last.m ?? s.men), d = s.men - old, r = s.maxMen ? s.men / s.maxMen : 0, w = (r * 100).toFixed(1) + '%'; $('#mi').style.width = $('#mu').style.width = w; m.dataset.lv = r > 0.6 ? 'hi' : r > 0.3 ? 'md' : 'lo'; $('#ed')?.classList.toggle('low', r <= 0.3 && s.men > 0); if (!d) return;
    if (Math.sign(d) !== Math.sign(this.dl)) this.dl = 0; this.dl += d; const e = $('#md'); e.textContent = (this.dl > 0 ? '+' : '−') + Math.abs(this.dl); e.className = ''; void e.offsetWidth; e.className = this.dl > 0 ? 'up' : 'dn'; clearTimeout(this.dlT); this.dlT = window.setTimeout(() => { this.dl = 0; e.className = ''; }, 900);
  }
  private toastCls(c: string) { const t = $('#ts'); if (!t.classList.contains(c)) t.className = 'toast on ' + c; }
  toast(s: string, css: string) { const t = $('#ts'); if (!t) return; t.textContent = s; t.style.setProperty('--c', css); t.className = 'toast'; void t.offsetWidth; t.className = 'toast on'; clearTimeout(this.toastT); this.toastT = window.setTimeout(() => { t.className = 'toast'; }, 1100); }
  boss(ev: string, b: BossState) { if (ev === 'enter') { this.mq = []; const mt = $('#mt'); if (mt) mt.hidden = true; const go = () => { const e = $('#bb'); if (!e) return; e.hidden = false; ($('#bi') as HTMLImageElement).src = `${B}bs_${b.id}.webp`; $('#bn').textContent = BOSSES[b.id].name; }; if ($('#bb')) go(); else setTimeout(go, 60); } if (ev === 'rage') { this.toast(`${BOSSES[b.id].name} 狂暴`, '#ff5a4d'); $('#bb')?.classList.add('rage'); } if (ev === 'die') { $('#bb')?.classList.remove('rage'); this.toast('首领已击破', '#ffd23a'); } }
  hurt() { const m = $('#mn'); if (m) { m.classList.remove('dn'); void m.offsetWidth; m.classList.add('dn'); } }
  skill(id: SkillId, on: boolean) { if (on) this.toast(SKILLS[id].name, SKILLS[id].css); }
}

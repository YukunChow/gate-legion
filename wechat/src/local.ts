// 只有微信版才有的存档：每日次数、本周无尽成绩、好友支援记录
import { save, persist, dayOf, rollDay } from '../../src/store';
const WEEK = 7 * 864e5, EPOCH = Date.UTC(2026, 0, 5) - 8 * 36e5; // 北京时间 2026-01-05（周一）0 点
/** 第几周；周一 0 点（北京时间）排行榜重新开始 */
export const weekNo = (t = Date.now()) => Math.floor((t - EPOCH) / WEEK);
export const weekEnds = (t = Date.now()) => EPOCH + (weekNo(t) + 1) * WEEK - t;
export interface Local { uid: string; day: string; crate: number; trial: number; /** 领过的回信（好友@日期），留两天防重复领 */ got: string[]; /** 今天领了几位 */ gotN: number; /** 今天支援过的好友 */ gave: string[]; /** 本周无尽模式最高分，好友榜用 */ top: { no: number; best: number }; games: number; adAt: number; rank: boolean }
const KEY = 'gate-legion-wx', today = () => dayOf();
export const recent = (d: string) => d === dayOf() || d === dayOf(1);
const fresh = (): Local => ({ uid: Math.random().toString(36).slice(2, 10), day: today(), crate: 0, trial: 0, got: [], gotN: 0, gave: [], top: { no: weekNo(), best: 0 }, games: 0, adAt: 0, rank: false });
export const local: Local = fresh();
try { const j = JSON.parse(wx.getStorageSync(KEY) || 'null'); if (j) Object.assign(local, j); } catch { /* 损坏就用新的 */ }
export const keep = () => { try { wx.setStorageSync(KEY, JSON.stringify(local)); } catch { /* 存不下时仅本次有效 */ } };
/** 跨天、跨周清零；每次进界面前调用 */
export function roll() { rollDay(); const d = today(); if (local.day !== d) Object.assign(local, { day: d, crate: 0, trial: 0, got: local.got.filter(x => recent(x.split('@')[1])), gotN: 0, gave: [] }); const w = weekNo(); if (local.top.no !== w) local.top = { no: w, best: 0 }; keep(); }
roll();
export const AID = 300, AID_MAX = 4, CRATE = 300, CRATE_MAX = 3, TRIAL_MAX = 2;
export const pay = (n: number) => { save.coins += n; persist(); };

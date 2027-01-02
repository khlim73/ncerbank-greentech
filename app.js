/* ────────────────────────────────────────────────────────────────
   그린테크 고객·영업자 사이트 — 쇼핑몰 · 마이페이지 · 마이오피스 · 보안·설정
   GT-SPEC-2026-001 v1.0 Phase 1 (데모 · 시제품)
   모든 데이터는 브라우저 localStorage / sessionStorage 안에만 저장됩니다.
   ──────────────────────────────────────────────────────────────── */
'use strict';

/* ════════════════════════════════════════════════════════════════
   1. 유틸리티 — 저장소 · 문자 · 금액 · 날짜 · 해시
   ════════════════════════════════════════════════════════════════ */
const LS_PREFIX = 'gtc.v1.';

function lsGet(suffix, fallback) {
  try {
    const raw = localStorage.getItem(LS_PREFIX + suffix);
    if (raw == null) return fallback;
    return JSON.parse(raw);
  } catch (e) { return fallback; }
}
function lsSet(suffix, val) {
  try { localStorage.setItem(LS_PREFIX + suffix, JSON.stringify(val)); } catch (e) { /* ignore */ }
}
function lsDel(suffix) {
  try { localStorage.removeItem(LS_PREFIX + suffix); } catch (e) { /* ignore */ }
}
function lsKeys(prefix) {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_PREFIX + prefix)) out.push(k.slice((LS_PREFIX + prefix).length));
    }
  } catch (e) { /* ignore */ }
  return out;
}

function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
  });
}
function glyph(name, cls) {
  return '<svg class="glyph ' + (cls || '') + '" aria-hidden="true"><use href="#glyph-' + name + '"></use></svg>';
}
function pad2(n) { return String(n).padStart(2, '0'); }
function ymd(d) { return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()); }
function fmtDateTime(d) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
}
function dateOnly(s) { return (s || '').slice(0, 10); }
function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
function randDigits(n) { let s = ''; for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 10); return s; }

function fmtUsd(n) {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  const sign = v < 0 ? '-' : '';
  const abs = Math.abs(v);
  const s = abs % 1 === 0 ? abs.toLocaleString('en-US') : abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return sign + '$' + s;
}
function fmtUsdSigned(n) { return n < 0 ? '-' + fmtUsd(Math.abs(n)) : fmtUsd(n); }
function fmtKrw(usd) {
  const v = Math.round((Number(usd) || 0) * FX_RATE);
  return (v < 0 ? '-₩' : '₩') + Math.abs(v).toLocaleString('ko-KR');
}

/* 마스킹 (MEM-05) */
function maskRRN(v) { if (!v) return '—'; return v.length >= 8 ? v.slice(0, 8) + '******' : v; }
function maskBiz(v) {
  if (!v) return '—';
  const p = v.split('-');
  if (p.length === 3) return p[0] + '-' + p[1] + '-' + p[2].slice(0, 1) + '****';
  return v.slice(0, 4) + '****';
}
function maskAcct(v) {
  if (!v) return '—';
  const p = v.split('-');
  if (p.length === 3) return p[0] + '-***-****' + p[2].slice(-2);
  return v.slice(0, 3) + '****' + v.slice(-2);
}
function maskPhone(v) {
  if (!v) return '—';
  return v.replace(/^(\d{2,3})-(\d{3,4})-(\d{4})$/, function (m, a, b, c) { return a + '-****-' + c; });
}

/* 실제 SHA-256 (UTF-8) — 문서 해시·OTP 코드·PIN 해시에 사용 */
const SHA_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
];
function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
function sha256Hex(str) {
  const utf8 = new TextEncoder().encode(String(str));
  const l = utf8.length;
  const bitLen = l * 8;
  const padLen = (((l + 1 + 8) + 63) >> 6) << 6;
  const data = new Uint8Array(padLen);
  data.set(utf8);
  data[l] = 0x80;
  const dv = new DataView(data.buffer);
  dv.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000));
  dv.setUint32(padLen - 4, bitLen >>> 0);
  const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64);
  for (let i = 0; i < padLen; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = dv.getUint32(i + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + SHA_K[t] + w[t]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0; h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0; h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
  }
  return h.map(function (x) { return x.toString(16).padStart(8, '0'); }).join('');
}

/* ════════════════════════════════════════════════════════════════
   2. 데이터 접근 · 도메인 로직
   ════════════════════════════════════════════════════════════════ */
function productById(id) { return PRODUCTS.find(function (p) { return p.id === id; }) || null; }
function optLabel(opt) { return opt ? t('opt.' + opt + '.name') : ''; }

function memberMap() {
  const map = {};
  SEED_MEMBERS.forEach(function (m) { map[m.memberNo] = Object.assign({}, m); });
  lsKeys('member.').forEach(function (no) {
    const m = lsGet('member.' + no, null);
    if (m && m.memberNo) map[m.memberNo] = m;
  });
  return map;
}
function allMembers() {
  const map = memberMap();
  return Object.keys(map).sort().map(function (k) { return map[k]; });
}
function saveMember(m) { lsSet('member.' + m.memberNo, m); }

function allOrders() {
  const map = {};
  SEED_ORDERS.forEach(function (o) { map[o.orderNo] = Object.assign({}, o); });
  lsKeys('order.').forEach(function (no) {
    const o = lsGet('order.' + no, null);
    if (o && o.orderNo) map[o.orderNo] = o;
  });
  return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
}
function getOrder(no) { return allOrders().find(function (o) { return o.orderNo === no; }) || null; }
function saveOrder(o) { lsSet('order.' + o.orderNo, o); }

function isPaidCounted(o) { return o.status === '결제완료' || o.status === '환불요청'; }
function hasCommissionBase(o) { return o.status === '결제완료' || o.status === '환불요청' || o.status === '환불완료'; }
function isSigned(o) { return !!(o.signedAt || o.signer); }

function uplineOf(memberNo, map) {
  const out = [];
  let cur = map[memberNo] ? map[memberNo].referrer : null;
  let level = 1;
  while (cur && level <= 3) {
    const m = map[cur];
    if (!m) break;
    out.push({ level: level, member: m });
    cur = m.referrer; level++;
  }
  return out; // 최대 3단 (하드 스톱)
}
/* B-2: 회원의 상위 계보 길이(대 수). 4대 이상이 되는 가입은 등록하지 않는다(§3.2.2). */
function ancestorCount(memberNo, map) {
  let n = 0, cur = map[memberNo] ? map[memberNo].referrer : null;
  const seen = {};
  while (cur && map[cur] && !seen[cur]) { seen[cur] = true; n++; cur = map[cur].referrer; }
  return n;
}
function canRegisterUnder(refNo, map) {
  if (!refNo || !map[refNo]) return false;
  return ancestorCount(refNo, map) < 3;
}
function childrenOf(no, map) {
  return Object.values(map).filter(function (m) { return m.referrer === no; })
    .sort(function (a, b) { return a.memberNo.localeCompare(b.memberNo); });
}
function downlineMap(rootNo, map) {
  const out = {};
  let frontier = [rootNo];
  for (let depth = 1; depth <= 3; depth++) {
    const next = [];
    frontier.forEach(function (p) {
      allChildren(p, map).forEach(function (m) {
        if (!out[m.memberNo]) { out[m.memberNo] = depth; next.push(m.memberNo); }
      });
    });
    frontier = next;
  }
  return out;
  function allChildren(p) { return Object.values(map).filter(function (m) { return m.referrer === p; }); }
}

/* 3단 수당 계산 (COM-02/03) — 수령인 등급 지급률 · 25% 하드 캡 · 4단 이상 미계산 */
function calcCommissions(order, map) {
  if (!hasCommissionBase(order)) return [];
  const buyer = map[order.buyer];
  if (!buyer) return [];
  const cap = Math.round(order.pvUsd * CAP_RATE) / 100;
  let used = 0;
  const out = [];
  let cur = buyer.referrer;
  let level = 1;
  while (cur && level <= 3) {
    const m = map[cur];
    if (!m) break;
    const rate = (GRADES[m.grade] || GRADES.consumer).rate;
    if (rate > 0) {
      const raw = Math.round(order.pvUsd * rate) / 100;
      const remain = Math.max(0, Math.round((cap - used) * 100) / 100);
      const amt = Math.min(raw, remain);
      used = Math.round((used + amt) * 100) / 100;
      // B-8: 환불요청(미승인) 상태는 아직 역정산 전이므로 '지급 보류'로 표기한다(승인 후 역정산 공제).
      const status = order.status === '환불완료' ? '역정산 공제' : (order.status === '환불요청' ? '지급 보류' : (order.closed ? '확정' : '대기'));
      out.push({
        id: order.orderNo + '-L' + level, orderNo: order.orderNo, level: level,
        recipientNo: m.memberNo, grade: m.grade, rate: rate,
        amountUsd: amt, rawUsd: raw, truncated: amt < raw, status: status, negative: order.status === '환불완료',
      });
    }
    cur = m.referrer; level++;
  }
  return out;
}
function commStatusKey(s) { return s === '역정산 공제' ? 'st.deduct' : s === '확정' ? 'st.confirmed' : s === '지급 보류' ? 'st.hold' : 'st.pending'; }
function commStatusPill(s) { return s === '역정산 공제' ? 'bad' : s === '확정' ? 'ok' : 'warn'; }
function commissionsOf(memberNo, map, orders) {
  const rows = [];
  orders.forEach(function (o) {
    calcCommissions(o, map).forEach(function (c) {
      if (c.recipientNo === memberNo) rows.push(Object.assign({}, c, { order: o }));
    });
  });
  rows.sort(function (a, b) {
    return String(b.order.createdAt || '').localeCompare(String(a.order.createdAt || '')) || a.level - b.level;
  });
  return rows;
}
function salesStats(memberNo, map, orders) {
  let own = 0, ownPv = 0, down = 0, downPv = 0;
  const dl = downlineMap(memberNo, map);
  orders.forEach(function (o) {
    if (!isPaidCounted(o)) return;
    if (o.buyer === memberNo) { own += o.amountUsd; ownPv += o.pvUsd; }
    else if (dl[o.buyer]) { down += o.amountUsd; downPv += o.pvUsd; }
  });
  return { own: own, ownPv: ownPv, down: down, downPv: downPv, downCount: Object.keys(dl).length, dl: dl };
}
function memberPv(no, orders) {
  let pv = 0;
  orders.forEach(function (o) { if (o.buyer === no && isPaidCounted(o)) pv += o.pvUsd; });
  return pv;
}

/* 전자계약 (ECT) */
function contractCanonical(order, signerName, signedAt) {
  return [
    'GT-CONTRACT', CONTRACT_VERSION, order.orderNo, LEGAL.kr.bizNo, order.buyer, signerName,
    order.productId, order.option || '-', order.qty, order.amountUsd, order.pvUsd, order.method,
    TERMS_VERSION, signedAt
  ].join('|');
}
function contractHash(order, signerName, signedAt) {
  return sha256Hex(contractCanonical(order, signerName, signedAt));
}
function getContract(order) {
  const stored = lsGet('contract.' + order.orderNo, null);
  if (stored && stored.docHash) return stored;
  const signedAt = order.signedAt || order.createdAt || '';
  const signerName = order.signer || '';
  return {
    orderNo: order.orderNo, version: CONTRACT_VERSION, termsVersion: TERMS_VERSION,
    signerName: signerName, signerMemberNo: order.buyer, signedAt: signedAt,
    signature: null, docHash: contractHash(order, signerName, signedAt),
    ip: '203.0.113.24', status: 'signed', seed: true,
  };
}
function seedSignatureSvg(name, hash) {
  const nums = [];
  for (let i = 0; i < 16; i++) nums.push(parseInt(hash.slice(i * 2, i * 2 + 2), 16) || 7);
  let d = 'M 16 46 ';
  let x = 16;
  for (let i = 0; i < 6; i++) {
    const dx = 20 + (nums[i] % 14);
    const up = 8 + (nums[i + 3] % 22);
    d += 'C ' + (x + dx * 0.3).toFixed(1) + ' ' + (46 - up - 8) + ', ' + (x + dx * 0.65).toFixed(1) + ' ' + (46 - up - 10) + ', ' + (x + dx).toFixed(1) + ' ' + (38 - (nums[i + 1] % 12)) + ' ';
    x += dx;
    if (x > 190) break;
  }
  const endX = Math.min(206, x + 14);
  d += 'M ' + Math.min(150, endX - 40) + ' 54 C ' + (endX - 20) + ' 49, ' + (endX - 4) + ' 58, ' + endX + ' 53';
  return '<svg viewBox="0 0 220 64" width="220" height="64" role="img" aria-label="' + esc(name) + ' 서명"><rect width="220" height="64" fill="#FFFFFF"/><path d="' + d + '" fill="none" stroke="#111214" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}

/* 보안 (SEC) */
function getSec(memberNo) {
  return lsGet('sec.' + memberNo, {
    otpEnabled: false, otpSecret: '', backupCodes: [], otpEnabledAt: '',
    pinSet: false, pinHash: '', pinResetRequested: false, pinSetAt: '',
  });
}
function setSec(memberNo, v) { lsSet('sec.' + memberNo, v); }
function pinHashOf(pin, memberNo) { return sha256Hex('GTPIN|' + memberNo + '|' + pin); }
function otpCodeOf(secret) {
  const n = parseInt(sha256Hex('GTOTP|' + secret).slice(0, 8), 16) % 1000000;
  return String(n).padStart(6, '0');
}
function qrSvg(secret) {
  const N = 25;
  const g = [];
  for (let y = 0; y < N; y++) { g.push(new Array(N).fill(0)); }
  const base = sha256Hex('GTQR|' + secret);
  const vals = [];
  for (let i = 0; i < 40; i++) {
    const hx = sha256Hex(base + i);
    for (let j = 0; j < 64; j += 4) vals.push(parseInt(hx.slice(j, j + 4), 16));
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) g[y][x] = vals[y * N + x] & 1;
  function finder(ox, oy) {
    for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) {
      const edge = x === 0 || x === 6 || y === 0 || y === 6;
      const core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
      g[oy + y][ox + x] = (edge || core) ? 1 : 0;
    }
  }
  finder(0, 0); finder(N - 7, 0); finder(0, N - 7);
  let d = '';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g[y][x]) d += 'M' + x + ' ' + y + 'h1v1h-1z';
  return '<svg class="qr" viewBox="-2 -2 29 29" role="img" aria-label="mock QR"><rect x="-2" y="-2" width="29" height="29" fill="#FFFFFF"/><path d="' + d + '" fill="#111214"/></svg>';
}

/* ════════════════════════════════════════════════════════════════
   3. 상태 · 다국어
   ════════════════════════════════════════════════════════════════ */
const LANGS = [
  { id: 'ko', short: 'KO', key: 'lang.ko' },
  { id: 'en', short: 'EN', key: 'lang.en' },
  { id: 'ph', short: 'PH', key: 'lang.ph' },
  { id: 'ja', short: 'JA', key: 'lang.ja' },
];
const TABS = [
  { id: 'shop', key: 'nav.shop', glyph: 'home' },
  { id: 'mypage', key: 'nav.mypage', glyph: 'user' },
  { id: 'office', key: 'nav.office', glyph: 'briefcase' },
  { id: 'sec', key: 'nav.sec', glyph: 'shield' },
];

const ui = {
  lang: (function () { const v = lsGet('lang', 'ko'); return I18N[v] ? v : 'ko'; })(),
  shopCat: 'all',
  mpSeg: 'inquiry',
  mpFaqQuery: '',
  ledgerFilter: 'all',
  sim: { productId: 'P-C100', option: 'A', qty: 1 },
  expanded: {},
};

let session = { memberNo: null, tab: 'shop' };
try {
  const s = JSON.parse(sessionStorage.getItem('gtc.session') || 'null');
  if (s && typeof s === 'object') {
    session.memberNo = s.memberNo || null;
    if (TABS.some(function (x) { return x.id === s.tab; })) session.tab = s.tab;
  }
} catch (e) { /* ignore */ }
function saveSession() {
  try { sessionStorage.setItem('gtc.session', JSON.stringify({ memberNo: session.memberNo, tab: session.tab })); } catch (e) { /* ignore */ }
}

function t(key, vars) {
  const dict = I18N[ui.lang] || I18N.ko;
  let s = dict[key];
  if (s == null) s = I18N.ko[key];
  if (s == null) return key;
  if (vars) {
    for (const k in vars) s = s.split('{' + k + '}').join(String(vars[k]));
  }
  return s;
}
function me() {
  if (!session.memberNo) return null;
  return memberMap()[session.memberNo] || null;
}

/* ════════════════════════════════════════════════════════════════
   4. 토스트 · 시트 · 다이얼로그
   ════════════════════════════════════════════════════════════════ */
const els = {};
let toastTimer = null;
let pendingCheckoutItems = null;
let pendingLineIds = null;

function toast(msg) {
  if (!els.toast) return;
  els.toast.textContent = msg;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { els.toast.classList.remove('show'); }, 2800);
}
function openSheet(html, opts) {
  els.sheetCard.className = 'sheet-card' + (opts && opts.wide ? ' wide' : '');
  els.sheetCard.innerHTML = html;
  els.sheetCard.scrollTop = 0;
  els.scrim.hidden = false;
  els.sheetWrap.hidden = false;
  document.body.style.overflow = 'hidden';
}
function refreshSheet(html) {
  const top = els.sheetCard.scrollTop;
  els.sheetCard.innerHTML = html;
  els.sheetCard.scrollTop = top;
}
function closeSheet() {
  els.scrim.hidden = true;
  els.sheetWrap.hidden = true;
  els.sheetCard.innerHTML = '';
  document.body.style.overflow = '';
}
function openDialog(html) {
  els.dlgCard.innerHTML = html;
  els.dlgWrap.hidden = false;
}
function closeDialog() {
  els.dlgWrap.hidden = true;
  els.dlgCard.innerHTML = '';
}
function confirmDialog(opts) {
  return new Promise(function (resolve) {
    openDialog(
      '<h3>' + esc(opts.title) + '</h3>' +
      (opts.msg ? '<p>' + esc(opts.msg) + '</p>' : '') +
      '<div class="btnrow"><button class="btn" id="dlgCancel">' + esc(opts.cancel || t('common.cancel')) + '</button>' +
      '<button class="btn ' + (opts.danger ? 'danger' : 'key') + '" id="dlgOk">' + esc(opts.ok || t('common.confirm')) + '</button></div>'
    );
    function done(v) { closeDialog(); resolve(v); }
    $('#dlgCancel').onclick = function () { done(false); };
    $('#dlgOk').onclick = function () { done(true); };
  });
}
function askPin() {
  return new Promise(function (resolve) {
    openDialog(
      '<h3>' + esc(t('od.pinTitle')) + '</h3><p>' + esc(t('od.pinDesc')) + '</p>' +
      '<input class="input mt10" id="pinInput" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••••">' +
      '<p class="errbox" id="pinErr" hidden></p>' +
      '<div class="btnrow"><button class="btn" id="dlgCancel">' + esc(t('common.cancel')) + '</button>' +
      '<button class="btn key" id="dlgOk">' + esc(t('common.confirm')) + '</button></div>'
    );
    const inp = $('#pinInput');
    setTimeout(function () { try { inp.focus(); } catch (e) { /* ignore */ } }, 60);
    function finish(ok) { closeDialog(); resolve(ok); }
    $('#dlgCancel').onclick = function () { finish(false); };
    $('#dlgOk').onclick = function () {
      const m = me();
      const sec = m ? getSec(m.memberNo) : null;
      if (sec && pinHashOf(inp.value.trim(), m.memberNo) === sec.pinHash) finish(true);
      else { const er = $('#pinErr'); er.textContent = t('od.pinWrong'); er.hidden = false; }
    };
  });
}
function sheetHead(titleHtml) {
  return '<div class="sheet-grab"></div><div class="sheet-head"><h2 class="sheet-title">' + titleHtml + '</h2>' +
    '<button class="sheet-close" data-act="close-sheet" aria-label="' + esc(t('common.close')) + '">' + glyph('x') + '</button></div>';
}

/* ════════════════════════════════════════════════════════════════
   5. 상단 바 · 하단 탭
   ════════════════════════════════════════════════════════════════ */
function cartLines() {
  return lsKeys('cart.').map(function (lineId) {
    const v = lsGet('cart.' + lineId, null);
    if (!v || !v.productId || !productById(v.productId)) return null;
    return { lineId: lineId, productId: v.productId, option: v.option || null, qty: Math.max(1, Number(v.qty) || 1), addedAt: v.addedAt || '' };
  }).filter(Boolean).sort(function (a, b) { return String(a.addedAt).localeCompare(String(b.addedAt)); });
}
function cartCount() {
  return cartLines().reduce(function (n, l) { return n + l.qty; }, 0);
}

function renderChrome() {
  const m = me();
  const n = cartCount();
  const lang = LANGS.find(function (l) { return l.id === ui.lang; }) || LANGS[0];
  {
    els.top.innerHTML =
      '<div class="top-in">' +
        '<button class="brand" data-act="go" data-tab="shop" aria-label="' + esc(t('brand')) + '">' + glyph('leaf', 'brand-mark') + '<span>' + esc(t('brand')) + '</span><small>GreenTech</small></button>' +
        '<nav class="tabs" aria-label="menu">' +
          TABS.map(function (tb) {
            return '<button class="' + (session.tab === tb.id ? 'on' : '') + '" data-act="go" data-tab="' + tb.id + '">' + glyph(tb.glyph, 'sm') + '<span>' + esc(t(tb.key)) + '</span></button>';
          }).join('') +
        '</nav>' +
        '<div class="top-right">' +
          '<button class="iconbtn" data-act="open-lang" aria-label="' + esc(t('lang.title')) + '">' + esc(lang.short) + '</button>' +
          '<button class="rolechip" data-kind="' + (m ? m.type : 'visitor') + '" data-act="open-role" aria-label="' + esc(t('role.title')) + '"><span class="rdot"></span><span class="rname">' + esc(m ? m.name : t('role.visitor')) + '</span>' + glyph('chevron-down', 'sm') + '</button>' +
          '<button class="iconbtn" data-act="open-cart" aria-label="' + esc(t('cart.title')) + '">' + glyph('shopping-bag') + (n ? '<span class="cart-badge">' + n + '</span>' : '') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="demo-bar"><span class="dot"></span><span>' + esc(t('demo.badge')) + '</span><span class="sep">·</span><span>' + esc(t('demo.note')) + '</span></div>';
  }
  els.bnav.innerHTML = TABS.map(function (tb) {
    return '<button class="' + (session.tab === tb.id ? 'on' : '') + '" data-act="go" data-tab="' + tb.id + '">' + glyph(tb.glyph) + '<span>' + esc(t(tb.key)) + '</span></button>';
  }).join('');
}

function setTab(tab) {
  if (!TABS.some(function (x) { return x.id === tab; })) return;
  session.tab = tab;
  saveSession();
  renderChrome();
  renderView();
  try { window.scrollTo(0, 0); } catch (e) { /* ignore */ }
}
function renderView() {
  if (session.tab === 'shop') els.view.innerHTML = renderShop();
  else if (session.tab === 'mypage') els.view.innerHTML = renderMyPage();
  else if (session.tab === 'office') els.view.innerHTML = renderOffice();
  else els.view.innerHTML = renderSecurity();
}
function render() { renderChrome(); renderView(); }

/* ════════════════════════════════════════════════════════════════
   6. 홈 · 쇼핑몰 (PRD)
   ════════════════════════════════════════════════════════════════ */
function productCard(p) {
  const name = t(p.nameKey);
  const price = fmtUsd(p.priceUsd);
  const krw = fmtKrw(p.priceUsd);
  return '<button class="pcard" data-act="open-product" data-id="' + p.id + '" aria-label="' + esc(name) + '">' +
    '<div class="pcard-img"><img src="' + p.img + '" alt="' + esc(t('species.' + p.species)) + '" loading="lazy"></div>' +
    '<div class="pcard-body">' +
      '<div class="row between wrap" style="gap:4px"><span class="pcard-cat">' + esc(t('species.' + p.species)) + ' · ' + esc(t('shop.trees', { n: p.trees })) + '</span>' +
        (p.standard ? '<span class="pill info">' + esc(t('prod.standard')) + '</span>' : '') + '</div>' +
      '<div class="pcard-name">' + esc(name) + '</div>' +
      '<div class="pcard-price">' + price + '</div>' +
      '<div class="pcard-krw">' + esc(t('shop.krw', { v: krw })) + '</div>' +
      '<div class="pcard-foot"><span class="pcard-pv">' + esc(t('shop.pv', { v: '$' + p.pvUsd.toLocaleString('en-US') })) + '</span>' +
        '<span class="pcard-go">' + esc(t('shop.detail')) + glyph('chevron-right', 'sm') + '</span></div>' +
    '</div>' +
  '</button>';
}

function renderShop() {
  const cat = ui.shopCat;
  const list = PRODUCTS.filter(function (p) { return cat === 'all' || p.cat === cat; });
  const cats = [
    { id: 'all', key: 'shop.cat.all' },
    { id: 'falcata', key: 'shop.cat.falcata' },
    { id: 'coconut', key: 'shop.cat.coconut' },
  ];
  return '' +
    '<section class="hero" aria-label="' + esc(t('shop.heroTag')) + '">' +
      '<img class="hero-img" src="img/hero.jpg" alt="">' +
      '<div class="hero-in">' +
        '<h1>' + esc(t('shop.heroTitle')) + '</h1>' +
        '<p class="hero-lead">' + esc(t('shop.heroLead')) + '</p>' +
        '<div class="hero-cta">' +
          '<button class="btn paper" data-act="hero-products">' + esc(t('shop.heroCta')) + glyph('chevron-down', 'sm') + '</button>' +
          '<button class="btn ghost-dark" data-act="hero-role">' + esc(t('shop.heroCta2')) + glyph('chevron-right', 'sm') + '</button>' +
        '</div>' +
        '<p class="hero-meta">' + esc(t('shop.heroMeta')) + '</p>' +
      '</div>' +
    '</section>' +
    '<div class="stats">' +
      '<div class="stat"><b>25%</b><span>' + esc(t('shop.stat1')) + '</span></div>' +
      '<div class="stat"><b>' + esc(t('shop.stat2v')) + '</b><span>' + esc(t('shop.stat2')) + '</span></div>' +
      '<div class="stat"><b>' + esc(t('shop.stat3v')) + '</b><span>' + esc(t('shop.stat3')) + '</span></div>' +
      '<div class="stat"><b>USD</b><span>' + esc(t('shop.stat4')) + '</span></div>' +
    '</div>' +

    '<div class="sec-head" id="products"><h2>' + esc(t('shop.title')) + '</h2></div>' +
    '<p class="lead">' + esc(t('shop.lead')) + '</p>' +
    '<div class="chips mt10" role="tablist">' +
      cats.map(function (c) {
        return '<button class="' + (cat === c.id ? 'on' : '') + '" data-act="shop-cat" data-cat="' + c.id + '">' + esc(t(c.key)) + '</button>';
      }).join('') +
    '</div>' +
    '<div class="pgrid">' + list.map(productCard).join('') + '</div>' +
    '<p class="fine mt14">' + esc(t('shop.disclaimer')) + '</p>' +

    '<div class="split2">' +
      '<div class="photocard">' +
        '<img src="img/nursery.jpg" alt="">' +
        '<div class="pc-in"><h3>' + esc(t('shop.fieldTitle')) + '</h3><p>' + esc(t('shop.fieldDesc')) + '</p></div>' +
      '</div>' +
      '<div class="card">' +
        '<h2>' + esc(t('shop.officeTitle')) + '</h2>' +
        '<p class="card-desc">' + esc(t('shop.officeDesc')) + '</p>' +
        '<div class="ratebar mt10"><i class="r1" style="width:48%"></i><i class="r2" style="width:32%"></i><i class="r3" style="width:20%"></i></div>' +
        '<div class="legend">' +
          '<div><b>12%</b>' + esc(t('of.rate1')) + ' · ' + esc(t('grade.agency')) + '</div>' +
          '<div><b>8%</b>' + esc(t('of.rate2')) + ' · ' + esc(t('grade.branch')) + '</div>' +
          '<div><b>5%</b>' + esc(t('of.rate3')) + ' · ' + esc(t('grade.master')) + '</div>' +
          '<div><b>25%</b>' + esc(t('of.rateSum')) + '</div>' +
        '</div>' +
        '<div class="btnrow mt14"><button class="btn key block" data-act="hero-role">' + esc(t('shop.officeBtn')) + glyph('chevron-right', 'sm') + '</button></div>' +
      '</div>' +
    '</div>' +

    '<div class="split2">' +
      '<div class="card">' +
        '<div class="row" style="align-items:flex-start;gap:10px">' + glyph('receipt') +
          '<div class="grow"><h2>' + esc(t('shop.esTitle')) + '</h2><p class="card-desc">' + esc(t('shop.esDesc')) + '</p></div>' +
        '</div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="row" style="align-items:flex-start;gap:10px">' + glyph('user') +
          '<div class="grow"><h2>' + esc(t('shop.accountTitle')) + '</h2><p class="card-desc">' + esc(t('shop.accountDesc')) + '</p></div>' +
        '</div>' +
        '<div class="btnrow mt14">' +
          '<button class="btn key" data-act="open-signup">' + esc(t('shop.accountSignup')) + '</button>' +
          '<button class="btn" data-act="open-role">' + esc(t('shop.accountSwitch')) + '</button>' +
        '</div>' +
      '</div>' +
    '</div>' +

    '<p class="fine mt20">' + esc(LEGAL.kr.name) + ' · ' + esc(LEGAL.kr.bizNo) + ' · ' + esc(LEGAL.kr.addr) + '<br>' + esc(LEGAL.ph.name) + ' · SEC ' + esc(LEGAL.ph.secNo) + ' · ' + esc(LEGAL.ph.addr) + '</p>';
}

/* ── 상품 상세 시트 ── */
let pd = { productId: 'P-C20', option: 'A', qty: 1 };

function openProductSheet(id) {
  const p = productById(id);
  if (!p) return;
  pd = { productId: id, option: p.optSel ? 'A' : null, qty: 1 };
  openSheet(productSheetHtml());
}
function refreshProductSheet() { refreshSheet(productSheetHtml()); }
function commissionSimRows(pv) {
  const rows = [
    { k: 'd.rate1', r: 12 }, { k: 'd.rate2', r: 8 }, { k: 'd.rate3', r: 5 },
  ];
  return rows.map(function (x) {
    const amt = pv * x.r / 100;
    return '<div class="kv"><span class="k">' + esc(t(x.k)) + '</span><span class="v">' + fmtUsd(amt) + ' <span class="fine">' + fmtKrw(amt) + '</span></span></div>';
  }).join('');
}
function productSheetHtml() {
  const p = productById(pd.productId);
  if (!p) return '';
  const qty = pd.qty;
  const total = p.priceUsd * qty;
  const pv = p.pvUsd * qty;
  return sheetHead(esc(t(p.nameKey))) +
    '<div class="sheet-body">' +
      '<div style="border-radius:12px;overflow:hidden;background:var(--fill);aspect-ratio:16/10"><img src="' + p.img + '" alt="" style="width:100%;height:100%;object-fit:cover"></div>' +
      '<div class="row wrap mt10" style="gap:6px"><span class="pill info">' + esc(t('species.' + p.species)) + '</span><span class="pill info">' + esc(t('shop.trees', { n: p.trees })) + '</span>' + (p.standard ? '<span class="pill info">' + esc(t('prod.standard')) + '</span>' : '') + '</div>' +
      '<p class="lead mt10">' + esc(t(p.descKey)) + '</p>' +
      (p.optSel ?
        '<div class="field mt14"><span class="label">' + esc(t('opt.title')) + '</span><div class="stack">' +
          ['A', 'B'].map(function (o) {
            return '<button class="opt ' + (pd.option === o ? 'on' : '') + '" data-act="pd-opt" data-v="' + o + '"><span class="radio"></span>' +
              '<span class="grow"><span class="opt-title">' + esc(t('opt.' + o + '.name')) + '</span><span class="opt-desc" style="display:block">' + esc(t('opt.' + o + '.desc')) + '</span></span></button>';
          }).join('') +
        '</div></div>' : '') +
      '<div class="fillbox mt14">' +
        '<div class="kv"><span class="k">' + esc(t('d.qty')) + '</span>' +
          '<span class="v"><span class="stepper"><button data-act="pd-qty" data-d="-1" aria-label="minus">' + glyph('minus', 'sm') + '</button><span class="qty">' + qty + '</span><button data-act="pd-qty" data-d="1" aria-label="plus">' + glyph('plus', 'sm') + '</button></span></span></div>' +
        '<div class="kv"><span class="k">' + esc(t('d.pv')) + '</span><span class="v nw">' + fmtUsd(pv) + '</span></div>' +
        '<div class="kv"><span class="k">' + esc(t('d.total')) + '</span><span class="v nw" style="font-size:19px;font-weight:800">' + fmtUsd(total) + '</span></div>' +
        '<div class="kv"><span class="k">' + esc(t('d.krw')) + '</span><span class="v nw">' + fmtKrw(total) + '</span></div>' +
      '</div>' +
      '<div class="fillbox mt10">' +
        '<div class="fine" style="font-weight:700;color:var(--text)">' + esc(t('d.commTitle')) + '</div>' +
        '<div class="mt6">' + commissionSimRows(pv) + '</div>' +
        '<div class="ratebar mt6"><i class="r1" style="width:48%"></i><i class="r2" style="width:32%"></i><i class="r3" style="width:20%"></i></div>' +
        '<div class="kv" style="padding-top:6px"><span class="k"><b>' + esc(t('d.rateSum')) + '</b></span><span class="v">' + fmtUsd(pv * 0.25) + '</span></div>' +
        '<p class="fine mt6">' + esc(t('d.commNote')) + '</p>' +
      '</div>' +
      '<p class="fine mt10">' + esc(t('shop.disclaimer')) + '</p>' +
      '<div class="btnrow mt14">' +
        '<button class="btn" data-act="pd-add">' + glyph('shopping-bag', 'sm') + esc(t('d.addCart')) + '</button>' +
        '<button class="btn key grow" data-act="pd-buy">' + esc(t('d.buyNow')) + glyph('chevron-right', 'sm') + '</button>' +
      '</div>' +
    '</div>';
}
function addToCart(productId, option, qty) {
  const lineId = productId + (option ? '-' + option : '');
  const cur = lsGet('cart.' + lineId, null);
  if (cur) { cur.qty = Math.min(99, (Number(cur.qty) || 0) + qty); lsSet('cart.' + lineId, cur); }
  else lsSet('cart.' + lineId, { productId: productId, option: option || null, qty: qty, addedAt: new Date().toISOString() });
  renderChrome();
}

/* ── 장바구니 시트 ── */
function openCartSheet() {
  openSheet(cartSheetHtml());
  return;
}
function refreshCartSheet() { refreshSheet(cartSheetHtml()); }
function cartSheetHtml() {
  const lines = cartLines();
  let total = 0;
  const rows = lines.map(function (l) {
    const p = productById(l.productId);
    const amt = p.priceUsd * l.qty;
    total += amt;
    return '<div class="item">' +
      '<div class="it-top"><span class="it-title">' + esc(t(p.nameKey)) + '</span><span class="it-amt">' + fmtUsd(amt) + '</span></div>' +
      (l.option ? '<div class="it-sub">' + esc(t('d.option')) + ': ' + esc(t('opt.' + l.option + '.name')) + '</div>' : '') +
      '<div class="it-meta"><span class="stepper" style="background:var(--card)"><button data-act="cart-qty" data-key="' + esc(l.lineId) + '" data-d="-1" aria-label="minus">' + glyph('minus', 'sm') + '</button>' +
        '<span class="qty">' + l.qty + '</span><button data-act="cart-qty" data-key="' + esc(l.lineId) + '" data-d="1" aria-label="plus">' + glyph('plus', 'sm') + '</button></span>' +
        '<button class="btn sm quiet" data-act="cart-del" data-key="' + esc(l.lineId) + '">' + glyph('trash', 'sm') + esc(t('cart.remove')) + '</button>' +
        '<span style="margin-left:auto" class="fine">' + fmtKrw(amt) + '</span></div>' +
    '</div>';
  }).join('');
  return sheetHead(esc(t('cart.title'))) +
    '<div class="sheet-body">' +
      (lines.length ?
        '<div class="list">' + rows + '</div>' +
        '<div class="totals mt14">' +
          '<div class="t-row"><span class="tk">' + esc(t('cart.total')) + ' · ' + esc(t('common.krw')) + '</span><span class="tv">' + fmtKrw(total) + '</span></div>' +
          '<div class="t-row big"><span class="tk">' + esc(t('cart.total')) + ' · USD</span><span class="tv">' + fmtUsd(total) + '</span></div>' +
        '</div>' +
        '<p class="fine mt6">' + esc(t('shop.disclaimer')) + '</p>' +
        '<div class="btnrow mt14">' +
          '<button class="btn quiet" data-act="cart-clear">' + esc(t('cart.remove')) + '</button>' +
          '<button class="btn key grow" data-act="cart-checkout">' + esc(t('cart.checkout')) + glyph('chevron-right', 'sm') + '</button>' +
        '</div>'
        : '<p class="empty">' + esc(t('cart.empty')) + '</p>' +
          '<div class="btnrow mt10"><button class="btn block" data-act="close-sheet">' + esc(t('common.close')) + '</button></div>') +
    '</div>';
}

/* ════════════════════════════════════════════════════════════════
   7. 주문 · 결제 · 전자서명 (ORD · ECT)
   ════════════════════════════════════════════════════════════════ */
let co = null;
let otpDraft = null;

function startCheckout(items, lineIds) {
  if (!me()) {
    pendingCheckoutItems = items;
    pendingLineIds = lineIds || [];
    openSheet(sheetHead(esc(t('co.needMemberTitle'))) +
      '<div class="sheet-body">' +
        '<p class="lead">' + esc(t('co.needMemberDesc')) + '</p>' +
        '<button class="btn key block mt14" data-act="gate-consumer">' + glyph('user', 'sm') + esc(t('co.asConsumer')) + '</button>' +
        '<button class="btn block mt6" data-act="open-signup">' + esc(t('shop.accountSignup')) + '</button>' +
        '<div class="btnrow mt14"><button class="btn quiet grow" data-act="close-sheet">' + esc(t('common.cancel')) + '</button></div>' +
      '</div>');
    return;
  }
  openCheckout(items, lineIds || []);
}
function openCheckout(items, lineIds) {
  const m = me();
  if (!m) return;
  co = {
    step: 1, method: 'toss',
    agree: { t1: false, t2: false, t3: false, t4: false },
    signerName: m.name, signatureData: null, hasInk: false, error: '',
    items: items, lineIds: lineIds || [], createdOrders: [],
  };
  openSheet(checkoutHtml());
  if (co.step === 2) initSigPad();
}
function refreshCheckout() {
  refreshSheet(checkoutHtml());
  if (co && co.step === 2) initSigPad();
}
function coTotals() {
  let usd = 0, pv = 0;
  co.items.forEach(function (it) {
    const p = productById(it.productId);
    if (!p) return;
    usd += p.priceUsd * it.qty; pv += p.pvUsd * it.qty;
  });
  return { usd: usd, pv: pv };
}
function coStepper(step) {
  return '<div class="steps">' +
    '<span class="st ' + (step >= 1 ? 'on' : '') + '"><b>1</b>' + esc(t('co.step1')) + '</span><span class="bar"></span>' +
    '<span class="st ' + (step >= 2 ? 'on' : '') + '"><b>2</b>' + esc(t('co.step2')) + '</span><span class="bar"></span>' +
    '<span class="st ' + (step >= 3 ? 'on' : '') + '"><b>3</b>' + esc(t('co.step3')) + '</span>' +
  '</div>';
}
function coItemsHtml() {
  return co.items.map(function (it) {
    const p = productById(it.productId);
    if (!p) return '';
    const opt = it.option ? ' · ' + t('opt.' + it.option + '.name') : '';
    return '<div class="kv"><span class="k">' + esc(t(p.nameKey) + opt) + ' × ' + it.qty + '</span><span class="v nw">' + fmtUsd(p.priceUsd * it.qty) + '</span></div>';
  }).join('');
}
function checkoutHtml() {
  if (!co) return '';
  const buyer = me();
  if (!buyer) return '';
  const map = memberMap();
  const tot = coTotals();
  if (co.step === 1) {
    const ups = uplineOf(buyer.memberNo, map);
    const refTxt = ups.length ? (ups[0].member.name + ' · ' + t('grade.' + ups[0].member.grade) + ' (' + ups[0].member.memberNo + ')') : t('co.referrerNone');
    const dueTxt = fmtDateTime(new Date(Date.now() + 3 * 86400000));
    return sheetHead(esc(t('co.title'))) +
      '<div class="sheet-body">' + coStepper(1) +
        '<div class="fillbox">' +
          '<div class="kv"><span class="k">' + esc(t('co.orderer')) + '</span><span class="v">' + esc(buyer.name) + ' <span class="mono" style="font-size:11.5px;color:var(--quiet)">' + esc(buyer.memberNo) + '</span></span></div>' +
          '<div class="kv"><span class="k">' + esc(t('co.referrer')) + '</span><span class="v">' + esc(refTxt) + '</span></div>' +
        '</div>' +
        '<div class="label mt14">' + esc(t('co.itemsTitle')) + '</div>' +
        '<div class="fillbox mt6">' + coItemsHtml() +
          '<div class="kv" style="padding-top:6px"><span class="k"><b>' + esc(t('d.total')) + ' (USD)</b></span><span class="v nw" style="font-size:18px;font-weight:800">' + fmtUsd(tot.usd) + '</span></div>' +
          '<div class="kv"><span class="k">' + esc(t('d.krw')) + '</span><span class="v nw">' + fmtKrw(tot.usd) + '</span></div>' +
          '<div class="kv"><span class="k">' + esc(t('d.pv')) + '</span><span class="v nw">' + fmtUsd(tot.pv) + '</span></div>' +
        '</div>' +
        '<div class="label mt14">' + esc(t('co.method')) + '</div>' +
        '<div class="stack mt6">' +
          '<button class="opt ' + (co.method === 'toss' ? 'on' : '') + '" data-act="co-method" data-v="toss"><span class="radio"></span><span class="grow"><span class="opt-title">' + esc(t('co.toss')) + '</span><span class="opt-desc" style="display:block">' + esc(t('co.tossDesc')) + '</span></span></button>' +
          '<button class="opt ' + (co.method === 'bank' ? 'on' : '') + '" data-act="co-method" data-v="bank"><span class="radio"></span><span class="grow"><span class="opt-title">' + esc(t('co.bank')) + '</span><span class="opt-desc" style="display:block">' + esc(t('co.bankDesc')) + '</span></span></button>' +
        '</div>' +
        (co.method === 'bank' ?
          '<div class="fillbox mt10">' +
            '<div class="kv"><span class="k">' + esc(t('co.bankAccountLabel')) + '</span><span class="v">' + esc(BANK_ACCOUNT.bank) + ' ' + esc(BANK_ACCOUNT.account) + '<br>' + esc(BANK_ACCOUNT.holder) + '</span></div>' +
            '<div class="kv"><span class="k">' + esc(t('co.bankDepositor')) + '</span><span class="v">' + esc(buyer.name) + '</span></div>' +
            '<div class="kv"><span class="k">' + esc(t('co.bankDue')) + '</span><span class="v">' + esc(dueTxt) + '</span></div>' +
          '</div>' +
          '<p class="fine mt6">' + esc(t('co.bankNote')) + '</p>' : '') +
        '<p class="fine mt10">' + esc(t('shop.disclaimer')) + '</p>' +
        '<div class="btnrow mt14">' +
          '<button class="btn" data-act="close-sheet">' + esc(t('common.cancel')) + '</button>' +
          '<button class="btn key grow" data-act="co-next">' + esc(t('co.next')) + glyph('chevron-right', 'sm') + '</button>' +
        '</div>' +
      '</div>';
  }
  if (co.step === 2) {
    function chk(k, textKey, req) {
      return '<button class="chk" role="checkbox" aria-checked="' + (co.agree[k] ? 'true' : 'false') + '" data-act="co-agree" data-k="' + k + '">' +
        '<span class="box">' + glyph('check', 'sm') + '</span><span class="grow">' + esc(t(textKey)) + (req ? '<span class="req">' + esc(t('common.required')) + '</span>' : '<span class="req" style="color:var(--quiet);font-weight:600">' + esc(t('common.optional')) + '</span>') + '</span></button>';
    }
    return sheetHead(esc(t('co.title'))) +
      '<div class="sheet-body">' + coStepper(2) +
        '<div class="fillbox"><div class="kv"><span class="k">' + esc(t('co.itemsTitle')) + '</span><span class="v">' + co.items.length + ' · ' + fmtUsd(tot.usd) + ' · PV ' + fmtUsd(tot.pv) + '</span></div></div>' +
        '<div class="label mt14">' + esc(t('co.agreeTitle')) + '</div>' +
        '<div class="mt6">' + chk('t1', 'co.agree1', true) + chk('t2', 'co.agree2', true) + chk('t3', 'co.agree3', true) + chk('t4', 'co.agree4', false) + '</div>' +
        '<div class="label mt14">' + esc(t('co.signTitle')) + '</div>' +
        '<p class="fine mt6">' + esc(t('co.signDesc')) + '</p>' +
        '<div class="field mt10"><label class="label" for="coSigner">' + esc(t('co.signName')) + '</label>' +
          '<input class="input" id="coSigner" data-input="co-name" type="text" autocomplete="name" maxlength="40" placeholder="' + esc(t('co.signNamePh')) + '" value="' + esc(co.signerName) + '"></div>' +
        '<div class="sigpad-shell mt10">' +
          '<canvas id="sigpad" class="sigpad" aria-label="' + esc(t('co.signTitle')) + '"></canvas>' +
          '<div class="sigpad-hint ' + (co.hasInk ? 'hide' : '') + '" id="sigHint">' + esc(t('co.signPadHint')) + '</div>' +
        '</div>' +
        '<div class="row between mt6"><span class="fine">' + esc(CONTRACT_VERSION) + ' · ' + esc(TERMS_VERSION) + '</span>' +
          '<button class="btn sm quiet" data-act="co-clear">' + glyph('rotate-ccw', 'sm') + esc(t('co.signClear')) + '</button></div>' +
        (co.error ? '<p class="errbox">' + esc(co.error) + '</p>' : '') +
        '<div class="btnrow mt14">' +
          '<button class="btn" data-act="co-back">' + glyph('arrow-left', 'sm') + esc(t('co.back')) + '</button>' +
          '<button class="btn key grow" data-act="co-submit">' + glyph('check', 'sm') + esc(t('co.submit')) + '</button>' +
        '</div>' +
      '</div>';
  }
  /* step 3 — 완료 */
  const orders = co.createdOrders.map(getOrder).filter(Boolean);
  const first = orders[0];
  const bank = co.method === 'bank';
  const commAgg = {};
  if (!bank) {
    const map2 = memberMap();
    co.createdOrders.forEach(function (no) {
      const ord = getOrder(no); if (!ord) return;
      calcCommissions(ord, map2).forEach(function (c) {
        const key = c.level + '|' + c.recipientNo;
        if (!commAgg[key]) commAgg[key] = { level: c.level, recipientNo: c.recipientNo, grade: c.grade, amount: 0 };
        commAgg[key].amount += c.amountUsd;
      });
    });
  }
  const commRows = Object.keys(commAgg).map(function (k) { return commAgg[k]; }).sort(function (a, b) { return a.level - b.level; });
  return sheetHead(esc(t('co.successTitle'))) +
    '<div class="sheet-body">' + coStepper(3) +
      '<div class="checkline" style="font-size:15px">' + glyph('check-circle') + esc(bank ? t('co.successBank') : t('co.successPaid')) + '</div>' +
      '<div class="fillbox mt10">' +
        '<div class="kv"><span class="k">' + esc(t('co.orderNo')) + '</span><span class="v mono">' + orders.map(function (o) { return esc(o.orderNo); }).join(', ') + '</span></div>' +
        '<div class="kv"><span class="k">' + esc(t('co.signedAt')) + '</span><span class="v">' + esc(first ? first.signedAt : '') + '</span></div>' +
        (first ? '<div class="kv"><span class="k">' + esc(t('co.docHash')) + '</span><span class="v mono" style="font-size:11px;overflow-wrap:anywhere">' + esc(getContract(first).docHash.slice(0, 32)) + '…</span></div>' : '') +
      '</div>' +
      (bank && first ?
        '<div class="fillbox mt10">' +
          '<div class="kv"><span class="k">' + esc(t('co.bankAccountLabel')) + '</span><span class="v">' + esc(BANK_ACCOUNT.bank) + ' ' + esc(BANK_ACCOUNT.account) + '<br>' + esc(BANK_ACCOUNT.holder) + '</span></div>' +
          '<div class="kv"><span class="k">' + esc(t('co.bankDepositor')) + '</span><span class="v">' + esc(first.depositor || '') + '</span></div>' +
          '<div class="kv"><span class="k">' + esc(t('co.bankDue')) + '</span><span class="v">' + esc(first.dueAt || '') + '</span></div>' +
        '</div>' +
        '<p class="fine mt6">' + esc(t('co.bankNote')) + '</p>' : '') +
      (!bank && commRows.length ?
        '<div class="fillbox mt10">' +
          '<div class="fine" style="font-weight:700;color:var(--text)">' + esc(t('od.commission')) + '</div>' +
          commRows.map(function (c) {
            const rec = memberMap()[c.recipientNo];
            return '<div class="kv"><span class="k">' + esc(t('of.rate' + c.level)) + ' · ' + esc(rec ? rec.name : c.recipientNo) + ' (' + esc(t('grade.' + c.grade)) + ')</span><span class="v nw">' + fmtUsd(c.amount) + '</span></div>';
          }).join('') +
          '<p class="fine mt6">' + esc(t('od.commNote')) + '</p>' +
        '</div>' : '') +
      '<div class="btnrow mt14">' +
        '<button class="btn key grow" data-act="co-view-order" data-no="' + esc(first ? first.orderNo : '') + '">' + esc(t('co.viewOrder')) + glyph('chevron-right', 'sm') + '</button>' +
        '<button class="btn" data-act="co-continue">' + esc(t('co.continue')) + '</button>' +
      '</div>' +
    '</div>';
}

function nextOrderSeq(ymdStr) {
  let max = 0;
  allOrders().forEach(function (o) {
    const pfx = 'GT-' + ymdStr + '-';
    if (o.orderNo && o.orderNo.startsWith(pfx)) {
      const n = parseInt(o.orderNo.slice(pfx.length), 10) || 0;
      if (n > max) max = n;
    }
  });
  return max + 1;
}

function coSubmit() {
  if (!co) return;
  co.error = '';
  if (!co.agree.t1 || !co.agree.t2 || !co.agree.t3) { co.error = t('co.agreeEmpty'); refreshCheckout(); return; }
  co.signerName = (co.signerName || '').trim();
  if (!co.signerName) { co.error = t('co.nameEmpty'); refreshCheckout(); return; }
  if (!co.hasInk || !co.signatureData) { co.error = t('co.signEmpty'); refreshCheckout(); return; }
  const buyer = me();
  if (!buyer) { closeSheet(); return; }

  const now = new Date();
  const y = ymd(now);
  const ts = fmtDateTime(now);
  let seq = nextOrderSeq(y);
  const created = [];

  co.items.forEach(function (it) {
    const p = productById(it.productId);
    if (!p) return;
    const orderNo = 'GT-' + y + '-' + String(seq).padStart(4, '0');
    seq += 1;
    const amountUsd = p.priceUsd * it.qty;
    const pvUsd = p.pvUsd * it.qty;
    const bank = co.method === 'bank';
    const order = {
      orderNo: orderNo, buyer: buyer.memberNo, productId: it.productId, option: it.option || null, qty: it.qty,
      amountUsd: amountUsd, pvUsd: pvUsd, method: co.method,
      status: bank ? '입금대기' : '결제완료', closed: false,
      createdAt: ts, paidAt: bank ? null : ts,
      approvalNo: bank ? '' : ('T' + y + '-' + randDigits(6)),
      depositor: buyer.name,
      dueAt: bank ? fmtDateTime(new Date(now.getTime() + 3 * 86400000)) : null,
      signer: co.signerName, signedAt: ts,
    };
    saveOrder(order);
    const docHash = contractHash(order, co.signerName, ts);
    lsSet('contract.' + orderNo, {
      orderNo: orderNo, version: CONTRACT_VERSION, termsVersion: TERMS_VERSION,
      signerName: co.signerName, signerMemberNo: buyer.memberNo, signedAt: ts,
      signature: co.signatureData, docHash: docHash, ip: '203.0.113.24', status: 'signed',
    });
    created.push(orderNo);
  });

  (co.lineIds || []).forEach(function (lid) { lsDel('cart.' + lid); });
  co.createdOrders = created;
  co.step = 3;
  co.error = '';
  renderChrome();
  renderView();
  refreshSheet(checkoutHtml());
}

/* 전자서명 패드 */
function initSigPad() {
  const canvas = document.getElementById('sigpad');
  if (!canvas || !co) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, rect.width, rect.height);
  ctx.strokeStyle = '#111214';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (co.signatureData) {
    const img = new Image();
    img.onload = function () { try { ctx.drawImage(img, 0, 0, rect.width, rect.height); } catch (e) { /* ignore */ } };
    img.src = co.signatureData;
  }
  let drawing = false;
  let last = null;
  function posOf(ev) {
    const r = canvas.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }
  function markInk() {
    if (!co) return;
    co.hasInk = true;
    const hint = document.getElementById('sigHint');
    if (hint) hint.classList.add('hide');
  }
  function snapshot() {
    if (!co) return;
    try { co.signatureData = canvas.toDataURL('image/png'); co.hasInk = true; } catch (e) { /* ignore */ }
  }
  canvas.addEventListener('pointerdown', function (ev) {
    ev.preventDefault();
    try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
    drawing = true;
    last = posOf(ev);
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(last.x + 0.01, last.y + 0.01);
    ctx.stroke();
    markInk();
  });
  canvas.addEventListener('pointermove', function (ev) {
    if (!drawing) return;
    ev.preventDefault();
    const p = posOf(ev);
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last = p;
    markInk();
  });
  function endStroke(ev) {
    if (!drawing) return;
    drawing = false;
    snapshot();
  }
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);
  canvas.addEventListener('pointerleave', endStroke);
}

/* ════════════════════════════════════════════════════════════════
   8. 마이페이지
   ════════════════════════════════════════════════════════════════ */
function statusKey(st) {
  return ({ '입금대기': 'st.bankwait', '결제완료': 'st.paid', '환불요청': 'st.refundreq', '환불완료': 'st.refunded', '취소': 'st.canceled' })[st] || 'st.bankwait';
}
function statusCls(st) {
  return ({ '입금대기': 'warn', '결제완료': 'ok', '환불요청': 'warn', '환불완료': 'bad', '취소': 'info' })[st] || 'info';
}
function methodName(mth) { return mth === 'toss' ? t('od.methodToss') : t('od.methodBank'); }
function orderTitle(o) {
  const p = productById(o.productId);
  const nm = p ? t(p.nameKey) : o.productId;
  return nm + (o.option ? ' · ' + t('opt.' + o.option + '.name') : '') + ' × ' + o.qty;
}
function inquiryAll() {
  const map = {};
  SEED_INQUIRIES.forEach(function (q) { map[q.id] = Object.assign({}, q); });
  lsKeys('inquiry.').forEach(function (id) {
    const q = lsGet('inquiry.' + id, null);
    if (q && q.id) map[q.id] = q;
  });
  return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });
}
function saveInquiry(q) { lsSet('inquiry.' + q.id, q); }

function renderMyPage() {
  const head = '<div class="page-head"><h1>' + esc(t('mp.title')) + '</h1><p class="sub">' + esc(t('mp.sub')) + '</p></div>';
  const m = me();
  if (!m) {
    return head +
      '<div class="card">' +
        '<div class="row" style="align-items:flex-start;gap:10px">' + glyph('lock') +
          '<div class="grow"><h2>' + esc(t('mp.gateTitle')) + '</h2><p class="card-desc">' + esc(t('mp.gateDesc')) + '</p></div>' +
        '</div>' +
        '<div class="btnrow mt14">' +
          '<button class="btn key" data-act="open-role">' + esc(t('mp.gateSwitch')) + '</button>' +
          '<button class="btn" data-act="open-signup">' + esc(t('mp.gateSignup')) + '</button>' +
        '</div>' +
      '</div>';
  }
  const map = memberMap();
  const orders = allOrders().filter(function (o) { return o.buyer === m.memberNo; });
  const paidTotal = orders.reduce(function (s, o) { return s + (isPaidCounted(o) ? o.amountUsd : 0); }, 0);
  const signed = orders.filter(isSigned);
  const ref = m.referrer ? map[m.referrer] : null;
  const refTxt = ref ? (ref.name + ' · ' + t('grade.' + ref.grade) + ' (' + ref.memberNo + ')') : t('role.noRef');

  const profile =
    '<div class="card profile-card">' +
      '<div class="grow" style="flex:1 1 200px;min-width:0">' +
        '<div class="pname">' + esc(m.name) + ' <span class="pill info" style="vertical-align:middle">' + esc(t('grade.' + m.grade)) + '</span></div>' +
        '<div class="pmeta"><span class="mono">' + esc(m.memberNo) + '</span><span>·</span><span>' + esc(t('type.' + m.type)) + '</span></div>' +
        '<div class="pmeta"><span>' + esc(t('mp.referrer')) + ': ' + esc(refTxt) + '</span><span>·</span><span>' + esc(t('mp.joined')) + ': ' + esc(m.joined || '—') + '</span></div>' +
        '<div class="pmeta"><span>' + esc(t('mp.phone')) + ': ' + esc(maskPhone(m.phone)) + '</span></div>' +
      '</div>' +
      '<button class="btn sm" data-act="go" data-tab="sec">' + glyph('settings', 'sm') + esc(t('mp.edit')) + '</button>' +
      '<div class="mini-stats">' +
        '<div><b>' + orders.length + '</b><span>' + esc(t('mp.orderCount')) + '</span></div>' +
        '<div><b>' + fmtUsd(paidTotal) + '</b><span>' + esc(t('mp.paidTotal')) + '</span></div>' +
        '<div><b>' + signed.length + '</b><span>' + esc(t('mp.signedCount')) + '</span></div>' +
      '</div>' +
    '</div>';

  const orderRows = orders.map(function (o) {
    return '<button class="item" data-act="open-order" data-no="' + esc(o.orderNo) + '">' +
      '<div class="it-top"><span class="l-order mono">' + esc(o.orderNo) + '</span><span class="pill ' + statusCls(o.status) + '">' + esc(t(statusKey(o.status))) + '</span></div>' +
      '<div class="it-title mt6">' + esc(orderTitle(o)) + '</div>' +
      '<div class="it-meta"><span>' + esc(dateOnly(o.createdAt)) + '</span><span>·</span><span>' + esc(methodName(o.method)) + '</span>' +
        (isSigned(o) ? '<span>·</span><span class="checkline">' + glyph('check-circle', 'sm') + esc(t('st.signed')) + '</span>' : '') +
        '<span style="margin-left:auto;font-weight:800;color:var(--text)">' + fmtUsd(o.amountUsd) + '</span></div>' +
    '</button>';
  }).join('');

  const docRows = signed.map(function (o) {
    const c = getContract(o);
    return '<div class="docrow">' +
      '<div class="d-main"><div class="d-title">' + esc(orderTitle(o)) + '</div>' +
        '<div class="d-sub"><span class="mono">' + esc(o.orderNo) + '</span> · ' + esc(c.signedAt) + ' · <span class="mono">' + esc(c.docHash.slice(0, 10)) + '…</span></div></div>' +
      '<button class="btn sm" data-act="open-contract" data-no="' + esc(o.orderNo) + '">' + glyph('receipt', 'sm') + esc(t('mp.viewContract')) + '</button>' +
      '<button class="btn sm" data-act="open-receipt" data-no="' + esc(o.orderNo) + '">' + esc(t('mp.viewReceipt')) + '</button>' +
    '</div>';
  }).join('');

  const seg = ui.mpSeg;
  const pane = seg === 'inquiry' ? inquiryPaneHtml(m) : (seg === 'notice' ? noticePaneHtml() : faqPaneHtml());

  return head +
    profile +
    '<div class="mp-grid">' +
      '<div class="mp-col">' +
        '<div class="card"><h2>' + esc(t('mp.orders')) + '</h2>' +
          (orders.length ? '<div class="list">' + orderRows + '</div>' : '<p class="empty">' + esc(t('mp.noOrders')) + '</p>') +
        '</div>' +
        '<div class="card"><h2>' + esc(t('mp.contracts')) + '</h2>' +
          (signed.length ? '<div class="list">' + docRows + '</div>' : '<p class="empty">' + esc(t('mp.noContracts')) + '</p>') +
        '</div>' +
      '</div>' +
      '<div class="mp-col">' +
        '<div class="card">' +
          '<div class="seg">' +
            '<button class="' + (seg === 'inquiry' ? 'on' : '') + '" data-act="mp-seg" data-v="inquiry">' + esc(t('mp.segInquiry')) + '</button>' +
            '<button class="' + (seg === 'notice' ? 'on' : '') + '" data-act="mp-seg" data-v="notice">' + esc(t('mp.segNotice')) + '</button>' +
            '<button class="' + (seg === 'faq' ? 'on' : '') + '" data-act="mp-seg" data-v="faq">' + esc(t('mp.segFaq')) + '</button>' +
          '</div>' +
          '<div class="mt10">' + pane + '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
}

function inquiryPaneHtml(m) {
  const mine = inquiryAll().filter(function (q) { return q.memberNo === m.memberNo; });
  const typeOpts = INQUIRY_TYPES.map(function (x) { return '<option value="' + esc(x.id) + '">' + esc(t(x.key)) + '</option>'; }).join('');
  const list = mine.map(function (q) {
    return '<div class="item">' +
      '<div class="it-top"><span class="it-title">' + esc(q.title) + '</span><span class="pill ' + (q.status === '답변완료' ? 'ok' : 'info') + '">' + esc(t(q.status === '답변완료' ? 'st.answered' : 'st.received')) + '</span></div>' +
      '<div class="it-meta"><span class="mono">' + esc(q.id) + '</span><span>·</span><span>' + esc(q.type) + '</span><span>·</span><span>' + esc(q.createdAt) + '</span></div>' +
      '<p class="it-sub mt6" style="color:var(--text)">' + esc(q.body) + '</p>' +
      (q.answer ? '<div class="callout mt6">' + glyph('mail', 'sm') + '<div><b>' + esc(t('mp.answer')) + '</b> · ' + esc(q.answeredAt || '') + '<br>' + esc(q.answer) + '</div></div>' : '') +
    '</div>';
  }).join('');
  return '<div class="formgrid">' +
      '<div class="field"><label class="label" for="inqType">' + esc(t('mp.inqType')) + '</label><div class="select-wrap"><select class="input" id="inqType">' + typeOpts + '</select></div></div>' +
      '<div class="field"><label class="label" for="inqTitle">' + esc(t('mp.inqTitle')) + '</label><input class="input" id="inqTitle" type="text" maxlength="80" placeholder="' + esc(t('mp.inqTitle')) + '"></div>' +
      '<div class="field"><label class="label" for="inqBody">' + esc(t('mp.inqBody')) + '</label><textarea class="input" id="inqBody" rows="3" maxlength="800" placeholder="' + esc(t('mp.inqBody')) + '"></textarea></div>' +
    '</div>' +
    '<p class="errbox" id="inqErr" hidden></p>' +
    '<div class="btnrow mt10"><button class="btn key block" data-act="inq-submit">' + glyph('pencil', 'sm') + esc(t('mp.inqSubmit')) + '</button></div>' +
    '<div class="label mt14">' + esc(t('mp.myInquiries')) + '</div>' +
    (mine.length ? '<div class="list">' + list + '</div>' : '<p class="empty">' + esc(t('mp.noInquiries')) + '</p>');
}
function submitInquiry() {
  const m = me(); if (!m) return;
  const type = ($('#inqType') || {}).value || INQUIRY_TYPES[0].id;
  const title = (($('#inqTitle') || {}).value || '').trim();
  const body = (($('#inqBody') || {}).value || '').trim();
  const err = $('#inqErr');
  if (!title || !body) { if (err) { err.textContent = t('mp.inqEmpty'); err.hidden = false; } return; }
  const now = new Date();
  const y = ymd(now);
  let seq = 1;
  inquiryAll().forEach(function (q) { if (q.id.startsWith('Q-' + y + '-')) { const n = parseInt(q.id.slice(('Q-' + y + '-').length), 10) || 0; if (n >= seq) seq = n + 1; } });
  const id = 'Q-' + y + '-' + String(seq).padStart(3, '0');
  saveInquiry({ id: id, memberNo: m.memberNo, type: type, title: title, body: body, createdAt: fmtDateTime(now), status: '접수', answer: '' });
  renderView();
  toast(t('mp.inqDone'));
}
function noticePaneHtml() {
  const list = NOTICES.slice().sort(function (a, b) { return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.date).localeCompare(String(a.date)); });
  return list.map(function (n) {
    const k = 'n' + n.id;
    const open = !!ui.expanded[k];
    return '<button class="acc" aria-expanded="' + (open ? 'true' : 'false') + '" data-act="acc" data-k="' + k + '">' +
        '<span class="grow">' + (n.pinned ? '<span class="pill key" style="margin-right:5px">NEW</span>' : '') + esc(n.title) +
          '<span class="it-sub" style="display:block;font-weight:400">' + esc(n.date) + '</span></span>' + glyph('chevron-down', 'sm') + '</button>' +
      (open ? '<div class="acc-body">' + esc(n.body) + '</div>' : '');
  }).join('');
}
function faqListHtml() {
  const q = ui.mpFaqQuery.trim().toLowerCase();
  const list = FAQS.filter(function (f) { return !q || f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q); });
  if (!list.length) return '<p class="empty">' + esc(t('mp.noInquiries')) + '</p>';
  return list.map(function (f) {
    const k = 'f' + f.id;
    const open = !!ui.expanded[k];
    return '<button class="acc" aria-expanded="' + (open ? 'true' : 'false') + '" data-act="acc" data-k="' + k + '">' +
        '<span class="grow">' + esc(f.q) + '</span>' + glyph('chevron-down', 'sm') + '</button>' +
      (open ? '<div class="acc-body">' + esc(f.a) + '</div>' : '');
  }).join('');
}
function faqPaneHtml() {
  return '<div class="field"><label class="label sr-only" for="faqSearch">' + esc(t('mp.faqSearchPh')) + '</label>' +
    '<input class="input" id="faqSearch" data-input="faq" type="search" placeholder="' + esc(t('mp.faqSearchPh')) + '" value="' + esc(ui.mpFaqQuery) + '"></div>' +
    '<div id="faqList" class="mt6">' + faqListHtml() + '</div>';
}

/* ── 주문 상세 시트 ── */
function openOrderSheet(no) {
  const o = getOrder(no);
  if (!o) return;
  openSheet(orderSheetHtml(o));
}
function orderSheetHtml(o) {
  const map = memberMap();
  const p = productById(o.productId);
  const buyer = map[o.buyer];
  const ct = getContract(o);
  const comms = calcCommissions(o, map);
  const paidish = hasCommissionBase(o);

  const payRows = [];
  payRows.push('<div class="kv"><span class="k">' + esc(t('od.method')) + '</span><span class="v">' + esc(methodName(o.method)) + '</span></div>');
  if (o.method === 'toss') {
    payRows.push('<div class="kv"><span class="k">' + esc(t('od.approvalNo')) + '</span><span class="v mono">' + esc(o.approvalNo || '—') + '</span></div>');
    payRows.push('<div class="kv"><span class="k">' + esc(t('od.paidAt')) + '</span><span class="v">' + esc(o.paidAt || '—') + '</span></div>');
  } else {
    payRows.push('<div class="kv"><span class="k">' + esc(t('od.account')) + '</span><span class="v">' + esc(BANK_ACCOUNT.bank) + ' ' + esc(BANK_ACCOUNT.account) + ' (' + esc(BANK_ACCOUNT.holder) + ')</span></div>');
    payRows.push('<div class="kv"><span class="k">' + esc(t('od.depositor')) + '</span><span class="v">' + esc(o.depositor || '') + '</span></div>');
    if (o.status === '입금대기') payRows.push('<div class="kv"><span class="k">' + esc(t('od.due')) + '</span><span class="v">' + esc(o.dueAt || '—') + '</span></div>');
    if (o.paidAt) payRows.push('<div class="kv"><span class="k">' + esc(t('od.paidAt')) + '</span><span class="v">' + esc(o.paidAt) + '</span></div>');
  }

  /* 진행 타임라인 */
  const steps = [];
  steps.push({ ok: true, label: t('co.step1'), time: o.createdAt || '' });
  if (o.status === '입금대기') steps.push({ ok: false, label: t('st.bankwait'), time: o.dueAt ? (t('od.due') + ' ' + o.dueAt) : '' });
  else if (o.paidAt) steps.push({ ok: true, label: t('co.step1') + ' · ' + t('st.paid'), time: o.paidAt });
  if (isSigned(o)) steps.push({ ok: true, label: t('co.signTitle'), time: o.signedAt || '' });
  if (o.status === '환불요청') steps.push({ ok: false, label: t('st.refundreq'), time: o.refundReqAt || '' });
  if (o.status === '환불완료') steps.push({ ok: true, label: t('st.refunded') + ' · ' + t('st.deduct'), time: o.refundedAt || '' });
  if (o.status === '취소') steps.push({ ok: false, label: t('st.canceled'), time: o.canceledAt || '' });
  if (paidish && o.closed) steps.push({ ok: true, label: t('od.closedNote'), time: '' });
  if (paidish && !o.closed) steps.push({ ok: false, label: t('od.pendingNote'), time: '' });

  const commHtml = comms.length ?
    '<div class="fillbox mt10">' +
      '<div class="fine" style="font-weight:700;color:var(--text)">' + esc(t('od.commission')) + '</div>' +
      comms.map(function (c) {
        const rec = map[c.recipientNo];
        const signed = c.negative ? -c.amountUsd : c.amountUsd;
        return '<div class="kv"><span class="k">' + esc(t('of.rate' + c.level)) + ' · ' + esc(rec ? rec.name : c.recipientNo) + ' (' + esc(t('grade.' + c.grade)) + ' ' + c.rate + '%)</span>' +
          '<span class="v">' + fmtUsdSigned(signed) + ' <span class="pill ' + commStatusPill(c.status) + '">' + esc(t(commStatusKey(c.status))) + '</span></span></div>';
      }).join('') +
      '<p class="fine mt6">' + esc(t('od.commNote')) + '</p>' +
    '</div>' : '';

  let actions = '';
  if (o.status === '입금대기') {
    actions = '<div class="btnrow mt14">' +
      '<button class="btn key grow" data-act="od-demo-bank" data-no="' + esc(o.orderNo) + '">' + esc(t('od.demoConfirmBank')) + '</button>' +
      '<button class="btn danger" data-act="od-cancel-order" data-no="' + esc(o.orderNo) + '">' + esc(t('od.cancelOrder')) + '</button>' +
    '</div>';
  } else if (o.status === '결제완료') {
    actions = '<div class="btnrow mt14">' +
      '<button class="btn danger block" data-act="od-refund-req" data-no="' + esc(o.orderNo) + '">' + esc(t('od.requestRefund')) + '</button>' +
    '</div>';
  } else if (o.status === '환불요청') {
    actions = '<div class="btnrow mt14">' +
      '<button class="btn key grow" data-act="od-demo-refund" data-no="' + esc(o.orderNo) + '">' + esc(t('od.demoApproveRefund')) + '</button>' +
    '</div>';
  }

  return sheetHead(esc(t('od.title')) + ' <span class="mono" style="font-size:13px;font-weight:600;color:var(--quiet)">' + esc(o.orderNo) + '</span>') +
    '<div class="sheet-body">' +
      '<div class="row wrap" style="gap:6px"><span class="pill ' + statusCls(o.status) + '">' + esc(t(statusKey(o.status))) + '</span>' +
        (isSigned(o) ? '<span class="pill info">' + glyph('check', 'sm') + esc(t('st.signed')) + '</span>' : '') +
        (o.closed && paidish ? '<span class="pill ok">' + esc(t('od.closedNote')) + '</span>' : '') + '</div>' +
      '<div class="fillbox mt10">' +
        '<div class="it-title">' + esc(orderTitle(o)) + '</div>' +
        '<div class="kv mt6"><span class="k">' + esc(t('od.qty')) + '</span><span class="v">' + o.qty + '</span></div>' +
        '<div class="kv"><span class="k">' + esc(t('d.total')) + ' (USD)</span><span class="v nw" style="font-size:17px;font-weight:800">' + fmtUsd(o.amountUsd) + '</span></div>' +
        '<div class="kv"><span class="k">' + esc(t('d.krw')) + '</span><span class="v nw">' + fmtKrw(o.amountUsd) + '</span></div>' +
        '<div class="kv"><span class="k">' + esc(t('d.pv')) + '</span><span class="v nw">' + fmtUsd(o.pvUsd) + '</span></div>' +
        (buyer ? '<div class="kv"><span class="k">' + esc(t('co.orderer')) + '</span><span class="v">' + esc(buyer.name) + ' (' + esc(buyer.memberNo) + ')</span></div>' : '') +
      '</div>' +
      '<div class="label mt14">' + esc(t('od.payment')) + '</div>' +
      '<div class="fillbox mt6">' + payRows.join('') + '</div>' +
      '<div class="label mt14">' + esc(t('od.contract')) + '</div>' +
      '<div class="fillbox mt6">' +
        '<div class="kv"><span class="k">' + esc(t('od.signedAt')) + '</span><span class="v">' + esc(ct.signedAt || '—') + '</span></div>' +
        '<div class="kv"><span class="k">' + esc(t('od.hash')) + ' (SHA-256)</span><span class="v mono" style="font-size:11px;overflow-wrap:anywhere">' + esc(ct.docHash.slice(0, 32)) + '…</span></div>' +
        '<div class="btnrow mt10">' +
          '<button class="btn sm" data-act="open-contract" data-no="' + esc(o.orderNo) + '">' + glyph('receipt', 'sm') + esc(t('od.viewContract')) + '</button>' +
          '<button class="btn sm" data-act="dl-contract" data-no="' + esc(o.orderNo) + '">' + glyph('download', 'sm') + esc(t('od.dlContract')) + '</button>' +
          '<button class="btn sm" data-act="dl-receipt" data-no="' + esc(o.orderNo) + '">' + glyph('download', 'sm') + esc(t('od.dlReceipt')) + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="label mt14">' + esc(t('od.commission')) + '</div>' +
      (paidish ? commHtml : '<p class="fine mt6">' + esc(t('od.noCommission')) + '</p>') +
      actions +
      '<div class="btnrow mt10"><button class="btn quiet block" data-act="close-sheet">' + esc(t('common.close')) + '</button></div>' +
    '</div>';
}

/* ── 전자서명 계약서 · 영수증 ── */
function sigImgHtml(ct) {
  if (ct.signature) return '<img src="' + ct.signature + '" alt="signature">';
  return seedSignatureSvg(ct.signerName || '', ct.docHash || '');
}
function contractPaperHtml(o, ct) {
  const p = productById(o.productId);
  const map = memberMap();
  const buyer = map[o.buyer];
  const trees = p ? p.trees * o.qty : 0;
  const optDesc = o.option ? t('opt.' + o.option + '.name') + ' — ' + t('opt.' + o.option + '.desc') : '단일 지급 구조 (팔카타)';
  return '<div class="paper">' +
    '<h3>전자서명 구매계약서</h3>' +
    '<p class="p-sub">계약번호 ' + esc(o.orderNo) + ' · 서식 ' + esc(ct.version || CONTRACT_VERSION) + ' · 약관 ' + esc(ct.termsVersion || TERMS_VERSION) + '</p>' +
    '<div class="p-sec">' +
      '<div class="p-h">1. 당사자</div>' +
      '<div class="p-row"><span>매도인 (한국 판매·계약)</span><span>' + esc(LEGAL.kr.name) + ' (' + esc(LEGAL.kr.bizNo) + ')<br>' + esc(LEGAL.kr.addr) + '</span></div>' +
      '<div class="p-row"><span>공급·현지 운영 (필리핀)</span><span>' + esc(LEGAL.ph.name) + ' (SEC ' + esc(LEGAL.ph.secNo) + ')<br>' + esc(LEGAL.ph.addr) + '</span></div>' +
      '<div class="p-row"><span>구매자</span><span>' + esc(buyer ? buyer.name : o.buyer) + ' (' + esc(o.buyer) + ')</span></div>' +
    '</div>' +
    '<div class="p-sec">' +
      '<div class="p-h">2. 상품 및 대금</div>' +
      '<div class="p-row"><span>상품</span><span>' + esc(p ? t(p.nameKey) : o.productId) + '</span></div>' +
      '<div class="p-row"><span>수종 · 그루 수</span><span>' + esc(p ? t('species.' + p.species) : '') + ' · ' + trees + '그루</span></div>' +
      '<div class="p-row"><span>수량</span><span>' + o.qty + '</span></div>' +
      '<div class="p-row"><span>판매가 (USD)</span><span>' + fmtUsd(o.amountUsd) + '</span></div>' +
      '<div class="p-row"><span>원화 참고금액</span><span>' + fmtKrw(o.amountUsd) + ' (참고 환율 1,450원/$, VAT 별도)</span></div>' +
      '<div class="p-row"><span>PV</span><span>' + fmtUsd(o.pvUsd) + '</span></div>' +
      '<div class="p-row"><span>결제수단</span><span>' + esc(methodName(o.method)) + '</span></div>' +
    '</div>' +
    '<div class="p-sec">' +
      '<div class="p-h">3. 지급 구조</div>' +
      '<p class="p-text">' + esc(optDesc) + '</p>' +
    '</div>' +
    '<div class="p-sec">' +
      '<div class="p-h">4. 위험 고지</div>' +
      '<p class="p-text">수익·생장 관련 수치는 현재 시세·예시 기준 예측치이며 보장되지 않으며, 당시 시세에 따라 변경될 수 있습니다. 천재지변·병해충 등에 따라 조림 성과가 달라질 수 있습니다. 원화 환산은 참고용입니다.</p>' +
    '</div>' +
    '<div class="p-sec">' +
      '<div class="p-h">5. 전자서명 증적</div>' +
      '<div class="sig-wrap">' +
        '<div class="sig-box" id="sigBox">' + sigImgHtml(ct) + '</div>' +
        '<div class="p-row"><span>서명자</span><span>' + esc(ct.signerName || '—') + '</span></div>' +
        '<div class="p-row"><span>서명 시각</span><span>' + esc(ct.signedAt || '—') + '</span></div>' +
        '<div class="p-row"><span>접속 IP (데모)</span><span>' + esc(ct.ip || '203.0.113.24') + '</span></div>' +
      '</div>' +
      '<p class="p-text" style="margin-top:6px">문서 해시 (SHA-256):</p>' +
      '<p class="hash">' + esc(ct.docHash) + '</p>' +
    '</div>' +
    '<p class="stamp">본 계약서는 데모 · 시제품(GT-SPEC-2026-001 v1.0) 환경에서 생성된 문서로 법적 효력이 없습니다.</p>' +
  '</div>';
}
function openContractSheet(no) {
  const o = getOrder(no);
  if (!o) return;
  const ct = getContract(o);
  openSheet(
    sheetHead(esc(t('co.signTitle'))) +
    '<div class="sheet-body">' +
      contractPaperHtml(o, ct) +
      '<div class="btnrow mt14">' +
        '<button class="btn key" data-act="dl-contract" data-no="' + esc(o.orderNo) + '">' + glyph('download', 'sm') + esc(t('od.dlContract')) + '</button>' +
        '<button class="btn" data-act="dl-receipt" data-no="' + esc(o.orderNo) + '">' + glyph('download', 'sm') + esc(t('od.dlReceipt')) + '</button>' +
      '</div>' +
      '<div class="btnrow mt10"><button class="btn quiet block" data-act="close-sheet">' + esc(t('common.close')) + '</button></div>' +
    '</div>',
    { wide: true }
  );
}
function receiptLines(o) {
  const ct = getContract(o);
  const p = productById(o.productId);
  const map = memberMap();
  const buyer = map[o.buyer];
  const comms = calcCommissions(o, map);
  const lines = [];
  lines.push('그린테크 영수증 (데모 · 시제품 GT-SPEC-2026-001 v1.0)');
  lines.push('================================================');
  lines.push('주문번호: ' + o.orderNo);
  lines.push('주문일시: ' + (o.createdAt || ''));
  lines.push('결제일시: ' + (o.paidAt || '-'));
  lines.push('결제수단: ' + methodName(o.method));
  lines.push('결제상태: ' + t(statusKey(o.status)));
  if (o.method === 'toss') lines.push('승인번호: ' + (o.approvalNo || '-'));
  lines.push('');
  lines.push('[공급자] ' + LEGAL.kr.name + ' / 사업자등록번호 ' + LEGAL.kr.bizNo);
  lines.push('주소: ' + LEGAL.kr.addr);
  lines.push('[공급·현지 운영] ' + LEGAL.ph.name + ' / SEC ' + LEGAL.ph.secNo + ' / ' + LEGAL.ph.addr);
  lines.push('');
  lines.push('[구매자] ' + (buyer ? buyer.name : '') + ' (' + o.buyer + ')');
  lines.push('[상품] ' + (p ? t(p.nameKey) : o.productId) + (o.option ? ' / ' + t('opt.' + o.option + '.name') : '') + ' x ' + o.qty);
  lines.push('[그루 수] ' + (p ? p.trees * o.qty : 0) + '그루');
  lines.push('[판매가] ' + fmtUsd(o.amountUsd) + ' (KRW 참고 ' + fmtKrw(o.amountUsd) + ', VAT 별도, 1,450원/$)');
  lines.push('[PV] ' + fmtUsd(o.pvUsd));
  lines.push('');
  if (comms.length) {
    lines.push('[3단 수당 산정] 합계 ' + fmtUsd(comms.reduce(function (s, c) { return s + c.amountUsd; }, 0)) + ' (PV의 25% 상한)');
    comms.forEach(function (c) {
      const rec = map[c.recipientNo];
      lines.push('  - ' + c.level + '단 ' + (rec ? rec.name : c.recipientNo) + ' (' + t('grade.' + c.grade) + ' ' + c.rate + '%) ' + fmtUsd(c.negative ? -c.amountUsd : c.amountUsd) + ' [' + c.status + ']');
    });
  } else {
    lines.push('[3단 수당] 없음 (미결제·취소)');
  }
  lines.push('');
  lines.push('문서 해시(SHA-256): ' + ct.docHash);
  lines.push('서명자: ' + (ct.signerName || '-') + ' / 서명 시각: ' + (ct.signedAt || '-'));
  lines.push('');
  lines.push('※ 본 영수증은 데모 환경에서 생성된 문서로 법적 효력이 없습니다.');
  return lines;
}
function openReceiptSheet(no) {
  const o = getOrder(no);
  if (!o) return;
  const lines = receiptLines(o);
  openSheet(
    sheetHead(esc(t('mp.viewReceipt'))) +
    '<div class="sheet-body">' +
      '<div class="paper"><pre style="margin:0;font-family:inherit;white-space:pre-wrap;font-size:12px;line-height:1.65;color:var(--paper-ink)">' + esc(lines.join('\n')) + '</pre></div>' +
      '<div class="btnrow mt14">' +
        '<button class="btn key" data-act="dl-receipt" data-no="' + esc(o.orderNo) + '">' + glyph('download', 'sm') + esc(t('od.dlReceipt')) + '</button>' +
        '<button class="btn" data-act="open-contract" data-no="' + esc(o.orderNo) + '">' + glyph('receipt', 'sm') + esc(t('od.viewContract')) + '</button>' +
      '</div>' +
      '<div class="btnrow mt10"><button class="btn quiet block" data-act="close-sheet">' + esc(t('common.close')) + '</button></div>' +
    '</div>'
  );
}
function downloadBlob(filename, mime, content) {
  try {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
  } catch (e) { /* ignore */ }
}
function downloadContractHtml(no) {
  const o = getOrder(no); if (!o) return;
  const ct = getContract(o);
  const html = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" as="style" crossorigin href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" /><title>전자서명 구매계약서 ' + esc(o.orderNo) + '</title>' +
    '<style>body{margin:0;background:#F3F4F6;font-family:"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, system-ui, Roboto, "Helvetica Neue", "Segoe UI", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif;color:#111214}' +
    '.paper{background:#fff;max-width:720px;margin:24px auto;padding:32px 28px;font-size:13px;line-height:1.65}' +
    '.paper h3{text-align:center;font-size:19px;letter-spacing:.06em;margin:0 0 4px}' +
    '.p-sub{text-align:center;font-size:11px;color:#5B6068;margin:0 0 14px}' +
    '.p-sec{margin-top:14px}.p-h{font-weight:800;font-size:12.5px;margin-bottom:3px}' +
    '.p-row{display:flex;justify-content:space-between;gap:12px;padding:2px 0}.p-row span:first-child{color:#5B6068;flex:none}.p-row span:last-child{text-align:right;font-weight:600}' +
    '.p-text{color:#5B6068;margin:0}.sig-box{background:#fff;border:1px solid #DDE0E4;border-radius:10px;height:80px;display:flex;align-items:center;justify-content:center;margin:8px 0;overflow:hidden}' +
    '.sig-box img,.sig-box svg{max-height:74px;max-width:100%}.hash{font-size:11px;color:#5B6068;word-break:break-all;font-family:monospace}' +
    '.stamp{margin-top:14px;text-align:center;font-size:10.5px;color:#5B6068}@media print{body{background:#fff}.paper{margin:0}}</style></head><body>' +
    contractPaperHtml(o, ct) + '</body></html>';
  downloadBlob('그린테크_전자서명_구매계약서_' + o.orderNo + '.html', 'text/html;charset=utf-8', html);
}
function downloadReceiptTxt(no) {
  const o = getOrder(no); if (!o) return;
  downloadBlob('그린테크_영수증_' + o.orderNo + '.txt', 'text/plain;charset=utf-8', receiptLines(o).join('\n'));
}

/* ── 주문 상태 액션 ── */
function odConfirmBank(no) {
  const o = getOrder(no); if (!o) return;
  const now = new Date();
  o.status = '결제완료';
  o.paidAt = fmtDateTime(now);
  o.bankConfirmedAt = o.paidAt;
  saveOrder(o);
  refreshSheet(orderSheetHtml(o));
  renderView();
  toast(t('od.bankOkToast'));
}
async function odCancelOrder(no) {
  const o = getOrder(no); if (!o) return;
  const ok = await confirmDialog({ title: t('od.cancelConfirmTitle'), msg: t('od.cancelConfirmMsg'), ok: t('od.cancelOrder'), danger: true });
  if (!ok) return;
  o.status = '취소';
  o.canceledAt = fmtDateTime(new Date());
  saveOrder(o);
  closeSheet();
  renderView();
  toast(t('od.canceledToast'));
}
function openRefundDialog(no) {
  const o = getOrder(no); if (!o) return;
  openDialog(
    '<h3>' + esc(t('od.requestRefund')) + '</h3>' +
    '<p>' + esc(t('od.refundConfirmMsg')) + '</p>' +
    '<div class="field mt10"><label class="label" for="rfReason">' + esc(t('od.refundReason')) + '</label>' +
      '<div class="select-wrap"><select class="input" id="rfReason">' +
        '<option value="단순 변심">' + esc(t('od.refundReason1')) + '</option>' +
        '<option value="상품 설명 불일치">' + esc(t('od.refundReason2')) + '</option>' +
        '<option value="기타">' + esc(t('od.refundReason3')) + '</option>' +
      '</select></div></div>' +
    '<div class="field mt10"><label class="label" for="rfMemo">' + esc(t('od.refundMemo')) + '</label>' +
      '<textarea class="input" id="rfMemo" rows="2" maxlength="300"></textarea></div>' +
    '<div class="btnrow"><button class="btn" id="dlgCancel">' + esc(t('common.cancel')) + '</button>' +
      '<button class="btn danger" id="rfSubmit">' + esc(t('od.requestRefund')) + '</button></div>'
  );
  $('#dlgCancel').onclick = function () { closeDialog(); };
  $('#rfSubmit').onclick = async function () {
    const reason = ($('#rfReason') || {}).value || '기타';
    const memo = (($('#rfMemo') || {}).value || '').trim();
    const m = me();
    const sec = m ? getSec(m.memberNo) : null;
    if (sec && sec.pinSet) {
      closeDialog();
      const ok = await askPin();
      if (!ok) return;
    }
    const cur = getOrder(no); if (!cur) return;
    cur.status = '환불요청';
    cur.refundReason = reason;
    cur.refundMemo = memo;
    cur.refundReqAt = fmtDateTime(new Date());
    saveOrder(cur);
    closeDialog();
    refreshSheet(orderSheetHtml(cur));
    renderView();
    toast(t('od.refundReqToast'));
  };
}
async function odApproveRefund(no) {
  const o = getOrder(no); if (!o) return;
  const ok = await confirmDialog({ title: t('od.demoApproveRefund'), msg: t('od.refundConfirmMsg'), ok: t('common.confirm'), danger: true });
  if (!ok) return;
  o.status = '환불완료';
  o.refundedAt = fmtDateTime(new Date());
  saveOrder(o);
  refreshSheet(orderSheetHtml(o));
  renderView();
  toast(t('od.refundOkToast'));
}

/* ════════════════════════════════════════════════════════════════
   9. 마이오피스 (영업자 전용)
   ════════════════════════════════════════════════════════════════ */
function renderOffice() {
  const head = '<div class="page-head"><h1>' + esc(t('of.title')) + '</h1><p class="sub">' + esc(t('of.sub')) + '</p></div>';
  const map = memberMap();
  const m = me();
  if (!m || m.type !== 'sales') {
    const cur = m ? (m.name + ' · ' + t('grade.' + m.grade)) : t('role.visitor');
    return head +
      '<div class="card">' +
        '<div class="row" style="align-items:flex-start;gap:10px">' + glyph('lock') +
          '<div class="grow"><h2>' + esc(t('of.gateTitle')) + '</h2><p class="card-desc">' + esc(t('of.gateDesc')) + '</p></div>' +
        '</div>' +
        '<p class="fine mt10">' + esc(t('role.title')) + ': ' + esc(cur) + '</p>' +
        '<div class="btnrow mt14">' +
          '<button class="btn key" data-act="of-gate-demo">' + esc(t('of.gateDemo')) + '</button>' +
          '<button class="btn" data-act="open-signup">' + esc(t('of.gateSignup')) + '</button>' +
          '<button class="btn" data-act="open-role">' + esc(t('of.gateSwitch')) + '</button>' +
        '</div>' +
      '</div>';
  }

  const orders = allOrders();
  const st = salesStats(m.memberNo, map, orders);
  const comms = commissionsOf(m.memberNo, map, orders);
  let conf = 0, pend = 0, ded = 0;
  comms.forEach(function (c) {
    if (c.status === '확정') conf += c.amountUsd;
    else if (c.status === '대기' || c.status === '지급 보류') pend += c.amountUsd;   // B-8: 환불요청(지급 보류)은 지급 전 대기로 집계
    else ded += c.amountUsd;
  });
  const ref = m.referrer ? map[m.referrer] : null;

  const identity =
    '<div class="card">' +
      '<div class="row between wrap" style="align-items:flex-start">' +
        '<div class="grow" style="flex:1 1 190px;min-width:0">' +
          '<div class="row wrap" style="gap:6px"><span style="font-size:19px;font-weight:800;letter-spacing:-.02em">' + esc(m.name) + '</span>' +
            '<span class="pill key">' + esc(t('grade.' + m.grade)) + '</span><span class="pill info mono">' + esc(m.memberNo) + '</span></div>' +
          '<p class="fine mt6">' + esc(t('of.center')) + ': ' + esc(m.center || '—') + ' · ' + esc(t('of.referrer')) + ': ' + (ref ? esc(ref.name + ' (' + ref.memberNo + ')') : esc(t('role.noRef'))) + '</p>' +
        '</div>' +
        '<div class="codebox"><span class="fine">' + esc(t('of.myCode')) + '</span><span class="code mono">' + esc(m.memberNo) + '</span>' +
          '<button data-act="of-copy" data-code="' + esc(m.memberNo) + '">' + glyph('copy', 'sm') + esc(t('of.copy')) + '</button></div>' +
      '</div>' +
    '</div>';

  const kpis =
    '<div class="kpi-grid">' +
      '<div class="kpi"><div class="k-label">' + esc(t('of.kpiOwn')) + '</div><div class="k-val">' + fmtUsd(st.own) + '</div><div class="k-sub">' + esc(t('of.kpiOwnSub', { pv: '$' + st.ownPv.toLocaleString('en-US') })) + ' · ' + fmtKrw(st.own) + '</div></div>' +
      '<div class="kpi"><div class="k-label">' + esc(t('of.kpiDown')) + '</div><div class="k-val">' + fmtUsd(st.down) + '</div><div class="k-sub">' + esc(t('of.kpiDownSub', { n: st.downCount, pv: '$' + st.downPv.toLocaleString('en-US') })) + '</div></div>' +
      '<div class="kpi"><div class="k-label">' + esc(t('of.kpiConf')) + '</div><div class="k-val">' + fmtUsd(conf) + '</div><div class="k-sub">' + esc(t('of.kpiConfSub')) + ' · ' + fmtKrw(conf) + '</div></div>' +
      '<div class="kpi"><div class="k-label">' + esc(t('of.kpiPend')) + '</div><div class="k-val">' + fmtUsd(pend) + '</div><div class="k-sub">' + esc(t('of.kpiPendSub')) + ' · ' + fmtKrw(pend) + '</div></div>' +
    '</div>';

  /* 3단 수당 요약 */
  const rateCard =
    '<div class="card">' +
      '<h2>' + esc(t('of.rateTitle')) + '</h2>' +
      '<div class="ratebar mt10"><i class="r1" style="width:48%"></i><i class="r2" style="width:32%"></i><i class="r3" style="width:20%"></i></div>' +
      '<div class="legend">' +
        '<div><b>12%</b>' + esc(t('of.rate1')) + ' · ' + esc(t('grade.agency')) + '</div>' +
        '<div><b>8%</b>' + esc(t('of.rate2')) + ' · ' + esc(t('grade.branch')) + '</div>' +
        '<div><b>5%</b>' + esc(t('of.rate3')) + ' · ' + esc(t('grade.master')) + '</div>' +
        '<div><b>25%</b>' + esc(t('of.rateSum')) + '</div>' +
      '</div>' +
      '<p class="fine mt10">' + esc(t('of.rateNote')) + '</p>' +
      '<p class="checkline mt6">' + glyph('check-circle', 'sm') + esc(t('of.myGradeRate', { grade: t('grade.' + m.grade), rate: GRADES[m.grade].rate })) + '</p>' +
    '</div>';

  /* T-트리 — 최상위(추천인 없음) 회원을 모두 숲(forest)으로 표시 (B-4) */
  const treeHtmlStr = treeForestHtml(map, m.memberNo, orders);
  const treeCard =
    '<div class="card">' +
      '<div class="row between wrap" style="gap:6px"><h2>' + esc(t('of.treeTitle')) + '</h2>' +
        '<button class="btn sm" data-act="tree-attempt">' + esc(t('of.treeAttempt')) + '</button></div>' +
      treeHtmlStr +
      '<div class="row wrap mt6" style="gap:6px"><span class="pill warn">' + esc(t('of.treeBlocked')) + '</span><span class="pill info">' + esc(t('of.treeBlockedSub')) + '</span></div>' +
      '<p class="fine mt10">' + esc(t('of.treeNote')) + '</p>' +
    '</div>';

  /* 보상플랜 시뮬레이터 */
  const sim = ui.sim;
  let sp = productById(sim.productId) || PRODUCTS[3];
  if (!sp.optSel) sim.option = null;
  if (sp.optSel && !sim.option) sim.option = 'A';
  const simPv = sp.pvUsd * sim.qty;
  const simCard =
    '<div class="card">' +
      '<h2>' + esc(t('of.simTitle')) + '</h2>' +
      '<div class="formgrid two mt10">' +
        '<div class="field"><label class="label" for="simProd">' + esc(t('of.simProduct')) + '</label><div class="select-wrap"><select class="input" id="simProd" data-change="sim-product">' +
          PRODUCTS.map(function (p) { return '<option value="' + p.id + '"' + (p.id === sp.id ? ' selected' : '') + '>' + esc(t(p.nameKey)) + ' · ' + fmtUsd(p.priceUsd) + '</option>'; }).join('') +
        '</select></div></div>' +
        (sp.optSel ?
          '<div class="field"><label class="label" for="simOpt">' + esc(t('of.simOption')) + '</label><div class="select-wrap"><select class="input" id="simOpt" data-change="sim-option">' +
            ['A', 'B'].map(function (o) { return '<option value="' + o + '"' + (sim.option === o ? ' selected' : '') + '>' + esc(t('opt.' + o + '.name')) + '</option>'; }).join('') +
          '</select></div></div>' :
          '<div class="field"><span class="label">' + esc(t('of.simOption')) + '</span><div class="fillbox" style="min-height:46px;display:flex;align-items:center;font-size:13px;color:var(--quiet)">' + esc(t('of.noOption')) + '</div></div>') +
      '</div>' +
      '<div class="row between mt10"><span class="label">' + esc(t('of.simQty')) + '</span>' +
        '<div class="stepper"><button data-act="sim-qty" data-d="-1" aria-label="minus">' + glyph('minus', 'sm') + '</button><span class="qty">' + sim.qty + '</span><button data-act="sim-qty" data-d="1" aria-label="plus">' + glyph('plus', 'sm') + '</button></div></div>' +
      '<div class="fillbox mt10">' +
        '<div class="kv"><span class="k">' + esc(t('of.simPV')) + '</span><span class="v">' + fmtUsd(simPv) + '</span></div>' +
        '<div class="kv"><span class="k">' + esc(t('d.rate1')) + '</span><span class="v">' + fmtUsd(simPv * 12 / 100) + ' <span class="fine">' + fmtKrw(simPv * 12 / 100) + '</span></span></div>' +
        '<div class="kv"><span class="k">' + esc(t('d.rate2')) + '</span><span class="v">' + fmtUsd(simPv * 8 / 100) + ' <span class="fine">' + fmtKrw(simPv * 8 / 100) + '</span></span></div>' +
        '<div class="kv"><span class="k">' + esc(t('d.rate3')) + '</span><span class="v">' + fmtUsd(simPv * 5 / 100) + ' <span class="fine">' + fmtKrw(simPv * 5 / 100) + '</span></span></div>' +
        '<div class="ratebar mt6"><i class="r1" style="width:48%"></i><i class="r2" style="width:32%"></i><i class="r3" style="width:20%"></i></div>' +
        '<div class="kv" style="padding-top:8px"><span class="k"><b>' + esc(t('of.simTotal')) + '</b></span><span class="v" style="font-size:19px;font-weight:800">' + fmtUsd(simPv * 25 / 100) + ' <span class="fine">' + fmtKrw(simPv * 25 / 100) + '</span></span></div>' +
      '</div>' +
      '<p class="fine mt10">' + esc(t('of.simNote')) + '</p>' +
    '</div>';

  /* 하선 매출 상세 */
  const dl = st.dl;
  const dlRows = Object.keys(dl).sort(function (a, b) { return dl[a] - dl[b] || a.localeCompare(b); }).map(function (no) {
    const dm = map[no]; if (!dm) return '';
    const pv = memberPv(no, orders);
    return '<div class="item"><div class="it-top"><span class="it-title">' + esc(dm.name) + ' <span class="pill info">' + esc(t('grade.' + dm.grade)) + '</span></span><span class="it-amt">' + fmtUsd(pv) + '</span></div>' +
      '<div class="it-meta"><span class="pill key">' + esc(t('of.downDepth' + dl[no])) + '</span><span class="mono">' + esc(dm.memberNo) + '</span><span>· ' + esc(t('d.pv')) + ' ' + fmtUsd(pv) + '</span></div></div>';
  }).join('');
  const downCard =
    '<div class="card"><h2>' + esc(t('of.downTitle')) + '</h2>' +
      (dlRows ? '<div class="list">' + dlRows + '</div>' : '<p class="empty">' + esc(t('of.downEmpty')) + '</p>') +
    '</div>';

  /* 수당 내역서 */
  const filterMap = { all: null, conf: '확정', pend: ['대기', '지급 보류'], deduct: '역정산 공제' };
  const want = filterMap[ui.ledgerFilter] || null;
  const rows = comms.filter(function (c) { return !want || (Array.isArray(want) ? want.indexOf(c.status) >= 0 : c.status === want); });
  const ledgerRowHtml = rows.map(function (c) {
    const o = c.order;
    const buyer = map[o.buyer];
    const signed = c.negative ? -c.amountUsd : c.amountUsd;
    return '<div class="lrow">' +
      '<div class="l-main">' +
        '<div class="l-order mono">' + esc(o.orderNo) + '</div>' +
        '<div class="l-meta">' + esc(dateOnly(o.createdAt)) + ' · ' + esc(buyer ? buyer.name : o.buyer) + ' · ' + esc(t('of.rate' + c.level)) + ' ' + esc(t('grade.' + c.grade)) + ' ' + c.rate + '%' + (c.truncated ? ' · 상한 절사' : '') + '</div>' +
        '<div class="it-meta" style="margin-top:4px"><span class="pill ' + commStatusPill(c.status) + '">' + esc(t(commStatusKey(c.status))) + '</span></div>' +
      '</div>' +
      '<div class="l-right"><span class="l-amt' + (c.negative ? ' neg' : '') + '">' + fmtUsdSigned(signed) + '</span><span class="l-krw">' + fmtKrw(signed) + '</span></div>' +
    '</div>';
  }).join('');
  const ledgerCard =
    '<div class="card">' +
      '<div class="row between wrap" style="gap:6px"><h2>' + esc(t('of.ledgerTitle')) + '</h2>' +
        '<button class="btn sm" data-act="dl-statement">' + glyph('download', 'sm') + esc(t('of.ledgerDownload')) + '</button></div>' +
      '<div class="chips mt10">' +
        [['all', 'of.filterAll'], ['conf', 'of.filterConfirmed'], ['pend', 'of.filterPending'], ['deduct', 'of.filterDeduct']].map(function (f) {
          return '<button class="' + (ui.ledgerFilter === f[0] ? 'on' : '') + '" data-act="ledger-filter" data-v="' + f[0] + '">' + esc(t(f[1])) + '</button>';
        }).join('') +
      '</div>' +
      '<div class="ledger-sum">' +
        '<div><span>' + esc(t('of.ledgerConf')) + '</span><b>' + fmtUsd(conf) + '</b></div>' +
        '<div><span>' + esc(t('of.ledgerPend')) + '</span><b>' + fmtUsd(pend) + '</b></div>' +
        '<div><span>' + esc(t('of.ledgerDeduct')) + '</span><b class="' + (ded ? 'neg' : '') + '">' + (ded ? '-' + fmtUsd(ded) : fmtUsd(0)) + '</b></div>' +
      '</div>' +
      '<div class="list">' + (rows.length ? ledgerRowHtml : '<p class="empty">' + esc(t('of.ledgerEmpty')) + '</p>') + '</div>' +
      '<p class="fine mt10">' + esc(t('of.ledgerNote')) + '</p>' +
    '</div>';

  return head + identity + kpis +
    '<div class="office-grid">' +
      '<div class="office-col">' + rateCard + treeCard + downCard + '</div>' +
      '<div class="office-col">' + simCard + ledgerCard + '</div>' +
    '</div>';
}

function treeRoots(map) {
  return Object.keys(map).filter(function (k) { return !map[k].referrer || !map[map[k].referrer]; }).sort();
}
function treeRoot(map) {
  const roots = treeRoots(map);
  return roots.length ? roots[0] : null;
}
function treeForestHtml(map, meNo, orders) {
  const roots = treeRoots(map);
  if (!roots.length) return '<p class="empty">—</p>';
  return '<div class="tree"><div class="tree-inner">' + roots.map(function (r) {
    return '<ul>' + treeNodeHtml(r, map, 0, meNo, orders) + '</ul>';
  }).join('') + '</div></div>';
}
function treeNodeHtml(no, map, depth, meNo, orders) {
  const mem = map[no];
  if (!mem) return '';
  const ownPv = memberPv(no, orders);
  let downPv = 0;
  const dl = downlineMap(no, map);
  downPv = Object.keys(dl).reduce(function (s, k) { return s + memberPv(k, orders); }, 0);
  let html = '<li>' +
    '<div class="node ' + (no === meNo ? 'me' : '') + '">' +
      '<div class="n-top"><span class="n-name">' + esc(mem.name) + '</span><span class="pill info">' + esc(t('grade.' + mem.grade)) + '</span>' + (no === meNo ? '<span class="me-chip">' + esc(t('of.treeMe')) + '</span>' : '') + '</div>' +
      '<span class="n-no mono">' + esc(mem.memberNo) + '</span>' +
      '<div class="n-pv"><span>' + esc(t('of.treeOwn')) + ' <b>' + fmtUsd(ownPv) + '</b></span><span>' + esc(t('of.treeDown')) + ' <b>' + fmtUsd(downPv) + '</b></span></div>' +
    '</div>';
  if (depth < 3) {
    const kids = childrenOf(no, map);
    if (kids.length) html += '<ul>' + kids.map(function (k) { return treeNodeHtml(k.memberNo, map, depth + 1, meNo, orders); }).join('') + '</ul>';
  } else {
    /* 3단 아래 — 실제 4단 자식이 있을 때만 '범위 초과 · 하드 스톱' 블록을 표시한다 (B-3) */
    const kids = childrenOf(no, map);
    if (kids.length) html += '<ul><li><div class="node blocked"><div class="n-top"><span class="n-name">' + esc(t('of.treeBlocked')) + '</span></div><span class="n-no">' + esc(t('of.treeBlockedSub')) + '</span></div></li></ul>';
  }
  html += '</li>';
  return html;
}

/* 복사 — 앱 웹뷰에는 navigator.clipboard가 없으므로 user gesture 안에서 textarea 선택 + execCommand('copy')만 사용한다.
   실패하면 호출부에서 "코드를 길게 눌러 복사" 안내를 띄운다(코드 텍스트는 항상 선택 가능한 일반 텍스트로 노출). */
function copyText(txt) {
  try {
    const ta = document.createElement('textarea');
    ta.value = txt;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.left = '0'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try { ta.setSelectionRange(0, txt.length); } catch (e) { /* ignore */ }
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    ta.remove();
    return Promise.resolve(!!ok);
  } catch (e) { return Promise.resolve(false); }
}

function downloadStatement() {
  const m = me(); if (!m) return;
  const map = memberMap();
  const orders = allOrders();
  const comms = commissionsOf(m.memberNo, map, orders);
  function signed(c) { return c.negative ? -c.amountUsd : c.amountUsd; }
  let conf = 0, pend = 0, ded = 0;
  comms.forEach(function (c) { if (c.status === '확정') conf += c.amountUsd; else if (c.status === '대기' || c.status === '지급 보류') pend += c.amountUsd; else ded += c.amountUsd; });
  const rows = comms.map(function (c) {
    const o = c.order; const b = map[o.buyer];
    return '<tr><td>' + esc(o.orderNo) + '</td><td>' + esc(dateOnly(o.createdAt)) + '</td><td>' + esc(b ? b.name : o.buyer) + '</td><td>' + c.level + '단</td><td>' + esc(t('grade.' + c.grade)) + '</td><td>' + c.rate + '%</td><td>' + fmtUsdSigned(signed(c)) + '</td><td>' + fmtKrw(signed(c)) + '</td><td>' + esc(c.status) + '</td></tr>';
  }).join('');
  const html = '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><link rel="stylesheet" as="style" crossorigin href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" /><title>' + esc(t('of.statementTitle')) + '</title><style>' +
    'body{font-family:"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, system-ui, Roboto, "Helvetica Neue", "Segoe UI", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif;color:#111214;margin:28px;font-variant-numeric:tabular-nums}' +
    'h1{font-size:20px;margin:0 0 4px}h2{font-size:13px;font-weight:600;color:#5B6068;margin:0 0 18px}' +
    'table{border-collapse:collapse;width:100%;font-size:12.5px}th,td{padding:7px 8px;text-align:left;border-bottom:1px solid #E3E6EA}' +
    'th{color:#5B6068;font-size:11.5px}.sum td{font-weight:800}.fine{font-size:11.5px;color:#5B6068;margin-top:14px;line-height:1.6}' +
    '@media print{body{margin:12mm}}</style></head><body>' +
    '<h1>' + esc(t('of.statementTitle')) + '</h1>' +
    '<h2>' + esc(m.name) + ' (' + esc(m.memberNo) + ' · ' + esc(t('grade.' + m.grade)) + ') · ' + esc(t('of.center')) + ': ' + esc(m.center || '—') + ' · ' + esc(fmtDateTime(new Date())) + '</h2>' +
    '<table><thead><tr><th>' + esc(t('of.colOrder')) + '</th><th>일자</th><th>구매자</th><th>' + esc(t('of.colLevel')) + '</th><th>등급</th><th>' + esc(t('of.colRate')) + '</th><th>USD</th><th>KRW</th><th>상태</th></tr></thead><tbody>' +
    (rows || '<tr><td colspan="9">' + esc(t('of.ledgerEmpty')) + '</td></tr>') +
    '<tr class="sum"><td colspan="6">' + esc(t('of.ledgerConf')) + '</td><td>' + fmtUsd(conf) + '</td><td>' + fmtKrw(conf) + '</td><td></td></tr>' +
    '<tr class="sum"><td colspan="6">' + esc(t('of.ledgerPend')) + '</td><td>' + fmtUsd(pend) + '</td><td>' + fmtKrw(pend) + '</td><td></td></tr>' +
    '<tr class="sum"><td colspan="6">' + esc(t('of.ledgerDeduct')) + '</td><td>' + fmtUsdSigned(-ded) + '</td><td>' + fmtKrw(-ded) + '</td><td></td></tr>' +
    '</tbody></table>' +
    '<p class="fine">· 수령인 등급 기준 지급률(대리점 12% · 지사 8% · 총판 5%) · 주문당 합계 ≤ PV×25% 하드 캡 · 4단 이상 계산 안 함(하드 스톱)<br>' +
    '· 미마감 수당은 다음 마감 회차에 확정됩니다. 역정산 공제는 다음 지급에서 상계됩니다.<br>' +
    '· 수익·생장 관련 수치는 예측치이며 보장되지 않습니다. 참고 환율 1,450원/$, VAT 별도.<br>' +
    '· 본 내역서는 데모 · 시제품(GT-SPEC-2026-001 v1.0) 환경에서 생성되었습니다.</p>' +
    '</body></html>';
  downloadBlob('그린테크_지급내역서_' + m.memberNo + '_' + ymd(new Date()) + '.html', 'text/html;charset=utf-8', html);
}

/* ════════════════════════════════════════════════════════════════
   10. 보안·설정 (SEC)
   ════════════════════════════════════════════════════════════════ */
function renderSecurity() {
  const head = '<div class="page-head"><h1>' + esc(t('sc.title')) + '</h1><p class="sub">' + esc(t('sc.sub')) + '</p></div>';
  const m = me();
  const phase = phase2Card();
  const policy = policyCard();
  if (!m) {
    return head +
      '<div class="card">' +
        '<div class="row" style="align-items:flex-start;gap:10px">' + glyph('lock') +
          '<div class="grow"><h2>' + esc(t('sc.gateTitle')) + '</h2><p class="card-desc">' + esc(t('sc.gateDesc')) + '</p></div>' +
        '</div>' +
        '<div class="btnrow mt14">' +
          '<button class="btn key" data-act="open-role">' + esc(t('of.gateSwitch')) + '</button>' +
          '<button class="btn" data-act="open-signup">' + esc(t('mp.gateSignup')) + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="mt14">' + phase + policy + '</div>';
  }
  const sec = getSec(m.memberNo);
  return head +
    '<div class="sec-grid">' +
      '<div class="sec-col">' + profileCardHtml(m) + otpCardHtml(m, sec) + pinCardHtml(m, sec) + '</div>' +
      '<div class="sec-col">' + phase + policy + '</div>' +
    '</div>';
}

function profileCardHtml(m) {
  const sales = m.type === 'sales';
  return '<div class="card">' +
    '<h2>' + esc(t('sc.profileTitle')) + '</h2>' +
    '<div class="mt10">' +
      '<div class="masked-row"><span class="mk">' + esc(t('sc.resident')) + '</span><span class="mv mono">' + esc(maskRRN(m.resident)) + '</span></div>' +
      (sales ? '<div class="masked-row"><span class="mk">' + esc(t('sc.bizNo')) + '</span><span class="mv mono">' + esc(maskBiz(m.bizNo)) + '</span></div>' +
        '<div class="masked-row"><span class="mk">' + esc(t('sc.account')) + '</span><span class="mv mono">' + esc(m.bank || '') + ' ' + esc(maskAcct(m.account)) + '</span></div>' : '') +
    '</div>' +
    '<p class="infobox">' + esc(t('sc.maskedNote')) + '</p>' +
    '<div class="formgrid two mt10">' +
      '<div class="field"><label class="label" for="scName">' + esc(t('sc.name')) + '</label><input class="input" id="scName" type="text" maxlength="40" value="' + esc(m.name) + '"></div>' +
      '<div class="field"><label class="label" for="scPhone">' + esc(t('sc.phone')) + '</label><input class="input" id="scPhone" type="tel" maxlength="20" value="' + esc(m.phone || '') + '"></div>' +
      '<div class="field"><label class="label" for="scEmail">' + esc(t('sc.email')) + '</label><input class="input" id="scEmail" type="email" maxlength="80" value="' + esc(m.email || '') + '"></div>' +
      (sales ? '<div class="field"><label class="label" for="scCompany">' + esc(t('sc.company')) + '</label><input class="input" id="scCompany" type="text" maxlength="60" value="' + esc(m.company || '') + '"></div>' : '') +
      '<div class="field" style="grid-column:1/-1"><label class="label" for="scAddr">' + esc(t('sc.address')) + '</label><input class="input" id="scAddr" type="text" maxlength="120" value="' + esc(m.address || '') + '"></div>' +
      (sales ? '<div class="field" style="grid-column:1/-1"><label class="label" for="scAcct">' + esc(t('sc.account')) + '</label><input class="input" id="scAcct" type="text" maxlength="30" value="' + esc(m.account || '') + '"></div>' : '') +
    '</div>' +
    '<div class="btnrow mt14"><button class="btn key block" data-act="sc-save">' + glyph('check', 'sm') + esc(t('sc.save')) + '</button></div>' +
  '</div>';
}

function otpCardHtml(m, sec) {
  return '<div class="card">' +
    '<div class="row between"><h2>' + esc(t('sc.otpTitle')) + '</h2>' +
      '<span class="pill ' + (sec.otpEnabled ? 'ok' : 'info') + '">' + esc(t(sec.otpEnabled ? 'st.otpOn' : 'st.notReg')) + '</span></div>' +
    '<p class="card-desc">' + esc(t('sc.otpDesc')) + '</p>' +
    (sec.otpEnabled ?
      '<div class="fillbox mt10">' +
        '<div class="kv"><span class="k">' + esc(t('sc.otpRegisteredAt')) + '</span><span class="v">' + esc(sec.otpEnabledAt || '—') + '</span></div>' +
        '<div class="kv"><span class="k">' + esc(t('sc.otpBackupTitle')) + '</span><span class="v">' + esc(t('sc.otpBackupIssued', { n: (sec.backupCodes || []).length })) + '</span></div>' +
        '<div class="kv"><span class="k">' + esc(t('sc.otpSecret')) + '</span><span class="v mono" style="font-size:11px">' + esc(sec.otpSecret) + '</span></div>' +
      '</div>' +
      '<div class="btnrow mt10"><button class="btn" data-act="sc-otp-reset">' + glyph('rotate-ccw', 'sm') + esc(t('sc.otpReset')) + '</button></div>'
      :
      '<div class="btnrow mt10"><button class="btn key" data-act="sc-otp-open">' + glyph('shield', 'sm') + esc(t('sc.otpRegister')) + '</button></div>') +
  '</div>';
}
function pinCardHtml(m, sec) {
  return '<div class="card">' +
    '<div class="row between"><h2>' + esc(t('sc.pinTitle')) + '</h2>' +
      '<span class="pill ' + (sec.pinSet ? 'ok' : 'info') + '">' + esc(t(sec.pinSet ? 'st.pinSet' : 'st.pinUnset')) + '</span></div>' +
    '<p class="card-desc">' + esc(t('sc.pinDesc')) + '</p>' +
    (sec.pinSet ?
      '<div class="fillbox mt10">' +
        '<div class="kv"><span class="k">' + esc(t('st.pinSet')) + '</span><span class="v">' + esc(sec.pinSetAt || '—') + '</span></div>' +
        '<div class="kv"><span class="k">' + esc(t('sc.pinStored')) + '</span><span class="v mono" style="font-size:11px">' + esc((sec.pinHash || '').slice(0, 16)) + '…</span></div>' +
      '</div>' +
      '<div class="btnrow mt10"><button class="btn" data-act="sc-pin-reset">' + glyph('rotate-ccw', 'sm') + esc(t('sc.pinReset')) + '</button></div>'
      :
      (sec.pinResetRequested ? '<p class="notice">' + esc(t('sc.pinResetToast')) + '</p>' : '') +
      '<div class="formgrid two mt10">' +
        '<div class="field"><label class="label" for="pinNew">' + esc(t('sc.pinNew')) + '</label><input class="input" id="pinNew" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••"></div>' +
        '<div class="field"><label class="label" for="pinConfirm">' + esc(t('sc.pinConfirm')) + '</label><input class="input" id="pinConfirm" type="password" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="••••"></div>' +
      '</div>' +
      '<p class="errbox" id="pinSetErr" hidden></p>' +
      '<div class="btnrow mt10"><button class="btn key block" data-act="sc-pin-set">' + esc(t('sc.pinSet')) + '</button></div>' +
      '<p class="fine mt6">' + esc(t('sc.pinStored')) + '</p>') +
  '</div>';
}

function phase2Card() {
  return '<div class="card">' +
    '<h2>' + esc(t('sc.phaseTitle')) + '</h2>' +
    '<div class="mt6">' +
      PHASE2.map(function (p) {
        return '<div class="p2row"><span class="p2-code mono">' + esc(p.code) + '</span>' +
          '<div class="grow"><div class="p2-t">' + esc(t(p.titleKey)) + '</div><div class="p2-d">' + esc(t(p.descKey)) + '</div></div>' +
          '<span class="pill info" style="flex:none">' + esc(t('st.phaseOff')) + '</span>' +
          '<button class="switch locked" role="switch" aria-checked="false" aria-label="' + esc(p.code) + ' OFF" data-act="p2-locked" data-code="' + esc(p.code) + '"></button></div>';
      }).join('') +
    '</div>' +
    '<p class="fine mt10">' + esc(t('sc.phaseNote')) + '</p>' +
  '</div>';
}
function policyCard() {
  const keys = [['terms', 'sc.policy1'], ['ecom', 'sc.policy2'], ['privacy', 'sc.policy3'], ['refund', 'sc.policy4']];
  return '<div class="card">' +
    '<h2>' + esc(t('sc.policyTitle')) + '</h2>' +
    '<div class="list" style="gap:6px">' +
      keys.map(function (k) {
        return '<button class="item row between" data-act="policy-open" data-k="' + k[0] + '"><span class="it-title">' + esc(t(k[1])) + '</span>' + glyph('chevron-right', 'sm') + '</button>';
      }).join('') +
    '</div>' +
  '</div>';
}
function openPolicySheet(k) {
  const p = POLICIES[k]; if (!p) return;
  openSheet(sheetHead(esc(t('sc.policy' + ({ terms: 1, ecom: 2, privacy: 3, refund: 4 }[k])))) +
    '<div class="sheet-body"><p class="lead" style="white-space:pre-line;color:var(--text)">' + esc(p.body) + '</p>' +
    '<div class="btnrow mt14"><button class="btn block" data-act="close-sheet">' + esc(t('common.close')) + '</button></div></div>');
}

function saveProfile() {
  const m = me(); if (!m) return;
  const name = ($('#scName') || {}).value || ''; const phone = (($('#scPhone') || {}).value || '').trim();
  const email = (($('#scEmail') || {}).value || '').trim(); const addr = (($('#scAddr') || {}).value || '').trim();
  const company = (($('#scCompany') || {}).value || '').trim(); const acct = (($('#scAcct') || {}).value || '').trim();
  if (!name.trim() || phone.replace(/\D/g, '').length < 9 || email.indexOf('@') < 1) { toast(t('sc.invalid')); return; }
  const next = Object.assign({}, m, { name: name.trim(), phone: phone, email: email, address: addr });
  if (m.type === 'sales') {
    if (acct && acct !== (m.account || '')) {
      const sec = getSec(m.memberNo);
      if (sec.pinSet) {
        askPin().then(function (ok) {
          if (!ok) return;
          next.company = company; next.account = acct;
          saveMember(next); renderChrome(); renderView(); toast(t('sc.saved'));
        });
        return;
      }
      next.account = acct;
    }
    next.company = company;
  }
  saveMember(next);
  renderChrome(); renderView(); toast(t('sc.saved'));
}

/* OTP */
function openOtpSheet() {
  const m = me(); if (!m) return;
  const secret = genSecret();
  otpDraft = { step: 1, secret: secret, code: otpCodeOf(secret), error: '' };
  openSheet(otpSheetHtml());
  initOtpSheet();
}
function genSecret() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let s = '';
  try {
    const arr = new Uint8Array(16);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(arr);
    else for (let i = 0; i < 16; i++) arr[i] = Math.floor(Math.random() * 256);
    for (let i = 0; i < 16; i++) s += chars[arr[i] % 32];
  } catch (e) {
    for (let i = 0; i < 16; i++) s += chars[Math.floor(Math.random() * 32)];
  }
  return s.replace(/(.{4})(?=.)/g, '$1 ');
}
function otpSheetHtml() {
  if (!otpDraft) return '';
  if (otpDraft.step === 1) {
    const code = otpDraft.code;
    return sheetHead(esc(t('sc.otpSheetTitle'))) +
      '<div class="sheet-body">' +
        qrSvg(otpDraft.secret) +
        '<p class="fine mt10" style="text-align:center">' + esc(t('sc.otpScan')) + '</p>' +
        '<div class="fillbox mt10"><div class="kv"><span class="k">' + esc(t('sc.otpSecret')) + '</span><span class="v secret">' + esc(otpDraft.secret) + '</span></div></div>' +
        '<div class="fillbox mt10 row between"><span class="fine">' + esc(t('sc.otpDemoCode')) + '</span><span class="mono" style="font-weight:800;font-size:17px;letter-spacing:.16em">' + code.slice(0, 3) + ' ' + code.slice(3) + '</span></div>' +
        '<div class="field mt10"><label class="label" for="otpCode">' + esc(t('sc.otpCodePh')) + '</label><input class="input" id="otpCode" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000"></div>' +
        '<p class="errbox" id="otpErr" hidden></p>' +
        '<div class="btnrow mt14">' +
          '<button class="btn" data-act="close-sheet">' + esc(t('common.cancel')) + '</button>' +
          '<button class="btn key grow" data-act="sc-otp-verify">' + esc(t('sc.otpVerify')) + '</button>' +
        '</div>' +
      '</div>';
  }
  return sheetHead(esc(t('sc.otpBackupTitle'))) +
    '<div class="sheet-body">' +
      '<p class="lead">' + esc(t('sc.otpBackupDesc')) + '</p>' +
      '<div class="backup-codes">' + (otpDraft.backupCodes || []).map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</div>' +
      '<div class="btnrow mt14"><button class="btn key block" data-act="sc-otp-done">' + esc(t('sc.otpDone')) + '</button></div>' +
    '</div>';
}
function initOtpSheet() {
  const inp = $('#otpCode');
  if (inp) setTimeout(function () { try { inp.focus(); } catch (e) { /* ignore */ } }, 80);
}
function verifyOtp() {
  if (!otpDraft) return;
  const m = me(); if (!m) return;
  const inp = $('#otpCode');
  const v = ((inp && inp.value) || '').replace(/\D/g, '');
  if (v !== otpDraft.code) {
    const er = $('#otpErr');
    if (er) { er.textContent = t('sc.otpWrong'); er.hidden = false; }
    return;
  }
  const codes = [];
  for (let i = 0; i < 10; i++) {
    const s = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let c = '';
    for (let j = 0; j < 4; j++) c += s.charAt(Math.floor(Math.random() * s.length));
    let d = '';
    for (let j = 0; j < 4; j++) d += s.charAt(Math.floor(Math.random() * s.length));
    codes.push(c + '-' + d);
  }
  const sec = getSec(m.memberNo);
  sec.otpEnabled = true;
  sec.otpSecret = otpDraft.secret;
  sec.backupCodes = codes;
  sec.otpEnabledAt = fmtDateTime(new Date());
  setSec(m.memberNo, sec);
  otpDraft.step = 2;
  otpDraft.backupCodes = codes;
  refreshSheet(otpSheetHtml());
  renderView();
  toast(t('sc.otpEnabledToast'));
}
function resetOtp() {
  const m = me(); if (!m) return;
  confirmDialog({ title: t('sc.otpReset'), msg: t('sc.otpResetConfirm'), ok: t('sc.otpReset'), danger: true }).then(function (ok) {
    if (!ok) return;
    const sec = getSec(m.memberNo);
    sec.otpEnabled = false; sec.otpSecret = ''; sec.backupCodes = []; sec.otpEnabledAt = '';
    setSec(m.memberNo, sec);
    renderView();
    toast(t('sc.otpResetToast'));
  });
}

/* PIN */
function setPin() {
  const m = me(); if (!m) return;
  const a = (($('#pinNew') || {}).value || '').trim();
  const b = (($('#pinConfirm') || {}).value || '').trim();
  const err = $('#pinSetErr');
  if (!/^\d{4,6}$/.test(a) || a !== b) {
    if (err) { err.textContent = t('sc.pinMismatch'); err.hidden = false; }
    return;
  }
  const sec = getSec(m.memberNo);
  sec.pinSet = true;
  sec.pinHash = pinHashOf(a, m.memberNo);
  sec.pinSetAt = fmtDateTime(new Date());
  sec.pinResetRequested = false;
  setSec(m.memberNo, sec);
  renderView();
  toast(t('sc.pinSetToast'));
}
function resetPinReq() {
  const m = me(); if (!m) return;
  confirmDialog({ title: t('sc.pinReset'), msg: t('sc.pinResetConfirm'), ok: t('sc.pinReset'), danger: true }).then(function (ok) {
    if (!ok) return;
    const sec = getSec(m.memberNo);
    sec.pinSet = false; sec.pinHash = ''; sec.pinSetAt = ''; sec.pinResetRequested = true;
    setSec(m.memberNo, sec);
    renderView();
    toast(t('sc.pinResetToast'));
  });
}

/* ════════════════════════════════════════════════════════════════
   11. 역할 전환 · 언어 · 회원가입
   ════════════════════════════════════════════════════════════════ */
function openRoleSheet() {
  const map = memberMap();
  const all = Object.keys(map).sort().map(function (k) { return map[k]; });
  const consumers = all.filter(function (m) { return m.type === 'consumer'; });
  const sales = all.filter(function (m) { return m.type === 'sales'; });
  const cur = session.memberNo || '';
  function opt(m) {
    const ref = m.referrer && map[m.referrer] ? map[m.referrer].name : null;
    const sub = m.memberNo + ' · ' + t('grade.' + m.grade) + (m.center ? ' · ' + m.center : '') + (ref ? ' · ' + t('of.referrer') + ' ' + ref : '');
    return '<button class="opt ' + (cur === m.memberNo ? 'on' : '') + '" data-act="pick-identity" data-no="' + esc(m.memberNo) + '">' +
      '<span class="radio"></span><span class="grow"><span class="opt-title">' + esc(m.name) + '</span><span class="opt-desc" style="display:block">' + esc(sub) + '</span></span></button>';
  }
  openSheet(sheetHead(esc(t('role.title'))) +
    '<div class="sheet-body">' +
      '<p class="fine">' + esc(t('role.desc')) + '</p>' +
      '<div class="stack mt10">' +
        '<button class="opt ' + (!cur ? 'on' : '') + '" data-act="pick-identity" data-no=""><span class="radio"></span><span class="grow"><span class="opt-title">' + esc(t('role.visitor')) + '</span><span class="opt-desc" style="display:block">' + esc(t('role.visitorDesc')) + '</span></span></button>' +
      '</div>' +
      (consumers.length ? '<div class="label mt14">' + esc(t('role.group.consumer')) + '</div><div class="stack mt6">' + consumers.map(opt).join('') + '</div>' : '') +
      '<div class="label mt14">' + esc(t('role.group.sales')) + '</div><div class="stack mt6">' + sales.map(opt).join('') + '</div>' +
      '<div class="btnrow mt14"><button class="btn key block" data-act="open-signup">' + glyph('plus', 'sm') + esc(t('role.signup')) + '</button></div>' +
    '</div>');
}
function switchIdentity(no) {
  session.memberNo = no || null;
  saveSession();
  closeSheet();
  render();
  if (no) {
    const m = memberMap()[no];
    if (m) toast(t('role.switched', { name: m.name, grade: t('grade.' + m.grade) }));
  } else toast(t('role.visitorOn'));
}
function openLangSheet() {
  openSheet(sheetHead(esc(t('lang.title'))) +
    '<div class="sheet-body"><div class="stack">' +
      LANGS.map(function (l) {
        return '<button class="opt ' + (ui.lang === l.id ? 'on' : '') + '" data-act="set-lang" data-lang="' + l.id + '"><span class="radio"></span><span class="grow"><span class="opt-title">' + esc(t(l.key)) + '</span><span class="opt-desc" style="display:block">' + l.short + '</span></span></button>';
      }).join('') +
    '</div></div>');
}
function setLang(lang) {
  if (!I18N[lang]) return;
  ui.lang = lang;
  lsSet('lang', lang);
  document.documentElement.lang = lang === 'ko' ? 'ko' : (lang === 'ja' ? 'ja' : 'en');
  closeSheet();
  render();
  toast(t('lang.title') + ': ' + t('lang.' + lang));
}

/* 회원가입 */
let su = null;
function openSignupSheet() {
  su = { type: 'consumer', name: '', phone: '', email: '', refCode: '', company: '', bizNo: '', ceo: '', acct: '', grade: 'agency', ref: null, err: '' };
  openSheet(signupSheetHtml());
  return;
}
function verifyRef(code) {
  const c = String(code || '').trim().toUpperCase();
  if (!c) return { ok: false, empty: true, member: null };
  const map = memberMap();
  const m = map[c] || null;
  return { ok: !!m, empty: false, member: m };
}
function suRefMsgHtml() {
  if (!su) return '';
  if (!su.refCode.trim()) return '<span class="fine">' + esc(su.type === 'sales' ? t('su.refRequired') : t('su.refOptional')) + '</span>';
  const r = verifyRef(su.refCode);
  if (r.ok) {
    if (!canRegisterUnder(r.member.memberNo, memberMap())) return '<span class="checkline bad">' + glyph('alert-circle', 'sm') + esc(t('su.depthBlocked')) + '</span>';
    return '<span class="checkline">' + glyph('check-circle', 'sm') + esc(t('su.refOk', { name: r.member.name, grade: t('grade.' + r.member.grade), code: r.member.memberNo })) + '</span>';
  }
  return '<span class="checkline bad">' + glyph('alert-circle', 'sm') + esc(t('su.refNone')) + '</span>';
}
function signupSheetHtml() {
  const sales = su.type === 'sales';
  return sheetHead(esc(t('su.title'))) +
    '<div class="sheet-body">' +
      '<div class="label">' + esc(t('su.type')) + '</div>' +
      '<div class="stack mt6">' +
        '<button class="opt ' + (!sales ? 'on' : '') + '" data-act="su-type" data-v="consumer"><span class="radio"></span><span class="grow"><span class="opt-title">' + esc(t('su.typeConsumer')) + '</span></span></button>' +
        '<button class="opt ' + (sales ? 'on' : '') + '" data-act="su-type" data-v="sales"><span class="radio"></span><span class="grow"><span class="opt-title">' + esc(t('su.typeSales')) + '</span></span></button>' +
      '</div>' +
      '<div class="formgrid two mt10">' +
        '<div class="field"><label class="label" for="suName">' + esc(t('su.name')) + ' <span class="req">' + esc(t('common.required')) + '</span></label><input class="input" id="suName" data-input="su-field" data-f="name" type="text" maxlength="40" value="' + esc(su.name) + '"></div>' +
        '<div class="field"><label class="label" for="suPhone">' + esc(t('su.phone')) + ' <span class="req">' + esc(t('common.required')) + '</span></label><input class="input" id="suPhone" data-input="su-field" data-f="phone" type="tel" maxlength="20" value="' + esc(su.phone) + '"></div>' +
        '<div class="field" style="grid-column:1/-1"><label class="label" for="suEmail">' + esc(t('su.email')) + ' <span class="req">' + esc(t('common.required')) + '</span></label><input class="input" id="suEmail" data-input="su-field" data-f="email" type="email" maxlength="80" value="' + esc(su.email) + '"></div>' +
        '<div class="field" style="grid-column:1/-1"><label class="label" for="suRef">' + esc(t('su.ref')) + (sales ? ' <span class="req">' + esc(t('common.required')) + '</span>' : ' <span class="req" style="color:var(--quiet);font-weight:600">' + esc(t('common.optional')) + '</span>') + '</label>' +
          '<input class="input" id="suRef" data-input="su-ref" type="text" maxlength="12" autocomplete="off" placeholder="' + esc(t('su.refPh')) + '" value="' + esc(su.refCode) + '"></div>' +
        '<div style="grid-column:1/-1" id="suRefMsg">' + suRefMsgHtml() + '</div>' +
      '</div>' +
      (sales ?
        '<div class="formgrid two mt10">' +
          '<div class="field"><label class="label" for="suCompany">' + esc(t('su.company')) + ' <span class="req">' + esc(t('common.required')) + '</span></label><input class="input" id="suCompany" data-input="su-field" data-f="company" type="text" maxlength="60" value="' + esc(su.company) + '"></div>' +
          '<div class="field"><label class="label" for="suBiz">' + esc(t('su.bizNo')) + ' <span class="req">' + esc(t('common.required')) + '</span></label><input class="input" id="suBiz" data-input="su-field" data-f="bizNo" type="text" maxlength="20" value="' + esc(su.bizNo) + '"></div>' +
          '<div class="field"><label class="label" for="suCeo">' + esc(t('su.ceo')) + ' <span class="req">' + esc(t('common.required')) + '</span></label><input class="input" id="suCeo" data-input="su-field" data-f="ceo" type="text" maxlength="40" value="' + esc(su.ceo) + '"></div>' +
          '<div class="field"><label class="label" for="suGrade">' + esc(t('su.grade')) + '</label><div class="select-wrap"><select class="input" id="suGrade" data-change="su-grade">' +
            '<option value="agency"' + (su.grade === 'agency' ? ' selected' : '') + '>' + esc(t('grade.agency')) + ' · 12%</option>' +
            '<option value="branch"' + (su.grade === 'branch' ? ' selected' : '') + '>' + esc(t('grade.branch')) + ' · 8%</option>' +
          '</select></div></div>' +
          '<div class="field" style="grid-column:1/-1"><label class="label" for="suAcct">' + esc(t('su.account')) + ' <span class="req">' + esc(t('common.required')) + '</span></label><input class="input" id="suAcct" data-input="su-field" data-f="acct" type="text" maxlength="30" placeholder="140-000-000000" value="' + esc(su.acct) + '"></div>' +
        '</div>' +
        '<p class="fine mt6">' + esc(t('su.gradeNote')) + '</p>' : '') +
      (su.err ? '<p class="errbox">' + esc(su.err) + '</p>' : '<p class="errbox" id="suErr" hidden></p>') +
      '<div class="btnrow mt14">' +
        '<button class="btn" data-act="close-sheet">' + esc(t('common.cancel')) + '</button>' +
        '<button class="btn key grow" data-act="su-submit">' + glyph('check', 'sm') + esc(t('su.submit')) + '</button>' +
      '</div>' +
    '</div>';
}
function refreshSignup() { refreshSheet(signupSheetHtml()); }
function submitSignup() {
  if (!su) return;
  const name = (($('#suName') || {}).value || '').trim();
  const phone = (($('#suPhone') || {}).value || '').trim();
  const email = (($('#suEmail') || {}).value || '').trim();
  const refCode = (($('#suRef') || {}).value || '').trim();
  su.name = name; su.phone = phone; su.email = email; su.refCode = refCode;
  const sales = su.type === 'sales';
  if (sales) {
    su.company = (($('#suCompany') || {}).value || '').trim();
    su.bizNo = (($('#suBiz') || {}).value || '').trim();
    su.ceo = (($('#suCeo') || {}).value || '').trim();
    su.acct = (($('#suAcct') || {}).value || '').trim();
    su.grade = (($('#suGrade') || {}).value || 'agency');
  }
  su.err = '';
  if (!name || phone.replace(/\D/g, '').length < 9 || email.indexOf('@') < 1) { su.err = t('su.invalid'); refreshSignup(); return; }
  const r = verifyRef(refCode);
  if (sales) {
    if (!su.company || !su.bizNo || !su.ceo || !su.acct) { su.err = t('su.invalid'); refreshSignup(); return; }
    if (!refCode) { su.err = t('su.refRequired'); refreshSignup(); return; }
    if (!r.ok) { su.err = t('su.refNone'); refreshSignup(); return; }
  } else if (refCode && !r.ok) {
    su.err = t('su.refNone'); refreshSignup(); return;
  }
  // B-2: 추천 계보가 4대(4단) 이상이 되는 가입은 차단한다(관리자 백오피스·수당 엔진과 동일 기준).
  if (r.ok && !canRegisterUnder(r.member.memberNo, memberMap())) {
    su.err = t('su.depthBlocked'); refreshSignup(); return;
  }
  const map = memberMap();
  let maxNo = 5;
  Object.keys(map).forEach(function (k) {
    const n = parseInt(String(k).replace(/\D/g, ''), 10) || 0;
    if (n > maxNo) maxNo = n;
  });
  const newNo = 'GT-M' + String(maxNo + 1).padStart(3, '0');
  const member = {
    memberNo: newNo, name: name, type: su.type, grade: sales ? su.grade : 'consumer',
    referrer: r.ok ? r.member.memberNo : null,
    center: sales ? 'C-900 신규 센터' : '', joined: dateOnly(fmtDateTime(new Date())), status: '정상',
    phone: phone, email: email, address: '', resident: '', company: sales ? su.company : '',
    bizNo: sales ? su.bizNo : '', ceo: sales ? su.ceo : '', bank: sales ? '신한은행' : '', account: sales ? su.acct.replace(/^[^\d]*(?=\d)/, '').trim() : '',
  };
  saveMember(member);
  session.memberNo = newNo;
  saveSession();
  closeSheet();
  render();
  toast(t('su.done', { no: newNo, name: name }));
  if (pendingCheckoutItems) {
    const items = pendingCheckoutItems; const lids = pendingLineIds || [];
    pendingCheckoutItems = null; pendingLineIds = null;
    openCheckout(items, lids);
  }
}

/* ════════════════════════════════════════════════════════════════
   12. 이벤트 위임
   ════════════════════════════════════════════════════════════════ */
const ACTIONS = {
  'go': function (el) { setTab(el.dataset.tab); },
  'open-lang': function () { openLangSheet(); },
  'set-lang': function (el) { setLang(el.dataset.lang); },
  'open-role': function () { openRoleSheet(); },
  'pick-identity': function (el) { switchIdentity(el.dataset.no || null); },
  'open-signup': function () { openSignupSheet(); },
  'su-type': function (el) { if (!su) return; su.type = el.dataset.v; refreshSignup(); },
  'su-submit': function () { submitSignup(); },
  'open-cart': function () { openCartSheet(); },
  'close-sheet': function () { closeSheet(); },
  'hero-products': function () { const p = document.getElementById('products'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); },
  'hero-role': function () { openRoleSheet(); },
  'shop-cat': function (el) { ui.shopCat = el.dataset.cat; renderView(); },
  'open-product': function (el) { openProductSheet(el.dataset.id); },
  'pd-opt': function (el) { pd.option = el.dataset.v; refreshProductSheet(); },
  'pd-qty': function (el) { pd.qty = clamp(pd.qty + Number(el.dataset.d), 1, 99); refreshProductSheet(); },
  'pd-add': function () { addToCart(pd.productId, pd.option, pd.qty); closeSheet(); toast(t('d.addedCart')); renderView(); },
  'pd-buy': function () { const item = { productId: pd.productId, option: pd.option || null, qty: pd.qty }; closeSheet(); startCheckout([item], []); },
  'cart-qty': function (el) {
    const key = el.dataset.key; const cur = lsGet('cart.' + key, null); if (!cur) return;
    cur.qty = clamp((Number(cur.qty) || 1) + Number(el.dataset.d), 0, 99);
    if (cur.qty <= 0) lsDel('cart.' + key); else lsSet('cart.' + key, cur);
    renderChrome(); refreshCartSheet();
  },
  'cart-del': function (el) { lsDel('cart.' + el.dataset.key); renderChrome(); refreshCartSheet(); },
  'cart-clear': function () { cartLines().forEach(function (l) { lsDel('cart.' + l.lineId); }); renderChrome(); refreshCartSheet(); },
  'cart-checkout': function () {
    const lines = cartLines();
    if (!lines.length) return;
    const items = lines.map(function (l) { return { productId: l.productId, option: l.option, qty: l.qty }; });
    const lids = lines.map(function (l) { return l.lineId; });
    closeSheet();
    startCheckout(items, lids);
  },
  'gate-consumer': function () {
    session.memberNo = 'GT-M004'; saveSession(); render();
    const items = pendingCheckoutItems || []; const lids = pendingLineIds || [];
    pendingCheckoutItems = null; pendingLineIds = null;
    closeSheet();
    if (items.length) openCheckout(items, lids);
  },
  'co-method': function (el) { if (!co) return; co.method = el.dataset.v; refreshCheckout(); },
  'co-agree': function (el) { if (!co) return; const k = el.dataset.k; co.agree[k] = !co.agree[k]; co.error = ''; refreshCheckout(); },
  'co-clear': function () { if (!co) return; co.signatureData = null; co.hasInk = false; refreshCheckout(); },
  'co-next': function () { if (!co) return; co.step = 2; co.error = ''; refreshCheckout(); els.sheetCard.scrollTop = 0; },
  'co-back': function () { if (!co) return; if (co.step === 2) { co.step = 1; co.error = ''; refreshCheckout(); els.sheetCard.scrollTop = 0; } else closeSheet(); },
  'co-submit': function () { coSubmit(); },
  'co-view-order': function (el) {
    const no = el.dataset.no; closeSheet(); setTab('mypage'); if (no) openOrderSheet(no);
  },
  'co-continue': function () { closeSheet(); setTab('shop'); },
  'mp-seg': function (el) { ui.mpSeg = el.dataset.v; renderView(); },
  'acc': function (el) { const k = el.dataset.k; ui.expanded[k] = !ui.expanded[k]; renderView(); },
  'open-order': function (el) { openOrderSheet(el.dataset.no); },
  'open-contract': function (el) { openContractSheet(el.dataset.no); },
  'open-receipt': function (el) { openReceiptSheet(el.dataset.no); },
  'dl-contract': function (el) { downloadContractHtml(el.dataset.no); },
  'dl-receipt': function (el) { downloadReceiptTxt(el.dataset.no); },
  'od-demo-bank': function (el) { odConfirmBank(el.dataset.no); },
  'od-cancel-order': function (el) { odCancelOrder(el.dataset.no); },
  'od-refund-req': function (el) { openRefundDialog(el.dataset.no); },
  'od-demo-refund': function (el) { odApproveRefund(el.dataset.no); },
  'inq-submit': function () { submitInquiry(); },
  'of-copy': function (el) {
    const code = el.dataset.code;
    copyText(code).then(function (ok) { toast(ok ? t('of.copied', { code: code }) : t('of.copyFail', { code: code })); });
  },
  'of-gate-demo': function () { switchIdentity('GT-M003'); },
  'tree-attempt': function () { toast(t('of.treeStopToast')); },
  'sim-qty': function (el) { ui.sim.qty = clamp(ui.sim.qty + Number(el.dataset.d), 1, 99); renderView(); },
  'ledger-filter': function (el) { ui.ledgerFilter = el.dataset.v; renderView(); },
  'dl-statement': function () { downloadStatement(); },
  'sc-save': function () { saveProfile(); },
  'sc-otp-open': function () { openOtpSheet(); },
  'sc-otp-verify': function () { verifyOtp(); },
  'sc-otp-done': function () { closeSheet(); renderView(); },
  'sc-otp-reset': function () { resetOtp(); },
  'sc-pin-set': function () { setPin(); },
  'sc-pin-reset': function () { resetPinReq(); },
  'p2-locked': function () { toast(t('sc.phaseLocked')); },
  'policy-open': function (el) { openPolicySheet(el.dataset.k); },
};

function bindGlobal() {
  document.addEventListener('click', function (e) {
    const el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    if (el.disabled) return;
    const fn = ACTIONS[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el, e); }
  });
  document.addEventListener('input', function (e) {
    const el = e.target.closest ? e.target.closest('[data-input]') : null;
    if (!el) return;
    const kind = el.dataset.input;
    if (kind === 'faq') {
      ui.mpFaqQuery = el.value;
      const list = document.getElementById('faqList');
      if (list) list.innerHTML = faqListHtml();
    } else if (kind === 'su-ref') {
      if (!su) return;
      su.refCode = el.value;
      const msg = document.getElementById('suRefMsg');
      if (msg) msg.innerHTML = suRefMsgHtml();
    } else if (kind === 'su-field') {
      if (!su) return;
      su[el.dataset.f] = el.value;
    } else if (kind === 'co-name') {
      if (co) co.signerName = el.value;
    }
  });
  document.addEventListener('change', function (e) {
    const el = e.target.closest ? e.target.closest('[data-change]') : null;
    if (!el) return;
    const kind = el.dataset.change;
    if (kind === 'sim-product') { ui.sim.productId = el.value; const p = productById(el.value); if (p && p.optSel && !ui.sim.option) ui.sim.option = 'A'; renderView(); }
    else if (kind === 'sim-option') { ui.sim.option = el.value; renderView(); }
    else if (kind === 'su-grade') { if (su) su.grade = el.value; }
  });
  if (els.scrim) els.scrim.addEventListener('click', function () { closeSheet(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (els.dlgWrap && !els.dlgWrap.hidden) closeDialog();
      else if (els.sheetWrap && !els.sheetWrap.hidden) closeSheet();
    }
  });
}

/* ════════════════════════════════════════════════════════════════
   13. 시작
   ════════════════════════════════════════════════════════════════ */
function initApp() {
  els.top = document.getElementById('top');
  els.view = document.getElementById('view');
  els.bnav = document.getElementById('bnav');
  els.scrim = document.getElementById('scrim');
  els.sheetWrap = document.getElementById('sheetWrap');
  els.sheetCard = document.getElementById('sheetCard');
  els.dlgWrap = document.getElementById('dlgWrap');
  els.dlgCard = document.getElementById('dlgCard');
  els.toast = document.getElementById('toast');
  document.documentElement.lang = ui.lang === 'ko' ? 'ko' : (ui.lang === 'ja' ? 'ja' : 'en');
  bindGlobal();
  render();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initApp);
else initApp();

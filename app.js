{
const $ = id => document.getElementById(id), D = DATA, A = $('audio'), L = D.lines;
const NAME = { CDR: '암스트롱', LMP: '올드린', CC: '휴스턴' }, ROLE = { CDR: '암스트롱 · 선장', LMP: '올드린 · 착륙선 조종사', CC: '휴스턴 · 교신 담당 듀크' };
const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const comma = n => n.toLocaleString('en-US'), metre = ft => { const m = ft * .3048; return comma(m >= 100 ? Math.round(m / 5) * 5 : Math.round(m)); };
let fake = null; let pending = null, broken = false; const now = () => fake ?? pending ?? A.currentTime; // fake는 영상을 뽑을 때만 쓴다
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// 고도: 교신에서 부른 값과 보고서 값. 사이는 곧게 잇는다(잰 값이 아니다)
const calls = L.filter(l => l.alt).map(l => ({ t: l.at ?? l.t, ft: l.alt, guess: l.guess })), report = D.report.map(r => ({ ...r, rep: 1 }));
const knots = [...report, ...calls, { t: D.land, ft: 0, end: 1 }].sort((a, b) => a.t - b.t);
const first = { t: 0, ft: knots[0].ft + (knots[0].ft - knots[1].ft) / (knots[1].t - knots[0].t) * knots[0].t };
const altitude = t => { const k = [first, ...knots]; for (let i = 1; i < k.length; i++) if (t < k[i].t) { const a = k[i - 1], b = k[i]; return a.ft + (b.ft - a.ft) * (t - a.t) / (b.t - a.t); } return 0; };
const rates = L.filter(l => l.rate).map(l => ({ t: l.at ?? l.t, v: l.rate }));
const cast = D.cast; // 지상 중계 해설이 알린 고도. 몇 초 늦은 값이라 선에는 쓰지 않는다
const TOP = Math.max(first.ft, cast[0].ft), scale = ft => Math.log1p(ft / 25) / Math.log1p(TOP / 25); // 땅 0, 처음 1. 낮을수록 넓게

let box, W, H, narrow;
const X = t => box.x0 + (box.x1 - box.x0) * Math.min(1, t / D.land), Y = ft => box.y1 - (box.y1 - box.y0) * scale(ft);
function layout() {
  W = $('stage').clientWidth; H = $('stage').clientHeight; narrow = matchMedia('(max-width:860px) and (orientation:portrait),(max-width:500px)').matches; const low = !narrow && H < 620;
  box = narrow ? { x0: 62, x1: W - 108, y0: H * .625, y1: H - 142 } : low ? { x0: W * .48 + 78, x1: W - 110, y0: H * .28, y1: H - 78 } : { x0: Math.max(W * .54, 420), x1: W - Math.max(130, W * .17), y0: H * .2, y1: H - 128 };
  let s = '';
  for (const ft of narrow || low ? [3000, 300, 30] : [30000, 3000, 1000, 300, 100, 30]) s += `<line class="tick" x1="${narrow ? 0 : box.x0 - 30}" x2="${W}" y1="${Y(ft)}" y2="${Y(ft)}"/><text x="${W - 12}" y="${Y(ft) - 6}" text-anchor="end">${comma(ft)}피트</text>`;
  s += `<polyline class="join" points="${Array.from({ length: 260 }, (_, i) => { const t = D.land * i / 259; return `${X(t).toFixed(1)},${Y(altitude(t)).toFixed(1)}`; }).join(' ')}"/>`;
  for (const k of knots) if (k.rep) s += `<path class="rep" d="M${X(k.t)} ${Y(k.ft) - 7}l7 7-7 7-7-7z"/>`;
  s += cast.map(k => `<circle class="cast" cx="${X(k.t).toFixed(1)}" cy="${Y(k.ft).toFixed(1)}" r="${narrow ? 4 : 5.5}"/>`).join('');
  s += calls.map(k => `<circle class="call${k.guess ? ' guess' : ''}" cx="${X(k.t).toFixed(1)}" cy="${Y(k.ft).toFixed(1)}" r="${narrow ? 4 : 5.5}"/>`).join('');
  $('path').innerHTML = s; dots = [...$('path').querySelectorAll('.call')]; draw(true);
}
// 실제 비율 그림: 세로 1피트와 착륙선 1피트가 같은 길이다
const low = [...calls.filter(k => k.ft <= 750), { t: D.land, ft: 0 }], LM_FT = 22.92, SPR = { w: 718, h: 640, foot: .7 };
let marks = [];
function layoutReal() {
  const e = $('scale'), w = e.clientWidth, h = e.clientHeight, pad = w < 700 ? 26 : Math.max(60, (w - 1240) / 2 + 60), k = (h - 46) / 750, t0 = low[0].t, t1 = D.land, sh = LM_FT * k / SPR.foot, sw = sh * SPR.w / SPR.h;
  let o = '', last = -1e9;
  for (const m of [50, 100, 150, 200]) o += `<line x1="0" x2="${w}" y1="${h - m / .3048 * k}" y2="${h - m / .3048 * k}"/><text x="${w - 10}" y="${h - m / .3048 * k - 5}" text-anchor="end">${m}m</text>`;
  o += low.map(c => { const x = pad + (w - 2 * pad - 40) * (c.t - t0) / (t1 - t0), y = h - c.ft * k; return `<g><image href="img/eagle.webp" x="${x - sw / 2}" y="${y - sh * SPR.foot}" width="${sw}" height="${sh}"${c.ft ? '' : ' style="clip-path:inset(0 0 24% 0)"'}/><circle class="ring" cx="${x}" cy="${y - sh * .35}" r="${sh * .62}"/><text x="${x}" y="${y - sh * .85 - 6}" text-anchor="middle" visibility="hidden">${c.ft ? comma(c.ft) + '피트' : '착륙'}</text></g>`; }).join('');
  e.innerHTML = o; marks = [...e.querySelectorAll('g')]; e.dataset.k = k; e.dataset.lm = sh * SPR.foot; markReal();
}
function markReal() {
  const t = started ? now() : -1, m = started ? lineAt(t, low) : -1, j = m < 0 ? 0 : m;   // 시작 전에는 맨 위를 가리킨다
  marks.forEach((g, i) => { g.classList.toggle('now', i === j); g.lastChild.setAttribute('visibility', i === j ? 'visible' : 'hidden'); });
}
let dots = [], shown = -2, listed = -1, started = false;

// 줄 목록
const row = (l, i, r) => `<li${r ? ' class="r"' : ''}><button type="button" data-t="${l.t}"><time>${mmss(l.t)}</time><span class="w">${r ? D.role[l.who] : NAME[l.who]}</span><span class="k"></span><span class="h">${l.alt ? comma(l.alt) + '피트' + (l.guess ? '?' : '') : ''}</span><span class="e" lang="en"></span>${l.unsure || l.q ? '<span class="u"></span>' : ''}</button>${l.term ? '<p class="term"><b></b> <span></span></p>' : ''}</li>`;
const M = D.room, all = [...L.map(l => [l, 0]), ...M.map(l => [l, 1])].sort((a, b) => a[0].t - b[0].t);
$('lines').innerHTML = all.map(([l, r], i) => row(l, i, r)).join('');
const lis = [...$('lines').children], items = lis.filter((e, i) => !all[i][1]), roomItems = lis.filter((e, i) => all[i][1]);
all.forEach(([l], i) => { const q = s => lis[i].querySelector(s); q('.k').textContent = l.ko; q('.e').textContent = l.en; if (l.unsure || l.q) q('.u').textContent = l.unsure || '받아쓰기가 확실하지 않습니다'; if (l.term) { q('.term b').textContent = D.terms[l.term][0]; q('.term span').textContent = D.terms[l.term][1]; } });
$('lines').onclick = e => { const b = e.target.closest('button'); if (b) { go(+b.dataset.t); play(); } };

const lineAt = (t, a = L) => { let i = -1; while (i + 1 < a.length && a[i + 1].t <= t) i++; return i; };
let roomOn = false, roomShown = -2;
function draw(force) {
  const t = started ? now() : 0, ft = altitude(t), f = scale(ft), landed = t >= D.land;
  const w = $('ship').offsetWidth, small = narrow ? .8 : .5, z = small + (1 - small) * (1 - f), h = w * 640 / 718;
  // 그림 속 발판(위에서 69%)이 고도 점에 오게 한다
  $('ship').style.transform = `translate(${X(t) - w * z * .5}px,${Y(ft) - h * z * .7}px) scale(${z})`;
  $('ship').style.setProperty('--shade', ft < 200 ? .75 * (1 - ft / 200) : 0); $('ship').classList.toggle('down', landed);
  $('left').textContent = broken ? '소리를 불러오지 못했습니다' : !started ? mmss(D.dur) : landed ? '착륙했습니다' : `접지까지 ${mmss(D.land - t)}`;
  if (document.activeElement !== $('seek') || !A.paused) $('seek').value = t;
  $('seek').setAttribute('aria-valuetext', `${mmss(t)}, ${$('left').textContent}`);
  if (!started) return;
  markReal();
  let c = -1; while (c + 1 < calls.length && calls[c + 1].t <= t) c++;
  dots.forEach((d, i) => d.classList.toggle('done', i <= c));
  let b = -1; if (c < 0) while (b + 1 < cast.length && cast[b + 1].t <= t) b++;
  const k0 = c >= 0 ? calls[c] : cast[b], gone = k0 && (t - k0.t < 1.5 ? '방금' : Math.floor(t - k0.t) + '초 전에');
  $('ft').textContent = landed ? '달 표면' : k0 ? `${comma(k0.ft)}피트` : '3만 피트쯤';
  const v = lineAt(t, rates); $('rate').textContent = landed || v < 0 ? '' : `초속 ${(rates[v].v * .3048).toFixed(1)}m로 하강`;
  $('ft').classList.toggle('far', c < 0);
  $('ago').textContent = landed ? '접지등이 켜졌습니다' : !k0 ? '아직 고도를 부르지 않았습니다' : `약 ${metre(k0.ft)}m · ${gone} ${c < 0 ? '지상 중계가 알린 고도' : k0.guess ? `"${k0.guess}"이라고 부름(추정)` : '부른 고도'}`;
  const i = lineAt(t);
  if (i !== shown || force) {
    shown = i; const l = L[i], p = L[i - 1];
    $('prev').textContent = p ? `${NAME[p.who]}: ${p.ko}` : ''; $('who').textContent = l ? ROLE[l.who] : ''; $('ko').textContent = l ? l.ko : ''; $('en').textContent = l ? l.en : '';
    if (listed >= 0) { items[listed].classList.remove('now'); items[listed].firstChild.removeAttribute('aria-current'); }
    if (i >= 0) { items[i].classList.add('now'); items[i].firstChild.setAttribute('aria-current', 'true'); } listed = i;
  }
  if (roomOn) {   // 관제실을 켜면 풀이 자리에 관제실의 말을 보인다
    let m = lineAt(t, M); if (m >= 0 && t > M[m].end + 4) m = -1;
    if (m !== roomShown) {
      roomItems[roomShown]?.classList.remove('now'); roomItems[m]?.classList.add('now'); roomShown = m; const l = M[m];
      $('roomWho').textContent = l ? `관제실 · ${D.role[l.who]}${l.q ? ' · 받아쓰기 불확실' : ''}` : '관제실'; $('roomKo').textContent = l ? l.ko : ''; $('roomEn').textContent = l ? l.en : '';
    }
    return;
  }
  // 풀이는 다음 풀이가 나오거나 15초가 지날 때까지 둔다
  let k = i; while (k >= 0 && !L[k].term) k--;
  const on = k >= 0 && t - L[k].t < 15, key = on ? L[k].term : '';
  if ($('term').dataset.k !== key) { $('term').dataset.k = key; $('term').hidden = !on; if (on) { const b = document.createElement('b'); b.textContent = D.terms[key][0]; $('term').replaceChildren(b, ' ' + D.terms[key][1]); } }
}
function begin() { if (started) return; started = true; $('stage').classList.add('on'); $('intro').hidden = true; $('alt').hidden = $('sub').hidden = false; face(); draw(true); }
function setRoom(on) {
  const t = now(), playing = !A.paused; begin(); roomOn = on; roomShown = -2; pending = t;
  $('roomBtn').setAttribute('aria-pressed', on); $('roomBtn').textContent = on ? '관제실 끄기' : '관제실도 듣기'; $('lines').classList.toggle('room', on);
  $('room').hidden = !on; $('term').hidden = true; $('term').dataset.k = ''; for (const e of roomItems) e.classList.remove('now');
  A.src = on ? 'audio/room.mp3' : 'audio/landing.mp3'; A.addEventListener('loadedmetadata', () => { A.currentTime = pending ?? t; pending = null; if (playing) play(); draw(true); }, { once: true }); draw(true);
}
$('roomBtn').onclick = () => setRoom(!roomOn);
function go(t) { begin(); t = Math.max(0, Math.min(D.dur - .1, t)); if (pending !== null) pending = t; else A.currentTime = t; draw(true); }
function play() { begin(); A.play().catch(e => { if (e.name === 'NotSupportedError') { broken = true; draw(true); } }); }
const face = () => { $('icon').setAttribute('d', A.paused ? 'M6 3l15 9-15 9z' : 'M5 3h5v18H5zM14 3h5v18h-5z'); $('playText').textContent = A.paused ? (started ? '이어 듣기' : '교신 듣기') : '멈추기'; };
A.addEventListener('error', () => { broken = true; pending = null; draw(true); }); A.addEventListener('canplay', () => { broken = false; });
let raf = 0; const tick = () => { draw(); raf = A.paused ? 0 : calm.matches ? setTimeout(tick, 1000) : requestAnimationFrame(tick); };
A.onplay = () => { face(); if (!raf) tick(); }; A.onpause = () => { face(); draw(); }; A.onseeked = A.ontimeupdate = () => draw();
A.onended = () => { face(); $('playText').textContent = '처음부터 듣기'; };
const step = d => { const i = lineAt(now()); if (d > 0) { if (i + 1 < L.length) go(L[i + 1].t + .01); } else if (i >= 0) go(now() - L[i].t > 1.5 || !i ? L[i].t + .01 : L[i - 1].t + .01); };
$('back').onclick = () => step(-1); $('next').onclick = () => step(1);
// 장면 바로가기: [이름, 시작할 줄(교신) 또는 관제실 줄의 글, 관제실을 켤지]
const SCENES = [['첫 경보', L[5].t - 1], ['관제실의 진행 판정', M.find(m => m.en.startsWith('Retro?')).t - 3, 1], ['착륙 진행', L[47].t - 1], ['1201 경보', L[50].t - 1], ['바위밭을 비켜 가기', L[62].t - 1], ['60초', L[83].t - 1], ['접지', L[90].t - 1]];
$('scenes').innerHTML = SCENES.map(([n, t], i) => `<button type="button" data-i="${i}">${n} ${mmss(t)}</button>`).join('');
$('scenes').onclick = e => { const b = e.target.closest('button'); if (!b) return; const [, t, r] = SCENES[b.dataset.i]; go(t); if (r && !roomOn) setRoom(true); $('stage').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' }); play(); };
$('play').onclick = () => { if (!A.paused) A.pause(); else { if (A.ended) go(0); play(); } };
$('seek').max = D.dur; $('seek').oninput = () => go(+$('seek').value);
document.onkeydown = e => { if (e.target.closest('input,button,a')) return; if (e.code === 'Space') { e.preventDefault(); $('play').click(); } };
addEventListener('keydown', e => { if (e.target === $('seek') || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); } });
new ResizeObserver(layout).observe($('stage')); layout(); new ResizeObserver(layoutReal).observe($('scale')); layoutReal();
window.__moon = { setRoom, get roomOn() { return roomOn; }, altitude, calls, go, at(t) { fake = t; begin(); draw(); }, get line() { return shown; }, get started() { return started; } };
}

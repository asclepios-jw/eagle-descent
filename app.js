{
const $ = id => document.getElementById(id), D = DATA, A = $('audio'), L = D.lines;
const NAME = { CDR: '암스트롱', LMP: '올드린', CC: '휴스턴' }, ROLE = { CDR: '암스트롱 · 선장', LMP: '올드린 · 착륙선 조종사', CC: '휴스턴 · 교신 담당 듀크' };
const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const comma = n => n.toLocaleString('en-US'), metre = ft => { const m = ft * .3048; return comma(m >= 100 ? Math.round(m / 5) * 5 : Math.round(m)); };
let fake = null; let pending = null; const now = () => fake ?? pending ?? A.currentTime; // fake는 영상을 뽑을 때만 쓴다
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
  W = $('stage').clientWidth; H = $('stage').clientHeight; narrow = W <= 860;
  box = narrow ? { x0: 62, x1: W - 108, y0: H * .625, y1: H - 142 } : { x0: Math.max(W * .54, 480), x1: W - Math.max(190, W * .17), y0: H * .2, y1: H - 128 };
  let s = '';
  for (const ft of narrow ? [3000, 300, 30] : [30000, 3000, 1000, 300, 100, 30]) s += `<line class="tick" x1="${narrow ? 0 : box.x0 - 30}" x2="${W}" y1="${Y(ft)}" y2="${Y(ft)}"/><text x="${W - 12}" y="${Y(ft) - 6}" text-anchor="end">${comma(ft)}피트</text>`;
  s += `<polyline class="join" points="${Array.from({ length: 260 }, (_, i) => { const t = D.land * i / 259; return `${X(t).toFixed(1)},${Y(altitude(t)).toFixed(1)}`; }).join(' ')}"/>`;
  for (const k of knots) if (k.rep) s += `<path class="rep" d="M${X(k.t)} ${Y(k.ft) - 7}l7 7-7 7-7-7z"/>`;
  s += cast.map(k => `<circle class="cast" cx="${X(k.t).toFixed(1)}" cy="${Y(k.ft).toFixed(1)}" r="${narrow ? 4 : 5.5}"/>`).join('');
  s += calls.map(k => `<circle class="call${k.guess ? ' guess' : ''}" cx="${X(k.t).toFixed(1)}" cy="${Y(k.ft).toFixed(1)}" r="${narrow ? 4 : 5.5}"/>`).join('');
  $('path').innerHTML = s; dots = [...$('path').querySelectorAll('.call')]; draw(true);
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
  $('left').textContent = !started ? mmss(D.dur) : landed ? '착륙했습니다' : `접지까지 ${mmss(D.land - t)}`;
  if (document.activeElement !== $('seek') || !A.paused) $('seek').value = t;
  $('seek').setAttribute('aria-valuetext', `${mmss(t)}, ${$('left').textContent}`);
  if (!started) return;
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
function play() { begin(); A.play().catch(() => { $('left').textContent = '소리를 열 수 없습니다'; }); }
const face = () => { $('icon').setAttribute('d', A.paused ? 'M6 3l15 9-15 9z' : 'M5 3h5v18H5zM14 3h5v18h-5z'); $('playText').textContent = A.paused ? (started ? '이어 듣기' : '교신 듣기') : '멈추기'; };
let raf = 0; const tick = () => { draw(); raf = A.paused ? 0 : calm.matches ? setTimeout(tick, 1000) : requestAnimationFrame(tick); };
A.onplay = () => { face(); if (!raf) tick(); }; A.onpause = () => { face(); draw(); }; A.onseeked = A.ontimeupdate = () => draw();
A.onended = () => { face(); $('playText').textContent = '처음부터 듣기'; };
$('play').onclick = () => { if (!A.paused) A.pause(); else { if (A.ended) go(0); play(); } };
$('seek').max = D.dur; $('seek').oninput = () => go(+$('seek').value);
document.onkeydown = e => { if (e.target.closest('input,button,a')) return; if (e.code === 'Space') { e.preventDefault(); $('play').click(); } };
new ResizeObserver(layout).observe($('stage')); layout();
window.__moon = { setRoom, get roomOn() { return roomOn; }, altitude, calls, go, at(t) { fake = t; begin(); draw(); }, get line() { return shown; }, get started() { return started; } };
}

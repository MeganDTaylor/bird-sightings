const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const day = d => new Date(d + 'T12:00').toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'});
const last = s => s.sightings.reduce((a, b) => a.date > b.date ? a : b, {date: ''});
const where = s => { const v = s.photos[0]?.at || last(s); return v.place ? `${esc(v.place)}, ${v.state}` : ''; };
const still = matchMedia('(prefers-reduced-motion: reduce)');
let all = [], kind = '', shown = null, at = 0, from = null;

const tile = (s, big) => {
  const p = s.photos[0], none = p ? '' : s.videos ? 'Watch the videos' : 'Seen, no photo yet. ';
  return `<a class="tile${big ? ' big' : ''}${p ? '' : ' bare'}" href="#${s.id}">${p ? `<img src="photos/${p.file}-small.jpg"${big
    ? ` srcset="photos/${p.file}-small.jpg 800w, photos/${p.file}.jpg 2048w" sizes="(max-width: 900px) 100vw, 50vw"` : ''} alt="" loading="lazy">` : ''}<span>${esc(s.name)}<em>${none}${where(s)}</em></span></a>`;
};

// Lay out a wall with no gaps: a large tile fills four small spaces, so pick
// a number of large tiles that leaves every row of four full.
function lay(list) {
  const n = list.length, stars = list.filter(s => s.feature && s.photos.length);
  let k = stars.length;
  for (; k > 0; k--) { const r = n - k, over = k - r / 4; if (r % 4 === 0 && (over <= 0 || over % 2 === 0)) break; }
  const big = stars.slice(0, k), small = list.filter(s => !big.includes(s)), out = [];
  for (let i = 0; big.length || small.length; i++) {
    const b = big.length && small.length >= 4 ? big.shift() : null, four = small.splice(0, 4);
    if (b) out.push(...(i % 2 ? [four[0], four[1], [b], four[2], four[3]] : [[b], ...four]));
    else if (four.length) out.push(...four);
    else out.push(...big.splice(0).map(x => [x]));
  }
  return out.map(x => Array.isArray(x) ? tile(x[0], true) : tile(x, false)).join('');
}

function draw() {
  const q = $('find').value.trim().toLowerCase(), g = $('group').value, st = $('state').value, y = $('year').value;
  const hits = t => t.toLowerCase().includes(q), named = all.filter(s => hits(s.name));
  const list = (named.length ? named : all.filter(s => hits([s.order, s.group, s.family, ...s.sightings.map(v => v.place)].join(' '))))
    .filter(s => (!kind || s.kind === kind) && (!g || s.group === g)
      && (!st && !y || s.sightings.some(v => (!st || v.state === st) && (!y || v.date.startsWith(y)))));
  list.sort((a, b) => !a.photos.length - !b.photos.length || last(b).date.localeCompare(last(a).date));
  const filtered = q || g || st || y || kind;
  $('count').textContent = !list.length ? 'Nothing matches. Try a different name, place or filter.' : filtered ? `${list.length} to see` : '';
  $('wall').innerHTML = lay(list);
}

function photo(i) {
  const n = shown.photos.length, big = $('big');
  at = n ? (i + n) % n : 0;
  big.hidden = !n;
  if (n) { big.src = `photos/${shown.photos[at].file}.jpg`; big.alt = `${shown.name}, photo ${at + 1} of ${n}`; }
  $('prev').hidden = $('next').hidden = $('thumbs').hidden = n < 2;
  $('thumbs').innerHTML = shown.photos.map((p, j) => `<button data-i="${j}" aria-label="Photo ${j + 1}" aria-current="${j === at}"><img src="photos/${p.file}-small.jpg" alt=""></button>`).join('');
  $('thumbs').children[at]?.scrollIntoView({block: 'nearest', inline: 'nearest'});
}
function open() {
  $('v-name').textContent = shown.name;
  $('v-seen').innerHTML = shown.sightings.map(s => `${esc(s.place)}, ${s.state}, ${day(s.date)}`).join('<br>');
  $('v-kind').textContent = [shown.number && `Life list no. ${shown.number}`, shown.group, shown.photos.length || shown.videos ? '' : 'No photo yet'].filter(Boolean).join(' · ');
  $('v-video').innerHTML = (shown.videos || []).map((v, i, l) => `<a href="https://www.youtube.com/watch?v=${v}" target="_blank" rel="noopener">Watch ${l.length > 1 ? `video ${i + 1}` : 'the video'}</a>`).join('');
  photo(0);
  if (!$('view').open) $('view').showModal();
}
function route() {
  shown = all.find(s => s.id === location.hash.slice(1)) || null;
  if (!shown) { if ($('view').open) $('view').close(); return; }
  const img = from; from = null;
  if (!img || !document.startViewTransition || still.matches) return open();
  img.style.viewTransitionName = 'photo';
  document.startViewTransition(async () => {
    img.style.viewTransitionName = ''; open(); $('big').style.viewTransitionName = 'photo';
    await Promise.race([$('big').decode().catch(() => {}), new Promise(r => setTimeout(r, 600))]);
  }).finished.finally(() => $('big').style.viewTransitionName = '');
}
const shut = () => { history.replaceState(null, '', location.pathname + location.search); shown = null; if ($('view').open) $('view').close(); };
$('wall').addEventListener('click', e => from = e.target.closest('.tile')?.querySelector('img') || null);
$('close').onclick = shut;
$('view').addEventListener('cancel', e => { e.preventDefault(); shut(); });
$('prev').onclick = () => photo(at - 1);
$('next').onclick = () => photo(at + 1);
$('thumbs').onclick = e => { const b = e.target.closest('button'); if (b) { const i = +b.dataset.i; photo(i); $('thumbs').children[i].focus(); } };
addEventListener('keydown', e => { if (shown && shown.photos.length > 1) { if (e.key === 'ArrowLeft') photo(at - 1); if (e.key === 'ArrowRight') photo(at + 1); } });
let x0 = null;
$('view').addEventListener('touchstart', e => x0 = e.touches.length === 1 ? e.touches[0].clientX : null, {passive: true});
$('view').addEventListener('touchend', e => { if (x0 === null || !shown || shown.photos.length < 2) return; const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 50) photo(at + (d < 0 ? 1 : -1)); });
addEventListener('hashchange', route);
document.querySelector('.bar').onsubmit = e => e.preventDefault();
document.querySelector('.kinds').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  kind = b.dataset.kind; $('group').value = '';
  for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b);
  draw();
};
for (const id of ['find', 'group', 'state', 'year']) $(id).addEventListener('input', draw);

fetch('data/sightings.json', {cache: 'no-cache'}).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(d => {
  all = d.filter(s => s.kind !== 'site');
  const seen = all.flatMap(s => s.sightings);
  const add = (id, v) => $(id).insertAdjacentHTML('beforeend', [...new Set(v)].map(o => `<option>${esc(o)}</option>`).join(''));
  const kinds = (label, f) => `<optgroup label="${label}">${[...new Set(all.filter(f).map(s => s.group))].map(o => `<option>${esc(o)}</option>`).join('')}</optgroup>`;
  $('group').insertAdjacentHTML('beforeend', kinds('Birds', s => s.kind === 'bird' && s.order !== 'Passeriformes') + kinds('Songbirds', s => s.order === 'Passeriformes') + kinds('Other nature', s => s.kind === 'nature'));
  add('state', seen.map(s => s.state).sort());
  add('year', seen.map(s => s.date.slice(0, 4)).sort().reverse());
  $('total').textContent = Math.max(...all.map(s => s.number || 0));
  draw(); route();
  if (location.hash && !shown) $(location.hash.slice(1))?.scrollIntoView({behavior: 'instant'});
}).catch(() => { $('count').textContent = "The photos didn't load. Please refresh the page."; });

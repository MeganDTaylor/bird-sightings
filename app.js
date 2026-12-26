const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const day = d => new Date(d + 'T12:00').toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'});
// The newest date for a bird, from its photos and its life list sightings
const newest = s => [...s.photos, ...s.sightings].reduce((d, v) => v.date > d ? v.date : d, '');
const spot = v => v ? [v.place, v.state].filter(Boolean).map(esc).join(', ') : '';
const filters = () => ({q: $('find').value.trim().toLowerCase(), st: $('state').value, y: $('year').value});
// Photos that fit the state, year and place being looked for. A bird with no photo uses its sightings.
const fits = (v, {st, y}) => (!st || v.state === st) && (!y || (v.date || '').startsWith(y));
const pick = s => {
  const f = filters(), ok = s.photos.map((p, i) => i).filter(i => fits(s.photos[i], f));
  const here = f.q ? ok.find(i => (s.photos[i].place || '').toLowerCase().includes(f.q)) : undefined;
  return here ?? ok[0] ?? 0;
};
const still = matchMedia('(prefers-reduced-motion: reduce)');
let all = [], groups = {}, kind = 'bird', shown = null, at = 0, from = null;

const tile = s => {
  const p = s.photos[pick(s)], none = p ? '' : s.videos ? 'Watch the videos' : 'Seen, no photo yet. ';
  return `<a class="tile${p ? '' : ' bare'}" href="#${s.id}">${p ? `<img src="photos/${p.file}-small.jpg" alt="" loading="lazy">` : ''}<span>${esc(s.name)}<em>${none}${spot(p || s.sightings.at(-1))}</em></span></a>`;
};

function draw() {
  const f = filters(), type = $('type').value, sort = $('sort').value;
  const hits = t => (t || '').toLowerCase().includes(f.q), pool = all.filter(s => !kind || s.kind === kind), named = pool.filter(s => hits(s.name));
  const list = (named.length ? named : pool.filter(s => [s.order, groups.orders[s.order], s.family, groups.families[s.family], s.group].some(hits)
      || (s.photos.length ? s.photos : s.sightings).some(v => hits(v.place) && fits(v, f))))
    .filter(s => (!type || [`o:${s.order}`, `f:${s.family}`, `g:${s.group}`].includes(type))
      && (!f.st && !f.y || (s.photos.length ? s.photos : s.sightings).some(v => fits(v, f))));
  const what = kind === 'bird' ? (list.length === 1 ? 'bird' : 'birds') : 'to see';
  $('count').textContent = list.length ? `${list.length} ${what}` : 'Nothing matches. Try a different name, place or filter.';
  if (sort === 'new') list.sort((a, b) => !a.photos.length - !b.photos.length || newest(b).localeCompare(newest(a)));
  if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
  $('wall').innerHTML = list.map(tile).join('');
}

// Orders and families, with scientific names first
function types() {
  const birds = all.filter(s => s.kind === 'bird'), out = ['<option value="">All types</option>'];
  if (kind !== 'nature') for (const o of Object.keys(groups.orders)) {
    const fams = Object.keys(groups.families).filter(f => birds.some(s => s.order === o && s.family === f));
    if (!fams.length) continue;
    const label = `${o}: ${groups.orders[o]}`;
    out.push(fams.length === 1 ? `<option value="o:${o}">${label}</option>`
      : `<optgroup label="${label}"><option value="o:${o}">All ${o}</option>${fams.map(f => `<option value="f:${f}">${f}: ${groups.families[f]}</option>`).join('')}</optgroup>`);
  }
  if (kind !== 'bird') out.push(`<optgroup label="Other nature">${[...new Set(all.filter(s => s.kind === 'nature').map(s => s.group))].map(g => `<option value="g:${g}">${esc(g)}</option>`).join('')}</optgroup>`);
  $('type').innerHTML = out.join('');
}

function photo(i) {
  const n = shown.photos.length, big = $('big');
  at = n ? (i + n) % n : 0;
  big.hidden = !n;
  if (n) { big.src = `photos/${shown.photos[at].file}.jpg`; big.alt = `${shown.name}, photo ${at + 1} of ${n}`; }
  $('v-seen').innerHTML = (n ? [shown.photos[at]] : shown.sightings).map(v => [spot(v), v.date && day(v.date)].filter(Boolean).join(', ')).join('<br>');
  $('prev').hidden = $('next').hidden = $('thumbs').hidden = n < 2;
  $('thumbs').innerHTML = shown.photos.map((p, j) => `<button data-i="${j}" aria-label="Photo ${j + 1}" aria-current="${j === at}"><img src="photos/${p.file}-small.jpg" alt=""></button>`).join('');
  $('thumbs').children[at]?.scrollIntoView({block: 'nearest', inline: 'nearest'});
}
function open() {
  $('v-name').textContent = shown.name;
  $('v-kind').textContent = [shown.number && `Life list no. ${shown.number}`, shown.order, shown.family && `${shown.family} (${groups.families[shown.family]})`, shown.group, shown.photos.length || shown.videos ? '' : 'No photo yet'].filter(Boolean).join(' · ');
  $('v-video').innerHTML = (shown.videos || []).map((v, i, l) => `<a href="https://www.youtube.com/watch?v=${v}" target="_blank" rel="noopener">Watch ${l.length > 1 ? `video ${i + 1}` : 'the video'}</a>`).join('');
  photo(pick(shown));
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
  kind = b.dataset.kind; types();
  for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b);
  draw();
};
for (const id of ['find', 'type', 'state', 'year', 'sort']) $(id).addEventListener('input', draw);

const get = f => fetch(f, {cache: 'no-cache'}).then(r => { if (!r.ok) throw r.status; return r.json(); });
Promise.all([get('data/sightings.json'), get('data/groups.json')]).then(([d, g]) => {
  groups = g;
  all = d.filter(s => s.kind !== 'site');
  const seen = all.flatMap(s => s.photos.length ? s.photos : s.sightings);
  const add = (id, v) => $(id).insertAdjacentHTML('beforeend', [...new Set(v)].map(o => `<option>${esc(o)}</option>`).join(''));
  types();
  add('state', seen.map(s => s.state).filter(Boolean).sort());
  add('year', seen.map(s => (s.date || '').slice(0, 4)).filter(Boolean).sort().reverse());
  $('total').textContent = Math.max(...all.map(s => s.number || 0));
  draw(); route();
  if (location.hash && !shown) $(location.hash.slice(1))?.scrollIntoView({behavior: 'instant'});
}).catch(() => { $('count').textContent = "The photos didn't load. Please refresh the page."; });

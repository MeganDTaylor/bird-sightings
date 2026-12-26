const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const day = d => new Date(d + 'T12:00').toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'});
const last = s => s.sightings.reduce((a, b) => a.date > b.date ? a : b);
let all = [], shown = null, at = 0;

const card = s => {
  const l = last(s), n = s.photos.length;
  return `<a class="card" href="#${s.id}"><span class="pic">${n
    ? `<img src="photos/${s.photos[0].file}-small.jpg" alt="${esc(s.name)}" width="800" height="533" loading="lazy">`
    : '<span class="none">Seen, no photo yet</span>'}</span><b>${esc(s.name)}</b><i>${esc(l.place)}, ${l.state}<br>${day(l.date)}</i></a>`;
};
const groups = (list, by, head) => [...new Set(list.map(s => s[by]))].map(k => {
  const g = list.filter(s => s[by] === k);
  return head(k, g[0]) + `<div class="grid">${g.map(card).join('')}</div></div>`;
}).join('');

function draw() {
  const q = $('find').value.trim().toLowerCase(), st = $('state').value, y = $('year').value, sort = $('sort').value;
  const birds = all.filter(s => s.kind === 'bird'), has = t => t.toLowerCase().includes(q);
  const byName = birds.filter(s => has(s.name));
  const list = (byName.length ? byName : birds.filter(s => has([s.order, s.group, s.family].join(' '))))
    .filter(s => s.sightings.some(v => (!st || v.state === st) && (!y || v.date.startsWith(y))));
  $('count').textContent = list.length ? `Showing ${list.length} bird${list.length > 1 ? 's' : ''}` : 'No birds match. Try a different name, state or year.';
  if (sort === 'order') $('list').innerHTML = groups(list, 'order', (k, s) => `<div class="group split"><h2>${esc(s.group)}<small>${k}</small></h2>`);
  else {
    list.sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : last(b).date.localeCompare(last(a).date) || (b.number || 0) - (a.number || 0));
    $('list').innerHTML = `<div class="group"><div class="grid">${list.map(card).join('')}</div></div>`;
  }
}
function photo(i) {
  const n = shown.photos.length, big = $('big');
  at = n ? (i + n) % n : 0;
  big.className = n ? '' : 'missing';
  if (n) { big.src = `photos/${shown.photos[at].file}.jpg`; big.alt = `${shown.name}, photo ${at + 1} of ${n}`; }
  else big.removeAttribute('src');
  $('prev').hidden = $('next').hidden = $('thumbs').hidden = n < 2;
  $('thumbs').innerHTML = shown.photos.map((p, j) => `<button data-i="${j}" aria-label="Photo ${j + 1}" aria-current="${j === at}"><img src="photos/${p.file}-small.jpg" alt=""></button>`).join('');
}
function route() {
  shown = all.find(s => s.id === location.hash.slice(1));
  const v = $('view');
  if (!shown) { if (v.open) v.close(); return; }
  $('v-name').textContent = shown.name;
  $('v-kind').textContent = [shown.number && `Life list no. ${shown.number}`, shown.family || shown.group].filter(Boolean).join(' · ') + (shown.photos.length ? '' : ' · No photo yet');
  $('v-seen').innerHTML = shown.sightings.map(s => `<li>${esc(s.place)}, ${s.state}, ${day(s.date)}</li>`).join('');
  photo(0);
  if (!v.open) v.showModal();
}
const shut = () => { history.replaceState(null, '', location.pathname + location.search); shown = null; if ($('view').open) $('view').close(); };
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
document.querySelector('.tools').onsubmit = e => e.preventDefault();
for (const id of ['find', 'state', 'year', 'sort']) $(id).addEventListener('input', draw);

fetch('data/sightings.json').then(r => { if (!r.ok) throw r.status; return r.json(); }).then(d => {
  all = d;
  const birds = d.filter(s => s.kind === 'bird'), seen = birds.flatMap(s => s.sightings);
  const add = (id, v) => $(id).insertAdjacentHTML('beforeend', v.map(o => `<option>${o}</option>`).join(''));
  add('state', [...new Set(seen.map(s => s.state))].sort());
  add('year', [...new Set(seen.map(s => s.date.slice(0, 4)))].sort().reverse());
  const top = Math.max(...birds.map(s => s.number || 0));
  $('summary').textContent = `My life list is at ${top} birds. ${birds.length} of them are here so far, and more are on the way.`;
  draw();
  $('nature').innerHTML = groups(d.filter(s => s.kind === 'nature'), 'group', k => `<div><h3>${esc(k)}</h3>`);
  route();
  if (location.hash && !shown) $(location.hash.slice(1))?.scrollIntoView({behavior: 'instant'});
}).catch(() => { $('count').textContent = "The photos didn't load. Please refresh the page."; });

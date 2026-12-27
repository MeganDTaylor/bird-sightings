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
// The first time a bird was seen: the earliest date in its life list sightings and photos
const first = s => [...s.sightings, ...s.photos].filter(v => v.date).reduce((a, v) => !a || v.date < a.date ? v : a, null);
const poster = v => `https://i.ytimg.com/vi/${v}/hqdefault.jpg`;
const size = s => s.photos.length + (s.videos || []).length;
let all = [], places = [], groups = {}, kind = 'bird', shown = null, at = 0, from = null, start = null;

// i: which photo to show. In a place on the map, a bird seen there but not photographed there has none.
const tile = (s, i = s.photos.length ? pick(s) : -1, where = null) => {
  const p = s.photos[i], v = !p && !where && s.videos?.[0];
  const note = p || v ? '' : where ? 'Seen here, no photo from here' : 'Seen, no photo yet. ';
  return `<a class="tile${p || v ? '' : ' bare'}" href="#${s.id}" data-at="${p ? i : ''}">${p || v ? `<img src="${p ? `photos/${p.file}-small.jpg` : poster(v)}" alt="" loading="lazy">` : ''}${s.videos ? '<i class="play" role="img" aria-label="Has video"></i>' : ''}<span>${esc(s.name)}<em>${note}${where ? (p?.date ? day(p.date) : '') : spot(p || s.sightings.at(-1))}</em></span></a>`;
};

function draw() {
  const f = filters(), type = $('type').value, sort = $('sort').value;
  const hits = t => (t || '').toLowerCase().includes(f.q), pool = all.filter(s => !kind || (kind === 'video' ? s.videos : s.kind === kind)), named = pool.filter(s => hits(s.name));
  const list = (named.length ? named : pool.filter(s => [s.order, groups.orders[s.order], s.family, groups.families[s.family], s.group].some(hits)
      || (s.photos.length ? s.photos : s.sightings).some(v => hits(v.place) && fits(v, f))))
    .filter(s => (!type || [`o:${s.order}`, `f:${s.family}`, `g:${s.group}`].includes(type))
      && (!f.st && !f.y || (s.photos.length ? s.photos : s.sightings).some(v => fits(v, f))));
  const what = kind === 'bird' ? (list.length === 1 ? 'bird' : 'birds') : kind === 'video' ? 'with video' : 'to see';
  $('count').textContent = list.length ? `${list.length} ${what}` : 'Nothing matches. Try a different name, place or filter.';
  if (sort === 'new') list.sort((a, b) => !a.photos.length - !b.photos.length || newest(b).localeCompare(newest(a)));
  if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
  $('wall').innerHTML = list.map(s => tile(s)).join('');
  // When the search matched a place, the map keeps to that place
  const near = f.q && !named.length && pool.some(s => [...s.photos, ...s.sightings].some(v => hits(v.place)));
  spots = gather(list, v => fits(v, f) && (!near || hits(v.place)));
  if (mapped) plot();
}

// The map: one pin for each park or town, never an exact spot. Coordinates are in data/places.json.
let spots = [], mapped = false, map = null, pins = null, here = null;
function gather(list, ok) {
  const out = new Map();
  for (const s of list) for (const v of [...s.photos, ...s.sightings]) {
    const p = v.place && ok(v) && places.find(p => p.place === v.place && p.state === v.state);
    if (!p) continue;
    const key = p.at.join();
    if (!out.has(key)) out.set(key, {key, at: p.at, name: p.place, state: p.state, birds: new Map()});
    const o = out.get(key), i = s.photos.indexOf(v);
    if (p.place.length < o.name.length) o.name = p.place;
    if (!o.birds.has(s)) o.birds.set(s, i);
  }
  return [...out.values()].sort((a, b) => b.birds.size - a.birds.size || a.name.localeCompare(b.name));
}
const tally = n => `${n} ${kind === 'bird' ? (n === 1 ? 'bird' : 'birds') : 'to see'}`;
const load = (tag, o) => new Promise((ok, no) => document.head.append(Object.assign(document.createElement(tag), o, {onload: ok, onerror: no})));
let ready = null;
const library = () => ready ??= Promise.all([load('link', {rel: 'stylesheet', href: 'vendor/leaflet/leaflet.css'}), load('link', {rel: 'stylesheet', href: 'vendor/leaflet/markercluster.css'}), load('script', {src: 'vendor/leaflet/leaflet.js'})]).then(() => load('script', {src: 'vendor/leaflet/leaflet.markercluster.js'}));
const dot = (n, many) => { const w = Math.round(30 + Math.min(26, Math.sqrt(n) * 3)); return L.divIcon({className: many ? 'dot many' : 'dot', html: `<b>${n}</b>`, iconSize: [w, w]}); };
function begin() {
  map = L.map('chart', {minZoom: 3, maxZoom: 12, scrollWheelZoom: false}).setView([36, -92], 4);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 12, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  // A pin that stands for several places counts each bird once
  pins = L.markerClusterGroup({maxClusterRadius: 44, showCoverageOnHover: false, animate: !still.matches,
    iconCreateFunction: c => dot(new Set(c.getAllChildMarkers().flatMap(m => [...m.spot.birds.keys()])).size, true)});
  map.addLayer(pins);
}
function plot() {
  if (!map) return;
  pins.clearLayers();
  for (const o of spots) {
    const m = L.marker(o.at, {icon: dot(o.birds.size), title: `${o.name}, ${o.state}: ${tally(o.birds.size)}`, alt: `${o.name}, ${o.state}`});
    m.spot = o; m.on('click', () => visit(o.key)); pins.addLayer(m);
  }
  if (!spots.some(o => o.key === here)) here = null;
  if (spots.length && !here) map.fitBounds(spots.map(o => o.at), {padding: [40, 40], maxZoom: 9});
  panel();
}
function panel() {
  const o = spots.find(o => o.key === here);
  $('panel').innerHTML = o
    ? `<button type="button" class="back" data-key="">← All places</button><h2 tabindex="-1">${esc(o.name)}</h2><p>${esc(o.state)} · ${tally(o.birds.size)}</p><div class="mini">${[...o.birds].sort((a, b) => (a[1] < 0) - (b[1] < 0)).map(([s, i]) => tile(s, i, o)).join('')}</div>`
    : `<h2 tabindex="-1">${spots.length} ${spots.length === 1 ? 'place' : 'places'}</h2><p>Pick a pin or a place to see what was there.</p><ul>${spots.map(o => `<li><button type="button" data-key="${o.key}"><span>${esc(o.name)}<em>${esc(o.state)}</em></span><b>${o.birds.size}</b></button></li>`).join('')}</ul>`;
  $('panel').scrollTop = 0;
}
function visit(key, move) {
  here = key || null; panel();
  const o = spots.find(o => o.key === here);
  if (move) { if (o) map.setView(o.at, 10, {animate: !still.matches}); else if (spots.length) map.fitBounds(spots.map(o => o.at), {padding: [40, 40], maxZoom: 9}); }
  $('panel').querySelector('h2').focus({preventScroll: true});
  if (o && innerWidth <= 900) $('panel').scrollIntoView({block: 'nearest'});
}
async function view(on) {
  mapped = on;
  $('wall').hidden = on; $('atlas').hidden = !on; $('sort').hidden = on;
  $('swap').textContent = on ? 'Back to the photos' : 'See these on a map';
  if (!on) return;
  if (!map) try { await library(); if (!map) begin(); } catch { ready = null; $('panel').innerHTML = "<p>The map didn't load. Please refresh the page.</p>"; return; }
  map.invalidateSize(); plot();
}
$('swap').onclick = () => { view(!mapped); $('photos').scrollIntoView(); };
$('panel').addEventListener('click', e => { const b = e.target.closest('button'); if (b) visit(b.dataset.key, true); });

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

// Shows one photo or video. Videos come after the photos in the row of small pictures.
function photo(i, play) {
  const n = shown.photos.length, all = size(shown), big = $('big'), vids = shown.videos || [];
  at = all ? (i + all) % all : 0;
  const p = shown.photos[at], v = vids[at - n];
  big.hidden = !p; $('player').hidden = !v;
  $('player').innerHTML = v ? `<iframe src="https://www.youtube-nocookie.com/embed/${v}?rel=0&playsinline=1${play ? '&autoplay=1' : ''}" title="${esc(shown.name)} video" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>` : '';
  if (p) { big.src = `photos/${p.file}.jpg`; big.alt = `${shown.name}, photo ${at + 1} of ${n}`; } else big.removeAttribute('src');
  const seen = p ? [p] : v ? [] : shown.sightings.length > 1 ? shown.sightings : [];
  $('v-seen').innerHTML = v ? (vids.length > 1 ? `Video ${at - n + 1} of ${vids.length}` : 'Video') : seen.map(v => [spot(v), v.date && day(v.date)].filter(Boolean).join(', ')).join('<br>');
  $('prev').hidden = $('next').hidden = $('thumbs').hidden = all < 2;
  $('thumbs').innerHTML = [...shown.photos.map(p => `photos/${p.file}-small.jpg`), ...vids.map(poster)].map((src, j) => `<button data-i="${j}" aria-label="${j < n ? `Photo ${j + 1}` : `Video ${j - n + 1}`}" aria-current="${j === at}"><img src="${src}" alt="">${j < n ? '' : '<i class="play"></i>'}</button>`).join('');
  $('thumbs').children[at]?.scrollIntoView({block: 'nearest', inline: 'nearest'});
}
function open() {
  const f = shown.kind === 'bird' && first(shown), i = start; start = null;
  $('v-name').textContent = shown.name;
  $('v-first').textContent = f ? `First seen ${[day(f.date), f.place, f.state].filter(Boolean).join(', ')}` : '';
  $('v-kind').textContent = [shown.number && `Life list no. ${shown.number}`, shown.order, shown.family && `${shown.family} (${groups.families[shown.family]})`, shown.group, size(shown) ? '' : 'No photo yet'].filter(Boolean).join(' · ');
  if (kind === 'video' && shown.videos) photo(shown.photos.length, true); else photo(i ?? pick(shown));
  if (!$('view').open) $('view').showModal();
  $('thumbs').children[at]?.scrollIntoView({block: 'nearest', inline: 'nearest'});
}
// Closes the viewer and stops any video
const hush = () => { $('player').innerHTML = ''; if ($('view').open) $('view').close(); };
function route() {
  shown = all.find(s => s.id === location.hash.slice(1)) || null;
  if (!shown) { hush(); if (location.hash === '#map') { if (kind === 'video') document.querySelector('[data-kind=bird]').click(); view(true); $('photos').scrollIntoView(); } else if (location.hash === '#photos') view(false); return; }
  const img = from; from = null;
  if (!img || kind === 'video' || !document.startViewTransition || still.matches) return open();
  img.style.viewTransitionName = 'photo';
  document.startViewTransition(async () => {
    img.style.viewTransitionName = ''; open(); $('big').style.viewTransitionName = 'photo';
    await Promise.race([$('big').decode().catch(() => {}), new Promise(r => setTimeout(r, 600))]);
  }).finished.finally(() => $('big').style.viewTransitionName = '');
}
const shut = () => { history.replaceState(null, '', location.pathname + location.search); shown = null; hush(); };
const chosen = e => { const t = e.target.closest('.tile'); if (t) { from = t.querySelector('img'); start = t.dataset.at ? +t.dataset.at : null; } };
$('wall').addEventListener('click', chosen);
$('panel').addEventListener('click', chosen);
$('close').onclick = shut;
$('view').addEventListener('cancel', e => { e.preventDefault(); shut(); });
$('prev').onclick = () => photo(at - 1);
$('next').onclick = () => photo(at + 1);
$('thumbs').onclick = e => { const b = e.target.closest('button'); if (b) { const i = +b.dataset.i; photo(i, true); $('thumbs').children[i].focus(); } };
addEventListener('keydown', e => { if (shown && size(shown) > 1) { if (e.key === 'ArrowLeft') photo(at - 1); if (e.key === 'ArrowRight') photo(at + 1); } });
let x0 = null;
$('view').addEventListener('touchstart', e => x0 = e.touches.length === 1 ? e.touches[0].clientX : null, {passive: true});
$('view').addEventListener('touchend', e => { if (x0 === null || !shown || size(shown) < 2) return; const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 50) photo(at + (d < 0 ? 1 : -1)); });
addEventListener('hashchange', route);
document.querySelector('.bar').onsubmit = e => e.preventDefault();
document.querySelector('.kinds').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  kind = b.dataset.kind; types();
  // Videos have no recorded place, so they aren't mapped
  $('swap').hidden = kind === 'video'; if (kind === 'video' && mapped) view(false);
  for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b);
  draw();
};
for (const id of ['find', 'type', 'state', 'year', 'sort']) $(id).addEventListener('input', draw);

const get = f => fetch(f, {cache: 'no-cache'}).then(r => { if (!r.ok) throw r.status; return r.json(); });
Promise.all([get('data/sightings.json'), get('data/groups.json'), get('data/places.json')]).then(([d, g, p]) => {
  groups = g; places = p;
  all = d.filter(s => s.kind !== 'site');
  const seen = all.flatMap(s => s.photos.length ? s.photos : s.sightings);
  const add = (id, v) => $(id).insertAdjacentHTML('beforeend', [...new Set(v)].map(o => `<option>${esc(o)}</option>`).join(''));
  types();
  add('state', seen.map(s => s.state).filter(Boolean).sort());
  add('year', seen.map(s => (s.date || '').slice(0, 4)).filter(Boolean).sort().reverse());
  $('total').textContent = Math.max(...all.map(s => s.number || 0));
  draw(); route();
  if (location.hash && !shown && location.hash !== '#map') $(location.hash.slice(1))?.scrollIntoView({behavior: 'instant'});
}).catch(() => { $('count').textContent = "The photos didn't load. Please refresh the page."; });

/* Brain App. Content (names, texts, sources) lives in data.json; shapes in brain.bin. */
import * as T from './three.bundle.js';

const $ = id => document.getElementById(id);
const base = new URL('.', import.meta.url);
const EMBED = document.documentElement.classList.contains('ba-embed');   // shown inside the homepage
const START_TOPIC = null;                            // null = whole brain; or a topic id, such as 'heat'
const ACCENT = 0xd9481f, GREY = 0xc9cccd;
const CORTEX = new Set(['frontal', 'parietal', 'temporal', 'occipital', 'limbic']);
const layerOf = r => CORTEX.has(r.g) || r.g === 'cerebellum' ? 'cortex'
  : r.g === 'tracts' || r.g === 'ventricles' ? r.g : 'deep';

const layers = { cortex: true, deep: true, tracts: false, ventricles: false };
let failed = false, leftOnly = false, selected = null, topic = null, via = null, data, draw = () => {}, focusView = () => {};
const byCode = new Map(), meshes = [];
const KIND = { control: 0xb3261e, lab: 0xf2a62b };      // two kinds of evidence, two colours
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let tour = null, fly = () => {}, stopSpin = () => {}, frameTour = () => {}, setHalf = () => {}, startAnim = () => {};
/* One colour per topic. */
const TOPIC = {
  heat: 0xb3261e, floods: 0x1f6fb2, storms: 0x3f4fa8, wildfires: 0xc2410c, drought: 0x8a5a14,
  air: 0x7a4f9a, winter: 0x0f6e84, worry: 0xa8326e, nature: 0x2e7d32, depression: 0x2f5d9b,
  anxiety: 0xb0480f, ptsd: 0x8c2f39, schizophrenia: 0x6a3fa0, ocd: 0x00695c, adhd: 0x8a6100,
  across: 0x37628a, stress: 0xc02a4b,
};
const colourOf = id => TOPIC[id] || ACCENT;
const TOURS = {};
let TOUR;
const AMYGDALA = ['AMY', 'AAA', 'CEN', 'La', 'BL', 'BM', 'CoA', 'CoP', 'Me', 'AHA'], HIPPOCAMPUS = ['HiH', 'HiB', 'HiT'];
/* tag: one shared name for a group of regions, as [region the line points to, text] */
TOURS.nature = [
  { t: 'n1', x: 'nx1', refs: ['lederbogen11'], codes: AMYGDALA, tag: [['La', 'amygdala']], view: [-1, .1, -.45, .9] },
  { t: 'n2', x: 'nx2', refs: ['sudimac22'], codes: AMYGDALA, tag: [['La', 'amygdala']], view: [-.55, .15, -1, .9] },
  { t: 'n3', x: 'nx3', refs: ['bratman15'], codes: ['SCG'], half: true, view: [1, .05, -.3, .8] },
  { t: 'n4', x: 'nx4', refs: [], codes: [...AMYGDALA, 'SCG'], tag: [['La', 'amygdala'], ['SCG']], view: [-1, .2, -.6, .8] },
];
TOURS.disaster = [
  { t: 'd1', x: 'dx1', big: '3×', refs: ['yakubu26'], codes: [], view: [-1, .3, -.75, .74] },
  { t: 'd2', x: 'dx2', big: '18%', refs: ['wang19', 'to21'], codes: [], view: [-1, .3, .2, .74] },
  { t: 'd3', x: 'dx3', refs: ['logue18'], codes: HIPPOCAMPUS, tag: [['HiB', 'hippocampus']], view: [-1, .15, -.35, .9] },
  { t: 'd4', x: 'dx4', refs: ['etkin07'], codes: ['CgGr'], half: true, view: [1, .15, -.2, .8] },
  { t: 'd5', x: 'dx5', refs: [], codes: [...HIPPOCAMPUS, 'CgGr'], tag: [['HiB', 'hippocampus'], ['CgGr']], view: [-1, .3, -.6, .8] },
];
TOURS.air = [
  { t: 'a1', x: 'ax1', big: '+10%', refs: ['braithwaite19'], codes: [], view: [-1, .3, -.75, .74] },
  { t: 'a2', x: 'ax2', refs: ['yuan24'], codes: ['SFG', 'MFG', 'STG', 'MTG', 'ITG'], view: [-1, .15, -.45, .74] },
  { t: 'a3', x: 'ax3', refs: ['yuan24'], codes: ['PrCun'], half: true, view: [1, .2, .1, .8] },
  { t: 'a4', x: 'ax4', refs: ['morrel25'], codes: ['SFG', 'MFG', 'STG', 'MTG', 'ITG', 'PrCun'], view: [-1, .6, .35, .74] },
];
TOURS.heat = [
  { t: 't1', x: 'x1', big: '+10%', refs: ['thompson23'], codes: [], view: [-1, .3, -.75, .74] },
  { t: 't2', x: 'x2', refs: ['morrison19'], codes: ['HTHpo'], view: [-1, .2, -.5, 1] },
  { t: 't3', x: 'x3', refs: ['sun13', 'han18'], codes: ['PrCun', 'CgGc', 'MOrG'], half: true, view: [1, -.42, -.3, .8] },
  { t: 't4', x: 'x4', refs: ['han18'], codes: ['SFG', 'MFG', 'IFGop'], half: true, view: [-1, .3, -.6, .78] },
  { t: 't5', x: 'x5', refs: [], all: true, codes: ['HTHpo', 'PrCun', 'CgGc', 'MOrG', 'SFG', 'MFG', 'IFGop'], view: [-1, .35, -.8, .72] },
];
/* Buttons, in order: tour, its name, and the topics it belongs to (the first one opens with it). */
const TOUR_LIST = [
  ['heat', 'tourHeat', ['heat']], ['air', 'tourAir', ['air']], ['nature', 'tourNature', ['nature']],
  ['disaster', 'tourDisaster', ['floods', 'storms', 'wildfires']],
];
const tourOf = id => TOUR_LIST.find(t => t[2].includes(id));
const kindOf = code => (data.notes.find(n => n.kind && n.regions.includes(code)) || {}).kind;
const twoColours = () => !via && topic && data.notes.some(n => n.topic === topic && n.kind);
const hex = n => '#' + n.toString(16).padStart(6, '0');

/* ---------- languages ----------
   English lives in data.json and the page itself. Other languages are in i18n/<code>.json. */
const LANGS = ['en', 'pt', 'es', 'fr', 'sw'];
const EN = {
  tours: 'Guided tours', tourHeat: 'Heat', tourAir: 'Air pollution', tourNature: 'Nature', tourDisaster: 'After a disaster', amygdala: 'Amygdala', hippocampus: 'Hippocampus', tourGo: 'Take the guided tour',
  n1: 'City life and stress', n2: 'An hour in the forest', n3: 'A longer walk in nature', n4: 'What we do not know yet',
  nx1: 'In one study, people living in cities had a stronger amygdala response to social stress.',
  nx2: 'In another study, amygdala activity fell after a one-hour walk in a forest, but not after a walk along a busy street.',
  nx3: 'In one study, a 90-minute walk in nature reduced repetitive negative thinking and activity in this area. A walk in the city did not.',
  nx4: 'These are single, small studies. They cannot tell us whether time in nature prevents mental illness.',
  d1: 'After a flood, PTSD is more common', d2: 'After storms and wildfires too', d3: 'The hippocampus', d4: 'The anterior cingulate', d5: 'What we do not know yet',
  dx1: 'In a review of studies, the odds of PTSD were about three times as high in people who had been through a flood.',
  dx2: 'Across 39 studies, about 18% of people who survived a hurricane or typhoon had PTSD. A review of 63 studies also found higher rates of PTSD after wildfires.',
  dx3: 'On average, it is smaller in people with PTSD than in people who also went through trauma but did not develop PTSD.',
  dx4: 'On average, it is less active when people with PTSD process negative emotion.',
  dx5: 'These brain studies looked at PTSD in general, not specifically at survivors of floods, storms or wildfires. Most people who live through extreme weather do not develop a mental illness.',
  a1: 'Polluted air is linked to depression', a2: 'A thinner cortex', a3: 'On the inner side of the brain too', a4: 'What we do not know yet',
  ax1: 'In a review, the odds of depression were about 10% higher for each extra 10 µg/m³ of fine particles (PM2.5) over the long term.',
  ax2: 'In a review, most studies found a thinner cortex in people exposed to more air pollution, mainly in areas at the front and side of the brain.',
  ax3: 'The review also points to the precuneus. This area takes part in personal memories and self-reflection.',
  ax4: 'In children, brain imaging studies do not agree with each other. These studies show links. They do not prove that the air caused the changes.',
  next: 'Next', prev: 'Back', finish: 'Explore the app', close: 'Close the tour', step: 'Step {i} of {n}',
  allTopics: 'All topics', backTo: 'Back to {name}',
  control: 'Controls body temperature', lab: 'Changed in lab studies of heat',
  labNote: 'The lab studies were small and done with healthy people.',
  t1: 'In the heat, more people need care', t2: "The brain's thermostat", t3: 'One hour at 50 °C', t4: 'The front of the brain changes too', t5: 'What we do not know yet',
  x1: 'During heatwaves, hospital visits and admissions for mental illness were about 10% higher than at other times.',
  x2: 'The preoptic region of the hypothalamus is part of the network that keeps body temperature stable.',
  x3: 'In healthy volunteers, heat changed activity in the precuneus and posterior cingulate. Their connection with the medial orbital gyrus became weaker.',
  x4: 'In healthy men, one hour at 50 °C changed how activity was coordinated in three frontal areas, on the left side.',
  x5: 'The brain studies were small and done with healthy people. They do not show that these changes explain the rise in hospital visits.',
  noMatch: 'No region matches that. Try a shorter word.',
  onBrain: 'On the brain',
  notStudied: 'These studies did not look at the brain itself.',
  noRegions: 'These studies did not look at the brain, so no regions are marked.',
  regionsToShow: 'Regions to show',
  direct: 'Studied directly',
  linkedClimate: 'Weather and climate linked to it',
  whole: 'Show the whole brain',
  inRed: 'Highlighted regions ({n})',
  back: 'Back to all regions',
  atlas: 'Atlas name: {name} ({code})',
  research: 'What research has found',
  averages: 'These are averages across groups. They cannot tell you about any one person.',
  noNotes: 'This app has no research notes for this region yet.',
  no3d: 'The 3D brain could not load in this browser. You can still use the list of regions.',
  noApp: 'The app could not load. Please reload the page.',
  redStress: 'Highlighted: regions that are sensitive to stress, whatever the cause.',
  redNature: 'Highlighted: regions studied in relation to cities and nature.',
  redAcross: 'Highlighted: regions linked to several mental health conditions.',
  redLinked: 'Highlighted: regions linked to {name}.',
  redVia: 'Highlighted: regions linked to {name} in other studies, whatever the cause.',
};
let lang = 'en', ui = EN;
const tr = (k, vars = {}) => (ui[k] || EN[k]).replace(/\{(\w+)\}/g, (_, v) => vars[v]);
const pageEN = {};                                   // the page's own English texts, read once
for (const n of document.querySelectorAll('[data-i18n]')) pageEN[n.dataset.i18n] = n.textContent;
for (const n of document.querySelectorAll('[data-i18n-html]')) pageEN[n.dataset.i18nHtml] = n.innerHTML;
for (const n of document.querySelectorAll('[data-i18n-ph]')) pageEN[n.dataset.i18nPh] = n.placeholder;
for (const n of document.querySelectorAll('[data-i18n-aria]')) pageEN[n.dataset.i18nAria] = n.getAttribute('aria-label');

function pickLang() {
  const ok = c => LANGS.includes(c) && c;
  const q = new URLSearchParams(location.search).get('lang');
  let saved = null;
  try { saved = localStorage.getItem('ba-lang'); } catch (e) {}
  return ok(q) || ok(saved) || ok((navigator.language || '').slice(0, 2).toLowerCase()) || 'en';
}

async function setLang(code) {
  let t = {};
  if (code !== 'en') {
    const res = await fetch(new URL(`i18n/${code}.json?v=4`, base));
    if (!res.ok) throw new Error(code + '.json ' + res.status);
    t = await res.json();
  }
  lang = code;
  ui = { ...EN, ...(t.ui || {}) };
  const page = k => (t.ui && t.ui[k]) || pageEN[k];
  document.documentElement.lang = code;
  $('brain-app').lang = code;
  $('ba-lang').value = code;
  for (const n of document.querySelectorAll('[data-i18n]')) n.textContent = page(n.dataset.i18n);
  for (const n of document.querySelectorAll('[data-i18n-html]')) n.innerHTML = page(n.dataset.i18nHtml);
  for (const n of document.querySelectorAll('[data-i18n-ph]')) n.placeholder = page(n.dataset.i18nPh);
  for (const n of document.querySelectorAll('[data-i18n-aria]')) n.setAttribute('aria-label', page(n.dataset.i18nAria));
  for (const r of data.regions) {
    const x = t.regions && t.regions[r.ac];
    [r.title, r.text] = x || [r.en.title, r.en.text];
  }
  for (const g of data.groups) g.title = (t.groups && t.groups[g.id]) || g.en;
  data.notes.forEach((n, i) => { n.text = (t.notes && t.notes[i]) || n.en; });
  for (const tp of data.topics) {
    const x = (t.topics && t.topics[tp.id]) || {};
    tp.title = x.title || tp.en.title;
    tp.text = x.text || tp.en.text;
    tp.of = x.of || null;
    if (tp.en.brain) tp.brain = x.brain || tp.en.brain;
    (tp.findings || []).forEach((f, i) => { f.text = (x.findings && x.findings[i]) || tp.en.findings[i]; });
  }
}

/* Keep the English texts so we can switch back. */
function keepEnglish() {
  for (const r of data.regions) r.en = { title: r.title, text: r.text };
  for (const g of data.groups) g.en = g.title;
  for (const n of data.notes) n.en = n.text;
  for (const t of data.topics) t.en = { title: t.title, text: t.text, brain: t.brain, findings: (t.findings || []).map(f => f.text) };
}

function renderChips() {
  $('ba-climate').replaceChildren(); $('ba-mind').replaceChildren();
  for (const t of data.topics) {
    $(t.group === 'climate' ? 'ba-climate' : 'ba-mind').append(chip(t.id, () => setTopic(t.id)));
  }
}

const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

/* ---------- text panel ---------- */
function regionButton(r, colour) {
  const dot = el('span', { className: 'ba-dot' });
  dot.style.background = typeof colour === 'string' ? colour : r.color;
  const b = el('button', { type: 'button' }, dot, r.title);
  b.onclick = () => select(r.ac, true);
  return el('li', {}, b);
}

function renderList() {
  const q = $('ba-search').value.trim().toLowerCase(), box = $('ba-list');
  box.replaceChildren();
  if (q) {
    const hits = data.regions.filter(r => (r.title + ' ' + r.name + ' ' + r.ac + ' ' + r.text + ' ' + r.en.title).toLowerCase().includes(q));
    const inName = r => (r.title + ' ' + r.name).toLowerCase().includes(q) ? 0 : 1;
    hits.sort((a, b) => inName(a) - inName(b));
    box.append(hits.length ? el('ul', { className: 'ba-regions' }, ...hits.map(regionButton))
      : el('p', { textContent: tr('noMatch') }));
    return;
  }
  for (const g of data.groups) {
    const rs = data.regions.filter(r => r.g === g.id);
    box.append(el('details', { className: 'ba-group' }, el('summary', { textContent: g.title }),
      el('ul', { className: 'ba-regions' }, ...rs.map(regionButton))));
  }
}

function topicCodes(id) {
  return new Set(data.notes.filter(n => n.topic === id).flatMap(n => n.regions));
}

const topicOf = id => data.topics.find(t => t.id === id);
const pressed = (b, on) => b.setAttribute('aria-pressed', on);

function chip(id, onclick) {
  const b = el('button', { type: 'button', textContent: topicOf(id).title });
  b.dataset.topic = id;
  b.style.setProperty('--c', hex(colourOf(id)));
  pressed(b, false);
  b.onclick = onclick;
  return b;
}

/* Regions to colour: those studied for the topic itself, or for a linked mental health condition. */
const litCodes = () => topicCodes(via || topic);

function setTopic(id, link) {
  stopSpin();
  if (tour !== null) endTour();
  const before = topic;
  topic = topic === id && !link ? null : id;
  const t = topic && topicOf(topic);
  via = link || (t && !topicCodes(topic).size && t.via && t.via[0]) || null;
  renderTopic();
  if (topic !== before) $('ba-panel').scrollTop = 0;
}

function renderTopic() {
  for (const b of document.querySelectorAll('.ba-topics [data-topic]')) pressed(b, b.dataset.topic === topic);
  const box = $('ba-topic-info');
  box.replaceChildren();
  $('ba-home').classList.toggle('ba-has-topic', !!topic);
  $('brain-app').style.setProperty('--c', hex(topic ? colourOf(topic) : 0xb3261e));
  if (topic) showTopic(topicOf(topic), box);
  paint();
}

/* One sentence saying what the red regions mean. Also shown on top of the brain. */
function redText() {
  if (!topic || !litCodes().size) return '';
  const t = topicOf(via || topic);
  if (t.brain) return t.brain;
  if (t.id === 'stress') return tr('redStress');
  if (t.id === 'nature') return tr('redNature');
  if (t.id === 'across') return tr('redAcross');
  const name = t.of || (/^[A-Z]{2}/.test(t.title) ? t.title : t.title.toLocaleLowerCase(lang));   // t.of: the name with its article, if the language needs one
  return tr(via ? 'redVia' : 'redLinked', { name });
}

function showTopic(t, box) {
  const direct = topicCodes(t.id).size > 0, codes = litCodes();
  const allBtn = el('button', { type: 'button', className: 'ba-back', textContent: '← ' + tr('allTopics') });
  allBtn.onclick = () => { setTopic(null); $('ba-tours').firstChild.focus({ preventScroll: true }); };
  box.append(allBtn, el('h1', { textContent: t.title }), el('p', { textContent: t.text }));
  (t.findings || []).forEach((f, i) => {
    const note = el('div', { className: 'ba-note' }, el('p', { textContent: f.text }), refLinks(f.refs));
    if (!i && t.stat) { note.classList.add('ba-lead'); note.prepend(el('strong', { className: 'ba-stat', textContent: t.stat })); }
    box.append(note);
  });
  if (tourOf(t.id)) {
    const go = el('button', { type: 'button', className: 'ba-go', textContent: tr('tourGo') });
    go.onclick = () => startTour(tourOf(t.id)[0]);
    box.append(go);
  }
  if (t.group === 'climate') {
    box.append(el('h3', { textContent: tr('onBrain') }));
    if (via) {
      box.append(el('p', { textContent: (direct ? '' : tr('notStudied') + ' ') + redText() }));
    } else {
      if (twoColours()) box.append(legend(), el('p', { textContent: tr('labNote') }));
      else box.append(el('p', { textContent: direct ? redText() : tr('noRegions') }));
    }
    if (t.via.length > (direct ? 0 : 1)) {
      const row = el('div', { className: 'ba-topics', role: 'group' });
      row.setAttribute('aria-label', tr('regionsToShow'));
      if (direct) {
        const b = el('button', { type: 'button', textContent: tr('direct') });
        pressed(b, !via);
        b.onclick = () => { setTopic(null); setTopic(t.id); };
        row.append(b);
      }
      for (const v of t.via) {
        const b = chip(v, () => setTopic(t.id, v));
        b.removeAttribute('data-topic');
        pressed(b, via === v);
        if (via === v) b.style.setProperty('--c', hex(colourOf(t.id)));   // same colour as on the brain
        row.append(b);
      }
      box.append(row);
    }
  } else {
    const linked = data.topics.filter(c => (c.via || []).includes(t.id));
    if (linked.length) {
      box.append(el('h3', { textContent: tr('linkedClimate') }),
        el('div', { className: 'ba-topics' }, ...linked.map(c => chip(c.id, () => setTopic(c.id, t.id)))));
    }
  }
  if (codes.size) {
    const rs = data.regions.filter(r => codes.has(r.ac));
    const group = (title, list, colour) => el('details', { className: 'ba-group', open: list.length <= 8 },
      el('summary', { textContent: title }), el('ul', { className: 'ba-regions' }, ...list.map(r => regionButton(r, colour))));
    if (twoColours()) for (const k of ['control', 'lab']) {
      const list = rs.filter(r => kindOf(r.ac) === k);
      box.append(group(`${tr(k)} (${list.length})`, list, hex(KIND[k])));
    } else box.append(group(tr('inRed', { n: rs.length }), rs, hex(colourOf(t.id))));
  }
}

function legend() {
  return el('ul', { className: 'ba-legend' }, ...['control', 'lab'].map(k => {
    const dot = el('span', { className: 'ba-dot' });
    dot.style.background = hex(KIND[k]);
    return el('li', {}, dot, tr(k));
  }));
}

/* ---------- guided tour ---------- */
function startTour(id) {
  if (selected) select(null);
  const topics = TOUR_LIST.find(t => t[0] === id)[2], open = topics.includes(topic) ? topic : topics[0];
  setTopic(null); setTopic(open);
  TOUR = TOURS[id];
  stopSpin();
  tour = 0;
  $('ba-stage').classList.add('ba-touring');
  if (!EMBED && matchMedia('(max-width:56rem)').matches) $('ba-stage').scrollIntoView({ block: 'start' });
  showStep();
  $('ba-tour').querySelector('.ba-next').focus({ preventScroll: true });
}

function endTour() {
  tour = null;
  $('ba-stage').classList.remove('ba-touring');
  $('ba-tour').hidden = true;
  frameTour(false);
  setHalf(false);
  fly(-1, .35, -.95);
  paint();
}

function showStep() {
  const s = TOUR[tour], card = $('ba-tour'), last = tour === TOUR.length - 1;
  const had = document.activeElement && document.activeElement.className;
  const btn = (cls, text, fn) => { const b = el('button', { type: 'button', className: cls, textContent: text }); b.onclick = fn; return b; };
  const x = btn('ba-x', '×', endTour);
  x.setAttribute('aria-label', tr('close'));
  const dots = el('span', { className: 'ba-steps' }, ...TOUR.map((_, i) => el('i', { className: i <= tour ? 'on' : '' })));
  dots.setAttribute('aria-hidden', 'true');
  const nav = el('div', { className: 'ba-nav' }, dots);
  if (tour) nav.append(btn('ba-prev', tr('prev'), () => { tour--; showStep(); }));
  nav.append(btn('ba-next', last ? tr('finish') : tr('next'), () => { if (last) endTour(); else { tour++; showStep(); } }));
  const text = el('div', { className: 'ba-say' }, el('h2', { textContent: tr(s.t) }), el('p', { textContent: tr(s.x) }));
  if (s.refs.length) text.append(refLinks(s.refs));
  const body = el('div', { className: 'ba-body' });
  if (s.big) body.append(el('strong', { className: 'ba-stat', textContent: s.big }));
  body.append(text);
  card.replaceChildren(el('span', { className: 'ba-count', textContent: tr('step', { i: tour + 1, n: TOUR.length }) }), x, body, nav);
  card.hidden = false;
  if (had === 'ba-prev' || had === 'ba-next') (card.querySelector('.' + had) || card.querySelector('.ba-next')).focus({ preventScroll: true });
  setHalf(!!s.half);
  frameTour(true);
  fly(...s.view);
  paint();
}

function renderTours() {
  $('ba-tours').replaceChildren(...TOUR_LIST.map(([id, name, topics]) => {
    const b = el('button', { type: 'button', className: 'ba-cta', textContent: tr(name) });
    b.style.setProperty('--c', hex(colourOf(topics[0])));
    b.onclick = () => startTour(id);
    return b;
  }));
}

function refLinks(keys) {
  const p = el('p', { className: 'ba-refs' });
  keys.forEach((k, i) => {
    if (i) p.append(el('br'));
    p.append(el('a', { href: 'https://doi.org/' + data.refs[k].doi, textContent: data.refs[k].label }));
  });
  return p;
}

function select(code, scroll) {
  stopSpin();
  if (tour !== null) endTour();
  selected = code;
  const box = $('ba-region'), r = byCode.get(code);
  $('ba-home').hidden = !!r;
  box.hidden = !r;
  box.replaceChildren();
  history.replaceState(null, '', location.pathname + location.search + (r ? '#' + encodeURIComponent(code) : ''));
  if (r) {
    const back = el('button', { type: 'button', className: 'ba-back', textContent: '← ' + (topic ? tr('backTo', { name: topicOf(topic).title }) : tr('back')) });
    back.onclick = () => select(null);
    box.append(back, el('h1', { textContent: r.title }),
      el('p', { className: 'ba-official', textContent: tr('atlas', { name: r.name, code: r.ac }) }),
      el('p', { textContent: r.text }), el('h2', { textContent: tr('research') }));
    const notes = data.notes.filter(n => n.regions.includes(code))
      .sort((a, b) => [topic, via].includes(b.topic) - [topic, via].includes(a.topic));
    for (const n of notes) {
      box.append(el('div', { className: 'ba-note' },
        el('h3', { textContent: topicOf(n.topic).title }),
        el('p', { textContent: n.text }), refLinks(n.refs)));
    }
    box.append(el('p', { className: 'ba-small', textContent: notes.length
      ? tr('averages') : tr('noNotes') }));
    $('ba-panel').scrollTop = 0;
    if (scroll) {
      focusView(r);
      if (!EMBED && matchMedia('(max-width:56rem)').matches) $('ba-stage').scrollIntoView({ block: 'start' });
    }
  }
  paint();
}

/* ---------- 3D colours and visibility ---------- */
function paint() {
  if (!data) return;
  const step = tour === null ? null : TOUR[tour];
  $('ba-key').replaceChildren(...(step ? (step.all ? [legend()] : []) : selected ? [] : twoColours() ? [legend()] : [redText()]));
  const marked = step ? (step.codes.length ? new Set(step.codes) : null) : selected ? new Set([selected]) : topic && litCodes().size ? litCodes() : null;
  const inside = marked && [...marked].some(c => layerOf(byCode.get(c)) !== 'cortex');
  for (const m of meshes) {
    const r = m.userData.r, on = marked && marked.has(r.ac), mat = m.material, layer = layerOf(r);
    m.visible = (on || (step ? layer === 'cortex' || layer === 'deep' : layers[layer])) && !(leftOnly && m.userData.right);
    const ghost = inside && !on && (layer === 'cortex' || r.ac === 'FWM' || r.ac === 'HWM');
    const colour = new T.Color(on ? ((step || (twoColours() && !selected)) && topic === 'heat' && KIND[kindOf(r.ac)]) || (topic ? colourOf(topic) : ACCENT) : marked ? GREY : r.color);
    if (marked && !on && !ghost) colour.lerp(new T.Color(r.color), .25);
    const op = ghost ? .07 : inside && !on ? .16 : 1;
    const see = !!inside;                              // marked regions are drawn last, on top of the ghosts
    const u = m.userData;
    u.from = { c: mat.color.clone(), o: mat.opacity }; u.to = { c: colour, o: op, see };
    const t = see || mat.opacity < 1;
    if (mat.transparent !== t) { mat.transparent = t; mat.needsUpdate = true; }
    mat.depthWrite = op === 1;
    m.renderOrder = see && on ? 2 : 0;
    u.ghost = op < 1;
  }
  setLabels(step ? step.tag || step.codes : selected ? [selected] : marked && marked.size <= 8 ? [...marked] : []);
  startAnim();
  draw();
}

/* ---------- names on the brain ---------- */
let labels = [];
function setLabels(codes) {
  const box = $('ba-labels');
  box.hidden = false;                                  // hidden names have no width to measure
  box.replaceChildren();
  labels = codes.map(item => {
    const [c, name] = [].concat(item), r = byCode.get(c), b = el('button', { type: 'button', textContent: name ? tr(name) : r.title, tabIndex: -1 });
    b.onclick = () => { if (tour === null) select(c); };
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    box.append(b);
    return { r, b, line, w: b.offsetWidth, h: b.offsetHeight };
  });
  $('ba-lines').replaceChildren(...labels.map(l => l.line));
}
/* Put each name in the left or right margin, in order of height, with a line to its region. */
function placeLabels(cam, T3) {
  if (!labels.length) return;
  const w = $('ba-stage').clientWidth, h = $('ba-stage').clientHeight, small = w < 600;
  const hide = small && labels.length > 3;
  $('ba-labels').hidden = hide; $('ba-lines').style.display = hide ? 'none' : '';
  if (hide) return;
  const card = tour === null ? 70 : $('ba-tour').offsetHeight + 26;
  for (const l of labels) {
    const [x, y, z] = l.r.mark, L = new T3.Vector3(x, y, z), R = new T3.Vector3(-x, y, z);
    const p = (leftOnly || L.distanceTo(cam.position) <= R.distanceTo(cam.position) ? L : R).project(cam);
    l.x = (p.x + 1) / 2 * w; l.y = (1 - p.y) / 2 * h;
  }
  for (const right of [false, true]) {
    const side = labels.filter(l => (l.x > w / 2) === right).sort((a, b) => a.y - b.y);
    let y = 44;
    for (const l of side) { l.ly = Math.max(y, l.y - l.h / 2); y = l.ly + l.h + 8; }
    let max = h - card;
    for (const l of side.slice().reverse()) { l.ly = Math.min(l.ly, max - l.h); max = l.ly - 8; }
    for (const l of side) {
      const pad = small ? 8 : 16, lx = right ? w - pad - l.w : pad, ex = right ? lx : lx + l.w, ey = l.ly + l.h / 2;
      l.b.style.transform = `translate(${lx}px,${l.ly}px)`;
      l.line.setAttribute('d', `M${ex} ${ey}L${ex + (right ? -14 : 14)} ${ey}L${l.x} ${l.y}m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0`);
    }
  }
}

/* ---------- 3D scene ---------- */
async function build3D() {
  const stage = $('ba-stage'), canvas = $('ba-canvas');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const res = await fetch(new URL('brain.bin', base));
  if (!res.ok) throw new Error('brain.bin ' + res.status);
  const buf = await res.arrayBuffer();

  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 10, 2000), brain = new T.Group();
  scene.add(brain, new T.HemisphereLight(0xffffff, 0x8f979c, 1.9));
  const sun = new T.DirectionalLight(0xffffff, 1.7);
  sun.position.set(-.5, .9, .7);
  cam.add(sun);
  scene.add(cam);

  for (const r of data.regions) {
    const q = new Int16Array(buf, r.o, r.nv * 3), pos = new Float32Array(q.length), c = [0, 0, 0];
    for (let i = 0; i < q.length; i += 3) {          // atlas axes to screen axes
      pos[i] = q[i] / 200; pos[i + 1] = q[i + 2] / 200; pos[i + 2] = -q[i + 1] / 200;
      c[0] += pos[i]; c[1] += pos[i + 1]; c[2] += pos[i + 2];
    }
    r.centre = c.map(v => v / r.nv);
    let near = 1e9;                                    // a point that is really on the region, for its name line
    for (let i = 0; i < pos.length; i += 3) {
      const e = Math.hypot(pos[i] - r.centre[0], pos[i + 1] - r.centre[1], pos[i + 2] - r.centre[2]);
      if (e < near) { near = e; r.mark = [pos[i], pos[i + 1], pos[i + 2]]; }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setIndex(new T.BufferAttribute(new Uint16Array(buf, r.o + r.nv * 6, r.nf * 3), 1));
    geo.computeVertexNormals();
    for (const right of [false, true]) {              // the atlas covers the left half; mirror it
      const m = new T.Mesh(geo, new T.MeshStandardMaterial({ color: r.color, roughness: .85, side: T.DoubleSide }));
      if (right) m.scale.x = -1;
      m.userData = { r, right };
      brain.add(m);
      meshes.push(m);
    }
  }

  const target = new T.Vector3(0, 2, 18);
  const controls = new T.OrbitControls(cam, canvas);
  controls.enablePan = false;
  if (EMBED) {                                         // let the homepage scroll normally
    controls.enableZoom = false;
    canvas.style.touchAction = 'pan-y';
  }
  controls.target.copy(target);
  /* motion: colours fade, the camera glides, and the brain turns slowly until someone touches it */
  let fade = null, glide = null, spin = CALM ? null : { left: Math.PI * 2, last: 0 };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2;
  const polar = v => [v.length(), Math.atan2(v.x, v.z), Math.acos(Math.max(-1, Math.min(1, v.y / v.length())))];
  const place = ([r, a, p]) => {
    cam.position.set(r * Math.sin(p) * Math.sin(a), r * Math.cos(p), r * Math.sin(p) * Math.cos(a)).add(target);
    controls.update();
  };
  startAnim = () => { fade = { t0: 0 }; draw(); };
  stopSpin = () => { spin = null; };
  function tick(now) {
    if (fade) {
      fade.t0 ||= now;
      const k = CALM ? 1 : Math.min(1, (now - fade.t0) / 450);
      for (const m of meshes) {
        const { from, to } = m.userData, mat = m.material;
        if (!to) continue;
        mat.color.copy(from.c).lerp(to.c, k);
        mat.opacity = from.o + (to.o - from.o) * k;
        if (k === 1 && mat.transparent !== to.see) { mat.transparent = to.see; mat.needsUpdate = true; }
      }
      if (k === 1) fade = null;
    }
    if (glide) {
      glide.t0 ||= now;
      const k = Math.min(1, (now - glide.t0) / 1100), e = ease(k), g = glide;
      if (k === 1) glide = null;
      place(g.a.map((v, i) => v + (g.b[i] - v) * e));
    } else if (spin) {
      const step = Math.min(50, now - (spin.last || now)) / 1000 * .22;
      spin.last = now; spin.left -= step;
      const q = polar(cam.position.clone().sub(target)); q[1] += step; place(q);
      if (spin.left <= 0) spin = null;
    }
    return !!(fade || glide || spin);
  }
  let queued = false;
  draw = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(now => {
      queued = false;
      const more = tick(now);
      renderer.render(scene, cam);
      placeLabels(cam, T);
      if (more) draw();
    });
  };
  controls.addEventListener('change', draw);

  const distance = () => 330 * Math.max(1, 1.15 / Math.max(cam.aspect, .6)) * (EMBED ? 1.12 : 1);
  let shown = false;
  const look = (x, y, z, zoom = 1) => {
    controls.minDistance = 110; controls.maxDistance = 800;
    const b = polar(new T.Vector3(x, y, z).normalize().multiplyScalar(distance() / zoom));
    if (CALM || !shown) { shown = true; glide = null; place(b); draw(); return; }
    const a = polar(cam.position.clone().sub(target));
    a[1] = b[1] + Math.atan2(Math.sin(a[1] - b[1]), Math.cos(a[1] - b[1]));   // the short way round
    glide = { a, b, t0: 0 };
    draw();
  };
  fly = look;
  let raised = false;
  const raise = () => {                                // lift the brain above the tour card
    const w = stage.clientWidth, h = stage.clientHeight;
    if (raised) cam.setViewOffset(w, h, 0, ($('ba-tour').offsetHeight || 180) * .5, w, h); else cam.clearViewOffset();
    draw();
  };
  frameTour = on => { raised = on; raise(); };
  setHalf = on => { leftOnly = on; $('ba-half').setAttribute('aria-pressed', on); };
  const home = () => look(-1, .35, -.55);
  focusView = r => {                                   // turn the chosen region towards the viewer
    const [x, y, z] = r.centre, d = new T.Vector3(x, y - 2, z - 18);
    if (layerOf(r) !== 'cortex' || d.length() < 25) return look(-1, .25, -.45, layerOf(r) === 'cortex' ? 1 : 1.4);
    look(Math.min(d.x, -6), d.y, d.z);
    if (Math.abs(x) < 14) leftOnlyView(true);          // inner surface: open the brain
  };
  const leftOnlyView = on => {
    leftOnly = on;
    $('ba-half').setAttribute('aria-pressed', on);
    if (on) look(1, .2, -.25);
    paint();
  };
  $('ba-half').onclick = () => { stopSpin(); leftOnlyView(!leftOnly); if (!leftOnly) home(); };
  $('ba-reset').onclick = () => { stopSpin(); leftOnlyView(false); home(); };

  new ResizeObserver(() => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    raise();
  }).observe(stage);
  cam.aspect = stage.clientWidth / stage.clientHeight;
  home();

  const ray = new T.Raycaster(), tip = $('ba-tip');
  const pick = e => {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
    const hits = ray.intersectObjects(meshes.filter(m => m.visible), false);
    return (hits.find(h => !h.object.userData.ghost) || hits[0])?.object.userData.r;
  };
  let down = null, hover = 0;
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; tip.hidden = true; spin = glide = null; });
  canvas.addEventListener('pointerup', e => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) {
      const r = pick(e);
      if (tour !== null) return void (down = null);
      if (r) select(r.ac); else if (selected) select(null);
    }
    down = null;
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || down || performance.now() - hover < 50) return;
    hover = performance.now();
    const r = pick(e), b = stage.getBoundingClientRect();
    tip.hidden = !r;
    canvas.style.cursor = r ? 'pointer' : '';
    if (r) {
      tip.textContent = r.title;
      const x = Math.min(e.clientX - b.left + 14, b.width - tip.offsetWidth - 8);
      tip.style.transform = `translate(${x}px,${Math.max(e.clientY - b.top - 34, 4)}px)`;
    }
  });
  if (!EMBED) canvas.addEventListener('wheel', () => { spin = glide = null; }, { passive: true });
  canvas.addEventListener('pointerleave', () => { tip.hidden = true; });
}

/* ---------- start ---------- */
async function start() {
  if (EMBED) document.head.append(el('base', { target: '_blank' }));
  const res = await fetch(new URL('data.json?v=9', base));
  if (!res.ok) throw new Error('data.json ' + res.status);
  data = await res.json();
  data.regions.forEach(r => byCode.set(r.ac, r));
  keepEnglish();
  try { await setLang(pickLang()); } catch (err) { console.error(err); await setLang('en'); }
  renderChips();
  renderTours();
  $('ba-lang').onchange = async e => {
    const code = e.target.value;
    try { await setLang(code); } catch (err) { console.error(err); return; }
    try { localStorage.setItem('ba-lang', code); } catch (e) {}
    const u = new URL(location.href);
    if (u.searchParams.has('lang')) { u.searchParams.set('lang', code); history.replaceState(null, '', u); }
    if (!$('ba-status').hidden && failed) $('ba-status').textContent = tr('no3d');
    renderChips(); renderList(); renderTopic();
    if (selected) select(selected);
    renderTours();
    if (tour !== null) showStep();
  };
  $('ba-search').oninput = renderList;
  $('ba-tour').addEventListener('keydown', e => {
    if (e.key === 'Escape') endTour();
    if (e.key === 'ArrowRight' && tour < TOUR.length - 1) { tour++; showStep(); }
    if (e.key === 'ArrowLeft' && tour > 0) { tour--; showStep(); }
  });
  renderList();
  for (const b of document.querySelectorAll('[data-layer]')) {
    b.onclick = () => {
      const k = b.dataset.layer;
      layers[k] = !layers[k];
      b.setAttribute('aria-pressed', layers[k]);
      paint();
    };
  }
  try {
    await build3D();
    $('ba-status').hidden = true;
  } catch (err) {
    console.error(err);
    failed = true;
    $('ba-status').textContent = tr('no3d');
  }
  const code = decodeURIComponent(location.hash.slice(1));
  if (byCode.has(code)) select(code, true); else if (START_TOPIC) setTopic(START_TOPIC); else paint();
}
start().catch(err => {
  console.error(err);
  $('ba-status').textContent = tr('noApp');
});

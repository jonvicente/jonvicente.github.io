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
let leftOnly = false, selected = null, topic = null, via = null, data, draw = () => {}, focusView = () => {};
const byCode = new Map(), meshes = [];

const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

/* ---------- text panel ---------- */
function regionButton(r) {
  const dot = el('span', { className: 'ba-dot' });
  dot.style.background = r.color;
  const b = el('button', { type: 'button' }, dot, r.title);
  b.onclick = () => select(r.ac, true);
  return el('li', {}, b);
}

function renderList() {
  const q = $('ba-search').value.trim().toLowerCase(), box = $('ba-list');
  box.replaceChildren();
  if (q) {
    const hits = data.regions.filter(r => (r.title + ' ' + r.name + ' ' + r.ac + ' ' + r.text).toLowerCase().includes(q));
    const inName = r => (r.title + ' ' + r.name).toLowerCase().includes(q) ? 0 : 1;
    hits.sort((a, b) => inName(a) - inName(b));
    box.append(hits.length ? el('ul', { className: 'ba-regions' }, ...hits.map(regionButton))
      : el('p', { textContent: 'No region matches that. Try a shorter word.' }));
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
  pressed(b, false);
  b.onclick = onclick;
  return b;
}

/* Regions to colour: those studied for the topic itself, or for a linked mental health condition. */
const litCodes = () => topicCodes(via || topic);

function setTopic(id, link) {
  topic = topic === id && !link ? null : id;
  const t = topic && topicOf(topic);
  via = link || (t && !topicCodes(topic).size && t.via && t.via[0]) || null;
  for (const b of document.querySelectorAll('.ba-topics [data-topic]')) pressed(b, b.dataset.topic === topic);
  const box = $('ba-topic-info');
  box.replaceChildren();
  if (t) showTopic(t, box);
  paint();
}

/* One sentence saying what the red regions mean. Also shown on top of the brain. */
function redText() {
  if (!topic || !litCodes().size) return '';
  const t = topicOf(via || topic);
  if (t.brain) return t.brain;
  if (t.id === 'stress') return 'In red: regions that are sensitive to stress, whatever the cause.';
  if (t.id === 'nature') return 'In red: regions studied in relation to cities and nature.';
  if (t.id === 'across') return 'In red: regions linked to several mental health conditions.';
  const name = /^[A-Z]{2}/.test(t.title) ? t.title : t.title.toLowerCase();
  return `In red: regions linked to ${name}${via ? ' in other studies, whatever the cause' : ''}.`;
}

function showTopic(t, box) {
  const direct = topicCodes(t.id).size > 0, codes = litCodes();
  box.append(el('h2', { textContent: t.title }), el('p', { textContent: t.text }));
  for (const f of t.findings || []) {
    box.append(el('div', { className: 'ba-note' }, el('p', { textContent: f.text }), refLinks(f.refs)));
  }
  if (t.group === 'climate') {
    box.append(el('h3', { textContent: 'On the brain' }));
    if (via) {
      box.append(el('p', { textContent: (direct ? '' : 'These studies did not look at the brain itself. ') + redText() }));
    } else {
      box.append(el('p', { textContent: direct ? t.brain : 'These studies did not look at the brain, so no regions are marked.' }));
    }
    if (t.via.length > (direct ? 0 : 1)) {
      const row = el('div', { className: 'ba-topics', role: 'group' });
      row.setAttribute('aria-label', 'Regions to show');
      if (direct) {
        const b = el('button', { type: 'button', textContent: 'Studied directly' });
        pressed(b, !via);
        b.onclick = () => { setTopic(null); setTopic(t.id); };
        row.append(b);
      }
      for (const v of t.via) {
        const b = chip(v, () => setTopic(t.id, v));
        b.removeAttribute('data-topic');
        pressed(b, via === v);
        row.append(b);
      }
      box.append(row);
    }
  } else {
    const linked = data.topics.filter(c => (c.via || []).includes(t.id));
    if (linked.length) {
      box.append(el('h3', { textContent: 'Weather and climate linked to it' }),
        el('div', { className: 'ba-topics' }, ...linked.map(c => chip(c.id, () => setTopic(c.id, t.id)))));
    }
  }
  const all = el('button', { type: 'button', className: 'ba-back', textContent: 'Show the whole brain' });
  all.onclick = () => { setTopic(null); document.querySelector('.ba-topics button').focus(); };
  if (codes.size) {
    const rs = data.regions.filter(r => codes.has(r.ac));
    box.append(el('details', { className: 'ba-group', open: rs.length <= 8 },
      el('summary', { textContent: `Regions in red (${rs.length})` }),
      el('ul', { className: 'ba-regions' }, ...rs.map(regionButton))), all);
  }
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
  selected = code;
  const box = $('ba-region'), r = byCode.get(code);
  $('ba-home').hidden = !!r;
  box.hidden = !r;
  box.replaceChildren();
  history.replaceState(null, '', r ? '#' + encodeURIComponent(code) : location.pathname);
  if (r) {
    const back = el('button', { type: 'button', className: 'ba-back', textContent: 'Back to all regions' });
    back.onclick = () => select(null);
    box.append(back, el('h1', { textContent: r.title }),
      el('p', { className: 'ba-official', textContent: `Atlas name: ${r.name} (${r.ac})` }),
      el('p', { textContent: r.text }), el('h2', { textContent: 'What research has found' }));
    const notes = data.notes.filter(n => n.regions.includes(code))
      .sort((a, b) => [topic, via].includes(b.topic) - [topic, via].includes(a.topic));
    for (const n of notes) {
      box.append(el('div', { className: 'ba-note' },
        el('h3', { textContent: topicOf(n.topic).title }),
        el('p', { textContent: n.text }), refLinks(n.refs)));
    }
    box.append(el('p', { className: 'ba-small', textContent: notes.length
      ? 'These are averages across groups. They cannot tell you about any one person.'
      : 'This app has no research notes for this region yet.' }));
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
  $('ba-key').textContent = selected ? '' : redText();
  const marked = selected ? new Set([selected]) : topic && litCodes().size ? litCodes() : null;
  const inside = marked && [...marked].some(c => layerOf(byCode.get(c)) !== 'cortex');
  for (const m of meshes) {
    const r = m.userData.r, on = marked && marked.has(r.ac), mat = m.material, layer = layerOf(r);
    m.visible = (on || layers[layer]) && !(leftOnly && m.userData.right);
    const ghost = inside && !on && (layer === 'cortex' || r.ac === 'FWM' || r.ac === 'HWM');
    mat.color.set(on ? ACCENT : marked ? GREY : r.color);
    if (marked && !on && !ghost) mat.color.lerp(new T.Color(r.color), .25);
    const op = ghost ? .07 : inside && !on ? .16 : 1;
    const see = !!inside;                              // marked regions are drawn last, on top of the ghosts
    if (mat.transparent !== see) { mat.transparent = see; mat.needsUpdate = true; }
    mat.opacity = op;
    mat.depthWrite = op === 1;
    m.renderOrder = see && on ? 2 : 0;
    m.userData.ghost = op < 1;
  }
  draw();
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
  let queued = false;
  draw = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; renderer.render(scene, cam); });
  };
  controls.addEventListener('change', draw);

  const distance = () => 330 * Math.max(1, 1.15 / Math.max(cam.aspect, .6)) * (EMBED ? 1.12 : 1);
  const look = (x, y, z, zoom = 1) => {
    cam.position.copy(new T.Vector3(x, y, z).normalize().multiplyScalar(distance() / zoom).add(target));
    controls.minDistance = 110; controls.maxDistance = 800;
    controls.update(); draw();
  };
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
  $('ba-half').onclick = () => { leftOnlyView(!leftOnly); if (!leftOnly) home(); };
  $('ba-reset').onclick = () => { leftOnlyView(false); home(); };

  new ResizeObserver(() => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    draw();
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
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; tip.hidden = true; });
  canvas.addEventListener('pointerup', e => {
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) {
      const r = pick(e);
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
  canvas.addEventListener('pointerleave', () => { tip.hidden = true; });
}

/* ---------- start ---------- */
async function start() {
  if (EMBED) document.head.append(el('base', { target: '_blank' }));
  const res = await fetch(new URL('data.json?v=5', base));
  if (!res.ok) throw new Error('data.json ' + res.status);
  data = await res.json();
  data.regions.forEach(r => byCode.set(r.ac, r));
  for (const t of data.topics) {
    $(t.group === 'climate' ? 'ba-climate' : 'ba-mind').append(chip(t.id, () => setTopic(t.id)));
  }
  $('ba-search').oninput = renderList;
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
    $('ba-status').textContent = 'The 3D brain could not load in this browser. You can still use the list of regions.';
  }
  const code = decodeURIComponent(location.hash.slice(1));
  if (byCode.has(code)) select(code, true); else setTopic(START_TOPIC);
}
start().catch(err => {
  console.error(err);
  $('ba-status').textContent = 'The app could not load. Please reload the page.';
});

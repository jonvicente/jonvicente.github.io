/* Brain App. Content (names, texts, sources) lives in data.json; shapes in brain.bin. */
import * as T from './three.bundle.js';

const $ = id => document.getElementById(id);
const base = new URL('.', import.meta.url);
const START_TOPIC = 'heat';                          // topic shown when the app opens
const ACCENT = 0xd9481f, GREY = 0xc9cccd;
const CORTEX = new Set(['frontal', 'parietal', 'temporal', 'occipital', 'limbic']);
const layerOf = r => CORTEX.has(r.g) || r.g === 'cerebellum' ? 'cortex'
  : r.g === 'tracts' || r.g === 'ventricles' ? r.g : 'deep';

const layers = { cortex: true, deep: true, tracts: false, ventricles: false };
let leftOnly = false, selected = null, topic = null, data, draw = () => {}, focusView = () => {};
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

function setTopic(id) {
  topic = topic === id ? null : id;
  for (const b of $('ba-topics').children) b.setAttribute('aria-pressed', b.dataset.topic === topic);
  const box = $('ba-topic-info');
  box.replaceChildren();
  if (topic) {
    const codes = topicCodes(topic);
    const all = el('button', { type: 'button', className: 'ba-back', textContent: 'Show the whole brain' });
    all.onclick = () => { setTopic(topic); $('ba-topics').querySelector('button').focus(); };
    box.append(el('p', { textContent: data.topics.find(t => t.id === topic).text }), all,
      el('ul', { className: 'ba-regions' }, ...data.regions.filter(r => codes.has(r.ac)).map(regionButton)));
  }
  paint();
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
      .sort((a, b) => (b.topic === topic) - (a.topic === topic));
    for (const n of notes) {
      box.append(el('div', { className: 'ba-note' },
        el('h3', { textContent: data.topics.find(t => t.id === n.topic).title }),
        el('p', { textContent: n.text }), refLinks(n.refs)));
    }
    box.append(el('p', { className: 'ba-small', textContent: notes.length
      ? 'These are averages across groups. They cannot tell you about any one person.'
      : 'This app has no research notes for this region yet.' }));
    $('ba-panel').scrollTop = 0;
    if (scroll) {
      focusView(r);
      if (matchMedia('(max-width:56rem)').matches) $('ba-stage').scrollIntoView({ block: 'start' });
    }
  }
  paint();
}

/* ---------- 3D colours and visibility ---------- */
function paint() {
  if (!data) return;
  const marked = selected ? new Set([selected]) : topic ? topicCodes(topic) : null;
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
  controls.target.copy(target);
  let queued = false;
  draw = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; renderer.render(scene, cam); });
  };
  controls.addEventListener('change', draw);

  const distance = () => cam.aspect < 1 ? 330 / Math.max(cam.aspect, .6) : 330;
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
  const res = await fetch(new URL('data.json', base));
  if (!res.ok) throw new Error('data.json ' + res.status);
  data = await res.json();
  data.regions.forEach(r => byCode.set(r.ac, r));
  for (const t of data.topics) {
    const b = el('button', { type: 'button', textContent: t.title });
    b.dataset.topic = t.id;
    b.setAttribute('aria-pressed', 'false');
    b.onclick = () => setTopic(t.id);
    $('ba-topics').append(b);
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

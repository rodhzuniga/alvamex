const $ = s => document.querySelector(s);
const root = document.documentElement;

// Tonos de referencia (nombres de la región; el color real se revisa en tienda)
const colores = [
  ['Azul Alvamex', '#0b5cab'], ['Bugambilia', '#a3198f'], ['Cempasúchil', '#f6b800'],
  ['Chile guajillo', '#c8372d'], ['Barro', '#c97b4a'], ['Cafetal', '#6b4a33'],
  ['Hoja de plátano', '#3f8f55'], ['Niebla', '#9fb4c7'], ['Rosa mexicano', '#e6007e'], ['Cal', '#ece8df'],
];

// Texto legible sobre cualquier color (luminancia relativa)
const onColor = hex => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  // .2 es el punto donde blanco y tinta oscura tienen el mismo contraste: arriba de eso, la tinta lee mejor
  return .2126 * r + .7152 * g + .0722 * b > .2 ? '#0d1b2e' : '#ffffff';
};

const sweep = $('.sweep'), roller = $('.roller'), fan = $('#fan');
let actual = null, nombre = '';
function paint(hex, name) {
  const previo = actual ?? getComputedStyle(root).getPropertyValue('--paper').trim();
  actual = hex; nombre = name;
  root.style.setProperty('--wall-prev', previo.startsWith('#') ? previo : '#f3f5f7');
  root.style.setProperty('--wall', hex);
  [sweep, roller].forEach(el => { el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); });
  // el texto cambia cuando el rodillo ya pasó por la mitad
  setTimeout(() => {
    root.style.setProperty('--on-wall', onColor(hex));
    root.style.setProperty('--btn-fg', hex); // el botón invierte los colores de la pared
  }, 450);
  fan.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.hex === hex));
  $('#chosen').textContent = name; $('#hex').textContent = hex; $('#custom').value = hex;
  simColor(hex);
}
fan.innerHTML = colores.map(([n, h], i) =>
  `<button class="chip" type="button" aria-pressed="false" data-hex="${h}" data-name="${n}" style="--c:${h};--k:${onColor(h)};--n:${i}">${n}</button>`).join('');
fan.onclick = e => { const b = e.target.closest('.chip'); if (b) paint(b.dataset.hex, b.dataset.name); };
$('#custom').oninput = e => paint(e.target.value, 'Tono propio');

// Productos
const productos = [
  ['Vinílicas', 'Alvacril Gold y Viniplax para interiores y exteriores.', '#a3198f'],
  ['Impermeabilizantes', 'Adiós filtraciones: protege tu azotea por años.', '#0b5cab'],
  ['Esmaltes y primarios', 'Alva Fast, esmalte industrial de secado rápido.', '#f6b800'],
  ['Acabados para madera', 'Barniz y barniz de poliuretano.', '#8a5a2b'],
  ['Pintura de tráfico', 'Pro Traffic para señalización vial.', '#c8372d'],
  ['Aerosoles', 'Retoques y acabados rápidos.', '#2a9d8f'],
  ['Repintado automotriz', 'Línea refinish para tu vehículo.', '#6a4cff'],
  ['Complementos', 'Brochas, rodillos, selladores y más.', '#e8710a'],
];
$('#index').innerHTML = productos.map(([t, d, c]) =>
  `<li tabindex="0" style="--c:${c};--k:${onColor(c)}"><h3>${t}</h3><p>${d}</p></li>`).join('');

// Horario de Huatusco (hora de México): abierto o cerrado, y día resaltado
const horario = { 0: [9, 14], 6: [8, 15] }; // lunes a viernes: 8 a 18
const ahora = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Mexico_City' }));
const [a, c] = horario[ahora.getDay()] ?? [8, 18];
const h = ahora.getHours() + ahora.getMinutes() / 60;
const abierto = h >= a && h < c;
const est = $('.estado');
est.classList.add(abierto ? 'open' : 'closed');
$('#estado').textContent = abierto ? `Abierto ahora en Huatusco, cierra a las ${c}:00` : 'Cerrado ahora en Huatusco, mira el horario abajo';
document.querySelectorAll('.hours tr').forEach(tr => {
  if (tr.dataset.d.split(',').includes(String(ahora.getDay()))) tr.classList.add('hoy');
});

// Tema
try { const t = localStorage.getItem('tema'); if (t) root.dataset.theme = t; } catch {}
$('#theme').onclick = () => {
  const oscuro = matchMedia('(prefers-color-scheme:dark)').matches;
  const cur = root.dataset.theme || (oscuro ? 'dark' : 'light');
  root.dataset.theme = cur === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('tema', root.dataset.theme); } catch {}
};
$('#y').textContent = new Date().getFullYear();

// Simulador de espacios. La pintura se aplica con "multiply": la sombra y la textura de la foto se conservan.
const cv = $('#cv'), cx = cv.getContext('2d');
const base = document.createElement('canvas'), bx = base.getContext('2d');
const mask = document.createElement('canvas'), mx = mask.getContext('2d');
const tint = document.createElement('canvas'), tx = tint.getContext('2d');
const reg = document.createElement('canvas'), rx = reg.getContext('2d'); // zona recién seleccionada
const wet = document.createElement('canvas'), wx = wet.getContext('2d'); // brillo de pintura húmeda
const msg = $('#simMsg');
let curColor = colores[0][1], hasPhoto = false, last = null, anim = null, huboPintura = false;

function sizeTo(img) {
  anim = null;
  // en teléfonos se reduce la resolución para que el rodillo se mantenga fluido
  const k = Math.min(1, (innerWidth <= 820 ? 800 : 1200) / img.naturalWidth);
  for (const c of [base, mask, tint, cv, reg, wet]) { c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); }
  bx.drawImage(img, 0, 0, base.width, base.height);
  bd = bx.getImageData(0, 0, base.width, base.height).data; // píxeles para la selección por color
}
// multiply oscurece; mezclar 25% con blanco deja el tono más cercano a la muestra
const lighter = hex => {
  const n = parseInt(hex.slice(1), 16), m = v => Math.round(v + (255 - v) * .25);
  return `rgb(${m(n >> 16)},${m((n >> 8) & 255)},${m(n & 255)})`;
};
function render() {
  cx.globalCompositeOperation = 'source-over';
  cx.drawImage(base, 0, 0);
  if (!hasPhoto) return;
  tx.globalCompositeOperation = 'source-over';
  tx.clearRect(0, 0, tint.width, tint.height);
  tx.fillStyle = lighter(curColor); tx.fillRect(0, 0, tint.width, tint.height);
  tx.globalCompositeOperation = 'destination-in';
  tx.drawImage(mask, 0, 0);
  cx.globalCompositeOperation = 'multiply';
  cx.drawImage(tint, 0, 0);
  cx.globalCompositeOperation = 'source-over';
  dibujarCorte();
}
function simColor(hex) {
  curColor = hex;
  $('#swatches').querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', b.dataset.hex === hex));
  render();
}
function loadRoom(src, btn) {
  const img = new Image();
  img.onload = () => {
    sizeTo(img); mx.clearRect(0, 0, mask.width, mask.height);
    huboPintura = false; apagarCorte();
    hasPhoto = true; msg.textContent = ''; render();
    document.querySelectorAll('[data-room]').forEach(b => b.setAttribute('aria-pressed', b === btn));
  };
  img.onerror = () => { msg.textContent = 'No pude abrir esa imagen. Prueba con JPG o PNG.'; };
  img.src = src;
}
const brushW = () => +$('#brush').value * cv.width / cv.getBoundingClientRect().width;
const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
function dab(p) { huboPintura = true; mx.fillStyle = '#fff'; mx.beginPath(); mx.arc(p[0], p[1], brushW() / 2, 0, Math.PI * 2); mx.fill(); }
function stroke(a, b) {
  mx.strokeStyle = '#fff'; mx.lineCap = 'round'; mx.lineJoin = 'round'; mx.lineWidth = brushW();
  mx.beginPath(); mx.moveTo(a[0], a[1]); mx.lineTo(b[0], b[1]); mx.stroke();
}
// Modo "pared": un clic selecciona la zona de color parecido (relleno por regiones).
// Modo "pincel": se pinta arrastrando.
let modo = 'wall', start = null, bd = null;

function seleccionar(p) {
  const w = base.width, h = base.height;
  const x0 = Math.min(w - 1, Math.max(0, Math.round(p[0]))), y0 = Math.min(h - 1, Math.max(0, Math.round(p[1])));
  // color de referencia: promedio de 5x5 alrededor del clic
  let sr = 0, sg = 0, sb = 0, n = 0;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = Math.min(w - 1, Math.max(0, x0 + dx)), y = Math.min(h - 1, Math.max(0, y0 + dy)), i = (y * w + x) * 4;
    sr += bd[i]; sg += bd[i + 1]; sb += bd[i + 2]; n++;
  }
  sr /= n; sg /= n; sb /= n;
  const tol = +$('#tol').value, EDGE = 18; // EDGE: salto de luminosidad que se considera borde (muebles, molduras)
  const lum = i => bd[i] * .299 + bd[i + 1] * .587 + bd[i + 2] * .114;
  const md = rx.createImageData(w, h), m = md.data; // solo la zona nueva; el rodillo la suma a la máscara
  let minX = w, maxX = 0, minY = h, maxY = 0;
  const vista = new Uint8Array(w * h), pila = [y0 * w + x0];
  vista[y0 * w + x0] = 1;
  while (pila.length) {
    const idx = pila.pop(), i = idx * 4, x = idx % w, y = (idx - x) / w;
    m[i] = m[i + 1] = m[i + 2] = m[i + 3] = 255;
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
    for (let d = 0; d < 4; d++) {
      const nx = x + (d === 0) - (d === 1), ny = y + (d === 2) - (d === 3);
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const k = ny * w + nx;
      if (vista[k]) continue;
      vista[k] = 1;
      const j = k * 4;
      if (Math.hypot(bd[j] - sr, bd[j + 1] - sg, bd[j + 2] - sb) > tol) continue;
      if (Math.abs(lum(i) - lum(j)) > EDGE) continue;
      pila.push(k);
    }
  }
  rx.putImageData(md, 0, 0);
  barrer(minX, maxX + 1, minY, maxY + 1);
}

// Rodillo en vivo: la zona seleccionada se pinta de izquierda a derecha, con un brillo húmedo
// junto al rodillo que se apaga al secar. Con movimiento reducido pinta al instante.
const reducir = matchMedia('(prefers-reduced-motion:reduce)');
function barrer(x0, x1, y0, y1) {
  huboPintura = true;
  terminar(true);
  if (reducir.matches || x1 - x0 < 6) { mx.drawImage(reg, 0, 0); render(); return; }
  anim = { x0, x1, y0, y1, t0: performance.now(), dur: 500 + 800 * Math.min(1, (x1 - x0) / base.width), pintado: x0, fin: 0 };
  requestAnimationFrame(tick);
}
function terminar(confirmar) {
  if (!anim) return;
  if (confirmar) mx.drawImage(reg, 0, 0);
  anim = null; render();
}
function tick(ahora) {
  const a = anim;
  if (!a) return;
  const t = Math.min(1, (ahora - a.t0) / a.dur);
  const e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // easeInOutQuad: el rodillo arranca y frena
  const borde = a.x0 + (a.x1 - a.x0) * e;
  const sx = Math.floor(a.pintado), sw = Math.ceil(borde) - sx + 1, sh = a.y1 - a.y0;
  if (sw > 0) mx.drawImage(reg, sx, a.y0, sw, sh, sx, a.y0, sw, sh); // suma solo la franja nueva
  a.pintado = borde;
  if (t >= 1 && !a.fin) a.fin = ahora;
  const seca = a.fin ? Math.min(1, (ahora - a.fin) / 700) : 0;
  componer(a, borde, t < 1, seca);
  if (a.fin && seca >= 1) { anim = null; render(); return; }
  requestAnimationFrame(tick);
}
// Recompone solo el rectángulo de la zona, no la foto entera: mantiene los cuadros por segundo.
function componer(a, borde, rodando, seca) {
  const pad = 24, x = Math.max(0, a.x0 - pad), y = Math.max(0, a.y0 - pad);
  const w = Math.min(base.width, a.x1 + pad) - x, h = Math.min(base.height, a.y1 + pad) - y;
  cx.globalCompositeOperation = 'source-over';
  cx.drawImage(base, x, y, w, h, x, y, w, h);
  tx.globalCompositeOperation = 'source-over';
  tx.clearRect(x, y, w, h);
  tx.fillStyle = lighter(curColor); tx.fillRect(x, y, w, h);
  tx.globalCompositeOperation = 'destination-in';
  tx.drawImage(mask, x, y, w, h, x, y, w, h);
  cx.globalCompositeOperation = 'multiply';
  cx.drawImage(tint, x, y, w, h, x, y, w, h);
  // brillo húmedo: fuerte junto al rodillo, tenue detrás, y se apaga al secar
  const resto = .35 * (1 - seca);
  wx.globalCompositeOperation = 'source-over';
  wx.clearRect(x, y, w, h);
  const ancho = Math.max(1, Math.min(w, Math.ceil(borde) - x + 1));
  wx.drawImage(reg, x, y, ancho, h, x, y, ancho, h);
  const banda = Math.max(40, (a.x1 - a.x0) * .18), g = wx.createLinearGradient(borde - banda, 0, borde, 0);
  g.addColorStop(0, `rgba(255,255,255,${resto})`);
  g.addColorStop(1, `rgba(255,255,255,${rodando ? 1 : resto})`);
  wx.globalCompositeOperation = 'destination-in';
  wx.fillStyle = g; wx.fillRect(x, y, w, h);
  cx.globalCompositeOperation = 'screen';
  cx.globalAlpha = .5;
  cx.drawImage(wet, x, y, w, h, x, y, w, h);
  cx.globalAlpha = 1;
  cx.globalCompositeOperation = 'source-over';
  if (rodando) { // el rodillo: luz al centro y sombra a los lados
    const rw = Math.max(10, cv.width * .014), r = cx.createLinearGradient(borde - rw / 2, 0, borde + rw / 2, 0);
    r.addColorStop(0, 'rgba(0,0,0,.3)'); r.addColorStop(.5, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(0,0,0,.3)');
    cx.fillStyle = r; cx.fillRect(borde - rw / 2, a.y0 - 6, rw, a.y1 - a.y0 + 12);
  }
  dibujarCorte();
}

// Antes y después: una línea con asa que se arrastra. A la izquierda se ve la foto original y a la
// derecha la pintada. Al soltar conserva la inercia; con movimiento reducido salta sin animar.
let comparando = false, corte = 1, arrastre = false, vel = 0, ult = null;
const topeCorte = v => Math.min(.98, Math.max(.02, v));
const pxPantalla = () => cv.width / cv.getBoundingClientRect().width; // px de pantalla -> px de lienzo
function etiqueta(texto, x, y, k, derecha) {
  cx.font = `700 ${13 * k}px Archivo, system-ui, sans-serif`;
  const w = cx.measureText(texto).width + 20 * k, h = 26 * k, x0 = derecha ? x - w : x;
  cx.fillStyle = 'rgba(5,10,20,.72)'; cx.beginPath();
  if (cx.roundRect) cx.roundRect(x0, y, w, h, h / 2); else cx.rect(x0, y, w, h);
  cx.fill();
  cx.fillStyle = '#fff'; cx.textBaseline = 'middle'; cx.fillText(texto, x0 + 10 * k, y + h / 2 + k);
}
function dibujarCorte() {
  if (!comparando) return;
  const w = cv.width, h = cv.height, sx = Math.round(corte * w), k = pxPantalla(), cy = h / 2, r = 22 * k;
  if (sx > 0) cx.drawImage(base, 0, 0, sx, h, 0, 0, sx, h);
  cx.fillStyle = 'rgba(0,0,0,.28)'; cx.fillRect(sx - 3 * k, 0, 6 * k, h);   // borde oscuro para que se vea sobre paredes claras
  cx.fillStyle = '#fff'; cx.fillRect(sx - 1.5 * k, 0, 3 * k, h);
  cx.shadowColor = 'rgba(0,0,0,.4)'; cx.shadowBlur = 10 * k; cx.shadowOffsetY = 3 * k;
  cx.beginPath(); cx.arc(sx, cy, r, 0, Math.PI * 2); cx.fill();
  cx.shadowColor = 'transparent'; cx.shadowBlur = 0; cx.shadowOffsetY = 0;
  cx.strokeStyle = '#0d1b2e'; cx.lineWidth = 2.5 * k; cx.lineCap = 'round'; cx.lineJoin = 'round';
  const a = 6 * k, g = 4 * k;
  cx.beginPath();
  cx.moveTo(sx - g, cy - a); cx.lineTo(sx - g - a, cy); cx.lineTo(sx - g, cy + a);
  cx.moveTo(sx + g, cy - a); cx.lineTo(sx + g + a, cy); cx.lineTo(sx + g, cy + a);
  cx.stroke();
  if (sx > 90 * k) etiqueta('Antes', 14 * k, 14 * k, k, false);
  if (w - sx > 120 * k) etiqueta('Después', w - 14 * k, 14 * k, k, true);
  const rv = Math.round(corte * 100), campo = $('#corte');
  if (+campo.value !== rv) campo.value = rv;
}
function apagarCorte() {
  comparando = false; arrastre = false; corte = 1;
  $('#cmp').setAttribute('aria-pressed', 'false'); $('#corteWrap').hidden = true;
}
function animarCorte(de, a, ms, fin) {
  const t0 = performance.now();
  if (reducir.matches) { corte = a; if (fin) fin(); else render(); return; }
  (function paso(ahora) {
    const t = Math.min(1, (ahora - t0) / ms), e = 1 - Math.pow(1 - t, 4); // exponencial: entra rápido y se asienta
    corte = de + (a - de) * e; render();
    if (t < 1) requestAnimationFrame(paso); else if (fin) fin();
  })(t0);
}
function inercia() {
  let v = vel, previo = performance.now();
  if (reducir.matches || Math.abs(v) < .0003) return;
  (function paso(ahora) {
    const dt = Math.min(32, ahora - previo); previo = ahora;
    corte = topeCorte(corte + v * dt); v *= Math.pow(.92, dt / 16); render();
    if (comparando && !arrastre && Math.abs(v) > .00006 && corte > .02 && corte < .98) requestAnimationFrame(paso);
  })(previo);
}
$('#cmp').onclick = () => {
  if (!comparando) {
    if (!huboPintura) { msg.textContent = 'Primero pinta una pared y luego compara.'; return; }
    msg.textContent = ''; comparando = true; corte = 1;
    $('#cmp').setAttribute('aria-pressed', 'true'); $('#corteWrap').hidden = false;
    animarCorte(1, .5, 700);
  } else {
    $('#cmp').setAttribute('aria-pressed', 'false'); $('#corteWrap').hidden = true;
    animarCorte(corte, 1, 450, () => { comparando = false; render(); });
  }
};
$('#corte').oninput = e => { corte = topeCorte(e.target.value / 100); render(); };

cv.onpointerdown = e => {
  if (!hasPhoto) return;
  const p = pos(e);
  if (comparando && Math.abs(p[0] - corte * cv.width) < 30 * pxPantalla()) { // se agarra la línea, no se pinta
    arrastre = true; vel = 0; ult = null;
    try { cv.setPointerCapture(e.pointerId); } catch {}
    return;
  }
  if (modo === 'wall') { start = p; return; }
  terminar(true);
  try { cv.setPointerCapture(e.pointerId); } catch {}
  last = p; dab(p); render();
};
cv.onpointermove = e => {
  if (arrastre) {
    const nuevo = topeCorte(pos(e)[0] / cv.width), ahora = performance.now();
    if (ult && ahora > ult.t) vel = .6 * vel + .4 * ((nuevo - ult.c) / (ahora - ult.t)); // suavizado de la velocidad
    ult = { t: ahora, c: nuevo }; corte = nuevo; render();
    return;
  }
  if (modo !== 'brush' || !last) return;
  const p = pos(e); stroke(last, p); last = p; render();
};
cv.onpointerup = e => {
  if (arrastre) {
    arrastre = false;
    if (!ult || performance.now() - ult.t > 80) vel = 0; // si frenó antes de soltar, no hay inercia
    inercia();
    return;
  }
  if (modo === 'wall' && start) {
    const p = pos(e), umbral = 8 * cv.width / cv.getBoundingClientRect().width;
    if (Math.hypot(p[0] - start[0], p[1] - start[1]) < umbral) seleccionar(p);
  }
  start = null; last = null;
};
cv.onpointercancel = () => { arrastre = false; start = null; last = null; };
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
  modo = b.dataset.mode;
  document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', x === b));
});

$('#swatches').innerHTML = colores.map(([n, h]) =>
  `<button type="button" role="radio" aria-checked="false" aria-label="${n}" data-hex="${h}" data-name="${n}" style="--c:${h}"></button>`).join('');
$('#swatches').onclick = e => { const b = e.target.closest('button'); if (b) paint(b.dataset.hex, b.dataset.name); };
document.querySelectorAll('[data-room]').forEach(b => b.onclick = () => loadRoom(b.dataset.room, b));
$('#upfile').onchange = e => { const f = e.target.files[0]; if (f) { loadRoom(URL.createObjectURL(f), null); } };
$('#clear').onclick = () => { anim = null; huboPintura = false; apagarCorte(); mx.clearRect(0, 0, mask.width, mask.height); render(); };
$('#fill').onclick = () => { anim = null; huboPintura = true; mx.fillStyle = '#fff'; mx.fillRect(0, 0, mask.width, mask.height); render(); };

// Primera pintada: el rodillo cubre la portada al cargar
loadRoom('img/room_sala.jpg', document.querySelector('[data-room="img/room_sala.jpg"]'));
paint(colores[0][1], colores[0][0]);

// Carteles: se despliegan al entrar en pantalla, una sola vez
// Se observa el contenedor: un elemento con clip-path oculto no cuenta como visible
const po = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.querySelectorAll('.poster').forEach(p => p.classList.add('in'));
  po.unobserve(e.target);
}), { threshold: .25 });
document.querySelectorAll('.posters').forEach(el => po.observe(el));

// Regla de garantía de Alvacril Gold: las 12 barras se pintan una vez, al entrar en pantalla
const ro = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in'); ro.unobserve(e.target);
}), { threshold: .6 });
document.querySelectorAll('.gold-ruler').forEach(el => ro.observe(el));

// Buscador de paletas: sensación + color de muebles -> tres tonos (principal, secundario, acento)
// Son sugerencias de diseño, no colores de catálogo.
const sensaciones = {
  calma: 'Tonos suaves que bajan el ritmo. Ideales para recámaras y salas de descanso.',
  amplitud: 'Colores claros que hacen que un cuarto se vea más grande y luminoso.',
  energia: 'Colores vivos para salas de convivencia, comedores y áreas de juego.',
};
const paletas = [
  { mood: 'calma', nombre: 'Bruma marina', tonos: ['#c9d6df', '#6f8fa6', '#e9d8a6'], muebles: ['madera', 'gris', 'blanco', 'beige', 'azul marino'] },
  { mood: 'calma', nombre: 'Verde salvia', tonos: ['#dfe6d6', '#9db39a', '#5b7055'], muebles: ['madera', 'blanco', 'beige', 'gris'] },
  { mood: 'calma', nombre: 'Arena suave', tonos: ['#f2ebdd', '#d9c7a8', '#8a6e4b'], muebles: ['madera', 'beige', 'blanco'] },
  { mood: 'amplitud', nombre: 'Blanco luminoso', tonos: ['#f5f7fa', '#dfe7ee', '#5f8fb8'], muebles: ['gris', 'blanco', 'negro', 'madera', 'azul marino'] },
  { mood: 'amplitud', nombre: 'Cielo abierto', tonos: ['#eaf4fb', '#bfe3ff', '#0b5cab'], muebles: ['blanco', 'gris', 'madera', 'azul marino'] },
  { mood: 'amplitud', nombre: 'Perla cálida', tonos: ['#f6efe6', '#e8d9c4', '#c97b4a'], muebles: ['beige', 'madera', 'blanco'] },
  { mood: 'energia', nombre: 'Sol y cobalto', tonos: ['#0b5cab', '#f6b800', '#e63946'], muebles: ['blanco', 'gris', 'negro'] },
  { mood: 'energia', nombre: 'Fiesta mexicana', tonos: ['#a3198f', '#f6b800', '#2a9d8f'], muebles: ['blanco', 'negro', 'gris'] },
  { mood: 'energia', nombre: 'Cempasúchil', tonos: ['#e8710a', '#f6b800', '#0d1b2e'], muebles: ['madera', 'negro', 'blanco'] },
];
const roles = ['Principal', 'Secundario', 'Acento'];

function sugerir() {
  const mood = document.querySelector('input[name=mood]:checked').value;
  const mueble = document.querySelector('input[name=mueble]:checked').value;
  let lista = paletas.filter(p => p.mood === mood);
  let nota = '';
  if (mueble) {
    const con = lista.filter(p => p.muebles.includes(mueble));
    if (con.length) lista = con;
    else nota = `Ninguna de estas paletas combina exactamente con muebles ${mueble}. Te mostramos las mejores opciones para esta sensación.`;
  }
  $('#finderNote').textContent = nota;
  $('#palettes').innerHTML = lista.map(p => `
    <article class="pal">
      <div class="pal-head"><h3>${p.nombre}</h3><p>${sensaciones[p.mood]}</p></div>
      <div class="pal-bars">${p.tonos.map((h, i) => `
        <div class="pal-bar" style="--c:${h};--k:${onColor(h)}"><span>${roles[i]}</span><code>${h}</code></div>`).join('')}
      </div>
      <button class="btn-line dark" type="button" data-hex="${p.tonos[0]}" data-name="${p.nombre}">Probar en el simulador</button>
    </article>`).join('');
}
$('#finder').onchange = sugerir;
$('#palettes').onclick = e => {
  const b = e.target.closest('button[data-hex]');
  if (!b) return;
  paint(b.dataset.hex, b.dataset.name);
  $('#cv').scrollIntoView({ behavior: 'smooth', block: 'center' });
};
sugerir();

// Calculadora de rendimiento.
// rend = m² que cubre un litro en UNA mano (valores típicos, orientativos; reemplazar con la ficha técnica).
const SUPERFICIES = {
  lisa:    { rend: 11, manos: 2, sellador: false, nota: 'Muro terminado y liso. Con dos manos basta para buena cobertura.' },
  rugosa:  { rend: 7,  manos: 2, sellador: false, nota: 'La textura absorbe más pintura. Aplica la segunda mano cuando la primera ya esté seca.' },
  yeso:    { rend: 9,  manos: 2, sellador: true,  nota: 'El yeso nuevo absorbe mucho. Aplica primero sellador para evitar manchas y ahorrar pintura.' },
  tabique: { rend: 7,  manos: 2, sellador: true,  nota: 'Tabique o block sin acabado: sellador primero y después dos manos de pintura.' },
};
const REND_SELLADOR = 8;   // m² por litro, una mano
const DESPERDICIO = 1.10; // 10% extra por goteo, charolas y retoques
const CUBETA = 19, GARRAFA = 4;

function calcular() {
  const medida = document.querySelector('input[name=medida]:checked').value;
  document.querySelectorAll('[data-medida]').forEach(el => { el.hidden = el.dataset.medida !== medida; });
  const sup = document.querySelector('input[name=superficie]:checked').value;
  const s = SUPERFICIES[sup];
  $('#superficieNota').textContent = s.nota;

  const num = id => parseFloat($(id).value);
  const descuento = Math.max(0, num('#descuento') || 0);
  const bruto = medida === 'm2' ? num('#m2') : num('#ancho') * num('#alto') * num('#paredes');
  const area = bruto - descuento;
  const out = $('#resultado');
  if (!isFinite(area) || bruto <= 0 || area <= 0) {
    out.className = 'calc-result on';
    out.innerHTML = '<p class="err">Revisa las medidas: la superficie a pintar debe ser mayor que cero.</p>';
    return;
  }

  const manos = s.manos + (document.querySelector('#oscuro').checked ? 1 : 0);
  const litros = area * manos / s.rend * DESPERDICIO;
  const selladorL = s.sellador ? area / REND_SELLADOR * DESPERDICIO : 0;

  // compra: cubetas de 19 L y garrafas de 4 L para cubrir el resto
  const cubetas = Math.floor(litros / CUBETA);
  const resto = litros - cubetas * CUBETA;
  const garrafas = resto > 0 ? Math.ceil(resto / GARRAFA) : 0;
  const compra = [cubetas && `${cubetas} cubeta${cubetas > 1 ? 's' : ''} de ${CUBETA} L`,
                  garrafas && `${garrafas} garrafa${garrafas > 1 ? 's' : ''} de ${GARRAFA} L`].filter(Boolean).join(' + ');
  const f = n => n.toFixed(1).replace('.', ',');

  const pasos = [`Aplica ${manos} mano${manos > 1 ? 's' : ''} de pintura, dejando secar cada una según la etiqueta.`];
  if (s.sellador) pasos.unshift(`Primero aplica el sellador (${f(selladorL)} L) y espera a que seque.`);

  const texto = `Hola, calculé ${f(litros)} L de pintura para ${f(area)} m² (superficie ${sup}, ${manos} manos). ¿Me ayudan a cotizar?`;
  out.className = 'calc-result on';
  out.innerHTML = `
    <h3>Necesitas ${f(litros)} litros de pintura</h3>
    <dl>
      <div><dt>Superficie a pintar</dt><dd>${f(area)} m²</dd></div>
      <div><dt>Manos</dt><dd>${manos}</dd></div>
      <div><dt>Para comprar</dt><dd>${compra}</dd></div>
      ${s.sellador ? `<div><dt>Sellador</dt><dd>${f(selladorL)} L</dd></div>` : ''}
    </dl>
    <ol>${pasos.map(p => `<li>${p}</li>`).join('')}</ol>
    <a class="btn" target="_blank" rel="noopener" href="https://wa.me/522731202510?text=${encodeURIComponent(texto)}">Pedir cotización por WhatsApp</a>`;
}
document.querySelector('#calc').addEventListener('input', calcular);
document.querySelector('#calc').addEventListener('change', calcular);
calcular();

// Galería: inclinación suave con el cursor y visor ampliado con navegación por teclado
const figs = [...document.querySelectorAll('.strip figure')];
const lb = $('#lightbox');
let actual_ = 0;
function mostrar(i) {
  actual_ = (i + figs.length) % figs.length;
  const img = figs[actual_].querySelector('img'), grande = $('#lbImg');
  grande.classList.remove('in'); void grande.offsetWidth; // reinicia la animación en cada foto
  grande.src = img.src; grande.alt = img.alt; grande.classList.add('in');
  $('#lbCap').textContent = figs[actual_].querySelector('figcaption').textContent;
  $('#lbCount').textContent = `${actual_ + 1} / ${figs.length}`;
}
figs.forEach((f, i) => {
  f.tabIndex = 0;
  f.setAttribute('role', 'button');
  f.addEventListener('click', () => { mostrar(i); lb.showModal(); });
  f.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mostrar(i); lb.showModal(); } });
  f.addEventListener('pointermove', e => {
    const r = f.getBoundingClientRect();
    f.style.setProperty('--rx', ((e.clientY - r.top) / r.height - .5) * -6 + 'deg');
    f.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 8 + 'deg');
  });
  f.addEventListener('pointerleave', () => { f.style.setProperty('--rx', '0deg'); f.style.setProperty('--ry', '0deg'); });
});
$('#lbPrev').onclick = () => mostrar(actual_ - 1);
$('#lbNext').onclick = () => mostrar(actual_ + 1);
$('#lbClose').onclick = () => lb.close();
lb.addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') mostrar(actual_ + 1);
  if (e.key === 'ArrowLeft') mostrar(actual_ - 1);
});
lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });

// Solucionador de problemas. Productos solo de los materiales del cliente; el resto es orientativo.
const problemas = {
  salitre: {
    titulo: 'Salitre',
    causa: 'Son sales que el agua trae desde el suelo o desde el interior del muro y que aparecen como polvo blanco o eflorescencia. Si no se quita la humedad, vuelve a salir.',
    previo: [
      'Cepilla la zona con cepillo de cerdas duras para quitar el polvo y la sal suelta.',
      'Lava con agua limpia y deja secar el muro al menos 48 horas.',
      'Revisa la causa: filtración desde el piso, bajante rota o jardín que moja la base.',
    ],
    pintura: 'Aplica Alvimex Sellador Vinílico, una mano, y después dos manos de Alvacril Gold.',
  },
  humedad: {
    titulo: 'Humedad',
    causa: 'Manchas oscuras, olor a encierro o pintura que se hincha. Casi siempre viene de una filtración, una gotera o agua que entra por la base.',
    previo: [
      'Localiza y repara la fuente: techo, bajante, junta de ventana o muro en contacto con la tierra.',
      'Espera a que el muro seque por completo. Prueba: si al pegar plástico 24 horas aparece agua por debajo, aún está húmedo.',
      'Retira la pintura floja y las manchas con cepillo; lava y deja secar.',
    ],
    pintura: 'Aplica un impermeabilizante de la línea Alvamex en la zona (confirma el producto con tu asesor). Después, dos manos de Alvacril Gold.',
  },
  descarapelado: {
    titulo: 'Pintura descarapelada',
    causa: 'La pintura ya no se pega al muro: se levanta en láminas o en escamas. Pasa por pintar sobre polvo, grasa, yeso nuevo o capas viejas que no estaban firmes.',
    previo: [
      'Raspa con espátula toda la pintura suelta hasta llegar a una superficie firme.',
      'Lija los bordes para que no quede escalón y quita el polvo.',
      'Resana con yeso o resanador, deja secar y lija de nuevo.',
    ],
    pintura: 'Aplica Alvimex Sellador Vinílico como primera capa y después dos manos de Alvacril Gold.',
  },
  hongos: {
    titulo: 'Hongos',
    causa: 'Manchas negras, verdes o grises que crecen con humedad y poca ventilación. Pintar encima sin limpiar hace que vuelvan a salir.',
    previo: [
      'Usa guantes, gafas y ventila el cuarto. Mezcla una parte de cloro con diez de agua.',
      'Aplica sobre la mancha, deja actuar 15 minutos, frota con cepillo y enjuaga con agua limpia.',
      'Deja secar 48 horas y atiende la humedad que lo provocó. Nunca mezcles cloro con otros productos de limpieza.',
    ],
    pintura: 'Dos manos de Alvacril Gold, que incluye tecnología antihongos según su etiqueta.',
  },
};
const panel = $('#diagnostico');
document.querySelectorAll('.prob').forEach(b => b.onclick = () => {
  const p = problemas[b.dataset.prob];
  document.querySelectorAll('.prob').forEach(x => x.setAttribute('aria-pressed', x === b));
  const texto = `Hola, tengo problema de ${p.titulo.toLowerCase()} en mi pared. ¿Me asesoran sobre la pintura?`;
  panel.className = 'diagnostico';
  void panel.offsetWidth; // reinicia la animación
  panel.className = 'diagnostico cambio';
  panel.innerHTML = `
    <h3>${p.titulo}</h3>
    <p class="causa">${p.causa}</p>
    <h4>Antes de pintar</h4>
    <ol>${p.previo.map(s => `<li>${s}</li>`).join('')}</ol>
    <h4>Pintura recomendada</h4>
    <p>${p.pintura}</p>
    <a class="btn" target="_blank" rel="noopener" href="https://wa.me/522731202510?text=${encodeURIComponent(texto)}">Consultar con un asesor</a>`;
});


// Cuenta regresiva de 48 horas. La fecha de fin se guarda en el navegador de quien abre la página,
// así que sigue corriendo aunque recargue. Si el navegador no guarda datos, se reinicia en cada visita.
(function () {
  const KEY = 'demo_fin_cuenta', TOTAL = 48 * 3600 * 1000;
  let fin;
  try {
    fin = +localStorage.getItem(KEY);
    if (!fin || fin - Date.now() > TOTAL) { fin = Date.now() + TOTAL; localStorage.setItem(KEY, String(fin)); }
  } catch (e) { fin = Date.now() + TOTAL; }
  const dos = n => String(n).padStart(2, '0');
  const barra = document.getElementById('cuenta'), txt = document.getElementById('cuentaTxt'), num = document.getElementById('cuentaNum');
  function actualizar() {
    const ms = fin - Date.now();
    if (ms <= 0) {
      clearInterval(id);
      barra.classList.add('fin');
      txt.textContent = '';
      num.textContent = 'Demostración finalizada';
      return;
    }
    const s = Math.floor(ms / 1000);
    num.textContent = `${dos(Math.floor(s / 3600))}:${dos(Math.floor(s % 3600 / 60))}:${dos(s % 60)}`;
  }
  const id = setInterval(actualizar, 1000);
  actualizar();
})();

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
  return .2126 * r + .7152 * g + .0722 * b > .35 ? '#0d1b2e' : '#ffffff';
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
  setTimeout(() => root.style.setProperty('--on-wall', onColor(hex)), 450);
  fan.querySelectorAll('.chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.hex === hex));
  $('#chosen').textContent = name; $('#hex').textContent = hex; $('#custom').value = hex;
}
fan.innerHTML = colores.map(([n, h], i) =>
  `<button class="chip" type="button" aria-pressed="false" data-hex="${h}" data-name="${n}" style="--c:${h};--k:${onColor(h)};--n:${i}">${n}</button>`).join('');
fan.onclick = e => { const b = e.target.closest('.chip'); if (b) paint(b.dataset.hex, b.dataset.name); };
$('#custom').oninput = e => paint(e.target.value, 'Tono propio');
$('#top').onclick = () => $('#inicio').scrollIntoView({ behavior: 'smooth' });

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

// Primera pintada: el rodillo cubre la portada al cargar
paint(colores[0][1], colores[0][0]);

// Carteles: se despliegan al entrar en pantalla, una sola vez
// Se observa el contenedor: un elemento con clip-path oculto no cuenta como visible
const po = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.querySelectorAll('.poster').forEach(p => p.classList.add('in'));
  po.unobserve(e.target);
}), { threshold: .25 });
document.querySelectorAll('.posters').forEach(el => po.observe(el));

(() => {
const C = window.CONFIG, app = document.getElementById("app");
let guest = "", draft = {}, stream = null, recorder = null, timer = null, run = 0;

// Teks tamu selalu lewat textContent, tidak pernah innerHTML.
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props))
    k.startsWith("on") ? el.addEventListener(k.slice(2), v) : k in el ? el[k] = v : el.setAttribute(k, v);
  el.append(...kids.flat().filter(Boolean));
  return el;
}
const btn = (label, onclick, cls = "") => h("button", { className: "btn " + cls, type: "button", onclick }, label);
const link = (label, href, cls = "") => h("a", { className: "btn " + cls, href }, label);
const back = to => h("a", { className: "back", href: to, onclick: e => { e.preventDefault(); e.stopPropagation(); kembali(); } }, "‹ Kembali");
let halamanTerakhir;
const show = (...nodes) => {
  app.replaceChildren(...nodes.flat().filter(Boolean)); scrollTo(0, 0);
  // transisi halus, hanya saat benar-benar pindah halaman
  const nama = app.querySelector("h2, .nama, .ig-atas")?.textContent || app.firstElementChild?.className;
  if (nama !== halamanTerakhir && app.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    app.animate(app.querySelector(".kam") ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }],
      { duration: 450, easing: "cubic-bezier(.22,.8,.24,1)" });
  halamanTerakhir = nama;
};
function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.style.display = "block";
  clearTimeout(t._t); t._t = setTimeout(() => t.style.display = "none", 3500);
}
function stopAll() {
  run++;
  clearInterval(timer);
  if (recorder && recorder.state !== "inactive") { recorder.onstop = null; recorder.stop(); }
  recorder = null;
  stream?.getTracks().forEach(t => t.stop());
  stream = null;
}
const ornament = () => h("div", { className: "ornament", "aria-hidden": "true" }, "♡");

/* ---------- Gerakan amplop yang halus ---------- */
document.head.append(h("style", {}, `
.pembuka{transition:opacity .8s ease,transform .8s ease}
.pembuka.leave{opacity:0;transform:scale(1.08);pointer-events:none}
.pembuka .amplop{filter:none;will-change:transform;animation:melayang 3.2s ease-in-out infinite alternate;-webkit-tap-highlight-color:transparent}
.pembuka .a-belakang{box-shadow:0 18px 30px #5a4a2a45}
.pembuka .a-kartu,.pembuka .a-tutup,.pembuka .a-segel{will-change:transform}
.pembuka .a-segel{transition:opacity .45s ease,transform .45s ease}
.pembuka .a-tutup{transition:transform .9s cubic-bezier(.45,.05,.35,1) .2s,z-index 0s .65s}
.pembuka .a-kartu{transition:transform 1.4s cubic-bezier(.22,.75,.2,1) .95s}
.pembuka .hint{transition:opacity .3s}
.pembuka.open .amplop{animation:none;transform:translateY(40px);transition:transform 1.4s cubic-bezier(.22,.75,.2,1) .95s}
.pembuka.open .hint{visibility:visible;opacity:0}
@keyframes melayang{from{transform:translateY(5px)}to{transform:translateY(-7px)}}
@media (prefers-reduced-motion:reduce){.pembuka .amplop{animation:none}}
`));

/* ---------- Amplop marun dengan bunga sakura (digambar lewat kode, tanpa berkas gambar) ---------- */
const svgUri = s => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
const SAKURA_DEFS = `<defs>
<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="-34"><stop offset="0" stop-color="#e0446c"/><stop offset=".25" stop-color="#f6a3b7"/><stop offset=".6" stop-color="#fcd6df"/><stop offset="1" stop-color="#fff8fa"/></linearGradient>
<g id="b">${[0, 72, 144, 216, 288].map(r => `<g transform="rotate(${r})"><path d="M0 0C-16-4-20-24-9-33L0-27.5L9-33C20-24 16-4 0 0Z" fill="url(#g)" stroke="#f0a3b6" stroke-width=".6"/><circle cx="-5" cy="-17" r=".8" fill="#fff" opacity=".9"/><circle cx="6" cy="-21" r=".7" fill="#fff" opacity=".9"/><circle cx="0" cy="-27" r=".7" fill="#fff" opacity=".9"/><circle cx="-8" cy="-26" r=".6" fill="#fff" opacity=".9"/></g>`).join("")}
${Array.from({ length: 10 }, (_, n) => { const r = n * 36 + 8, p = n % 2 ? 12 : 16; return `<g transform="rotate(${r})"><path d="M0 0L0-${p}" stroke="#d02a52" stroke-width=".8"/><circle cy="-${p + .6}" r="1.5" fill="#b5163f"/></g>`; }).join("")}
<circle r="4.6" fill="#c81e48"/><circle r="2.6" fill="#8f1233"/></g>
<path id="k" d="M0 0C-16-4-20-24-9-33L0-27.5L9-33C20-24 16-4 0 0Z" fill="url(#g)" stroke="#f0a3b6" stroke-width=".6"/>
</defs>`;
const ranting = (d, w) => `<path d="${d}" fill="none" stroke="#4b2626" stroke-width="${w}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#8a4f4f" stroke-width="${w * .22}" stroke-linecap="round" transform="translate(-.6 -.8)"/>`;
const mekar = list => list.map(([x, y, s, r]) => `<use href="#b" transform="translate(${x} ${y}) rotate(${r}) scale(${s})"/>`).join("");
const kuncup = list => list.map(([x, y, s, r]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><ellipse cy="-9" rx="6.2" ry="10" fill="#e85a85"/><ellipse cy="-11" rx="3.6" ry="6.5" fill="#f9a8bd"/></g>`).join("");
const daunMerah = list => list.map(([x, y, s, r]) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s * 1.5})"><path d="M0 0C6-9 20-11 30-1C21 10 7 9 0 0Z" fill="#c1272d" stroke="#8f1620" stroke-width=".6"/><path d="M1 0L27-1" stroke="#f0786f" stroke-width=".6" opacity=".7"/></g>`).join("");
// ranting sakura untuk pojok halaman
const SAKURA_POJOK = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 360 360">${SAKURA_DEFS}
${ranting("M-10 40C60 28 125 70 178 122C222 165 275 172 335 205", 9)}${ranting("M92 52C108 95 92 135 112 178", 5)}${ranting("M178 122C186 82 228 58 276 66", 5)}${ranting("M232 160C240 196 232 226 252 262", 4)}${ranting("M60 38C66 18 80 8 98 4", 3)}
${daunMerah([[150, 100, 1.1, -40], [205, 150, 1, 30], [290, 190, 1, -20], [75, 56, 1, -60], [240, 72, .9, -30], [100, 176, .9, 70], [250, 252, .8, 60], [30, 40, .9, 160]])}
${kuncup([[40, 34, .8, -70], [136, 60, .9, 20], [276, 118, .8, 120], [250, 262, .8, 160], [112, 182, .8, 170]])}
${mekar([[58, 44, 1.05, 10], [118, 76, .95, 40], [180, 120, 1.25, 75], [100, 150, .8, 20], [250, 168, 1, 130], [320, 202, .85, 20], [272, 68, 1, 200], [226, 96, .7, 90], [98, 6, .8, 15], [250, 240, .8, 60], [130, 120, .6, 150]])}</svg>`;
const SAKURA_KARTU = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 130">${SAKURA_DEFS}
${ranting("M-6 16C40 12 80 36 120 70", 5)}${ranting("M70 30C84 14 104 10 124 14", 3)}
${kuncup([[30, 14, .6, -60], [124, 70, .6, 150]])}${mekar([[28, 16, .85, 0], [66, 32, .7, 40], [112, 18, .8, 20], [118, 70, .9, 70], [88, 54, .55, 110]])}</svg>`;
const KELOPAK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -36 24 38">${SAKURA_DEFS}<use href="#k"/></svg>`;
// tekstur kertas: butiran halus, bercak noda, dan bintik, dibuat dengan filter SVG
const TEKSTUR = (w, t, klip, o = {}) => {
  const { butir = .5, bercak = .3, terang = .22, bintik = .4, serat = 0, seed = 3, gelap = ".16 .03 .06", pucat = "1 .85 .8" } = o;
  const f = (id, freq, oct, sd, warna, a, b) => { const [r, g, bl] = warna.split(" "); return `<filter id="${id}" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${t}"><feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="${oct}" seed="${sd}"/><feColorMatrix values="0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${bl} ${a} 0 0 0 ${b}"/></filter>`; };
  return `<defs><clipPath id="k">${klip}</clipPath>${f("n1", ".9", 3, seed, gelap, 1.8, -.78)}${f("n2", ".012", 3, seed + 4, gelap, 2.6, -1.1)}${f("n3", ".02", 3, seed + 9, pucat, 2.6, -1.25)}${f("n4", ".32", 1, seed + 2, gelap, 10, -7.1)}${f("n5", "1.1 .05", 2, seed + 6, pucat, 3.4, -1.6)}</defs>
<g clip-path="url(#k)"><rect width="${w}" height="${t}" filter="url(#n1)" opacity="${butir}"/><rect width="${w}" height="${t}" filter="url(#n2)" opacity="${bercak}"/><rect width="${w}" height="${t}" filter="url(#n3)" opacity="${terang}"/><rect width="${w}" height="${t}" filter="url(#n4)" opacity="${bintik}"/><rect width="${w}" height="${t}" filter="url(#n5)" opacity="${serat}"/></g>`;
};
const KLIP_DEPAN = '<path d="M0 0L150 117L0 200Z"/><path d="M300 0L150 117L300 200Z"/><path d="M0 200L150 91L300 200Z"/>';
const AMPLOP_DEPAN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" preserveAspectRatio="none"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a0c1a"/><stop offset=".55" stop-color="#661329"/><stop offset="1" stop-color="#480b19"/></linearGradient><linearGradient id="d" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#6f1630"/><stop offset="1" stop-color="#8a213b"/></linearGradient></defs>
<path d="M0 0L150 117L0 200Z" fill="url(#a)"/><path d="M300 0L150 117L300 200Z" fill="url(#a)"/><path d="M300 0L150 117L300 200Z" fill="#3d0914" opacity=".4"/>
<path d="M0 200L150 91L300 200Z" fill="#1e0307" opacity=".4" transform="translate(0 -4)"/><path d="M0 200L150 91L300 200Z" fill="url(#d)"/>
${TEKSTUR(300, 200, KLIP_DEPAN, { seed: 5, butir: .42, bercak: .17, terang: .1, bintik: .22, serat: .03 })}
<path d="M0 200L150 91L300 200" fill="none" stroke="#1e0307" stroke-width="2.2" opacity=".35" transform="translate(0 1.4)"/><path d="M0 200L150 91L300 200" fill="none" stroke="#e9a1b1" stroke-width=".9" opacity=".3"/>
<path d="M0 0L150 117L300 0" fill="none" stroke="#1e0307" stroke-width="1.6" opacity=".25" transform="translate(0 1.6)"/><path d="M0 0L150 117L300 0" fill="none" stroke="#e9a1b1" stroke-width=".7" opacity=".2"/></svg>`;
const AMPLOP_TUTUP = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 128" preserveAspectRatio="none"><defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8e2038"/><stop offset=".7" stop-color="#721428"/><stop offset="1" stop-color="#5f0f22"/></linearGradient></defs>
<path d="M0 0H300L150 126Z" fill="#1e0307" opacity=".3"/><path d="M0 0H300L150 119Z" fill="url(#t)"/>
${TEKSTUR(300, 128, '<path d="M0 0H300L150 119Z"/>', { seed: 11, butir: .42, bercak: .17, terang: .1, bintik: .22, serat: .03 })}
<path d="M0 0L150 119L300 0" fill="none" stroke="#1e0307" stroke-width="2" opacity=".3" transform="translate(0 1.4)"/><path d="M0 0L150 119L300 0" fill="none" stroke="#e9a1b1" stroke-width=".9" opacity=".3"/></svg>`;
// bagian dalam amplop: motif berlian halus
const AMPLOP_DALAM = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f0a16"/><stop offset="1" stop-color="#2c060f"/></linearGradient><pattern id="p" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M7 1L13 7L7 13L1 7Z" fill="none" stroke="#e9a1b1" stroke-opacity=".09" stroke-width=".7"/></pattern></defs><rect width="300" height="200" fill="url(#g)"/><rect width="300" height="200" fill="url(#p)"/>${TEKSTUR(300, 200, '<rect width="300" height="200"/>', { seed: 21, butir: .35, bercak: .25, bintik: .25 })}</svg>`;
// segel lilin emas dengan tepi tidak rata
const SEGEL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="w" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#fbeab9"/><stop offset=".5" stop-color="#e1c07a"/><stop offset="1" stop-color="#b28a3f"/></radialGradient><filter id="e" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="11"/></filter><filter id="m"><feGaussianBlur stdDeviation=".6"/></filter></defs>
<g filter="url(#e)"><circle cx="50" cy="50" r="40" fill="url(#w)"/><circle cx="20" cy="66" r="8" fill="#c9a251"/><circle cx="82" cy="30" r="6" fill="#d8b76c"/><circle cx="76" cy="80" r="7" fill="#bf9a4a"/></g>
<circle cx="50" cy="50" r="31" fill="none" stroke="#8c6a2c" stroke-opacity=".5" stroke-width="2" transform="translate(-1 -1)" filter="url(#m)"/><circle cx="50" cy="50" r="31" fill="none" stroke="#fff3cc" stroke-opacity=".8" stroke-width="1.6" transform="translate(1 1)" filter="url(#m)"/>
<path d="M22 38C28 22 44 14 62 16" fill="none" stroke="#fff8e0" stroke-opacity=".7" stroke-width="3" stroke-linecap="round" filter="url(#m)"/></svg>`;
// kertas kartu: putih polos dengan butiran sangat halus
const KERTAS_KARTU = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 220" preserveAspectRatio="none"><rect width="300" height="220" fill="#fffdfa"/>${TEKSTUR(300, 220, '<rect width="300" height="220"/>', { seed: 31, gelap: ".5 .4 .35", pucat: "1 1 1", butir: .16, bercak: .07, terang: 0, bintik: .12 })}</svg>`;

document.head.append(h("style", {}, `
.pembuka{background:${svgUri(`<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="4" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .4 0 0 0 0 .34 0 0 0 0 .26 1.4 0 0 0 -.62"/></filter><rect width="180" height="180" filter="url(#n)" opacity=".28"/></svg>`)},radial-gradient(circle at 50% 45%,#fffdf8,#f8f2e6 60%,#f1e8d6);gap:30px}
.pembuka::before,.pembuka::after{content:"";position:absolute;width:min(74vw,320px);aspect-ratio:1;background:${svgUri(SAKURA_POJOK)} center/contain no-repeat;color:inherit;text-shadow:none;letter-spacing:0;font-size:0;pointer-events:none}
.pembuka::before{top:0;left:0}
.pembuka::after{bottom:0;right:0;left:auto;top:auto;width:min(42vw,170px);transform:rotate(180deg)}
.pembuka .hint{position:relative;z-index:2;text-shadow:0 0 8px #fff,0 0 8px #fff;color:#7a2634;font:italic 500 1.2rem "Cormorant",Georgia,serif;letter-spacing:1px}
.pembuka .amplop{width:min(330px,86vw)}
.pembuka .a-belakang{background:${svgUri(AMPLOP_DALAM)} center/100% 100%;border-radius:4px;box-shadow:0 20px 34px #43101a66,0 2px 4px #43101a80}
.pembuka .a-depan{clip-path:none;background:${svgUri(AMPLOP_DEPAN)} center/100% 100% no-repeat}
.pembuka .a-depan::after{content:none}
.pembuka .a-tutup{clip-path:none;height:64%;background:${svgUri(AMPLOP_TUTUP)} center/100% 100% no-repeat}
.pembuka .a-segel{width:84px;height:84px;left:calc(50% - 42px);top:calc(60% - 46px);font:600 1.15rem "Cinzel",Georgia,serif;letter-spacing:1px;color:#8a6a2c;border:0;background:${svgUri(SEGEL)} center/contain no-repeat;filter:drop-shadow(0 5px 5px #2a070d99);text-shadow:0 1px 0 #fff3cc,0 -1px 1px #6d4f1c}
.pembuka .a-kartu{left:8%;right:8%;top:5%;height:95%;gap:7px;border:0;border-radius:3px;outline:0;overflow:hidden;color:#a8202f;background:${svgUri(KERTAS_KARTU)} center/100% 100%;box-shadow:0 3px 8px #2a070d55,0 0 0 1px #2a070d14}
.pembuka .a-skrip{font:400 2.4rem/1.1 "Pinyon Script","Great Vibes",cursive;color:#b0202f;white-space:nowrap}
.pembuka .a-huruf{font:500 .82rem "Cinzel",Georgia,serif;letter-spacing:4px;color:#a8202f;text-transform:uppercase;white-space:nowrap}
.pembuka .a-kartu .a-kecil{font:500 .66rem "Cinzel",Georgia,serif;letter-spacing:3px;color:#a8202f}
.pembuka.open .a-kartu{transform:translateY(-86%) scale(1.08)}
.pembuka.open .amplop{transform:translateY(70px)}
.kelopak{position:absolute;top:-30px;left:var(--x);width:var(--s);aspect-ratio:24/38;background:${svgUri(KELOPAK)} center/contain no-repeat;pointer-events:none;animation:kelopak var(--d) linear var(--t) infinite}
@keyframes kelopak{0%{transform:translate(0,0) rotate(0);opacity:0}10%{opacity:.9}50%{transform:translate(30px,52dvh) rotate(200deg)}100%{transform:translate(-20px,108dvh) rotate(420deg);opacity:.4}}
@media (prefers-reduced-motion:reduce){.kelopak{display:none}}
`));

/* ---------- Pembuka amplop ---------- */
function envelope() {
  const inisial = C.nama.split("&").map(s => s.trim()[0]).join(" & ");
  const el = (cls, ...isi) => h("span", { className: cls }, ...isi);
  const buka = () => {
    box.classList.add("open"); amplop.disabled = true;
    setTimeout(() => box.classList.add("leave"), 3600); // lama kartu dibaca
    setTimeout(() => box.remove(), 4450);
  };
  const amplop = h("button", { type: "button", className: "amplop", "aria-label": "Buka undangan", onclick: buka },
    el("a-belakang"),
    el("a-kartu", el("a-skrip", "Happy Wedding"), el("a-huruf", C.nama), el("a-kecil", C.tanggal || "")),
    el("a-depan"), el("a-tutup"), el("a-segel", inisial));
  const kelopak = Array.from({ length: 12 }, (_, i) => {
    const k = h("i", { className: "kelopak", "aria-hidden": "true" });
    k.style.cssText = `--x:${(i * 83) % 100}%;--s:${12 + (i * 5) % 10}px;--d:${9 + (i * 3) % 6}s;--t:-${(i * 1.9) % 12}s`;
    return k;
  });
  const box = h("div", { className: "intro pembuka" }, ...kelopak, amplop, h("p", { className: "hint" }, "Sentuh untuk membuka"));
  document.body.append(box);
}

/* ---------- Bingkai foto (digambar sendiri di canvas) ---------- */
let W = 900, H = 1600;
let SLOTS = [[110, 290, 680, 510], [110, 850, 680, 510]];
const FRAMES = []; // bingkai ditambahkan di bawah
function drawFrame(x, f) {
  ukur(f);
  f.gambar(x);
}
/* ---------- Bingkai strip 4 foto ---------- */
const SLOT_DUA = [[110, 290, 680, 510], [110, 850, 680, 510]];
let bingkai; // bingkai yang sedang digambar
const muat = src => { const i = new Image(); i.src = src; return i; };
const bungaAtas = muat("mawar-atas.png"), bungaBawah = muat("mawar-bawah.png");
const tegak = () => draft?.arah !== "lanskap";
const UKURAN_DUA = {
  potret: { w: 900, h: 1900, slots: [[210, 290, 480, 640], [210, 970, 480, 640]] },
  lanskap: { w: 900, h: 1600, slots: SLOT_DUA }
};
function ukur(f) {
  bingkai = f;
  const u = (f.ukuran || UKURAN_DUA)[tegak() ? "potret" : "lanskap"];
  W = u.w; H = u.h; SLOTS = u.slots;
}

// lubang foto dengan keempat pojok melengkung
function lengkung(x, [sx, sy, sw, sh]) {
  const r = sw * .09;
  x.beginPath();
  x.moveTo(sx + r, sy);
  x.arcTo(sx + sw, sy, sx + sw, sy + sh, r);
  x.arcTo(sx + sw, sy + sh, sx, sy + sh, r);
  x.arcTo(sx, sy + sh, sx, sy, r);
  x.arcTo(sx, sy, sx + sw, sy, r);
  x.closePath();
}
function garisEmas(x, slot) { x.strokeStyle = "#d9b878"; x.lineWidth = 6; lengkung(x, slot); x.stroke(); }

FRAMES.unshift({
  id: "strip", label: "Marun 4 Foto", lengkung: true,
  ukuran: {
    potret: { w: 900, h: 1500, slots: [0, 1, 2, 3].map(i => [30 + (i % 2) * 435, 70 + Math.floor(i / 2) * 570, 405, 540]) },
    lanskap: { w: 600, h: 2040, slots: [0, 1, 2, 3].map(i => [30, 70 + i * 425, 540, 405]) }
  },
  gambar(x) {
    x.fillStyle = "#6c1f2d"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#ffffff12"; // tekstur kain
    for (let y = 0; y < H; y += 8) for (let i = (y / 8) % 2 * 4; i < W; i += 8) x.fillRect(i, y, 3, 3);
    SLOTS.forEach(s => { x.fillStyle = "#c9a9a0"; lengkung(x, s); x.fill(); garisEmas(x, s); });
    x.textAlign = "center"; x.fillStyle = "#f6e7d3";
    x.font = "500 22px Cinzel, serif"; x.fillText("WEDDING MEMORIES", W / 2, 46);
    const [pria, wanita = ""] = C.nama.split("&").map(s => s.trim().toUpperCase());
    const tx = W * .3;
    x.font = "54px 'Pinyon Script', cursive"; x.fillText("The Wedding of", tx, H - 230);
    x.font = "500 58px Cinzel, serif"; x.fillText(pria, tx, H - 155, W / 2); x.fillText("& " + wanita, tx, H - 90, W / 2);
    x.font = "500 24px Cinzel, serif"; x.fillText(C.tanggal || "♡", tx, H - 40, W / 2);
    this.bunga(x);
  },
  bunga(x) {
    if (bungaAtas.complete && bungaAtas.naturalWidth) {
      x.save(); x.translate(W, 0); x.scale(-1, 1); x.drawImage(bungaAtas, 0, 0, 190, 204); x.restore();
    }
    if (bungaBawah.complete && bungaBawah.naturalWidth) x.drawImage(bungaBawah, W - 290, H - 320, 290, 320);
  },
  // bunga digambar ulang di atas foto yang baru dipasang
  hias(x, i) {
    const [sx, sy, sw, sh] = SLOTS[i];
    garisEmas(x, SLOTS[i]);
    x.save(); x.beginPath(); x.rect(sx, sy, sw, sh); x.clip();
    this.bunga(x);
    x.restore();
  }
});

/* ---------- Bingkai tiket vintage 3 foto ---------- */
FRAMES.splice(1, 0, {
  id: "tiket", label: "Tiket 3 Foto",
  ukuran: {
    potret: { w: 660, h: 2660, slots: [0, 1, 2].map(i => [90, 330 + i * 664, 480, 640]) },
    lanskap: { w: 600, h: 1900, slots: [0, 1, 2].map(i => [45, 320 + i * 420, 510, 383]) }
  },
  gambar(x) {
    const coklat = "#4a2e22", krem = "#f3e7d0";
    x.fillStyle = coklat; x.fillRect(0, 0, W, H);
    x.fillStyle = krem; x.fillRect(22, 22, W - 44, H - 44);
    // lekukan sobekan tiket
    const sobek = H - 290;
    x.fillStyle = coklat;
    for (const [px, py] of [[22, 22], [W - 22, 22], [22, H - 22], [W - 22, H - 22], [22, sobek], [W - 22, sobek]]) {
      x.beginPath(); x.arc(px, py, 34, 0, 2 * Math.PI); x.fill();
    }
    x.strokeStyle = coklat; x.lineWidth = 3; x.setLineDash([14, 12]);
    x.beginPath(); x.moveTo(75, sobek); x.lineTo(W - 75, sobek); x.stroke();
    x.setLineDash([]);
    x.textAlign = "center"; x.fillStyle = coklat;
    x.font = "600 30px Cinzel, serif"; x.fillText("THE WEDDING OF", W / 2, 105);
    x.font = "118px 'Pinyon Script', cursive"; x.fillText(C.nama, W / 2, 218, W - 110);
    x.font = "26px Cinzel, serif"; x.fillText("✦  ♡  ✦", W / 2, 275);
    x.font = "600 46px Cinzel, serif"; x.fillText("TIKET BAHAGIA", W / 2, sobek + 100, W - 120);
    x.font = "52px 'Pinyon Script', cursive"; x.fillText("berlaku selamanya", W / 2, sobek + 170, W - 120);
    x.font = "500 26px Cinzel, serif"; x.fillText(C.tanggal || "♡ ♡ ♡", W / 2, sobek + 225, W - 120);
    SLOTS.forEach((s, i) => { x.fillStyle = "#d8c6a8"; x.fillRect(...s); this.hias(x, i); });
  },
  hias(x, i) {
    x.strokeStyle = "#4a2e22"; x.lineWidth = 6; x.strokeRect(...SLOTS[i]);
  }
});

/* ---------- Bingkai perangko 3 foto ---------- */
document.fonts.add(new FontFace("Dancing Script", "url(fonts/dancing-script-latin-700-normal.woff2)", { weight: "700" }));
FRAMES.splice(2, 0, {
  id: "perangko", label: "Perangko",
  ukuran: {
    potret: { w: 660, h: 2760, slots: [0, 1, 2].map(i => [90, 340 + i * 720, 480, 640]) },
    lanskap: { w: 600, h: 1960, slots: [0, 1, 2].map(i => [60, 340 + i * 460, 480, 360]) }
  },
  gambar(x) {
    const latar = "#6c1f2d", krem = "#fbf6ea";
    x.fillStyle = latar; x.fillRect(0, 0, W, H);
    // garis miring tepi amplop di atas dan bawah
    for (const y of [0, H - 26]) for (let i = 0; i < W; i += 60) {
      x.fillStyle = (i / 60) % 2 ? "#d9b878" : krem;
      x.beginPath(); x.moveTo(i + 14, y); x.lineTo(i + 58, y); x.lineTo(i + 44, y + 26); x.lineTo(i, y + 26); x.fill();
    }
    x.textAlign = "center"; x.fillStyle = krem;
    x.font = "500 30px Cinzel, serif"; x.fillText("THE WEDDING OF", W / 2, 110);
    x.font = "700 100px 'Dancing Script', cursive"; x.fillText(C.nama, W / 2, 228, W - 80);
    x.font = "700 56px 'Dancing Script', cursive"; x.fillText("dikirim dengan cinta", W / 2, H - 140, W - 80);
    x.font = "500 26px Cinzel, serif"; x.fillText(C.tanggal || "♡", W / 2, H - 75, W - 80);
    // tepi bergerigi seperti perangko
    SLOTS.forEach(([sx, sy, sw, sh]) => {
      const L = sx - 28, T = sy - 28, lebar = sw + 56, tinggi = sh + 56;
      x.fillStyle = krem; x.fillRect(L, T, lebar, tinggi);
      x.fillStyle = latar;
      const titik = (px, py) => { x.beginPath(); x.arc(px, py, 10, 0, 2 * Math.PI); x.fill(); };
      const nx = Math.round(lebar / 32), ny = Math.round(tinggi / 32);
      for (let i = 0; i <= nx; i++) { titik(L + i * lebar / nx, T); titik(L + i * lebar / nx, T + tinggi); }
      for (let i = 1; i < ny; i++) { titik(L, T + i * tinggi / ny); titik(L + lebar, T + i * tinggi / ny); }
      x.fillStyle = "#e6cfcb"; x.fillRect(sx, sy, sw, sh);
    });
    this.cap(x);
  },
  // cap pos bundar
  cap(x) {
    [[0, 1], [2, 0]].forEach(([n, kanan]) => {
      const [sx, sy, sw, sh] = SLOTS[n];
      const cx = kanan ? sx + sw - 30 : sx + 30, cy = kanan ? sy + 25 : sy + sh - 25;
      x.save();
      x.translate(cx, cy); x.rotate(-.25);
      x.fillStyle = "#fbf6ea"; x.beginPath(); x.arc(0, 0, 72, 0, 2 * Math.PI); x.fill();
      x.strokeStyle = x.fillStyle = "#6c1f2d"; x.lineWidth = 4;
      for (const r of [68, 52]) { x.beginPath(); x.arc(0, 0, r, 0, 2 * Math.PI); x.stroke(); }
      x.textAlign = "center"; x.font = "500 22px Cinzel, serif";
      x.fillText("BAHAGIA", 0, -4); x.fillText("♡ ♡ ♡", 0, 24);
      x.restore();
    });
  },
  hias(x, i) {
    x.save(); x.beginPath(); x.rect(...SLOTS[i]); x.clip();
    this.cap(x);
    x.restore();
  }
});

/* ---------- Bingkai struk (templat dari file bingkai-struk.jpg) ---------- */
const gambarStruk = muat("bingkai-struk.jpg");
// kotak hijau di templat: tempat foto masuk
const SLOT_STRUK = [361, 761, 1161].map(y => [63, y - 1, 474, 358]);
function kotakStruk(x, [sx, sy, sw, sh]) {
  const r = 24;
  x.beginPath();
  x.moveTo(sx + r, sy);
  x.arcTo(sx + sw, sy, sx + sw, sy + sh, r);
  x.arcTo(sx + sw, sy + sh, sx, sy + sh, r);
  x.arcTo(sx, sy + sh, sx, sy, r);
  x.arcTo(sx, sy, sx + sw, sy, r);
  x.closePath();
}
const garisStruk = (x, slot) => { x.strokeStyle = "#141414"; x.lineWidth = 4; kotakStruk(x, slot); x.stroke(); };
FRAMES.splice(1, 0, {
  id: "struk", label: "Struk 3 Foto", bentuk: kotakStruk,
  ukuran: { potret: { w: 600, h: 1800, slots: SLOT_STRUK }, lanskap: { w: 600, h: 1800, slots: SLOT_STRUK } },
  gambar(x) {
    x.fillStyle = "#fdf8f2"; x.fillRect(0, 0, W, H);
    if (gambarStruk.naturalWidth) x.drawImage(gambarStruk, 0, 0, W, H);
    SLOTS.forEach(s => { x.fillStyle = "#e4ddd3"; kotakStruk(x, s); x.fill(); garisStruk(x, s); });
  },
  hias(x, i) { garisStruk(x, SLOTS[i]); }
});

/* ---------- Bingkai 3726 (templat dari file bingkai-3726.jpg) ---------- */
const gambarFilm = muat("bingkai-3726.jpg");
const SLOT_FILM = [[136, 482, 808, 812]]; // kotak hijau di templat
function hatiFilm(x) {
  x.save();
  x.translate(867, 550); x.fillStyle = "#ffffffcc";
  x.beginPath(); x.moveTo(0, 26);
  x.bezierCurveTo(-46, -10, -22, -40, 0, -14);
  x.bezierCurveTo(22, -40, 46, -10, 0, 26);
  x.fill(); x.restore();
}
FRAMES.splice(1, 0, {
  id: "film", label: "3726",
  ukuran: { potret: { w: 1080, h: 1920, slots: SLOT_FILM }, lanskap: { w: 1080, h: 1920, slots: SLOT_FILM } },
  gambar(x) {
    x.fillStyle = "#777777"; x.fillRect(0, 0, W, H);
    if (gambarFilm.naturalWidth) x.drawImage(gambarFilm, 0, 0, W, H);
    x.fillStyle = "#e6e6e6"; x.fillRect(...SLOTS[0]);
    hatiFilm(x);
  },
  hias(x) { hatiFilm(x); }
});

/* ---------- Bingkai tiket 4 foto (templat dari file bingkai-tiket.jpg) ---------- */
const gambarTiket = muat("bingkai-tiket.jpg");
const SLOT_TIKET = [343, 643, 942, 1241].map(y => [100, y - 1, 406, 268]); // kotak hijau di templat
FRAMES.splice(1, 0, {
  id: "tiket4", label: "Tiket 4 Foto",
  ukuran: { potret: { w: 600, h: 1800, slots: SLOT_TIKET }, lanskap: { w: 600, h: 1800, slots: SLOT_TIKET } },
  gambar(x) {
    x.fillStyle = "#541212"; x.fillRect(0, 0, W, H);
    if (gambarTiket.naturalWidth) x.drawImage(gambarTiket, 0, 0, W, H);
    x.fillStyle = "#e8d9d3"; SLOTS.forEach(s => x.fillRect(...s));
  }
});

/* ---------- Bingkai putih klasik 1 foto ---------- */
FRAMES.splice(1, 0, {
  id: "putih", label: "Putih Klasik",
  ukuran: {
    potret: { w: 1000, h: 1470, slots: [[125, 125, 750, 1000]] },
    lanskap: { w: 1000, h: 1033, slots: [[125, 125, 750, 563]] }
  },
  gambar(x) {
    const [, sy, , sh] = SLOTS[0], dasar = sy + sh;
    const tulis = (t, px, py, font, spasi = 0, maks) => {
      x.font = font; x.letterSpacing = spasi + "px"; x.fillText(t, px + spasi / 2, py, maks); x.letterSpacing = "0px";
    };
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#141414";
    x.textAlign = "left"; tulis("Wedding Memories", 125, 92, "46px 'Pinyon Script', cursive");
    x.textAlign = "right"; tulis("#" + C.nama.replace(/[^A-Za-z0-9]/g, "") + "Bahagia", 875, 90, "italic 500 24px 'Playfair Display', serif", 0, 380);
    x.textAlign = "center";
    tulis("The Wedding of", W / 2, dasar + 72, "400 40px 'Playfair Display', serif", 3);
    tulis(C.nama.toUpperCase(), W / 2, dasar + 170, "500 66px Cinzel, serif", 12, 750);
    tulis("29.12.2026", W / 2, dasar + 262, "400 36px 'Playfair Display', serif", 3, 700);
    x.fillStyle = "#e9e7e4"; x.fillRect(...SLOTS[0]);
    this.hias(x, 0);
  },
  hias(x, i) { x.strokeStyle = "#141414"; x.lineWidth = 6; x.strokeRect(...SLOTS[i]); }
});

/* ---------- Bingkai mawar marun 2 foto ---------- */
// latar karpet merah: serat halus ditambah kilau cahaya
function karpetMerah(x, W, H) {
  x.fillStyle = "#6e1216"; x.fillRect(0, 0, W, H);
  const serat = h("canvas", { width: 256, height: 256 }), s = serat.getContext("2d");
  const d = s.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) {
    const terang = Math.random() < .5;
    d.data[i] = terang ? 255 : 20; d.data[i + 1] = terang ? 110 : 0; d.data[i + 2] = terang ? 100 : 0;
    d.data[i + 3] = Math.random() * 75;
  }
  s.putImageData(d, 0, 0);
  x.fillStyle = x.createPattern(serat, "repeat"); x.fillRect(0, 0, W, H);
  // kilau miring
  const k = x.createLinearGradient(0, 0, W, H * .75);
  [[0, "#0004"], [.22, "#ff5a5a40"], [.4, "#0000"], [.62, "#ff6e6433"], [.8, "#0000"], [1, "#0005"]].forEach(([p, w]) => k.addColorStop(p, w));
  x.fillStyle = k; x.fillRect(0, 0, W, H);
  const t = x.createRadialGradient(W / 2, H * .42, 0, W / 2, H * .42, H * .65);
  t.addColorStop(0, "#ff4a4a30"); t.addColorStop(.6, "#0000"); t.addColorStop(1, "#1a000070");
  x.fillStyle = t; x.fillRect(0, 0, W, H);
}
FRAMES.splice(1, 0, {
  id: "mawar2", label: "Mawar Marun", lengkung: true,
  ukuran: {
    potret: { w: 900, h: 2100, slots: [[150, 130, 600, 800], [150, 956, 600, 800]] },
    lanskap: { w: 900, h: 1530, slots: [[60, 130, 780, 520], [60, 676, 780, 520]] }
  },
  gambar(x) {
    const marun = "#5c1512", krem = "#fdefd2", dasar = SLOTS[1][1] + SLOTS[1][3];
    karpetMerah(x, W, H);
    x.strokeStyle = "#d9b878"; x.lineWidth = 2; x.strokeRect(22, 22, W - 44, H - 44);
    this.emas(x);
    x.textAlign = "center"; x.fillStyle = krem;
    x.font = "500 30px Cinzel, serif"; x.fillText("✦  WEDDING MEMORIES  ✦", W / 2, 85, 390);
    // papan nama krem dengan sudut terpotong
    const atas = dasar + 44, bawah = atas + 240, kiri = 160, kanan = W - 160, p = 34;
    x.beginPath();
    x.moveTo(kiri + p, atas); x.lineTo(kanan - p, atas); x.lineTo(kanan, atas + p); x.lineTo(kanan, bawah - p);
    x.lineTo(kanan - p, bawah); x.lineTo(kiri + p, bawah); x.lineTo(kiri, bawah - p); x.lineTo(kiri, atas + p); x.closePath();
    x.fillStyle = krem; x.fill(); x.strokeStyle = "#d9b878"; x.lineWidth = 6; x.stroke();
    x.fillStyle = marun;
    x.font = "52px 'Pinyon Script', cursive"; x.fillText("The Wedding of", W / 2, atas + 72);
    x.font = "600 58px Cinzel, serif"; x.fillText(C.nama.toUpperCase(), W / 2, atas + 147, 520);
    x.font = "500 34px 'Playfair Display', serif"; x.fillText("29.12.2026", W / 2, atas + 204);
    SLOTS.forEach(s => { x.fillStyle = "#e8d3c9"; lengkung(x, s); x.fill(); garisEmas(x, s); });
    this.bunga(x);
  },
  // rangkaian emas sebagai lapisan belakang, supaya mawarnya tampak rimbun
  emas(x) {
    const pasang = (img, lebar, kanan, bawah, cermin, putar) => {
      if (!img.complete || !img.naturalWidth) return;
      const e = img.emas || (img.emas = mawarEmas(img)), t = lebar * e.height / e.width;
      x.save();
      x.translate(kanan ? W : 0, bawah ? H : 0);
      x.rotate(putar);
      x.translate(kanan ? -lebar : 0, bawah ? -t : 0);
      if (cermin) { x.translate(lebar, 0); x.scale(-1, 1); }
      x.drawImage(e, 0, 0, lebar, t);
      x.restore();
    };
    pasang(bungaAtas, 330, false, false, false, -.08); pasang(bungaAtas, 330, true, false, true, .08);
    pasang(bungaBawah, 380, false, true, true, .09); pasang(bungaBawah, 380, true, true, false, -.09);
  },
  bunga(x) {
    const taruh = (img, lebar, kanan, bawah, cermin) => {
      if (!img.complete || !img.naturalWidth) return;
      const t = lebar * img.naturalHeight / img.naturalWidth;
      x.save();
      x.translate(kanan ? W - lebar : 0, bawah ? H - t : 0);
      if (cermin) { x.translate(lebar, 0); x.scale(-1, 1); }
      x.drawImage(img, 0, 0, lebar, t);
      x.restore();
    };
    // mawar-atas.png untuk pojok kiri atas (dicermin untuk kanan), mawar-bawah.png untuk pojok kanan bawah
    taruh(bungaAtas, 240, false, false, false); taruh(bungaAtas, 240, true, false, true);
    taruh(bungaBawah, 285, false, true, true); taruh(bungaBawah, 285, true, true, false);
  },
  hias(x, i) {
    garisEmas(x, SLOTS[i]);
    x.save(); lengkung(x, SLOTS[i]); x.clip(); this.bunga(x); x.restore();
  }
});

// Gambar sumber dipotong agar memenuhi satu slot foto.
function cover(x, src, sw, sh, slot, mirror) {
  const [rx, ry, rw, rh] = SLOTS[slot], s = Math.max(rw / sw, rh / sh);
  x.save();
  if (bingkai.bentuk) bingkai.bentuk(x, SLOTS[slot]);
  else if (bingkai.lengkung) lengkung(x, SLOTS[slot]);
  else { x.beginPath(); x.rect(rx, ry, rw, rh); }
  x.clip();
  if (mirror) { x.translate(2 * rx + rw, 0); x.scale(-1, 1); }
  x.drawImage(src, rx + (rw - sw * s) / 2, ry + (rh - sh * s) / 2, sw * s, sh * s);
  x.restore();
  bingkai.hias?.(x, slot);
}

/* ---------- Halaman ---------- */
// Gambar bunga untuk beranda
["#8e2f3c", "#fbf1da", "#ffffff"].forEach((warna, i) => {
  const kelopak = [0, 72, 144, 216, 288].map(a => `<ellipse cy='-10' rx='7' ry='9' transform='rotate(${a})'/>`).join("");
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='-20 -20 40 40'><g fill='${warna}' stroke='#b8934a' stroke-width='.8'>${kelopak}</g><circle r='4.5' fill='#e0bd6e'/></svg>`;
  document.documentElement.style.setProperty("--b" + (i + 1), `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
});
function home() {
  const bunga = h("div", { className: "bunga", "aria-hidden": "true" }, Array.from({ length: 18 }, (_, i) => {
    const b = h("i");
    b.style.cssText = `left:${(i * 37) % 100}%;--s:${14 + (i * 7) % 18}px;--d:${8 + (i * 3) % 7}s;--t:-${(i * 1.7) % 12}s`;
    return b;
  }));
  const [pria, wanita] = C.nama.split("&").map(s => s.trim());
  show(h("div", { className: "beranda" },
    bunga,
    h("p", { className: "atas" }, "WELCOME TO THE", h("br"), "WEDDING MEMORIES OF"),
    h("div", { className: "nama" }, h("span", {}, pria + " ", h("em", {}, "&")), h("span", {}, wanita || "")),
    C.tanggal && h("p", { className: "tgl" }, C.tanggal),
    h("div", { className: "bawah" },
      h("p", { className: "kotak" }, "Abadikan momen dan titipkan doa terbaikmu untuk kami."),
      link("Buka Wedding Gallery", "#/feed"),
      link("Buat Momen", "#/buat", "ghost"),
      h("p", { className: "fitur" }, "FOTO · REELS · STORY · WISHES"))
  ), !Store.live && h("p", { className: "center" }, "Mode demo: data hanya tersimpan di perangkat ini."));
}

function pilih() {
  draft = { id: crypto.randomUUID(), facing: "user", frame: FRAMES[0] };
  const opt = (type, gambar, title, desc) => h("button", { className: "momen-kartu", type: "button", onclick: () => {
    draft.type = type;
    type === "photo" ? pilihBingkai() : kameraVideo();
  } },
    h("span", { className: "momen-ikon" }, ikon(gambar)),
    h("span", { className: "momen-teks" }, h("strong", {}, title), h("small", {}, desc)),
    h("span", { className: "momen-panah", "aria-hidden": "true" }, "›"));
  show(back("#/"), h("div", { className: "momen" },
    h("p", { className: "momen-atas" }, C.nama),
    h("h2", {}, "Abadikan Momen"),
    h("div", { className: "momen-garis", "aria-hidden": "true" }, "✦"),
    h("p", { className: "momen-ajak" }, "Pilih cara terindahmu untuk menitipkan doa"),
    opt("photo", "kamera", "Kirim Foto", "Foto berbingkai dan pesan suara"),
    opt("video", "reels", "Kirim Video", "Ucapan dan doa lewat video singkat")));
}

document.head.append(h("style", {}, `
#app:has(.momen){position:relative;overflow:hidden;background:radial-gradient(circle at 50% 40%,#fffdf8,#f8f1e4 70%,#f1e6d2)}
#app:has(.momen)>.back{position:relative;z-index:2;align-self:flex-start}
.momen{position:relative;z-index:1;flex:1;display:flex;flex-direction:column;justify-content:center;gap:14px;text-align:center;color:#3d1a20}
.momen-atas{margin:0;font:500 .75rem Cinzel,serif;letter-spacing:5px;text-transform:uppercase;color:#9a7b3f}
.momen h2{margin:0;font:400 3.1rem/1.15 "Pinyon Script",cursive;color:#6c1f2d}
.momen-garis{display:flex;align-items:center;justify-content:center;gap:12px;color:#b8934a;font-size:.8rem}
.momen-garis::before,.momen-garis::after{content:"";width:64px;height:1px;background:linear-gradient(90deg,transparent,#b8934a,transparent)}
.momen-ajak{margin:0 0 10px;font-style:italic;font-size:.95rem;opacity:.8}
.momen-kartu{display:flex;align-items:center;gap:16px;padding:22px 18px;text-align:left;cursor:pointer;color:#3d1a20;border:1px solid #c8a467;border-radius:22px;background:#fffdf9d9;box-shadow:inset 0 0 0 4px #fffdf9,inset 0 0 0 5px #c8a46766,0 12px 26px #6c1f2d1f;transition:transform .15s}
.momen-kartu:active{transform:scale(.97)}
.momen-ikon{flex:none;width:60px;height:60px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,#8e2f3c,#5d1824);color:#f6e2b8;border:1px solid #d9b878;box-shadow:0 0 0 3px #fffdf9,0 0 0 4px #c8a467}
.momen-ikon .ikon{margin:0;width:28px;height:28px}
.momen-teks{flex:1;display:flex;flex-direction:column;gap:3px}
.momen-teks strong{font:600 1.15rem "Playfair Display",Georgia,serif;color:#6c1f2d}
.momen-teks small{font-size:.82rem;line-height:1.35;opacity:.75}
.momen-panah{font-size:1.8rem;color:#b8934a}
`));

document.head.append(h("style", {}, `
#app:has(.geser){height:100vh;height:100dvh;min-height:0;display:flex;flex-direction:column;gap:10px;overflow:hidden}
.geser-judul{font:400 2.6rem/1.1 "Great Vibes",cursive;color:#7a2634;text-align:center;margin:0}
.geser-arah{align-self:center;display:flex;padding:4px;border-radius:999px;background:#ffffffb3;border:1px solid #c8a46766}
.geser-arah button{border:0;background:none;border-radius:999px;padding:7px 22px;font:600 .85rem "Playfair Display",serif;color:#7a2634;cursor:pointer}
.geser-arah button[aria-pressed=true]{background:#7a2634;color:#fff}
.geser{--l:min(56vw,268px);position:relative;flex:1;min-height:0;display:flex;gap:6px;margin:0 -20px;padding:0 calc((100% + 40px - var(--l)) / 2);overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain}
.geser::-webkit-scrollbar{display:none}
.geser-kartu{position:relative;flex:0 0 var(--l);scroll-snap-align:center;cursor:pointer;opacity:.45;transform:scale(.82);transition:transform .35s cubic-bezier(.22,.8,.24,1),opacity .35s}
.geser-kartu.on{opacity:1;transform:none}
.geser-kartu canvas{position:absolute;inset:0;margin:auto;max-width:calc(100% - 16px);max-height:calc(100% - 24px);border-radius:8px;box-shadow:0 10px 22px #3a2a2040}
.geser-nama{margin:0;min-width:170px;text-align:center;font:600 1.05rem "Playfair Display",serif;color:#264432}
.geser-titik{display:flex;justify-content:center;gap:6px}
.geser-titik i{width:7px;height:7px;border-radius:99px;background:#7a263440;transition:width .3s}
.geser-titik i.on{width:20px;background:#7a2634}
`));

async function pilihBingkai() {
  await Promise.all(["110px 'Great Vibes'", "92px 'Pinyon Script'", "500 32px Cinzel", "700 100px 'Dancing Script'"].map(f => document.fonts.load(f))).catch(() => {});
  await Promise.all([bungaAtas, bungaBawah, ...stikerLucu, gambarStruk, gambarFilm, gambarTiket].map(i => i.decode().catch(() => {})));
  const kartu = FRAMES.map((f, i) => {
    ukur(f);
    const cv = h("canvas", { width: W, height: H }), x = cv.getContext("2d");
    x.fillStyle = "#c9b8a6"; x.fillRect(0, 0, W, H); drawFrame(x, f); f.stiker?.(x, 0);
    return h("div", { className: "geser-kartu", role: "button", tabIndex: 0, "aria-label": f.label, onclick: () => ke(i) }, cv);
  });
  const geser = h("div", { className: "geser" }, kartu);
  const nama = h("p", { className: "geser-nama", "aria-live": "polite" });
  const titik = h("div", { className: "geser-titik", "aria-hidden": "true" }, FRAMES.map(() => h("i")));
  let aktif = Math.max(0, FRAMES.indexOf(draft.frame));
  const tandai = i => {
    aktif = i; draft.frame = FRAMES[i];
    nama.textContent = FRAMES[i].label;
    kartu.forEach((k, n) => k.classList.toggle("on", n === i));
    [...titik.children].forEach((t, n) => t.classList.toggle("on", n === i));
  };
  const posisi = i => kartu[i].offsetLeft - (geser.clientWidth - kartu[i].clientWidth) / 2;
  const ke = i => geser.scrollTo({ left: posisi(Math.max(0, Math.min(i, FRAMES.length - 1))), behavior: "smooth" });
  geser.addEventListener("scroll", () => {
    const tengah = geser.scrollLeft + geser.clientWidth / 2;
    const jarak = kartu.map(k => Math.abs(k.offsetLeft + k.clientWidth / 2 - tengah));
    const i = jarak.indexOf(Math.min(...jarak));
    if (i !== aktif) tandai(i);
  }, { passive: true });
  const arah = [["potret", "Potret"], ["lanskap", "Lanskap"]].map(([id, label]) =>
    h("button", { type: "button", "aria-pressed": String(tegak() === (id === "potret")), onclick: () => { draft.arah = id; pilihBingkai(); } }, label));
  show(back("#/"), h("h2", { className: "geser-judul" }, "Pilih Bingkai"), h("div", { className: "geser-arah" }, arah),
    geser, nama, titik, btn("Pakai Bingkai Ini", kameraFoto));
  geser.scrollLeft = posisi(aktif); tandai(aktif);
}

async function openCamera(audio) {
  stopAll();
  const mine = run;
  const s = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: draft.facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio });
  if (mine !== run) { s.getTracks().forEach(t => t.stop()); return null; } // sudah pindah halaman
  return stream = s;
}
// Cadangan bila kamera di browser gagal: pakai kamera/galeri bawaan HP.
function fileFallback(accept, onFile) {
  const input = h("input", { type: "file", accept, hidden: true, onchange: () => input.files[0] && onFile(input.files[0]) });
  return [btn("Pilih dari HP", () => input.click(), "ghost"), input];
}
const camHelp = () => toast("Kamera tidak bisa dibuka. Izinkan akses, buka di Chrome/Safari, atau pilih dari HP.");

/* ---------- Animasi lucu di layar cetak ---------- */
const svgLucu = isi => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'>${isi}</svg>`);
const muka = "<g fill='#3a2320'><circle cx='15' cy='18' r='2'/><circle cx='25' cy='18' r='2'/></g><path d='M16 23q4 4 8 0' fill='none' stroke='#3a2320' stroke-width='1.8' stroke-linecap='round'/><g fill='#ff7d8f' opacity='.6'><circle cx='11' cy='22' r='2.4'/><circle cx='29' cy='22' r='2.4'/></g>";
const gambarLucu = [
  svgLucu("<path d='M20 37C-6 21 4 2 20 11 36 2 46 21 20 37Z' fill='#ffa8b6'/>" + muka), // hati
  svgLucu([0, 72, 144, 216, 288].map(a => `<circle cx='20' cy='8' r='8' fill='#fff' stroke='#e8c9a0' transform='rotate(${a} 20 20)'/>`).join("") + "<circle cx='20' cy='20' r='12' fill='#ffd966'/>" + muka), // bunga
  svgLucu("<circle cx='20' cy='20' r='17' fill='#b9dcb9'/>" + muka) // gelembung senyum
];
// Stiker lucu yang menempel di bingkai Perangko, bergoyang di layar
const stikerLucu = gambarLucu.map(muat);
FRAMES.find(f => f.id === "perangko").stiker = (x, t) => {
  const [a, b, c] = SLOTS;
  const tempat = [ // x, y, gambar, ukuran
    [a[0], a[1] + a[3], 0, 130], [b[0] + b[2], b[1], 1, 140], [c[0] + c[2], c[1] + c[3], 2, 120],
    [b[0] - 5, b[1] + b[3] * .5, 2, 80], [c[0], c[1] + 10, 1, 100], [W - 75, H - 240, 0, 90], [65, 110, 1, 80]
  ];
  tempat.forEach(([px, py, g, u], i) => {
    const gbr = stikerLucu[g];
    if (!gbr.complete || !gbr.naturalWidth) return;
    const goyang = Math.sin(t / 260 + i * 1.7), denyut = 1 + .08 * Math.sin(t / 200 + i);
    x.save();
    x.translate(px, py + goyang * 9); x.rotate(goyang * .22); x.scale(denyut, denyut);
    x.drawImage(gbr, -u / 2, -u / 2, u, u);
    x.restore();
  });
};

// Animasi printer mencetak hasil foto
function printer(cv) {
  const status = h("span", {}, "Mencetak…");
  cv.addEventListener("animationend", () => { status.textContent = "Selesai ✓"; status.parentElement.classList.add("jadi"); });
  return h("div", { className: "cetak" },
    h("div", { className: "printer" }, h("b"), status, h("u")),
    h("div", { className: "keluar" }, cv));
}

/* ---------- Tampilan kamera ala HP ---------- */
document.head.append(h("style", {}, `
.kam{position:fixed;inset:0;z-index:7;display:grid;grid-template:"atas" auto "layar" minmax(0,1fr) "deret" auto "bawah" auto / minmax(0,1fr);background:#000;color:#fff;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}
.kam-atas{grid-area:atas;display:grid;grid-template-columns:70px 1fr 70px;align-items:center;padding:12px 8px;text-align:center}
.kam-atas .back{color:#fff;margin:0;font-size:.95rem}
.kam-atas h2{margin:0;font:600 1rem sans-serif;color:#ffd60a}
.kam-atas p{margin:2px 0 0;font:400 .75rem sans-serif;color:#ccc}
.kam-layar{grid-area:layar;container-type:size;display:flex;align-items:center;justify-content:center;min-width:0;min-height:0}
.bidik{position:relative;width:100%;width:min(100cqw,100cqh * var(--r));aspect-ratio:var(--r);overflow:hidden;background:#111}
.bidik video{width:100%;height:100%;object-fit:cover;display:block}
.bidik .mirror{transform:scaleX(-1)}
.bidik::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,transparent calc(33.33% - 1px),#ffffff66 33.33%,transparent calc(33.33% + 1px),transparent calc(66.66% - 1px),#ffffff66 66.66%,transparent calc(66.66% + 1px)),linear-gradient(transparent calc(33.33% - 1px),#ffffff66 33.33%,transparent calc(33.33% + 1px),transparent calc(66.66% - 1px),#ffffff66 66.66%,transparent calc(66.66% + 1px))}
.bidik.jepretan::before{content:"";position:absolute;inset:0;background:#fff;z-index:1;animation:kilat .35s ease-out forwards}
@keyframes kilat{to{opacity:0}}
.kam .deret{grid-area:deret;padding:8px 0 0;min-height:52px}
.kam .deret:has(button:only-child){visibility:hidden}
.kam .deret button{height:42px;border-color:#ffffff40;background:#ffffff14;color:#fff}
.kam .deret button.on{border-color:#ffd60a;box-shadow:none}
.kam-bawah{grid-area:bawah;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;justify-items:center;padding:14px 10px 20px}
.kam button.bulat{width:56px;height:56px;padding:0;border:0;border-radius:50%;overflow:hidden;background:#222;color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer}
.bulat img{width:100%;height:100%;object-fit:cover}
.bulat svg{width:30px;height:30px}
.kam button.cekrek{width:78px;height:78px;padding:0;border-radius:50%;border:4px solid #fff;background:#fff;box-shadow:inset 0 0 0 4px #000;cursor:pointer;transition:transform .12s}
.kam button.cekrek:active{transform:scale(.9)}
@media (orientation:landscape) and (max-height:560px){
  .kam{grid-template:"atas layar bawah" minmax(0,1fr) "deret layar bawah" auto / 130px minmax(0,1fr) 110px}
  .kam-atas{display:flex;flex-direction:column;justify-content:center;gap:10px}
  .kam .deret{flex-wrap:wrap;padding:0 6px 10px}
  .kam .deret button{height:30px}
  .kam-bawah{display:flex;flex-direction:column-reverse;justify-content:center;gap:26px;padding:8px}
}
`));
const svgKamera = isi => { const s = h("span", { "aria-hidden": "true", style: "display:contents" }); s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + isi + "</svg>"; return s; };

async function kameraFoto() {
  ukur(draft.frame);
  const jumlah = SLOTS.length, rasio = SLOTS[0][2] / SLOTS[0][3]; // bentuk kotak foto di bingkai
  const foto = [];
  let aktif = 0;
  const v = h("video", { muted: true, playsInline: true });
  const title = h("h2", {});
  const kotak = h("div", { className: "bidik", style: "--r:" + rasio }, v);
  const kecil = (c, i, onclick) => h("button", { type: "button", "aria-label": "Foto " + (i + 1), onclick, style: "aspect-ratio:" + rasio },
    c ? h("img", { src: c.toDataURL("image/jpeg", .8), alt: "" }) : String(i + 1));
  const deret = h("div", { className: "deret" });

  // potong bagian tengah sesuai bentuk foto di bingkai
  const potong = (src, sw, sh, mirror) => {
    const lebar = Math.min(sw, sh * rasio), tinggi = lebar / rasio;
    const c = h("canvas", { width: Math.round(lebar), height: Math.round(tinggi) }), x = c.getContext("2d");
    if (mirror) { x.translate(c.width, 0); x.scale(-1, 1); }
    x.drawImage(src, (sw - lebar) / 2, (sh - tinggi) / 2, lebar, tinggi, 0, 0, c.width, c.height);
    return c;
  };
  const simpan = c => {
    foto[aktif] = c;
    const kosong = Array.from({ length: jumlah }, (_, i) => i).find(i => !foto[i]);
    kosong === undefined ? periksa() : potret(kosong);
  };
  const shutter = h("button", { type: "button", className: "cekrek", "aria-label": "Ambil Foto", onclick: () => {
    if (!v.videoWidth) return toast("Kamera belum siap");
    kotak.classList.remove("jepretan"); void kotak.offsetWidth; kotak.classList.add("jepretan"); // kilat
    simpan(potong(v, v.videoWidth, v.videoHeight, draft.facing === "user"));
  } });
  const fromFile = fileFallback("image/*", async file => {
    try {
      const img = await createImageBitmap(file);
      simpan(potong(img, img.width, img.height));
    } catch { toast("Format foto tidak didukung"); }
    fromFile[1].value = "";
  });
  const nyalakan = async () => {
    v.className = draft.facing === "user" ? "mirror" : "";
    try {
      const s = await openCamera(false);
      if (s) { v.srcObject = s; await v.play(); }
    } catch { if (v.isConnected) camHelp(); }
  };
  const putar = h("button", { type: "button", className: "bulat", "aria-label": "Ganti kamera", onclick: () => { draft.facing = draft.facing === "user" ? "environment" : "user"; nyalakan(); } },
    svgKamera('<path d="M20 11a8 8 0 0 0-14-4.5M4 13a8 8 0 0 0 14 4.5"/><path d="M6 2.5v4.2h4.2M18 21.5v-4.2h-4.2"/>'));
  // tombol bulat di kiri: pilih foto dari galeri HP
  const galeriHp = fromFile[0];
  galeriHp.className = "bulat"; galeriHp.setAttribute("aria-label", "Pilih dari HP");
  const isiGaleri = () => {
    const akhir = foto.filter(Boolean).pop();
    galeriHp.replaceChildren(akhir ? h("img", { src: akhir.toDataURL("image/jpeg", .6), alt: "" })
      : svgKamera('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M4 18l5-5 4 4 3-3 4 4"/>'));
  };
  // 1. ambil foto satu per satu
  function potret(i) {
    const perluNyala = !kotak.isConnected;
    aktif = i;
    title.textContent = `Foto ${i + 1} dari ${jumlah}`;
    deret.replaceChildren(...Array.from({ length: jumlah }, (_, n) => kecil(foto[n], n, () => potret(n))));
    deret.children[i].classList.add("on");
    isiGaleri();
    if (perluNyala) {
      show(h("div", { className: "kam" },
        h("div", { className: "kam-atas" }, back("#/"),
          h("div", {}, title, h("p", {}, tegak() ? "Pegang HP tegak" : "Miringkan HP-mu ↻")), h("span", {})),
        h("div", { className: "kam-layar" }, kotak), deret,
        h("div", { className: "kam-bawah" }, galeriHp, shutter, putar, fromFile[1])));
      nyalakan();
    }
  }
  // 2. cek semua foto, ketuk untuk mengulang satu
  function periksa() {
    stopAll();
    show(back("#/"), h("h2", {}, "Sudah cocok?"), h("p", { className: "center" }, "Ketuk foto yang ingin diulang."),
      h("div", { className: "cek" }, foto.map((c, i) => kecil(c, i, () => potret(i)))),
      h("div", { className: "row" },
        btn("Ulangi Semua", () => { foto.length = 0; potret(0); }, "ghost"),
        btn("Masukkan ke Bingkai", pasang)));
  }
  // 3. baru dimasukkan ke bingkai
  function pasang() {
    ukur(draft.frame);
    const cv = h("canvas", { width: W, height: H }), x = cv.getContext("2d");
    drawFrame(x, draft.frame);
    foto.forEach((c, i) => cover(x, c, c.width, c.height, i));
    const f = draft.frame;
    if (f.stiker) {
      const dasar = h("canvas", { width: W, height: H });
      dasar.getContext("2d").drawImage(cv, 0, 0);
      const gerak = t => { x.drawImage(dasar, 0, 0); ukur(f); f.stiker(x, t); if (cv.isConnected) requestAnimationFrame(gerak); };
      f.stiker(x, 0);
      requestAnimationFrame(gerak);
    }
    show(back("#/"), h("h2", {}, "Hasil fotomu"), printer(cv),
      h("div", { className: "hero" }, h("div", { className: "row" },
        btn("Ganti Foto", periksa, "ghost"),
        btn("Gunakan Foto Ini", () => cv.toBlob(b => { draft.media = b; detail(); }, "image/jpeg", .9)))));
  }
  potret(0);
}

const mime = list => list.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || "";
function record(s, types, maxSec, onTick, onDone, extra = {}) {
  const chunks = [], type = mime(types);
  const r = recorder = new MediaRecorder(s, { ...(type && { mimeType: type }), ...extra });
  let sec = 0;
  r.ondataavailable = e => e.data.size && chunks.push(e.data);
  r.onstop = () => { clearInterval(timer); onDone(new Blob(chunks, { type: r.mimeType || chunks[0]?.type })); };
  r.start(); onTick(0);
  timer = setInterval(() => { onTick(++sec); if (sec >= maxSec) r.stop(); }, 1000);
}

/* ---------- Ukiran emas di dalam video ---------- */
// goresan kaligrafi: kurva yang menipis di kedua ujung. p = [x0,y0, c1x,c1y, c2x,c2y, x,y, ...]
function gores(x, p, tebal) {
  const titik = [];
  for (let i = 0; i + 7 < p.length; i += 6)
    for (let n = 0; n <= 40; n++) {
      const t = n / 40, u = 1 - t;
      titik.push([0, 1].map(k => u * u * u * p[i + k] + 3 * u * u * t * p[i + 2 + k] + 3 * u * t * t * p[i + 4 + k] + t * t * t * p[i + 6 + k]));
    }
  for (let i = 1; i < titik.length; i++) {
    x.lineWidth = .7 + tebal * Math.pow(Math.sin(Math.PI * i / titik.length), .8);
    x.beginPath(); x.moveTo(...titik[i - 1]); x.lineTo(...titik[i]); x.stroke();
  }
}
function daun(x, px, py, sudut, p) {
  x.save(); x.translate(px, py); x.rotate(sudut);
  x.beginPath(); x.moveTo(0, 0);
  x.quadraticCurveTo(p * .5, -p * .3, p, 0);
  x.quadraticCurveTo(p * .5, p * .3, 0, 0);
  x.fill(); x.restore();
}
const bulat = (x, px, py, r) => { x.beginPath(); x.arc(px, py, r, 0, 2 * Math.PI); x.fill(); };
function sudutAtasKiri(x) {
  gores(x, [34, 196, 30, 120, 34, 70, 60, 50, 84, 32, 130, 30, 206, 34], 2.8);
  gores(x, [42, 150, 46, 100, 74, 80, 88, 62, 100, 46, 82, 38, 72, 48, 65, 56, 74, 66, 82, 59], 2);
  gores(x, [60, 50, 50, 42, 40, 40, 30, 30], 1.6);
  daun(x, 50, 108, -1.9, 16); daun(x, 110, 40, .25, 16); bulat(x, 36, 214, 2); bulat(x, 224, 36, 2);
}
const lapisUkiran = document.createElement("canvas");
// mawar diwarnai emas supaya tampak seperti ukiran timbul
function mawarEmas(img) {
  const c = h("canvas", { width: img.naturalWidth, height: img.naturalHeight }), x = c.getContext("2d");
  x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  const warna = [[74, 48, 14], [156, 112, 44], [212, 172, 92], [255, 240, 196]]; // gelap ke terang
  for (let i = 0; i < p.length; i += 4) {
    const terang = (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) / 255;
    const t = Math.min(2.999, Math.max(0, (terang - .08) * 1.25) * 3), n = t | 0;
    for (let k = 0; k < 3; k++) p[i + k] = warna[n][k] + (warna[n + 1][k] - warna[n][k]) * (t - n);
  }
  x.putImageData(d, 0, 0);
  return c;
}
function buatUkiran(W, H) {
  const c = lapisUkiran, x = c.getContext("2d");
  c.width = W; c.height = H;
  const T = W / 2; // garis tengah
  const bayang = x.createLinearGradient(0, H - 460, 0, H);
  bayang.addColorStop(0, "#0000"); bayang.addColorStop(1, "#000c");
  x.fillStyle = bayang; x.fillRect(0, H - 460, W, 460);
  const emas = x.createLinearGradient(0, 0, W, H);
  emas.addColorStop(0, "#f6e6bb"); emas.addColorStop(.3, "#cda85f"); emas.addColorStop(.55, "#f8e9c0");
  emas.addColorStop(.8, "#c9a256"); emas.addColorStop(1, "#f1dca4");
  x.fillStyle = x.strokeStyle = emas; x.lineCap = "round";
  x.shadowColor = "#0007"; x.shadowBlur = 4; x.shadowOffsetY = 1;
  x.lineWidth = 1.2; x.strokeRect(18, 18, W - 36, H - 36);
  const cermin = gambar => { gambar(x); x.save(); x.translate(W, 0); x.scale(-1, 1); gambar(x); x.restore(); };
  cermin(sudutAtasKiri);
  // sulur halus di bawah nama
  cermin(x => {
    x.save(); x.translate(T - 360, H - 1280);
    gores(x, [356, 1222, 310, 1204, 270, 1244, 200, 1236, 160, 1231, 150, 1206, 172, 1200, 188, 1197, 194, 1214, 182, 1216], 3);
    gores(x, [320, 1232, 280, 1256, 240, 1254, 205, 1242], 1.8);
    daun(x, 268, 1240, 2.5, 18); daun(x, 236, 1244, .6, 18);
    x.restore();
  });
  // rangkaian mawar emas di kedua pojok bawah
  if (bungaBawah.naturalWidth) {
    const mawar = mawarEmas(bungaBawah), w = 250, t = w * mawar.height / mawar.width;
    cermin(x => { x.save(); x.translate(250, 0); x.scale(-1, 1); x.drawImage(mawar, 0, H - t - 6, w, t); x.restore(); });
  }
  daun(x, T, H - 58, -Math.PI / 2, 24); daun(x, T, H - 58, -2.35, 16); daun(x, T, H - 58, -.79, 16); bulat(x, T, H - 44, 3);
  x.textAlign = "center"; x.fillStyle = "#f3dfae";
  x.letterSpacing = "8px";
  x.font = "500 21px Cinzel, serif"; x.fillText("THE WEDDING OF", T + 4, H - 268);
  if (C.tanggal) { x.font = "500 18px Cinzel, serif"; x.fillText(C.tanggal, T + 4, H - 146, 440); }
  x.letterSpacing = "0px";
  x.fillStyle = "#fffaf0";
  x.font = "88px 'Pinyon Script', cursive"; x.fillText(C.nama, T, H - 185, 540);
}
function gambarVideo(x, v, mirror) {
  const { width: W, height: H } = x.canvas;
  x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
  if (v.videoWidth) {
    const s = Math.max(W / v.videoWidth, H / v.videoHeight), w = v.videoWidth * s, t = v.videoHeight * s;
    x.save();
    if (mirror) { x.translate(W, 0); x.scale(-1, 1); }
    x.drawImage(v, (W - w) / 2, (H - t) / 2, w, t);
    x.restore();
  }
  x.drawImage(lapisUkiran, 0, 0);
}

document.head.append(h("style", {}, `
.bidik.polos::after{display:none}
.bidik canvas{width:100%;height:100%;display:block}
.kam .kam-pilih{grid-area:deret;display:flex;justify-content:center;gap:6px;padding-top:8px}
.kam .kam-pilih button{padding:6px 14px;border:0;border-radius:999px;background:none;color:#fff;font:600 .8rem sans-serif;letter-spacing:1px;cursor:pointer}
.kam .kam-pilih button[aria-pressed=true]{background:#ffffff1f;color:#ffd60a}
.kam button:disabled{opacity:.35}
.kam-atas p.merekam{display:inline-block;padding:2px 10px;border-radius:6px;background:#ff3b30;color:#fff;font-weight:600}
.kam button.cekrek.video{position:relative;background:#ff3b30}
.kam button.cekrek.video.merekam{background:#000}
.cekrek.video.merekam::after{content:"";position:absolute;inset:20px;border-radius:7px;background:#ff3b30}
@media (orientation:landscape) and (max-height:560px){.kam .kam-pilih{flex-direction:column;align-items:center;padding:0 0 10px}}
`));

async function kameraVideo() {
  await Promise.all(["96px 'Pinyon Script'", "500 34px Cinzel"].map(f => document.fonts.load(f))).catch(() => {});
  await bungaBawah.decode().catch(() => {});
  const lanskap = draft.arahVideo === "lanskap";
  const [W, H] = lanskap ? [1280, 720] : [720, 1280];
  buatUkiran(W, H);
  const v = h("video", { muted: true, playsInline: true });
  const cv = h("canvas", { width: W, height: H }), x = cv.getContext("2d");
  const bisaBingkai = !!cv.captureStream;
  const badge = h("p", {}, `maks ${C.maksVideoDetik} dtk`);
  const done = blob => { draft.media = blob; stopAll(); detail(); };
  const arah = [["potret", "▯ Potret"], ["lanskap", "▭ Lanskap"]].map(([id, label]) =>
    h("button", { type: "button", "aria-pressed": String(lanskap === (id === "lanskap")), onclick: () => { draft.arahVideo = id; stopAll(); kameraVideo(); } }, label));
  const rec = h("button", { type: "button", className: "cekrek video", "aria-label": "Mulai rekam", onclick: () => {
    if (recorder?.state === "recording") return recorder.stop();
    if (!stream || !v.videoWidth) return toast("Kamera belum siap");
    rec.classList.add("merekam"); rec.setAttribute("aria-label", "Selesai rekam"); badge.className = "merekam";
    [...arah, putar, fromFile[0]].forEach(t => t.disabled = true); // ukuran & kamera tidak boleh berubah saat merekam
    // yang direkam adalah canvas (video + bingkai) ditambah suara mikrofon
    const rekaman = bisaBingkai ? new MediaStream([...cv.captureStream(30).getVideoTracks(), ...stream.getAudioTracks()]) : stream;
    record(rekaman, ["video/mp4", "video/webm;codecs=vp8,opus", "video/webm"], C.maksVideoDetik,
      s => badge.textContent = `● ${s} / ${C.maksVideoDetik} dtk`, done, { videoBitsPerSecond: 1800000 });
  } });
  const fromFile = fileFallback("video/*", f => {
    if (f.size > 25e6 || !/mp4|webm|quicktime/.test(f.type)) return toast("Pilih video MP4/MOV/WebM maksimal 25 MB");
    done(f);
  });
  const galeriHp = fromFile[0];
  galeriHp.className = "bulat"; galeriHp.setAttribute("aria-label", "Pilih dari HP");
  galeriHp.replaceChildren(svgKamera('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M4 18l5-5 4 4 3-3 4 4"/>'));
  const nyalakan = async () => {
    try {
      const s = await openCamera(true);
      if (s) { v.srcObject = s; await v.play(); }
    } catch { if (cv.isConnected) camHelp(); }
  };
  const putar = h("button", { type: "button", className: "bulat", "aria-label": "Ganti kamera", onclick: () => { draft.facing = draft.facing === "user" ? "environment" : "user"; nyalakan(); } },
    svgKamera('<path d="M20 11a8 8 0 0 0-14-4.5M4 13a8 8 0 0 0 14 4.5"/><path d="M6 2.5v4.2h4.2M18 21.5v-4.2h-4.2"/>'));
  show(h("div", { className: "kam" },
    h("div", { className: "kam-atas" }, back("#/"),
      h("div", {}, h("h2", {}, "Rekam ucapan"), badge, lanskap && h("p", {}, "Miringkan HP-mu ↻")), h("span", {})),
    h("div", { className: "kam-layar" }, h("div", { className: "bidik polos", style: "--r:" + W / H }, cv)),
    bisaBingkai && h("div", { className: "kam-pilih" }, arah),
    h("div", { className: "kam-bawah" }, galeriHp, rec, putar, fromFile[1])));
  const gambar = () => {
    if (!cv.isConnected) return;
    gambarVideo(x, v, draft.facing === "user");
    requestAnimationFrame(gambar);
  };
  gambar();
  await nyalakan();
}

function tulis() {
  const t = h("textarea", { rows: 7, maxLength: 500, placeholder: "Selamat menempuh hidup baru…", value: draft.message || "" });
  show(back("#/"), h("h2", {}, "Tulis ucapan & doa"), t,
    btn("Lanjut", () => { draft.message = t.value.trim(); draft.message ? detail() : toast("Ucapannya masih kosong"); }));
}

/* ---------- Voice note ala chat ---------- */
document.head.append(h("style", {}, `
.vn{display:flex;flex-direction:column;gap:10px}
.vn-pil{display:flex;align-items:center;gap:12px;padding:12px 18px;border-radius:999px;background:#2b2326;color:#fff;box-shadow:inset 0 1px 1px #ffffff40,0 8px 20px #0003}
.vn-pil b{font:600 1.05rem sans-serif;font-variant-numeric:tabular-nums;min-width:40px}
.vn-pil canvas{flex:1;min-width:0;height:36px}
.vn-aksi{display:flex;justify-content:space-between;align-items:center;padding:0 6px}
.vn button:where(:not(.btn)){flex:none;width:52px;height:52px;padding:0;border:1px solid #ffffff40;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;color:#fff;background:#4a4044}
.vn button svg{width:26px;height:26px}
.vn .vn-hapus{background:#5a2a34;color:#ff5a6e}
.vn .vn-oke{background:#25d366;color:#10210f}
.vn .vn-putar{width:36px;height:36px;background:none;border:0}
.vn-pil .vn-hapus{width:38px;height:38px}
`));
function ikonSuara(nama) {
  const s = h("span", { "aria-hidden": "true", style: "display:contents" });
  s.innerHTML = '<svg viewBox="0 0 24 24">' + {
    hapus: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',
    jeda: '<path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>',
    putar: '<path fill="currentColor" d="M7 4v16l13-8z"/>',
    rekam: '<circle fill="#ff5a6e" cx="12" cy="12" r="7"/>',
    kirim: '<path fill="currentColor" d="M3 4l19 8-19 8 3-7 8-1-8-1z"/>'
  }[nama] + "</svg>";
  return s;
}
// garis-garis gelombang suara; bagian yang sudah diputar berwarna hijau
function garisSuara(cv, data, maju = 0) {
  const x = cv.getContext("2d"), n = cv.width / 10;
  x.clearRect(0, 0, cv.width, cv.height);
  data.slice(-n).forEach((v, i, a) => {
    const t = Math.max(6, v * cv.height);
    x.fillStyle = i / a.length < maju ? "#25d366" : "#d7d2d4";
    x.fillRect(i * 10 + 2, (cv.height - t) / 2, 5, t);
  });
}
const menit = d => Math.floor(d / 60) + ":" + String(Math.floor(d % 60)).padStart(2, "0");
let audioCtx;
function voiceNote() {
  const wadah = h("div", { className: "vn" });
  const tombol = (nama, label, onclick, kelas = "") => h("button", { type: "button", className: kelas, "aria-label": label, onclick }, ikonSuara(nama));
  const kanvas = () => h("canvas", { width: 480, height: 72 });
  const awal = () => {
    draft.audio = null;
    wadah.replaceChildren(btn("🎙️ Rekam Voice Note (opsional)", mulai, "ghost"));
  };
  async function mulai() {
    try {
      stopAll();
      audioCtx?.close();
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = Ctx ? new Ctx() : null; // dibuat saat tombol ditekan (wajib di iPhone)
      const mine = run, s = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (mine !== run) return s.getTracks().forEach(t => t.stop());
      stream = s;
      let analis, sampel;
      if (audioCtx) {
        analis = audioCtx.createAnalyser(); analis.fftSize = 512;
        audioCtx.createMediaStreamSource(s).connect(analis);
        audioCtx.resume();
        sampel = new Uint8Array(analis.fftSize);
      }
      const chunks = [], type = mime(["audio/mp4", "audio/webm"]), level = [];
      const r = recorder = new MediaRecorder(s, type ? { mimeType: type } : {});
      let detik = 0;
      const waktu = h("b", {}, "0:00"), cv = kanvas();
      r.ondataavailable = e => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        const blob = new Blob(chunks, { type: r.mimeType || chunks[0]?.type });
        stopAll(); audioCtx?.close(); audioCtx = null;
        selesai(blob, level, detik);
      };
      const jeda = tombol("jeda", "Jeda", () => {
        const lanjut = r.state === "paused";
        lanjut ? r.resume() : r.pause();
        jeda.replaceChildren(ikonSuara(lanjut ? "jeda" : "rekam"));
        jeda.setAttribute("aria-label", lanjut ? "Jeda" : "Lanjut rekam");
      });
      wadah.replaceChildren(h("div", { className: "vn-pil" }, waktu, cv), h("div", { className: "vn-aksi" },
        tombol("hapus", "Hapus rekaman", () => { r.onstop = null; stopAll(); audioCtx?.close(); audioCtx = null; awal(); }, "vn-hapus"),
        jeda, tombol("kirim", "Selesai", () => r.stop(), "vn-oke")));
      r.start();
      timer = setInterval(() => {
        if (r.state !== "recording") return;
        detik += .1;
        let keras = .1;
        if (analis) {
          analis.getByteTimeDomainData(sampel);
          keras = Math.min(1, Math.sqrt(sampel.reduce((a, v) => a + ((v - 128) / 128) ** 2, 0) / sampel.length) * 4);
        }
        level.push(keras); garisSuara(cv, level); waktu.textContent = menit(detik);
        if (detik >= C.maksSuaraDetik) r.stop();
      }, 100);
    } catch { toast("Mikrofon tidak bisa dibuka. Izinkan aksesnya di browser."); }
  }
  function selesai(blob, level, detik) {
    draft.audio = blob;
    const suara = h("audio", { src: URL.createObjectURL(blob) }), cv = kanvas(), waktu = h("b", {}, menit(detik));
    // ringkas seluruh rekaman jadi 48 garis
    const ringkas = Array.from({ length: 48 }, (_, i) => level[Math.floor(i * level.length / 48)] || .1);
    const putar = tombol("putar", "Putar", () => suara.paused ? suara.play() : suara.pause(), "vn-putar");
    const ganti = nama => putar.replaceChildren(ikonSuara(nama));
    suara.onplay = () => ganti("jeda");
    suara.onpause = () => ganti("putar");
    suara.ontimeupdate = () => garisSuara(cv, ringkas, suara.currentTime / detik);
    suara.onended = () => { suara.currentTime = 0; garisSuara(cv, ringkas); };
    wadah.replaceChildren(h("div", { className: "vn-pil" }, putar, cv, waktu,
      tombol("hapus", "Hapus rekaman", () => { suara.pause(); awal(); }, "vn-hapus")));
    garisSuara(cv, ringkas);
  }
  awal();
  return [wadah];
}
function detail() {
  stopAll();
  draft.audio = null;
  const media = draft.type === "photo" ? h("img", { className: "media", alt: "Pratinjau foto", src: URL.createObjectURL(draft.media) })
    : draft.type === "video" ? h("video", { className: "media", controls: true, playsInline: true, src: URL.createObjectURL(draft.media) })
    : h("div", { className: "card" }, draft.message);
  const name = h("input", { maxLength: 60, placeholder: "Namamu (wajib)", autocomplete: "name", value: guest });
  const caption = draft.type !== "wishes" && h("input", { maxLength: 500, placeholder: "Tulis ucapan & doa (opsional)" });
  const send = btn("Unggah Momen", async () => {
    if (!name.value.trim()) return toast("Isi namamu dulu ya");
    if (recorder && recorder.state !== "inactive") return toast("Selesaikan voice note dulu");
    send.disabled = true; send.textContent = "Mengunggah…";
    try {
      await Store.save({
        id: draft.id, type: draft.type, guest_name: name.value.trim(),
        message: caption ? caption.value.trim() : draft.message,
        visibility: "public"
      }, { media: draft.media || null, audio: draft.audio });
      sukses();
    } catch (e) {
      console.error(e);
      send.disabled = false; send.textContent = "Coba Unggah Lagi";
      toast("Gagal mengunggah. Cek sinyal lalu coba lagi.");
    }
  });
  show(back("#/"), h("h2", {}, "Lengkapi & unggah"), media, name, caption,
    draft.type !== "wishes" && voiceNote(), send);
}

function sukses() {
  const ext = draft.media?.type.includes("jpeg") ? "jpg" : draft.media?.type.includes("webm") ? "webm" : "mp4";
  show(h("div", { className: "hero center" }, ornament(),
    h("div", { className: "couple" }, "Terima kasih!"),
    h("p", {}, "Kenanganmu sudah tersimpan."),
    draft.media && h("a", { className: "btn ghost", href: URL.createObjectURL(draft.media), download: `kenangan.${ext}` }, "Unduh punyaku"),
    link("Lihat Galeri", "#/feed"), link("Buat lagi", "#/buat", "ghost")));
}

/* ---------- Galeri ---------- */
document.head.append(h("style", {}, `
dialog.fv{width:min(430px,94vw);max-height:92dvh;padding:0;border-radius:24px;overflow:hidden;background:#fbf6ec;color:#3a1018;box-shadow:0 24px 60px #2a070d80,0 0 0 1px #d4af6655;animation:fvMasuk .4s cubic-bezier(.22,.8,.24,1)}
dialog.fv[open]{display:flex;flex-direction:column;gap:0}
dialog.fv::backdrop{background:#2a070d99;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.fv-dalam{overflow-y:auto;scrollbar-width:none;display:flex;flex-direction:column}
.fv-dalam::-webkit-scrollbar{display:none}
.fv-kepala{display:flex;align-items:center;gap:12px;padding:14px 14px 12px 16px}
.fv-avatar{flex:none;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#8e2138,#5f0f22);color:#fff;font:600 1.1rem "Playfair Display",Georgia,serif;box-shadow:0 0 0 2px #fbf6ec,0 0 0 3.5px #d4af66}
.fv-kepala>div{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.fv-kepala strong{font:600 1.05rem "Playfair Display",Georgia,serif;color:#3a1018;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fv-kepala small{font:500 .62rem "Cinzel",Georgia,serif;letter-spacing:3px;color:#a98443;text-transform:uppercase}
.fv-tutup{flex:none;width:36px;height:36px;padding:0;border:0;border-radius:50%;background:#7a263414;color:#7a2634;cursor:pointer;display:grid;place-items:center}
.fv-tutup svg{width:18px;height:18px}
.fv-media{position:relative;display:flex;justify-content:center;background:#1a0d10;overflow:hidden;isolation:isolate;flex:none}
.fv-media::before{content:"";position:absolute;inset:-20px;background:var(--bg) center/cover;filter:blur(22px) brightness(.7);z-index:-1}
.fv-media.vid::before{display:none}
.fv-media img,.fv-media video{display:block;max-width:100%;max-height:46dvh;width:auto;height:auto;object-fit:contain}
.fv-suara{display:flex;align-items:center;gap:10px;margin:14px 16px 0;padding:8px 12px;border-radius:999px;background:#7a263410;border:1px solid #d4af6666}
.fv-suara span{font-size:.8rem;white-space:nowrap;color:#7a2634}
.fv-suara audio{flex:1;min-width:0;height:34px}
.fv-isi{margin:14px 20px 0;font:italic 500 1.3rem/1.4 "Cormorant","Cormorant Garamond",Georgia,serif;color:#3a1018;white-space:pre-wrap;overflow-wrap:anywhere}
.fv-isi::before{content:"“";color:#d4af66;margin-right:2px}.fv-isi::after{content:"”";color:#d4af66;margin-left:2px}
.fv-aksi{display:flex;gap:10px;margin:16px 16px calc(16px + env(safe-area-inset-bottom))}
.fv-aksi .fv-unduh{flex:1;margin:0}
.fv-cetak{flex:none;display:flex;align-items:center;justify-content:center;gap:8px;padding:13px 20px;border-radius:999px;border:1.5px solid #8e2138;background:none;color:#7a2634;font:600 .95rem "Playfair Display",Georgia,serif;cursor:pointer}
.fv-cetak svg{width:20px;height:20px}
.fv-unduh{display:flex;align-items:center;justify-content:center;gap:8px;margin:16px 16px calc(16px + env(safe-area-inset-bottom));padding:13px;border-radius:999px;text-decoration:none;color:#fff;font:600 .95rem "Playfair Display",Georgia,serif;background:linear-gradient(180deg,#9a2c44,#6a1428);box-shadow:inset 0 1px 1px #ffffff55,0 8px 18px #6a142845}
.fv-unduh svg{width:20px;height:20px}
@keyframes fvMasuk{from{opacity:0;transform:translateY(16px) scale(.96)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){dialog.fv{animation:none}}
`));
function full(r) {
  const nama = r.guest_name || "Tamu";
  const media = (r.type === "photo" || r.type === "video") && h("div", { className: "fv-media" + (r.type === "video" ? " vid" : "") },
    r.type === "photo" ? h("img", { src: r.mediaUrl, alt: "Foto dari " + nama })
      : h("video", { src: r.mediaUrl, controls: true, playsInline: true }));
  if (media && r.type === "photo") media.style.setProperty("--bg", `url("${r.mediaUrl}")`);
  const d = h("dialog", { className: "fv", onclose: () => d.remove(), onclick: e => { if (e.target === d) d.close(); } },
    h("div", { className: "fv-dalam" },
      h("div", { className: "fv-kepala" },
        h("span", { className: "fv-avatar", "aria-hidden": "true" }, nama[0].toUpperCase()),
        h("div", {}, h("strong", {}, nama), h("small", {}, "Wedding Memories")),
        h("button", { type: "button", className: "fv-tutup", "aria-label": "Tutup", onclick: () => d.close() }, svgKamera('<path d="M6 6l12 12M18 6L6 18"/>'))),
      media,
      r.audioUrl && h("div", { className: "fv-suara" }, h("span", {}, "🎙️ Pesan suara"), h("audio", { controls: true, src: r.audioUrl })),
      r.message && h("p", { className: "fv-isi" }, r.message),
      r.mediaUrl && h("div", { className: "fv-aksi" },
        h("a", { className: "fv-unduh", download: "kenangan", href: Store.live ? r.mediaUrl + "&download=" : r.mediaUrl },
          svgKamera('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'), r.type === "photo" ? "Simpan Foto" : "Simpan Video"),
        r.type === "photo" && h("button", { type: "button", className: "fv-cetak", onclick: () => cetakFoto(r) },
          svgKamera(IKON_PRINTER), "Cetak"))));
  document.body.append(d); d.showModal();
}

/* ---------- Cetak foto langsung dari web (2R, 3R, 4R) ---------- */
const IKON_PRINTER = '<path d="M7 9V3h10v6"/><path d="M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/>';
const KERTAS = { "2R": [63.5, 88.9, "2,5 × 3,5 in"], "3R": [88.9, 127, "3,5 × 5 in"], "4R": [101.6, 152.4, "4 × 6 in"] }; // lebar, tinggi (mm)
const gayaHalaman = h("style");
document.head.append(gayaHalaman, h("style", {}, `
@media screen{#cetak{display:none}}
@media print{
  body>*:not(#cetak){display:none!important}
  html,body{margin:0!important;padding:0!important;background:#fff!important}
  #cetak{display:flex;position:fixed;inset:0;background:#fff}
  #cetak .sel{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:1.5mm}
  #cetak .sel+.sel{border-left:.2mm dashed #cfcfcf}
  #cetak img{max-width:100%;max-height:100%;object-fit:contain;display:block}
  #cetak.penuh .sel{padding:0}
  #cetak.penuh img{width:100%;height:100%;max-width:none;max-height:none;object-fit:cover}
}
.cp-pratinjau{display:flex;flex-direction:column;align-items:center;gap:8px;padding:6px 16px 10px;background:#f0e7d8}
.cp-kertas{display:flex;background:#fff;box-shadow:0 6px 16px #2a070d40,0 0 0 1px #00000014;overflow:hidden;margin-top:10px}
.cp-kertas .sel{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;padding:4%;overflow:hidden}
.cp-kertas .sel+.sel{border-left:1px dashed #d4d4d4}
.cp-kertas.penuh .sel{padding:0}
.cp-kertas img{max-width:100%;max-height:100%;display:block}
.cp-kertas.penuh img{width:100%;height:100%;max-width:none;max-height:none}
.cp-label{font:600 .8rem "Playfair Display",Georgia,serif;color:#7a2634}
.cp-grup{display:flex;flex-direction:column;gap:6px;margin:12px 16px 0}
.cp-grup>span{font:500 .62rem "Cinzel",Georgia,serif;letter-spacing:3px;color:#a98443;text-transform:uppercase}
.cp-chips{display:flex;gap:6px;flex-wrap:wrap}
.cp-chips button{flex:1;min-width:0;padding:9px 6px;border-radius:12px;border:1px solid #d4af66;background:#fffdf8;color:#7a2634;font:600 .85rem "Playfair Display",Georgia,serif;cursor:pointer}
.cp-chips button small{display:block;font:400 .66rem sans-serif;color:#8a6a5a;margin-top:2px}
.cp-chips button[aria-pressed=true]{background:#7a2634;border-color:#7a2634;color:#fff}
.cp-chips button[aria-pressed=true] small{color:#f1d9d9}
.cp-tips{margin:14px 18px 0;font-size:.78rem;line-height:1.5;color:#6f5a50}
button.fv-unduh{border:0;cursor:pointer;margin:16px 16px calc(16px + env(safe-area-inset-bottom));width:calc(100% - 32px);position:sticky;bottom:calc(12px + env(safe-area-inset-bottom));z-index:2}
`));
function jalankanCetak(r, st) {
  const [w0, t0] = KERTAS[st.ukuran], [w, t] = st.arah === "datar" ? [t0, w0] : [w0, t0];
  gayaHalaman.textContent = `@page{size:${w}mm ${t}mm;margin:0}`;
  document.getElementById("cetak")?.remove();
  const wadah = h("div", { id: "cetak", className: st.isi === "penuh" ? "penuh" : "" },
    ...Array.from({ length: st.salinan }, () => h("div", { className: "sel" }, h("img", { src: r.mediaUrl, alt: "" }))));
  document.body.append(wadah);
  return new Promise(selesai => {
    const bersih = () => { wadah.remove(); removeEventListener("afterprint", bersih); selesai(); };
    addEventListener("afterprint", bersih);
    Promise.all([...wadah.querySelectorAll("img")].map(i => i.decode().catch(() => {}))).then(() => setTimeout(() => { print(); setTimeout(selesai, 3000); }, 60));
  });
}
async function cetakFoto(r) {
  const img = new Image();
  img.src = r.mediaUrl;
  try { await img.decode(); } catch { return toast("Foto belum bisa dimuat"); }
  const rasio = img.naturalWidth / img.naturalHeight, kembar = rasio < .55;
  const st = { ukuran: "4R", arah: rasio >= 1 ? "datar" : "tegak", isi: "utuh", salinan: kembar ? 2 : 1 };
  const ukuranKertas = () => { const [w, t] = KERTAS[st.ukuran]; return st.arah === "datar" ? [t, w] : [w, t]; };
  const sel = () => Array.from({ length: st.salinan }, () => h("div", { className: "sel" }, h("img", { src: r.mediaUrl, alt: "" })));
  const kertas = h("div", { className: "cp-kertas" }), label = h("span", { className: "cp-label" });
  const refresh = () => {
    const [w, t] = ukuranKertas();
    kertas.className = "cp-kertas" + (st.isi === "penuh" ? " penuh" : "");
    kertas.style.cssText = `aspect-ratio:${w}/${t};` + (w > t ? "width:min(100%,290px)" : "height:min(250px,34dvh)");
    kertas.replaceChildren(...sel());
    label.textContent = `${st.ukuran} · ${KERTAS[st.ukuran][2]} · ${st.arah === "datar" ? "mendatar" : "tegak"}`;
    [...d.querySelectorAll(".cp-chips")].forEach(g => [...g.children].forEach(b => b.setAttribute("aria-pressed", String(st[g.dataset.k] === b.dataset.v))));
  };
  const pilih = (k, daftar) => h("div", { className: "cp-chips", "data-k": k }, daftar.map(([v, teks, kecil]) =>
    h("button", { type: "button", "data-v": String(v), onclick: () => { st[k] = typeof daftar[0][0] === "number" ? +v : v; refresh(); } }, teks, kecil && h("small", {}, kecil))));
  const cetak = () => jalankanCetak(r, st);
  const d = h("dialog", { className: "fv", onclose: () => d.remove(), onclick: e => { if (e.target === d) d.close(); } },
    h("div", { className: "fv-dalam" },
      h("div", { className: "fv-kepala" },
        h("div", {}, h("strong", {}, "Cetak Foto"), h("small", {}, "Pilih ukuran kertas")),
        h("button", { type: "button", className: "fv-tutup", "aria-label": "Tutup", onclick: () => d.close() }, svgKamera('<path d="M6 6l12 12M18 6L6 18"/>'))),
      h("div", { className: "cp-pratinjau" }, kertas, label),
      h("div", { className: "cp-grup" }, h("span", {}, "Ukuran kertas"),
        pilih("ukuran", Object.entries(KERTAS).map(([k, v]) => [k, k, v[2]]))),
      h("div", { className: "cp-grup" }, h("span", {}, "Arah kertas"), pilih("arah", [["tegak", "Tegak"], ["datar", "Mendatar"]])),
      h("div", { className: "cp-grup" }, h("span", {}, "Posisi foto"), pilih("isi", [["utuh", "Utuh", "ada tepi putih"], ["penuh", "Penuh", "sedikit terpotong"]])),
      kembar && h("div", { className: "cp-grup" }, h("span", {}, "Jumlah di kertas"), pilih("salinan", [[1, "1 strip"], [2, "2 strip", "potong di tengah"]])),
      h("p", { className: "cp-tips" }, "Di jendela cetak: pilih printer dan ukuran kertas yang sama (mis. 4R atau 4×6 in), margin “Tidak ada”, skala 100%, dan matikan header & footer."),
      h("button", { type: "button", className: "fv-unduh", onclick: cetak }, svgKamera(IKON_PRINTER), "Cetak Sekarang")));
  document.body.append(d); d.showModal(); refresh();
}
document.head.append(h("style", {}, `.card>strong{display:block;margin-top:8px;font-size:1.05rem}.card>strong+p{margin:2px 0 0}`));
function card(r) {
  return h("button", { className: "card", type: "button", onclick: () => full(r) },
    r.type === "photo" && h("img", { className: "media", src: r.mediaUrl, alt: "", loading: "lazy" }),
    r.type === "video" && h("video", { className: "media", src: r.mediaUrl + "#t=0.1", muted: true, playsInline: true, preload: "metadata" }),
    h("strong", {}, `${r.type === "video" ? "▶ " : ""}${r.audioUrl ? "🎙️ " : ""}${r.guest_name}`),
    r.message && h("p", {}, r.message),
    r.visibility === "private" && h("small", {}, " (privat)"));
}
async function galeri(view, all) {
  const mine = run, box = h("div", {}, "Memuat…");
  const tab = (id, label) => h("a", { href: "#/" + id, className: view === id ? "on" : "" }, label);
  show(back("#/"), h("h2", {}, all ? "Semua kenangan" : "Kenangan"),
    !all && h("nav", { className: "tabs" }, tab("feed", "Semua"), tab("buku", "Buku Tamu"), tab("dinding", "Dinding Foto")),
    box, all && Store.live && btn("Keluar", async () => { await Store.logout(); admin(); }, "ghost"),
    !all && h("div", { className: "fab" }, link("📸 Buat kenangan", "#/buat")));
  try {
    let rows = await Store.list(all);
    if (mine !== run) return;
    if (view === "buku") rows = rows.filter(r => r.message);
    if (view === "dinding") rows = rows.filter(r => r.type !== "wishes");
    box.className = view === "buku" ? "hero" : "grid";
    box.replaceChildren(...(rows.length ? rows.map(card) : [h("p", {}, "Belum ada kenangan. Jadilah yang pertama!")]));
  } catch (e) { console.error(e); box.textContent = "Galeri gagal dimuat. Coba muat ulang."; }
}

async function admin() {
  const mine = run;
  let ok = false;
  try { ok = await Store.loggedIn(); } catch { toast("Gagal terhubung"); }
  if (mine !== run) return;
  if (ok) return galeri("admin", true);
  const email = h("input", { type: "email", placeholder: "Email" }), pass = h("input", { type: "password", placeholder: "Kata sandi" });
  show(back("#/"), h("h2", {}, "Masuk untuk mempelai"), email, pass, btn("Masuk", async () => {
    try { await Store.login(email.value, pass.value); galeri("admin", true); }
    catch { toast("Email atau kata sandi salah"); }
  }));
}

function pengantin() {
  show(back("#/"), h("div", { className: "couple" }, C.nama),
    C.galeriPengantin.map(src => h("img", { className: "media", src, alt: "Foto pengantin" })));
}

async function qr() {
  const url = C.linkAcara || location.href.split("#")[0];
  const box = h("div", { id: "qr" });
  show(back("#/"), h("div", { className: "couple" }, C.nama),
    h("p", { className: "center" }, "Pindai untuk meninggalkan kenangan"), box, h("p", { className: "center" }, url));
  try {
    await Store.load("https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js");
    new QRCode(box, { text: url, width: 260, height: 260, colorDark: "#14355e" });
  } catch (e) { box.textContent = e.message; }
}

// Ikon garis untuk menu galeri
const ikon = nama => {
  const s = document.createElement("span");
  s.className = "ikon";
  s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + {
    tambah: '<path d="M12 4v16M4 12h16"/>',
    rumah: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
    reels: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M3 8.5h18M8 3l3 5.5M14 3l3 5.5M10 12v6l5-3z"/>',
    kamera: '<path d="M4 7h3.5L9 4.5h6L16.5 7H20a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="4"/>',
    kotak: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>',
    pesawat: '<path d="M22 3 9.5 10M22 3l-7.5 18-5-11L2 6.5z"/>'
  }[nama] + "</svg>";
  return s;
};

// Pilihan foto atau video dari tombol +
function tambah() {
  const mulai = type => setTimeout(() => { // jeda agar gelombangnya terlihat
    if (!d.open) return;
    d.close(); stopAll();
    draft = { id: crypto.randomUUID(), type, facing: "user", frame: FRAMES[0] };
    type === "photo" ? pilihBingkai() : kameraVideo();
  }, 350);
  const opsi = (gambar, label, type) => btn([ikon(gambar), label], () => mulai(type), "ghost opsi");
  const d = h("dialog", { className: "lembar", onclose: () => d.remove() },
    h("h3", {}, "Silahkan pilih"),
    opsi("kamera", "Foto", "photo"),
    opsi("reels", "Video", "video"),
    btn("Batal", () => d.close(), "ghost"));
  document.body.append(d);
  d.showModal();
}

/* ---------- Galeri ala profil media sosial ---------- */
async function profil() {
  const mine = run;
  let rows = [], aktif = "post";
  const inisial = C.nama.split("&").map(s => s.trim()[0]).join("&");
  const angka = label => { const b = h("b", {}, "0"); return { b, el: h("div", {}, b, h("span", {}, label)) }; };
  const post = angka("posts"), reel = angka("reels"), wish = angka("wishes");
  const isi = h("div", {}, "Memuat…"), cerita = h("div", { className: "ig-cerita" });
  const jenis = { post: r => r.type === "photo", reels: r => r.type === "video", wishes: r => r.message };
  const tabs = [["post", "kotak", "Posts"], ["reels", "reels", "Reels"], ["wishes", "pesawat", "Ucapan"]].map(([id, gambar, label]) =>
    h("button", { type: "button", "aria-label": label, onclick: () => pilihTab(id) }, ikon(gambar)));
  function pilihTab(id) {
    aktif = id;
    tabs.forEach((t, i) => t.className = ["post", "reels", "wishes"][i] === id ? "on" : "");
    const data = rows.filter(jenis[id]);
    isi.className = id === "wishes" ? "ig-wishes" : "ig-grid";
    isi.replaceChildren(...(!data.length ? [h("p", { className: "ig-kosong" }, "Belum ada kiriman. Jadilah yang pertama!")]
      : data.map(r => id === "wishes" ? h("button", { type: "button", className: "card", onclick: () => full(r) }, h("strong", {}, r.guest_name), h("p", {}, r.message))
        : h("button", { type: "button", "aria-label": "Kiriman " + r.guest_name, onclick: () => full(r) },
          id === "post" ? h("img", { src: r.mediaUrl, alt: "", loading: "lazy" })
            : h("video", { src: r.mediaUrl + "#t=0.1", muted: true, playsInline: true, preload: "metadata" })))));
  }
  const bagikan = async () => {
    const url = location.href.split("#")[0];
    try {
      if (navigator.share) await navigator.share({ title: C.nama, url });
      else { await navigator.clipboard.writeText(url); toast("Link disalin"); }
    } catch {}
  };
  const sorot = (href, kecil, judul, ket) => h("a", { href, className: "ig-sorot" }, h("small", {}, kecil), h("strong", {}, judul), h("span", {}, ket));
  show(h("div", { className: "ig" },
    h("div", { className: "ig-atas" }, back("#/"), h("strong", {}, C.nama), h("span", {})),
    h("div", { className: "ig-kepala" }, h("div", { className: "ig-avatar" }, h("img", { src: "avatar.jpg", alt: "Foto " + C.nama, style: "width:100%;height:100%;border-radius:50%;object-fit:cover", onerror: e => e.target.replaceWith(inisial) })), post.el, reel.el, wish.el),
    h("p", {}, h("b", {}, C.nama), h("br"), "Terima kasih sudah hadir. Yuk abadikan momen bersama kami!",
      C.tanggal && h("br"), C.tanggal),
    h("button", { type: "button", className: "ig-bagikan", onclick: bagikan }, "⇪ Bagikan profil"),
    h("div", { className: "ig-dua" },
      sorot("#/buku", "BUKU TAMU", "Wedding Book", "Kumpulan ucapan dan doa"),
      sorot("#/dinding", "DINDING FOTO", "Memory Wall", "Foto dan video dari tamu")),
    h("p", { className: "ig-judul" }, "Cerita tamu"), cerita,
    h("div", { className: "ig-tab" }, tabs),
    isi),
    h("nav", { className: "ig-bawah" },
      h("a", { href: "#/", "aria-label": "Beranda" }, ikon("rumah")),
      h("button", { type: "button", "aria-label": "Reels", onclick: () => pilihTab("reels") }, ikon("reels")),
      h("button", { type: "button", "aria-label": "Buat momen", onclick: tambah }, ikon("tambah")),
      h("button", { type: "button", "aria-label": "Posts", onclick: () => pilihTab("post") }, ikon("kotak")),
      h("button", { type: "button", "aria-label": "Ucapan", onclick: () => pilihTab("wishes") }, ikon("pesawat"))));
  try {
    rows = await Store.list(false);
    if (mine !== run) return;
    post.b.textContent = rows.filter(jenis.post).length;
    reel.b.textContent = rows.filter(jenis.reels).length;
    wish.b.textContent = rows.filter(jenis.wishes).length;
    const tamu = [...new Map(rows.slice().reverse().map(r => [r.guest_name, r])).values()].reverse().slice(0, 12);
    cerita.replaceChildren(...(tamu.length ? tamu.map(r => h("button", { type: "button", onclick: () => full(r) },
      r.type === "photo" ? h("img", { src: r.mediaUrl, alt: "" }) : h("i", {}, r.guest_name[0].toUpperCase()),
      h("span", {}, r.guest_name)))
      : [h("a", { href: "#/buat" }, h("i", {}, "+"), h("span", {}, "Tambah"))]));
    pilihTab(aktif);
  } catch (e) { console.error(e); isi.textContent = "Galeri gagal dimuat. Coba muat ulang."; }
}

/* ---------- Tombol Kembali ke halaman sebelumnya ---------- */
let jejak = [];
function lacak(nama, fn) {
  const baru = (...args) => {
    const i = jejak.findIndex(j => j.nama === nama);
    if (i >= 0) jejak.length = i;                      // sudah pernah dibuka: mundur ke situ
    if (nama === "profil") jejak = jejak.filter(j => j.nama === "home"); // galeri selalu kembali ke depan
    jejak.push({ nama, hash: location.hash, buka: () => baru(...args) });
    return fn(...args);
  };
  return baru;
}
function kembali() {
  jejak.pop();
  const lalu = jejak.pop();
  stopAll();
  history.replaceState(null, "", (lalu && lalu.hash) || "#/");
  lalu ? lalu.buka() : home();
}
home = lacak("home", home);
pilih = lacak("pilih", pilih);
pilihBingkai = lacak("bingkai", pilihBingkai);
kameraFoto = lacak("foto", kameraFoto);
kameraVideo = lacak("video", kameraVideo);
tulis = lacak("tulis", tulis);
detail = lacak("detail", detail);
profil = lacak("profil", profil);
galeri = lacak("galeri", galeri);
pengantin = lacak("pengantin", pengantin);
qr = lacak("qr", qr);

/* ---------- Halaman petugas: foto terbaru + cetak cepat ---------- */
const SETELAN_AWAL = { ukuran: "4R", isi: "utuh", kembar: true, otomatis: false };
const bacaSetelan = () => { try { return { ...SETELAN_AWAL, ...JSON.parse(localStorage.getItem("setelanCetak") || "{}") }; } catch { return { ...SETELAN_AWAL }; } };
const simpanSetelan = s => { try { localStorage.setItem("setelanCetak", JSON.stringify(s)); } catch {} };
const bacaDicetak = () => { try { return JSON.parse(localStorage.getItem("sudahDicetak") || "{}"); } catch { return {}; } };
const catatDicetak = id => { const d = bacaDicetak(); d[id] = (d[id] || 0) + 1; try { localStorage.setItem("sudahDicetak", JSON.stringify(d)); } catch {} };
const lalu = iso => {
  const s = (Date.now() - new Date(iso)) / 1000;
  return s < 60 ? "baru saja" : s < 3600 ? Math.floor(s / 60) + " mnt lalu" : s < 86400 ? Math.floor(s / 3600) + " jam lalu"
    : new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
};
async function cetakCepat(r) {
  const img = new Image();
  img.src = r.mediaUrl;
  try { await img.decode(); } catch { toast("Foto belum bisa dimuat"); return false; }
  const set = bacaSetelan(), rasio = img.naturalWidth / img.naturalHeight;
  await jalankanCetak(r, { ukuran: set.ukuran, arah: rasio >= 1 ? "datar" : "tegak", isi: set.isi, salinan: set.kembar && rasio < .55 ? 2 : 1 });
  catatDicetak(r.id);
  return true;
}
document.head.append(h("style", {}, `
#app:has(.pt-grid){max-width:920px}
.pt-set{display:grid;gap:10px;padding:12px 14px;border-radius:16px;background:#ffffffa6;border:1px solid #d4af6666;margin-bottom:12px}
.pt-baris{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.pt-baris>span{min-width:92px;font:500 .62rem "Cinzel",Georgia,serif;letter-spacing:3px;color:#a98443;text-transform:uppercase}
.pt-chips{display:flex;gap:6px;flex-wrap:wrap}
.pt-chips button{padding:7px 14px;border-radius:999px;border:1px solid #d4af66;background:#fffdf8;color:#7a2634;font:600 .85rem "Playfair Display",Georgia,serif;cursor:pointer}
.pt-chips button[aria-pressed=true]{background:#7a2634;border-color:#7a2634;color:#fff}
.pt-status{margin:0 0 10px;text-align:center;font-size:.8rem;color:#6f5a50}
.pt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}
.pt-grid[data-filter=belum] .pt-kartu[data-dicetak="1"]{display:none}
.pt-kartu{display:flex;flex-direction:column;overflow:hidden;border-radius:16px;background:#fffdf8;border:1px solid #d4af6655;box-shadow:0 6px 14px #2a070d1f}
.pt-kartu.baru{animation:ptBaru 1.6s ease-out 2}
@keyframes ptBaru{0%,100%{box-shadow:0 6px 14px #2a070d1f}50%{box-shadow:0 0 0 3px #d4af66,0 8px 20px #d4af6688}}
.pt-foto{position:relative;display:flex;align-items:center;justify-content:center;aspect-ratio:3/4;padding:0;border:0;background:#efe5d5;cursor:pointer}
.pt-foto img{max-width:100%;max-height:100%;object-fit:contain}
.pt-lencana{position:absolute;top:8px;left:8px;padding:2px 9px;border-radius:999px;background:#7a2634;color:#fff;font:700 .66rem sans-serif;letter-spacing:1px}
.pt-lencana:empty{display:none}.pt-lencana.ok{background:#2f7a4a}
.pt-info{padding:10px 12px 2px}
.pt-info strong{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 .95rem "Playfair Display",Georgia,serif;color:#3a1018}
.pt-info small{color:#8a6a5a}
.pt-aksi{display:flex;gap:6px;padding:8px 12px 12px}
.pt-cetak{flex:1;min-width:0;white-space:nowrap;display:flex;align-items:center;justify-content:center;gap:6px;padding:10px 6px;border:0;border-radius:999px;background:linear-gradient(180deg,#9a2c44,#6a1428);color:#fff;font:600 .88rem "Playfair Display",Georgia,serif;cursor:pointer}
.pt-cetak svg{width:18px;height:18px}.pt-cetak:disabled{opacity:.5}
.pt-atur{padding:10px 12px;border-radius:999px;border:1.5px solid #8e2138;background:none;color:#7a2634;font:600 .85rem "Playfair Display",Georgia,serif;cursor:pointer}
.pt-kosong{grid-column:1/-1;padding:30px 10px;text-align:center;color:#8a6a5a}
`));
async function petugas() {
  const mine = run, set = bacaSetelan(), baris = new Map();
  let pertama = true, urlSegar = Date.now(), antrean = Promise.resolve(), pengulang;
  const grid = h("div", { className: "pt-grid", "data-filter": "semua" });
  const status = h("p", { className: "pt-status" }, "Memuat…");
  const chips = (k, daftar) => {
    const g = h("div", { className: "pt-chips" }, daftar.map(([v, teks]) => h("button", { type: "button", "data-v": String(v),
      onclick: () => { if (k === "filter") grid.dataset.filter = v; else { set[k] = v; simpanSetelan(set); } tandai(); } }, teks)));
    const tandai = () => [...g.children].forEach(b => b.setAttribute("aria-pressed", String(String(k === "filter" ? grid.dataset.filter : set[k]) === b.dataset.v)));
    tandai();
    return g;
  };
  const segar = id => {
    const b = baris.get(id), n = bacaDicetak()[id] || 0;
    b.lencana.textContent = n ? "✓ Dicetak" + (n > 1 ? " ×" + n : "") : b.el.classList.contains("baru") ? "BARU" : "";
    b.lencana.className = "pt-lencana" + (n ? " ok" : "");
    b.el.dataset.dicetak = n ? "1" : "0";
    b.waktu.textContent = lalu(b.r.created_at);
    b.tCetak.lastChild.textContent = n ? "Cetak lagi" : "Cetak";
  };
  const cetakKartu = async id => {
    const b = baris.get(id);
    b.tCetak.disabled = true;
    try { await cetakCepat(b.r); } finally { b.tCetak.disabled = false; segar(id); }
  };
  const antre = r => { antrean = antrean.then(() => cetakKartu(r.id)).catch(() => {}); };
  const buatKartu = (r, baru) => {
    const waktu = h("small", {}), lencana = h("span", { className: "pt-lencana" });
    const tCetak = h("button", { type: "button", className: "pt-cetak", onclick: () => cetakKartu(r.id) }, svgKamera(IKON_PRINTER), "Cetak");
    const el = h("div", { className: "pt-kartu" + (baru ? " baru" : "") },
      h("button", { type: "button", className: "pt-foto", "aria-label": "Lihat foto " + r.guest_name, onclick: () => full(baris.get(r.id).r) },
        h("img", { src: r.mediaUrl, alt: "", loading: "lazy" }), lencana),
      h("div", { className: "pt-info" }, h("strong", {}, r.guest_name), waktu),
      h("div", { className: "pt-aksi" }, tCetak, h("button", { type: "button", className: "pt-atur", onclick: () => cetakFoto(baris.get(r.id).r) }, "Atur")));
    baris.set(r.id, { r, el, waktu, lencana, tCetak });
    segar(r.id);
    return el;
  };
  const muat = async () => {
    if (mine !== run || location.hash !== "#/petugas") return clearInterval(pengulang);
    try {
      const rows = (await Store.list(false)).filter(r => r.type === "photo");
      if (mine !== run) return;
      const segarUrl = Date.now() - urlSegar > 20 * 60e3;
      if (segarUrl) urlSegar = Date.now();
      const baruAda = [];
      rows.slice().reverse().forEach(r => {
        const ada = baris.get(r.id);
        if (ada) { ada.r = r; if (segarUrl) ada.el.querySelector("img").src = r.mediaUrl; return; }
        grid.querySelector(".pt-kosong")?.remove();
        grid.prepend(buatKartu(r, !pertama));
        if (!pertama) baruAda.push(r);
      });
      if (!baris.size && !grid.querySelector(".pt-kosong")) grid.append(h("p", { className: "pt-kosong" }, "Belum ada foto. Foto tamu akan muncul di sini."));
      pertama = false;
      baris.forEach((_, id) => segar(id));
      status.textContent = (Store.live ? "● Terhubung" : "Mode demo") + " · diperbarui " + new Date().toLocaleTimeString("id-ID");
      if (set.otomatis) baruAda.forEach(antre);
    } catch (e) { console.error(e); status.textContent = "Gagal memuat. Mencoba lagi…"; }
  };
  show(back("#/"), h("h2", {}, "Petugas Cetak"),
    h("div", { className: "pt-set" },
      h("div", { className: "pt-baris" }, h("span", {}, "Kertas"), chips("ukuran", Object.entries(KERTAS).map(([k, v]) => [k, `${k} · ${v[2]}`]))),
      h("div", { className: "pt-baris" }, h("span", {}, "Posisi foto"), chips("isi", [["utuh", "Utuh"], ["penuh", "Penuh"]])),
      h("div", { className: "pt-baris" }, h("span", {}, "Strip panjang"), chips("kembar", [[true, "2 strip kembar"], [false, "1 strip"]])),
      h("div", { className: "pt-baris" }, h("span", {}, "Cetak otomatis"), chips("otomatis", [[false, "Mati"], [true, "Foto baru"]])),
      h("div", { className: "pt-baris" }, h("span", {}, "Tampilkan"), chips("filter", [["semua", "Semua"], ["belum", "Belum dicetak"]]))),
    status, grid);
  await muat();
  pengulang = setInterval(muat, 8000);
}

const routes = { "": home, buat: pilih, feed: profil, buku: () => galeri("buku"),
  dinding: () => galeri("dinding"), pengantin, qr, mempelai: admin, petugas };
function router() {
  stopAll();
  document.querySelectorAll("dialog").forEach(d => d.remove());
  (routes[location.hash.slice(2)] || home)();
}
// "Buat lagi"/Kembali menuju hash yang sama tetap harus merender ulang.
app.addEventListener("click", e => {
  const a = e.target.closest("a[href^='#']");
  if (a && a.getAttribute("href") === (location.hash || "#/")) router();
});
addEventListener("hashchange", () => { document.querySelector(".intro")?.remove(); router(); });
document.title = "Kenangan " + C.nama;
router();
if (["", "#", "#/"].includes(location.hash)) envelope();
})();

/* ---------- Gelombang air saat tombol disentuh ---------- */
document.addEventListener("pointerdown", e => {
  if (!e.target.closest(".btn, button")) return;
  const kotak = e.target.closest("dialog"), r = kotak?.getBoundingClientRect();
  for (let i = 0; i < 2; i++) {
    const g = document.createElement("span");
    g.className = "gelombang";
    g.style.left = e.clientX - (r ? r.left : 0) + "px";
    g.style.top = e.clientY - (r ? r.top : 0) + "px";
    if (kotak) g.style.position = "absolute";
    (kotak || document.body).append(g);
    setTimeout(() => g.remove(), 1000);
  }
});

/* ---------- Gelembung menu yang bisa digeser ---------- */
function pasangGelembung(menu) {
  const item = [...menu.children];
  const bulat = document.createElement("span");
  bulat.className = "gelembung-menu";
  menu.append(bulat);
  let pilih = 3, geser = false; // 3 = tombol kotak (Posts)
  const lebar = () => (menu.clientWidth - 12) / item.length;
  const taruh = x => bulat.style.translate = x + "px";
  const diam = () => taruh(pilih * lebar());
  const posisi = e => Math.max(0, Math.min(e.clientX - menu.getBoundingClientRect().left - 6 - lebar() / 2, lebar() * (item.length - 1)));
  menu.addEventListener("pointerdown", e => {
    e.stopPropagation(); // tanpa riak air di menu ini
    geser = true; menu.setPointerCapture(e.pointerId);
    bulat.classList.add("tarik"); taruh(posisi(e));
  });
  menu.addEventListener("pointermove", e => geser && taruh(posisi(e)));
  menu.addEventListener("pointerup", e => {
    if (!geser) return;
    geser = false; bulat.classList.remove("tarik");
    const i = Math.round(posisi(e) / lebar());
    if (i !== 0 && i !== 2) pilih = i; // Beranda dan + tidak menetap
    diam(); item[i].click();
  });
  menu.addEventListener("pointercancel", () => { geser = false; bulat.classList.remove("tarik"); diam(); });
  // klik asli dari jari diabaikan, sudah ditangani saat jari diangkat
  menu.addEventListener("click", e => { if (e.isTrusted && e.detail) { e.preventDefault(); e.stopPropagation(); } }, true);
  // ikut pindah bila tab di atas yang ditekan
  menu.parentElement.querySelector(".ig-tab")?.addEventListener("click", e => {
    const t = e.target.closest("button");
    if (t) { pilih = [3, 1, 4][[...t.parentElement.children].indexOf(t)]; diam(); }
  });
  diam();
}
const cekMenu = () => {
  const menu = document.querySelector(".ig-bawah");
  if (menu && !menu.querySelector(".gelembung-menu")) pasangGelembung(menu);
};
new MutationObserver(cekMenu).observe(document.getElementById("app"), { childList: true });
cekMenu();

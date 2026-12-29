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
.pembuka::before,.pembuka::after{content:"";position:absolute;z-index:0;pointer-events:none;background-repeat:no-repeat;background-size:100% 100%;color:inherit;text-shadow:none;letter-spacing:0;font-size:0}
.pembuka::before{top:0;right:0;width:min(72vw,380px);aspect-ratio:720/733;background-image:url(bunga-atas.png)}
.pembuka::after{bottom:0;left:0;width:min(72vw,380px);aspect-ratio:720/713;background-image:url(bunga-bawah.png)}
.pembuka .hint{position:relative;z-index:2;text-shadow:0 0 8px #fff,0 0 8px #fff;color:#7a2634;font:italic 500 1.2rem "Cormorant",Georgia,serif;letter-spacing:1px}
.pembuka .amplop{width:min(330px,86vw);z-index:1}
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
.kelopak{display:none!important;position:absolute;top:-30px;left:var(--x);width:var(--s);aspect-ratio:24/38;background:${svgUri(KELOPAK)} center/contain no-repeat;pointer-events:none;animation:kelopak var(--d) linear var(--t) infinite}
@keyframes kelopak{0%{transform:translate(0,0) rotate(0);opacity:0}10%{opacity:.9}50%{transform:translate(30px,52dvh) rotate(200deg)}100%{transform:translate(-20px,108dvh) rotate(420deg);opacity:.4}}
@media (prefers-reduced-motion:reduce){.kelopak{display:none}}
`));

/* ---------- Cincin cahaya yang berputar di sekeliling segel, sebelum amplop terbuka ---------- */
const CINCIN = `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="cinCg"><stop offset="0" stop-color="#fffdf0"/><stop offset="1" stop-color="#f5d98a" stop-opacity="0"/></radialGradient></defs>
<circle class="c-jejak" cx="50" cy="50" r="48.8" pathLength="100"/>
<g class="c-putar"><circle cx="50" cy="1.2" r="7" fill="url(#cinCg)"/><circle cx="50" cy="1.2" r="2.6" fill="#fffdf0"/></g>
<g class="c-putar"><circle cx="50" cy="98.8" r="5.4" fill="url(#cinCg)"/><circle cx="50" cy="98.8" r="2" fill="#fffdf0"/></g></svg>`;
document.head.append(h("style", {}, `
.pembuka .a-cincin{position:absolute;z-index:9;width:84px;height:84px;left:calc(50% - 42px);top:calc(60% - 46px);pointer-events:none;opacity:0;transition:opacity .3s}
.pembuka .a-cincin svg{display:block;width:100%;height:100%;overflow:visible;filter:drop-shadow(0 0 4px #f5d98acc)}
.pembuka .c-jejak{fill:none;stroke:#f1d489;stroke-width:2.4;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:100;transform:rotate(-90deg);transform-origin:50% 50%}
.pembuka .c-putar{transform-origin:50% 50%}
.pembuka.memutar .a-cincin{opacity:1}
.pembuka.memutar .c-jejak{animation:cJejak 1.25s cubic-bezier(.5,0,.3,1) forwards}
.pembuka.memutar .c-putar{animation:cPutar 1.25s cubic-bezier(.5,0,.3,1) forwards}
.pembuka.memutar .a-segel,.pembuka.memutar .a-cincin{animation:cDenyut 1.25s ease-in-out}
.pembuka.memutar .hint{opacity:0}
.pembuka.open .a-cincin{opacity:0}
@keyframes cJejak{to{stroke-dashoffset:0}}
@keyframes cPutar{to{transform:rotate(540deg)}}
@keyframes cDenyut{50%{transform:scale(1.05)}}
@media (prefers-reduced-motion:reduce){.pembuka .a-cincin{display:none}}
`));

/* ---------- Pembuka amplop ---------- */
function envelope() {
  const inisial = C.nama.split("&").map(s => s.trim()[0]).join(" & ");
  const el = (cls, ...isi) => h("span", { className: cls }, ...isi);
  const jeda = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1300;   // lama cincin cahaya berputar
  const buka = () => {
    amplop.disabled = true; box.classList.add("memutar");
    setTimeout(() => box.classList.add("open"), jeda);
    setTimeout(() => box.classList.add("leave"), jeda + 3600); // lama kartu dibaca
    setTimeout(() => box.remove(), jeda + 4450);
  };
  const cincin = h("span", { className: "a-cincin" });
  cincin.innerHTML = CINCIN;
  const amplop = h("button", { type: "button", className: "amplop", "aria-label": "Buka undangan", onclick: buka },
    el("a-belakang"),
    el("a-kartu", el("a-skrip", "Happy Wedding"), el("a-huruf", C.nama), el("a-kecil", C.tanggal || "")),
    el("a-depan"), el("a-tutup"), el("a-segel", inisial), cincin);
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
const tegak = () => (draft?.frame?.arah ?? draft?.arah) !== "lanskap";
const UKURAN_DUA = {
  potret: { w: 900, h: 1900, slots: [[210, 290, 480, 640], [210, 970, 480, 640]] },
  lanskap: { w: 900, h: 1600, slots: SLOT_DUA }
};
function ukur(f) {
  bingkai = f;
  const u = (f.ukuran || UKURAN_DUA)[(f.arah ? f.arah !== "lanskap" : tegak()) ? "potret" : "lanskap"];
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
  id: "strip", label: "Marun 4 Foto", arah: "lanskap", cetak: "2R", lengkung: true,
  ukuran: {
    potret: { w: 900, h: 1500, slots: [0, 1, 2, 3].map(i => [30 + (i % 2) * 435, 70 + Math.floor(i / 2) * 570, 405, 540]) },
    lanskap: { w: 680, h: 2040, slots: [0, 1, 2, 3].map(i => [70, 70 + i * 425, 540, 405]) }   // 1 : 3, pas satu strip 2R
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
  id: "tiket", label: "Tiket 3 Foto", arah: "lanskap", cetak: "2R",
  ukuran: {
    potret: { w: 660, h: 2660, slots: [0, 1, 2].map(i => [90, 330 + i * 664, 480, 640]) },
    lanskap: { w: 634, h: 1902, slots: [0, 1, 2].map(i => [62, 320 + i * 420, 510, 383]) }   // 1 : 3 = strip 2R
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
document.fonts.add(new FontFace("Aileron", "url(fonts/aileron-latin-700-normal.woff2)", { weight: "700" }));
document.fonts.add(new FontFace("Aileron", "url(fonts/aileron-latin-400-normal.woff2)", { weight: "400" }));
// Jimmy Script (gratis untuk pemakaian pribadi): taruh berkas JimmyScript-Rg.otf di folder fonts/. Kalau belum ada, otomatis pakai Dancing Script.
let jimmyAda = false;
const jimmyFont = new FontFace("Jimmy Script", "url(fonts/JimmyScript-Rg.otf)");
jimmyFont.load().then(f => { document.fonts.add(f); jimmyAda = true; }).catch(() => {});
document.fonts.add(new FontFace("Dancing Script", "url(fonts/dancing-script-latin-700-normal.woff2)", { weight: "700" }));
FRAMES.splice(2, 0, {
  id: "perangko", label: "Perangko", arah: "lanskap", cetak: "2R",
  ukuran: {
    potret: { w: 660, h: 2760, slots: [0, 1, 2].map(i => [90, 340 + i * 720, 480, 640]) },
    lanskap: { w: 654, h: 1962, slots: [0, 1, 2].map(i => [87, 340 + i * 460, 480, 360]) }   // 1 : 3 = strip 2R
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
  id: "struk", label: "Struk 3 Foto", arah: "lanskap", cetak: "2R", bentuk: kotakStruk,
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
const FILM_Y = 188;                                    // templat 1080×1920 dipotong ke 1080×1543 (3R), polaroid tetap di tengah
const SLOT_FILM = [[136, 482 - FILM_Y, 808, 812]]; // kotak hijau di templat
function hatiFilm(x) {
  x.save();
  x.translate(867, 550 - FILM_Y); x.fillStyle = "#ffffffcc";
  x.beginPath(); x.moveTo(0, 26);
  x.bezierCurveTo(-46, -10, -22, -40, 0, -14);
  x.bezierCurveTo(22, -40, 46, -10, 0, 26);
  x.fill(); x.restore();
}
FRAMES.splice(1, 0, {
  id: "film", label: "3726", arah: "potret", cetak: "3R",
  ukuran: { potret: { w: 1080, h: 1543, slots: SLOT_FILM }, lanskap: { w: 1080, h: 1543, slots: SLOT_FILM } },
  gambar(x) {
    x.fillStyle = "#777777"; x.fillRect(0, 0, W, H);
    if (gambarFilm.naturalWidth) x.drawImage(gambarFilm, 0, FILM_Y, 1080, 1543, 0, 0, W, H);
    x.fillStyle = "#e6e6e6"; x.fillRect(...SLOTS[0]);
    hatiFilm(x);
  },
  hias(x) { hatiFilm(x); }
});

/* ---------- Bingkai tiket 4 foto (templat dari file bingkai-tiket.jpg) ---------- */
const gambarTiket = muat("bingkai-tiket.jpg");
const SLOT_TIKET = [343, 643, 942, 1241].map(y => [100, y - 1, 406, 268]); // kotak hijau di templat
FRAMES.splice(1, 0, {
  id: "tiket4", label: "Tiket 4 Foto", arah: "lanskap", cetak: "2R",
  ukuran: { potret: { w: 600, h: 1800, slots: SLOT_TIKET }, lanskap: { w: 600, h: 1800, slots: SLOT_TIKET } },
  gambar(x) {
    x.fillStyle = "#541212"; x.fillRect(0, 0, W, H);
    if (gambarTiket.naturalWidth) x.drawImage(gambarTiket, 0, 0, W, H);
    x.fillStyle = "#e8d9d3"; SLOTS.forEach(s => x.fillRect(...s));
  }
});

/* ---------- Bingkai hijau oval 2 foto (templat dari file bingkai-oval.png; jendela oval dilubangi) ---------- */
const gambarOval = muat("bingkai-oval.png");
const ELIPS_OVAL = [[262.8, 461.3, 331.3, 513.8, 2.46], [323.4, 1323.5, 343.2, 503.0, .16]];   // tengah x, tengah y, lebar, tinggi, sudut(°)
const SLOT_OVAL = ELIPS_OVAL.map(([cx, cy, w, h2]) => [cx - w / 2, cy - h2 / 2, w, h2]);
function bentukOval(x, slot) {
  const i = SLOT_OVAL.findIndex(s => s[0] === slot[0] && s[1] === slot[1]), [cx, cy, w, h2, sd] = ELIPS_OVAL[Math.max(0, i)];
  x.beginPath(); x.ellipse(cx, cy, w / 2 + 5, h2 / 2 + 5, sd * Math.PI / 180, 0, Math.PI * 2);   // sedikit lebih besar, ujung foto terselip di bawah cincin
}
FRAMES.splice(1, 0, {
  id: "oval", label: "Hijau Oval", arah: "lanskap", cetak: "2R", bentuk: bentukOval,
  ukuran: { potret: { w: 600, h: 1800, slots: SLOT_OVAL }, lanskap: { w: 600, h: 1800, slots: SLOT_OVAL } },
  gambar(x) {
    x.fillStyle = "#4f5a2a"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#e6e0d2"; SLOTS.forEach(s => { bentukOval(x, s); x.fill(); });
    if (gambarOval.naturalWidth) x.drawImage(gambarOval, 0, 0, W, H);
  },
  hias(x) { if (gambarOval.naturalWidth) x.drawImage(gambarOval, 0, 0, W, H); }
});

/* ---------- Bingkai Together Forever 2 foto (templat dari file bingkai-bersama.png; jendela foto dilubangi) ---------- */
const gambarBersama = muat("bingkai-bersama.png");
const SLOT_BERSAMA = [[105.6, 171.9, 389.9, 576.4], [105.6, 891, 389.9, 512.4]].map(([x0, y0, w, h2]) => [x0 - 2, y0 - 2, w + 4, h2 + 4]);   // lebih besar 2 px: tepi foto terselip di bawah bingkai
FRAMES.splice(1, 0, {
  id: "bersama", label: "Together Forever", arah: "lanskap", cetak: "2R",
  ukuran: { potret: { w: 600, h: 1800, slots: SLOT_BERSAMA }, lanskap: { w: 600, h: 1800, slots: SLOT_BERSAMA } },
  gambar(x) {
    x.fillStyle = "#6e1f14"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#e6e0d2"; SLOTS.forEach(s => x.fillRect(...s));
    if (gambarBersama.naturalWidth) x.drawImage(gambarBersama, 0, 0, W, H);
  },
  hias(x) { if (gambarBersama.naturalWidth) x.drawImage(gambarBersama, 0, 0, W, H); }
});

/* ---------- Bingkai putih klasik 1 foto ---------- */
FRAMES.splice(1, 0, {
  id: "putih", label: "Putih Klasik", arah: "potret", cetak: "3R",
  ukuran: {
    potret: { w: 1029, h: 1470, slots: [[139, 125, 750, 1000]] },   // 7 : 10 = 3R
    lanskap: { w: 1000, h: 1033, slots: [[125, 125, 750, 563]] }
  },
  gambar(x) {
    const [sx, sy, sw, sh] = SLOTS[0], dasar = sy + sh;
    const tulis = (t, px, py, font, spasi = 0, maks) => {
      x.font = font; x.letterSpacing = spasi + "px"; x.fillText(t, px + spasi / 2, py, maks); x.letterSpacing = "0px";
    };
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#141414";
    x.textAlign = "left"; tulis("Wedding Memories", sx, 92, "46px 'Pinyon Script', cursive");
    x.textAlign = "right"; tulis("#" + C.nama.replace(/[^A-Za-z0-9]/g, "") + "Bahagia", sx + sw, 90, "italic 500 24px 'Playfair Display', serif", 0, 380);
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
  id: "mawar2", label: "Mawar Marun", arah: "lanskap", cetak: "3R", lengkung: true,
  ukuran: {
    potret: { w: 900, h: 2100, slots: [[150, 130, 600, 800], [150, 956, 600, 800]] },
    lanskap: { w: 1071, h: 1530, slots: [[145, 130, 780, 520], [145, 676, 780, 520]] }   // 7 : 10 = 3R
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
    opt("video", "reels", "Kirim Video", "Ucapan dan doa lewat video singkat"),
    h("button", { className: "momen-kartu momen-cetak", type: "button", onclick: () => { location.hash = "#/cetak"; } },
      h("span", { className: "momen-ikon" }, svgKamera(IKON_PRINTER)),
      h("span", { className: "momen-teks" }, h("strong", {}, "Cetak Foto"), h("small", {}, "Cetak foto kenangan ukuran 2R atau 3R")),
      h("span", { className: "momen-panah", "aria-hidden": "true" }, "›"))));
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
.momen-ikon svg{width:28px;height:28px}
@media (max-height:720px){
  .momen{gap:8px}
  .momen h2{font-size:2.5rem;line-height:1.05}
  .momen-ajak{margin:0 0 4px;font-size:.88rem}
  .momen-kartu{padding:14px 16px;gap:12px}
  .momen-ikon{width:50px;height:50px}
  .momen-cetak{padding:10px 16px}
  .momen-cetak .momen-ikon{width:42px;height:42px}
}
.momen-cetak{padding:14px 18px;background:#fffdf9a6}
.momen-cetak .momen-ikon{width:48px;height:48px}
.momen-cetak .momen-ikon svg{width:24px;height:24px}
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
  await Promise.all([bungaAtas, bungaBawah, ...stikerLucu, gambarStruk, gambarFilm, gambarTiket, gambarOval, gambarBersama].map(i => i.decode().catch(() => {})));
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
    aktif = i; draft.frame = FRAMES[i]; draft.arah = FRAMES[i].arah;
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
  show(back("#/"), h("h2", { className: "geser-judul" }, "Pilih Bingkai"),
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

/* ---------- Filter foto: dipilih setelah foto masuk ke bingkai (Polaroid, Vintage, dll) ---------- */
const FILTER = [
  { id: "asli", nama: "Asli" },
  { id: "polaroid", nama: "Polaroid", k: 1.06, b: 8, s: .82, hangat: 16, pudar: 20, vignet: .32, butir: 7 },
  { id: "vintage", nama: "Vintage", sepia: .6, k: .96, b: 4, pudar: 24, vignet: .4, butir: 9 },
  { id: "film", nama: "Film", k: 1.12, s: .88, hangat: -6, hijau: 5, pudar: 14, vignet: .22, butir: 13 },
  { id: "lembut", nama: "Lembut", k: .88, b: 18, s: .75, hangat: 6, pudar: 16 },
  { id: "hangat", nama: "Hangat", k: 1.04, s: 1.12, hangat: 26, b: 4 },
  { id: "dingin", nama: "Dingin", k: 1.04, s: .95, hangat: -24, b: 2 },
  { id: "hitamputih", nama: "Hitam Putih", s: 0, k: 1.18, vignet: .2, butir: 6 },
  { id: "dramatis", nama: "Dramatis", k: 1.35, s: 1.15, b: -8, vignet: .38 },
  { id: "kapas", nama: "Kapas", k: .86, b: 22, s: .8, pudar: 14, rgb: [4, 0, 6], glow: .18 },
  { id: "hiperfokal", nama: "Hiperfokal", k: 1.2, s: 1.1, hangat: -5, tajam: 1, vignet: .1 },
  { id: "krim", nama: "Krim", k: .94, b: 10, s: .85, hangat: 14, pudar: 12, rgb: [6, 3, -6] },
  { id: "dreamy", nama: "Dreamy", k: .92, b: 12, pudar: 10, rgb: [8, 0, 10], glow: .55 },
  { id: "sunset", nama: "Sunset", k: 1.08, s: 1.2, hangat: 34, rgb: [10, -4, -14], vignet: .25 },
  { id: "vivid", nama: "Vivid", k: 1.15, s: 1.55, b: 2 },
  { id: "fujiflash", nama: "Fuji Flash", k: 1.22, s: 1.1, b: 6, hangat: -4, hijau: 4, kilat: .4, butir: 6 },
  { id: "ricohhdf", nama: "Ricoh HDF", k: 1.18, s: .8, hangat: 6, hijau: 3, pudar: 10, vignet: .3, butir: 16, tajam: .5 },
];
// Dihitung per piksel (bukan ctx.filter) supaya jalan di semua browser, termasuk Safari iPhone.
function terapkanFilter(src, f, maks = 1100) {
  const sk = Math.min(1, maks / Math.max(src.width, src.height));
  const c = h("canvas", { width: Math.max(1, Math.round(src.width * sk)), height: Math.max(1, Math.round(src.height * sk)) }), x = c.getContext("2d");
  x.drawImage(src, 0, 0, c.width, c.height);
  if (f.id === "asli") return c;
  const w = c.width, tinggi = c.height, d = x.getImageData(0, 0, w, tinggi), p = d.data;
  const k = f.k ?? 1, b = f.b ?? 0, s = f.s ?? 1, sep = f.sepia ?? 0, hg = f.hangat ?? 0, hj = f.hijau ?? 0, pud = f.pudar ?? 0, vg = f.vignet ?? 0, bt = f.butir ?? 0;
  const cx = w / 2, cy = tinggi / 2, jauh = cx * cx + cy * cy, sisa = (255 - pud) / 255;
  const gl = f.glow ?? 0, tj = f.tajam ?? 0, kl = f.kilat ?? 0, tint = f.rgb || [0, 0, 0];
  let kabur = null; // salinan buram (kecilkan lalu besarkan) untuk efek glow dan penajam
  if (gl || tj) {
    const kecil = h("canvas", { width: Math.max(1, w >> 3), height: Math.max(1, tinggi >> 3) }), kx = kecil.getContext("2d");
    kx.imageSmoothingQuality = "high"; kx.drawImage(c, 0, 0, kecil.width, kecil.height);
    const besar = h("canvas", { width: w, height: tinggi }), bx = besar.getContext("2d");
    bx.imageSmoothingQuality = "high"; bx.drawImage(kecil, 0, 0, w, tinggi);
    kabur = bx.getImageData(0, 0, w, tinggi).data;
  }
  for (let i = 0, n = 0; i < p.length; i += 4, n++) {
    let r = p[i], g = p[i + 1], bl = p[i + 2];
    if (kabur) {
      const kr = kabur[i], kg = kabur[i + 1], kb = kabur[i + 2];
      if (tj) { r += (r - kr) * tj; g += (g - kg) * tj; bl += (bl - kb) * tj; }
      if (gl) { // layar: terang menyebar lembut
        r = r + (255 - r) * (kr / 255) * gl; g = g + (255 - g) * (kg / 255) * gl; bl = bl + (255 - bl) * (kb / 255) * gl;
      }
    }
    const l = r * .3 + g * .59 + bl * .11;
    r = l + (r - l) * s; g = l + (g - l) * s; bl = l + (bl - l) * s;
    if (sep) {
      const sr = .393 * r + .769 * g + .189 * bl, sg = .349 * r + .686 * g + .168 * bl, sb = .272 * r + .534 * g + .131 * bl;
      r += (sr - r) * sep; g += (sg - g) * sep; bl += (sb - bl) * sep;
    }
    r += hg; g += hg * .25 + hj; bl -= hg;
    r = (r - 128) * k + 128 + b; g = (g - 128) * k + 128 + b; bl = (bl - 128) * k + 128 + b;
    r += tint[0]; g += tint[1]; bl += tint[2];
    if (kl) { // lampu kilat: tengah terang, pinggir gelap
      const dx = n % w - cx, dy = ((n / w) | 0) - cy, m = 1 + kl * (.55 - 1.3 * (dx * dx + dy * dy) / jauh);
      r *= m; g *= m; bl *= m;
    }
    if (pud) { r = pud + r * sisa; g = pud + g * sisa; bl = pud + bl * sisa; }
    if (vg) {
      const dx = n % w - cx, dy = ((n / w) | 0) - cy, m = 1 - vg * (dx * dx + dy * dy) / jauh;
      r *= m; g *= m; bl *= m;
    }
    if (bt) { const nz = (Math.random() - .5) * bt * 2; r += nz; g += nz; bl += nz; }
    p[i] = r; p[i + 1] = g; p[i + 2] = bl;
  }
  x.putImageData(d, 0, 0);
  return c;
}
document.head.append(h("style", {}, `
.filter-baris{flex:none;display:flex;gap:9px;overflow-x:auto;padding:5px 2px 7px;margin:0 -2px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.filter-baris::-webkit-scrollbar{display:none}
.filter-chip{flex:0 0 auto;width:58px;padding:0;border:0;background:none;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;color:#8a6a5a;font:500 .64rem "Playfair Display",Georgia,serif;-webkit-tap-highlight-color:transparent}
.filter-chip canvas{display:block;width:54px;height:54px;object-fit:cover;border-radius:12px;border:2px solid transparent;box-shadow:0 0 0 1px #7a263422;transition:transform .15s,box-shadow .15s}
.filter-chip:active canvas{transform:scale(.94)}
.filter-chip[aria-pressed=true]{color:#7a2634;font-weight:700}
.filter-chip[aria-pressed=true] canvas{border-color:#fff;box-shadow:0 0 0 2px #7a2634,0 3px 8px #7a263455}
#app:has(.filter-baris) .keluar canvas{height:min(40dvh,420px)}
#app:has(.filter-baris) .printer{height:64px}
#app:has(.filter-baris) .printer span{top:16px}
#app:has(.filter-baris) .printer b{top:18px}
#app:has(.filter-baris) .printer u{bottom:7px}
@media (max-height:690px){#app:has(.filter-baris) .keluar canvas{height:min(34dvh,420px)}#app:has(.filter-baris) h2{margin-block:4px}}
@media (max-height:600px){.filter-chip{width:50px}.filter-chip canvas{width:44px;height:44px}.filter-chip{font-size:.58rem;gap:2px}#app:has(.filter-baris) .keluar canvas{height:min(28dvh,420px)}#app:has(.filter-baris) .printer{height:54px}#app:has(.filter-baris) .printer span{top:12px}#app:has(.filter-baris) .printer b{top:14px}#app:has(.filter-baris) .printer u{bottom:6px}}
`));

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
  // 3. baru dimasukkan ke bingkai, filter masih bisa dipilih di sini
  let filterAktif = FILTER[0];
  const fotoFilter = c => {                              // salinan foto terfilter, disimpan supaya tidak berubah-ubah
    if (filterAktif.id === "asli") return c;
    c._filter ||= {};
    return c._filter[filterAktif.id] ||= terapkanFilter(c, filterAktif);
  };
  function pasang() {
    const f = draft.frame;
    ukur(f);
    const cv = h("canvas", { width: W, height: H }), x = cv.getContext("2d");
    let dasar = null;
    const gambar = () => {
      ukur(f);
      drawFrame(x, f);
      foto.forEach((c, i) => { const fc = fotoFilter(c); cover(x, fc, fc.width, fc.height, i); });
      if (f.stiker) {
        dasar ||= h("canvas", { width: W, height: H });
        dasar.getContext("2d").drawImage(cv, 0, 0);
        f.stiker(x, 0);
      }
    };
    gambar();
    if (f.stiker) {
      const gerak = t => { x.drawImage(dasar, 0, 0); ukur(f); f.stiker(x, t); if (cv.isConnected) requestAnimationFrame(gerak); };
      requestAnimationFrame(gerak);
    }
    const chip = fl => {
      const mini = terapkanFilter(foto[0], fl, 120);
      return h("button", { type: "button", className: "filter-chip", "data-f": fl.id, "aria-pressed": String(fl === filterAktif), "aria-label": "Filter " + fl.nama,
        onclick: () => {
          if (fl === filterAktif) return;
          filterAktif = fl;
          baris.querySelectorAll(".filter-chip").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.f === fl.id)));
          gambar();
        } }, mini, h("span", {}, fl.nama));
    };
    const baris = h("div", { className: "filter-baris", role: "group", "aria-label": "Pilih filter" }, FILTER.map(chip));
    show(back("#/"), h("h2", {}, "Hasil fotomu"), printer(cv), baris,
      h("div", { className: "hero" }, h("div", { className: "row" },
        btn("Ganti Foto", periksa, "ghost"),
        btn("Gunakan Foto Ini", () => cv.toBlob(b => { draft.media = b; detail(); }, "image/jpeg", .9)))));
    baris.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest", inline: "center" });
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
  // hanya tulisan (digambar lewat kode) di atas video tamu, gaya story: judul kecil, nama besar dengan huruf sambung, subjudul
  const c = lapisUkiran, x = c.getContext("2d");
  c.width = W; c.height = H;
  const u = Math.min(W, H * .62) / 720, T = W / 2;       // skala: potret 720 lebar, lanskap menyesuaikan tinggi
  const atas = x.createLinearGradient(0, 0, 0, H * .42);
  atas.addColorStop(0, "#0006"); atas.addColorStop(1, "#0000");
  x.fillStyle = atas; x.fillRect(0, 0, W, H * .42);
  const bawah = x.createLinearGradient(0, H * .78, 0, H);
  bawah.addColorStop(0, "#0000"); bawah.addColorStop(1, "#0008");
  x.fillStyle = bawah; x.fillRect(0, H * .78, W, H * .22);
  x.textAlign = "center"; x.textBaseline = "alphabetic";
  x.shadowColor = "#0009"; x.shadowBlur = 10 * u; x.shadowOffsetY = 2 * u; x.fillStyle = "#fff";
  const y0 = H * (W > H ? .2 : .175);
  x.font = `700 ${24 * u}px Aileron, 'Helvetica Neue', Arial, sans-serif`;
  x.fillText("A beautiful forever begins.", T, y0, W - 60 * u);
  x.save(); x.translate(T, y0 + 88 * u); x.rotate(-.11);          // nama sedikit miring ke atas, seperti pada gambar
  x.font = jimmyAda ? `${88 * u}px 'Jimmy Script', cursive` : `700 ${78 * u}px 'Dancing Script', cursive`;
  x.lineJoin = "round"; x.lineCap = "round"; x.strokeStyle = "#fff";
  // tebal tapi lembut: garis tepi dibulatkan + cahaya putih tipis, lalu bayangan gelap halus agar tetap terbaca
  x.shadowColor = "#ffffff59"; x.shadowBlur = 14 * u; x.shadowOffsetY = 0;
  x.lineWidth = (jimmyAda ? 6.5 : 2.4) * u; x.strokeText(C.nama, 0, 0, W - 80 * u);
  x.shadowColor = "#0009"; x.shadowBlur = 10 * u; x.shadowOffsetY = 2 * u;
  x.strokeText(C.nama, 0, 0, W - 80 * u); x.fillText(C.nama, 0, 0, W - 80 * u);
  x.restore();
  x.font = `700 ${21 * u}px Aileron, 'Helvetica Neue', Arial, sans-serif`;
  x.fillText("A Sacred Promise", T, y0 + 140 * u, W - 60 * u);
  // "story  reels  post" di pojok kanan atas
  x.textAlign = "right"; x.font = `700 ${22 * u}px Aileron, 'Helvetica Neue', Arial, sans-serif`;
  const ya = 56 * u, jarak = 16 * u; let xr = W - 28 * u;
  [["post", 700], ["reels", 400], ["story", 700]].forEach(([t, bobot]) => {      // "reels" tidak tebal
    x.font = `${bobot} ${22 * u}px Aileron, 'Helvetica Neue', Arial, sans-serif`;
    x.fillText(t, xr, ya); xr -= x.measureText(t).width + jarak;
  });
  x.textAlign = "center";
  // doa di tengah bawah, rata tengah, baris dibuat seimbang (tidak ada baris yang jauh lebih pendek)
  x.textAlign = "center"; x.shadowBlur = 8 * u; x.font = `700 ${17 * u}px Aileron, 'Helvetica Neue', Arial, sans-serif`;
  const lebarMaks = Math.min(W * .8, 520 * u), tinggiBaris = 25 * u;
  const bungkus = (teks, lebar) => {
    const hasil = []; let baris = "";
    for (const kata of teks.split(" ")) {
      const coba = baris ? baris + " " + kata : kata;
      if (baris && x.measureText(coba).width > lebar) { hasil.push(baris); baris = kata; } else baris = coba;
    }
    return hasil.concat(baris);
  };
  const kalimat = "Semoga menjadi awal perjalanan rumah tangga yang penuh cinta, kebahagiaan, dan keberkahan.";
  const n = bungkus(kalimat, lebarMaks).length;
  let lo = lebarMaks * .4, hi = lebarMaks;                    // persempit selama jumlah barisnya tetap
  for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; bungkus(kalimat, mid).length > n ? lo = mid : hi = mid; }
  const barisDoa = [...bungkus(kalimat, hi), "", "Amin.."];
  let yb = H - 56 * u - 120 * u - (barisDoa.length - 1) * tinggiBaris;
  barisDoa.forEach(b => { x.fillText(b, T, yb); yb += tinggiBaris; });
  x.shadowBlur = 6 * u; x.font = `700 ${16 * u}px Aileron, 'Helvetica Neue', Arial, sans-serif`;
  x.fillText(C.tanggal || "wedding memories", T, H - 56 * u, W - 60 * u);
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
  await Promise.all(["700 100px 'Dancing Script'", "96px 'Jimmy Script'", "700 30px Aileron", "400 30px Aileron"].map(f => document.fonts.load(f))).catch(() => {});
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
  // video dari galeri: diputar ke kanvas lalu direkam ulang bersama tulisan (waktunya sama dengan panjang videonya)
  const olahGaleri = async f => {
    const url = URL.createObjectURL(f), vf = h("video", { playsInline: true, preload: "auto", src: url, style: "position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none" });
    vf.setAttribute("playsinline", ""); vf.setAttribute("webkit-playsinline", "");
    document.body.append(vf);                                 // iPhone lebih mau memutar video yang ada di halaman
    const lepas = () => { URL.revokeObjectURL(url); vf.remove(); };
    let tahap = "membuka video";
    try {
      await new Promise((ok, gagal) => {
        const t = setTimeout(() => gagal(new Error("video terlalu lama dibuka")), 15000);
        vf.onloadeddata = vf.onloadedmetadata = () => { clearTimeout(t); ok(); };
        vf.onerror = () => { clearTimeout(t); gagal(new Error("format video tidak didukung browser")); };
        vf.load();
      });
      if (vf.duration > C.maksVideoDetik + 1) { toast(`Video maksimal ${C.maksVideoDetik} detik`); return lepas(); }
      tahap = "menyiapkan gambar";
      const pot = vf.videoHeight >= vf.videoWidth, [w, hh] = pot ? [720, 1280] : [1280, 720];
      const c2 = h("canvas", { width: w, height: hh }), x2 = c2.getContext("2d");
      buatUkiran(w, hh);
      tahap = "menyiapkan suara";
      let suara = [];
      try {                                                    // suara asli video ikut direkam (tanpa terdengar saat diproses)
        const ac = new (window.AudioContext || window.webkitAudioContext)(), dest = ac.createMediaStreamDestination();
        ac.createMediaElementSource(vf).connect(dest); suara = dest.stream.getAudioTracks(); ac.resume?.().catch(() => {});
      } catch { suara = []; }
      tahap = "memutar video";
      try { await vf.play(); } catch { vf.muted = true; await vf.play(); suara = []; }   // diblokir? putar tanpa suara, tulisan tetap ikut
      tahap = "merekam";
      [...arah, putar, fromFile[0], rec].forEach(t => t.disabled = true);
      badge.className = "merekam"; badge.textContent = "Memproses videonya…";
      const aliran = new MediaStream([...c2.captureStream(30).getVideoTracks(), ...suara]);
      record(aliran, ["video/mp4", "video/webm;codecs=vp8,opus", "video/webm"], C.maksVideoDetik + 1,
        s => badge.textContent = `Memproses videonya… ${s} / ${Math.ceil(vf.duration)} dtk`,
        blob => { lepas(); done(blob); }, { videoBitsPerSecond: 1800000 });
      const mulai = recorder;
      vf.onended = () => mulai.state === "recording" && mulai.stop();
      const lukis = () => {
        if (!cv.isConnected || mulai.state !== "recording") return;
        gambarVideo(x2, vf, false);
        requestAnimationFrame(lukis);
      };
      lukis();
    } catch (e) {
      console.error(e); lepas(); buatUkiran(W, H);
      [...arah, putar, fromFile[0], rec].forEach(t => t.disabled = false);
      const sebab = `Gagal saat ${tahap}: ${e?.message || e?.name || "tidak diketahui"}`;
      if (f.size <= 25e6 && /mp4|webm|quicktime/.test(f.type)) { toast(sebab + ". Dikirim tanpa tulisan."); done(f); }   // cadangan agar tamu tetap bisa mengirim
      else toast(sebab);
    }
  };
  const fromFile = fileFallback("video/*", f => {
    // Video diperkecil lewat pemrosesan (±1,8 Mbps), jadi ukuran asli dari HP tidak dibatasi. Batas 25 MB hanya jika tidak bisa diproses.
    if (bisaBingkai) return /^video\/|^$/.test(f.type) ? olahGaleri(f) : toast("Pilih file video");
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
          svgKamera('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'), r.type === "photo" ? "Simpan Foto" : "Simpan Video"))));
  document.body.append(d); d.showModal();
}

/* ---------- Halaman cetak: kertas 4R / 3R, atau 2R & strip yang digabung di satu kertas 4R ---------- */
const IKON_PRINTER = '<path d="M7 9V3h10v6"/><path d="M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/>';
const KERTAS = { "2R": [63.5, 88.9, "2,5 × 3,5 in"], "3R": [88.9, 127, "3,5 × 5 in"], "4R": [101.6, 152.4, "4 × 6 in"] }; // lebar, tinggi (mm)
const MODE_CETAK = {
  "2R": { kertas: "4R", jumlah: 2, kecil: "2 strip di kertas 4R" },   // strip panjang ukuran 2R, dua sekaligus di 4R
  "3R": { kertas: "3R", jumlah: 1, kecil: "3,5 × 5 in" },            // foto agak kotak panjang
};
let cetakAwal = null;
const modeOtomatis = q => q < .42 ? "2R" : "3R";                      // q = sisi pendek / sisi panjang foto

// Semua ukuran dalam mm. Foto selalu memenuhi satu kertas penuh (tanpa tepi putih).
function tataKertas(mode, tegak) {
  const [kw, kt] = KERTAS[MODE_CETAK[mode].kertas], [pw, ph] = tegak ? [kw, kt] : [kt, kw];
  if (mode === "3R") return { pw, ph, rect: [[0, 0, pw, ph]], potong: null };
  return tegak ? { pw, ph, rect: [[0, 0, pw / 2, ph], [pw / 2, 0, pw / 2, ph]], potong: "v" }
               : { pw, ph, rect: [[0, 0, pw, ph / 2], [0, ph / 2, pw, ph / 2]], potong: "h" };
}
const gayaHalaman = h("style");
document.head.append(gayaHalaman, h("style", {}, `
@media screen{#cetak{display:none}}
@media print{
  body>*:not(#cetak){display:none!important}
  html,body{margin:0!important;padding:0!important;background:#fff!important;width:auto!important;height:auto!important;min-height:0!important;overflow:visible!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  #cetak{display:block;position:absolute;left:0;top:0;width:var(--pw);height:var(--ph);overflow:hidden;background:#fff;break-inside:avoid;page-break-inside:avoid}
  .slot{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
.slot{position:absolute;overflow:hidden}
.slot img{width:100%;height:100%;object-fit:contain;display:block}
.gpotong{position:absolute;display:block;border:0 dashed #cfcfcf}
.gpotong.v{top:0;bottom:0;left:50%;border-left-width:.2mm}
.gpotong.h{left:0;right:0;top:50%;border-top-width:.2mm}
#app:has(.cph){height:100vh;height:100dvh;min-height:0;overflow:hidden;padding:14px 16px calc(12px + env(safe-area-inset-bottom));gap:0;background:radial-gradient(circle at 50% 30%,#fffdf8,#f8f1e4 70%,#f1e6d2)}
.cph{flex:1;min-height:0;display:flex;flex-direction:column;gap:8px}
.cph-atas{display:flex;align-items:center;justify-content:space-between}
.cph-atas h2{margin:0;font:600 1.15rem "Playfair Display",Georgia,serif;color:#7a2634}
.cph-atas i{width:62px}
.cph-meja{flex:1;min-height:0;container-type:size;display:flex;align-items:center;justify-content:center}
.cph-kertas{position:relative;width:min(100cqw,calc(100cqh * var(--r,.667)));aspect-ratio:var(--r,.667);background:#fff;box-shadow:0 8px 22px #2a070d40,0 0 0 1px #00000014}
.cph-kertas .slot{box-shadow:inset 0 0 0 1px #0000000f}
.cph-kertas .gpotong.v{border-left-width:1px}
.cph-kertas .gpotong.h{border-top-width:1px}
.cph-kertas .slot.kosong{display:flex;align-items:center;justify-content:center;text-align:center;border:1.5px dashed #cbb98f;background:#fbf6ea;color:#a98443;font:600 .78rem "Playfair Display",Georgia,serif;cursor:pointer;box-shadow:none}
.cph-kertas .slot.aktif{outline:2.5px solid #c9a24a;outline-offset:-2px}
.cph-x{position:absolute;top:4px;right:4px;width:22px;height:22px;padding:0;border:0;border-radius:50%;background:#2a070dbb;color:#fff;font:600 14px/22px sans-serif;cursor:pointer}
.cph-mode{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
.cph-mode button{padding:7px 2px;border-radius:12px;border:1px solid #d4af66;background:#fffdf8;color:#7a2634;font:600 .85rem "Playfair Display",Georgia,serif;cursor:pointer}
.cph-mode small{display:block;font:400 .58rem sans-serif;color:#8a6a5a;margin-top:1px}
.cph-mode button[aria-pressed=true]{background:#7a2634;border-color:#7a2634;color:#fff}
.cph-mode button[aria-pressed=true] small{color:#f1d9d9}
.cph-info{margin:0;text-align:center;font-size:.72rem;color:#8a6a5a}
.cph-bar{display:flex;gap:6px}
.cph-bar button{flex:1;padding:7px 4px;border-radius:999px;border:1px solid #d4af66;background:none;color:#7a2634;font:600 .74rem "Playfair Display",Georgia,serif;cursor:pointer}
.cph-bar button[aria-pressed=true]{background:#7a263414}
.cph-bar button[hidden]{display:none}
.cph-tepi{align-items:center}.cph-tepi span{font-size:.72rem;color:#8a6a5a}.cph-tepi button{padding:5px 4px}
.cph-tray{display:flex;gap:6px;overflow-x:auto;padding:2px 1px 4px;scrollbar-width:none;min-height:62px;align-items:center;font-size:.78rem;color:#8a6a5a}
.cph-tray::-webkit-scrollbar{display:none}
.cph-tray button{position:relative;flex:0 0 auto;height:58px;padding:0;border:2px solid transparent;border-radius:8px;background:#fff;overflow:hidden;cursor:pointer}
.cph-tray img{height:100%;width:auto!important;max-width:none!important;display:block}
.cph-tray button.pakai{border-color:#c9a24a}
.cph-tray b{position:absolute;right:2px;bottom:2px;min-width:16px;height:16px;border-radius:8px;background:#7a2634;color:#fff;font:600 .65rem/16px sans-serif;text-align:center}
.cph-cetak{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:13px;border:0;border-radius:999px;background:linear-gradient(#8e2138,#6b1a2b);color:#fff;font:600 1rem "Playfair Display",Georgia,serif;cursor:pointer;box-shadow:0 6px 14px #7a263440}
.cph-cetak svg{width:20px;height:20px}
.cph-cetak:disabled{opacity:.45;box-shadow:none}
.cph-pdf{width:100%;padding:8px;border:1px solid #d4af66;border-radius:999px;background:none;color:#7a2634;font:600 .76rem "Playfair Display",Georgia,serif;cursor:pointer}.cph-pdf:disabled{opacity:.45}
.cph-tips{margin:0;text-align:center;font-size:.62rem;line-height:1.35;color:#8a6a5a}
`));
const slotEl = (foto, [x, y, w, t], tata) => {
  const el = h("div", { className: "slot" + (foto ? "" : " kosong") }, foto && h("img", { src: foto.mediaUrl, alt: "" }));
  if (foto?.rasio) el.firstChild.style.objectFit = Math.abs(foto.rasio - w / t) / (w / t) < .08 ? "fill" : "contain";
  el.style.cssText = `left:${x / tata.pw * 100}%;top:${y / tata.ph * 100}%;width:${w / tata.pw * 100}%;height:${t / tata.ph * 100}%`;
  return el;
};
function jalankanCetak(daftar, tata) {
  gayaHalaman.textContent = `@page{size:${tata.pw}mm ${tata.ph}mm;margin:0}`;
  document.getElementById("cetak")?.remove();
  const wadah = h("div", { id: "cetak", style: `--pw:${tata.pw}mm;--ph:${tata.ph}mm` },
    ...daftar.map(x => slotEl(x.foto, x.rect, tata)), tata.potong && h("i", { className: "gpotong " + tata.potong }));
  document.body.append(wadah);
  return new Promise(selesai => {
    const bersih = () => { wadah.remove(); removeEventListener("afterprint", bersih); selesai(); };
    addEventListener("afterprint", bersih);
    Promise.all([...wadah.querySelectorAll("img")].map(i => i.decode().catch(() => {}))).then(() => setTimeout(() => { print(); setTimeout(selesai, 3000); }, 60));
  });
}

// PDF berukuran persis kertas (4R / 3R): cetak dari penampil PDF memakai "Ukuran sebenarnya", lebih andal daripada jendela cetak browser.
async function buatPdf(daftar, tata) {
  const pt = mm => mm * 72 / 25.4, PX = 300 / 25.4;                       // 300 dpi
  const muat = src => new Promise((ok, gagal) => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => ok(im); im.onerror = gagal; im.src = src; });
  const gambar = [];
  for (const x of daftar) {
    const im = await muat(x.foto.mediaUrl), [, , w, t] = x.rect;
    const cw = Math.round(w * PX), ch = Math.round(t * PX), c = h("canvas", { width: cw, height: ch }), g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, cw, ch);
    const rs = im.naturalWidth / im.naturalHeight, rk = cw / ch;
    if (Math.abs(rs - rk) / rk < .08) g.drawImage(im, 0, 0, cw, ch);       // hampir sama: penuhi kotak
    else { const dw = rs > rk ? cw : ch * rs, dh = rs > rk ? cw / rs : ch; g.drawImage(im, (cw - dw) / 2, (ch - dh) / 2, dw, dh); }
    const bl = await new Promise(r => c.toBlob(r, "image/jpeg", .95));
    gambar.push({ b: new Uint8Array(await bl.arrayBuffer()), cw, ch });
  }
  let isi = "";
  daftar.forEach((x, i) => {
    const [px, py, w, t] = x.rect;
    isi += `q ${pt(w).toFixed(2)} 0 0 ${pt(t).toFixed(2)} ${pt(px).toFixed(2)} ${pt(tata.ph - py - t).toFixed(2)} cm /I${i} Do Q\n`;
  });
  if (tata.potong) isi += `0.8 G 0.4 w [3 3] 0 d ` + (tata.potong === "v"
    ? `${pt(tata.pw / 2).toFixed(2)} 0 m ${pt(tata.pw / 2).toFixed(2)} ${pt(tata.ph).toFixed(2)} l S\n`
    : `0 ${pt(tata.ph / 2).toFixed(2)} m ${pt(tata.pw).toFixed(2)} ${pt(tata.ph / 2).toFixed(2)} l S\n`);
  const enc = new TextEncoder(), bagian = [], ofs = [];
  let len = 0;
  const tulis = d => { const u = typeof d === "string" ? enc.encode(d) : d; bagian.push(u); len += u.length; };
  const obj = (n, d) => { ofs[n] = len; tulis(`${n} 0 obj\n`); (Array.isArray(d) ? d : [d]).forEach(tulis); tulis("\nendobj\n"); };
  const n = daftar.length;
  tulis("%PDF-1.4\n");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pt(tata.pw).toFixed(2)} ${pt(tata.ph).toFixed(2)}] /Contents 4 0 R /Resources << /XObject << ${gambar.map((_, i) => `/I${i} ${5 + i} 0 R`).join(" ")} >> >> >>`);
  obj(4, `<< /Length ${enc.encode(isi).length} >>\nstream\n${isi}endstream`);
  gambar.forEach((g, i) => obj(5 + i, [`<< /Type /XObject /Subtype /Image /Width ${g.cw} /Height ${g.ch} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${g.b.length} >>\nstream\n`, g.b, "\nendstream"]));
  const xref = len;
  tulis(`xref\n0 ${5 + n}\n0000000000 65535 f \n` + ofs.slice(1).map(o => String(o).padStart(10, "0") + " 00000 n \n").join(""));
  tulis(`trailer\n<< /Size ${5 + n} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(bagian, { type: "application/pdf" });
}

async function cetakHalaman() {
  const mine = run, awal = cetakAwal;
  cetakAwal = null;
  const st = { mode: "3R", manual: false, slot: [null], aktif: 0, tepi: 1 };
  const ukuran = {};                                    // id -> { q, tegak }
  let rows = [];
  const dimensi = async r => {
    if (ukuran[r.id]) return ukuran[r.id];
    const im = new Image(); im.src = r.mediaUrl;
    try { await im.decode(); } catch { return { q: .667, tegak: true, rasio: .667 }; }
    const [a, b] = [im.naturalWidth, im.naturalHeight];
    return ukuran[r.id] = { q: Math.min(a, b) / Math.max(a, b), tegak: b >= a, rasio: a / b };
  };
  const jumlah = () => MODE_CETAK[st.mode].jumlah;
  const isiSlot = () => st.slot.filter(Boolean);
  const TEPI = [["Penuh", 1], ["Aman", .95], ["Lebih aman", .9]];   // printer foto sering memotong 1–3 mm di tepi
  const tataSekarang = () => {
    const t = tataKertas(st.mode, ukuran[isiSlot()[0]?.id]?.tegak ?? true), f = TEPI[st.tepi][1];
    if (f < 1) t.rect = t.rect.map(([x, y, w, h2]) => [x + w * (1 - f) / 2, y + h2 * (1 - f) / 2, w * f, h2 * f]);
    return t;
  };
  function gantiMode(m, manual) {
    st.mode = m; st.manual = st.manual || manual;
    st.slot = Array.from({ length: jumlah() }, (_, i) => st.slot[i] || null);
    const k = st.slot.findIndex(x => !x);              // kotak aktif = kotak kosong pertama
    st.aktif = k >= 0 ? k : 0;
  }
  async function taruh(r) {
    const u = await dimensi(r);
    if (mine !== run) return;
    r.rasio = u.rasio;
    if (!st.manual && !isiSlot().length) gantiMode(modeOtomatis(u.q), false);   // ukuran kertas mengikuti foto pertama
    st.slot[st.aktif] = r;
    const kosong = st.slot.findIndex(x => !x);
    if (kosong >= 0) st.aktif = kosong;
    segar();
  }
  const hapus = i => { st.slot[i] = null; st.aktif = i; if (!isiSlot().length && !st.manual) gantiMode("3R", false); segar(); };

  const kertas = h("div", { className: "cph-kertas" }), meja = h("div", { className: "cph-meja" }, kertas);
  const info = h("p", { className: "cph-info" }), tips = h("p", { className: "cph-tips" });
  const tray = h("div", { className: "cph-tray" }, "Memuat foto…");
  const tombol = h("button", { type: "button", className: "cph-cetak" }, svgKamera(IKON_PRINTER), h("span", {}, "Cetak Sekarang"));
  const tombolPdf = h("button", { type: "button", className: "cph-pdf" }, "Simpan PDF ukuran pas (lebih aman untuk printer)");
  const chipMode = Object.entries(MODE_CETAK).map(([m, v]) =>
    h("button", { type: "button", "data-m": m, onclick: () => { gantiMode(m, true); segar(); } }, m, h("small", {}, v.kecil)));
  const chipTepi = TEPI.map(([nama], i) => h("button", { type: "button", onclick: () => { st.tepi = i; segar(); } }, nama));
  const semua = h("button", { type: "button", onclick: () => { const f = isiSlot()[0]; if (f) st.slot = st.slot.map(() => f); segar(); } }, "Isi semua kotak dengan foto ini");
  const kosongkan = h("button", { type: "button", onclick: () => { st.slot = st.slot.map(() => null); st.aktif = 0; if (!st.manual) gantiMode("3R", false); segar(); } }, "Kosongkan");

  function segar() {
    const tata = tataSekarang(), n = isiSlot().length;
    meja.style.setProperty("--r", tata.pw / tata.ph);
    kertas.replaceChildren(...tata.rect.map((rc, i) => {
      const r = st.slot[i];
      const el = slotEl(r, rc, tata);
      if (!r) el.append(h("span", {}, jumlah() > 1 ? "+ Foto " + (i + 1) : "+ Pilih foto"));
      if (jumlah() > 1 && i === st.aktif) el.classList.add("aktif");
      el.onclick = () => { st.aktif = i; segar(); };
      if (r) el.append(h("button", { type: "button", className: "cph-x", "aria-label": "Hapus foto", onclick: e => { e.stopPropagation(); hapus(i); } }, "×"));
      return el;
    }), tata.potong && h("i", { className: "gpotong " + tata.potong }));
    chipTepi.forEach((b, i) => b.setAttribute("aria-pressed", String(i === st.tepi)));
    chipMode.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.m === st.mode)));
    const nama = { "3R": "Kertas 3R · 3,5 × 5 in", "2R": "Strip 2R × 2 pada kertas 4R · 4 × 6 in" }[st.mode];
    tips.textContent = `Cetak dari PDF: buka PDF-nya, pilih kertas ${st.mode === "3R" ? "3R / 3,5×5 in" : "4R / 4×6 in"} & skala “Ukuran sebenarnya” (100%), jangan “Fit”.`;
    info.textContent = `${nama} · ${tata.pw > tata.ph ? "mendatar" : "tegak"}${!st.manual && n ? " · otomatis dari foto" : ""}`;
    semua.hidden = !(jumlah() > 1 && n && n < jumlah());
    kosongkan.hidden = !n;
    const hitung = {}; st.slot.forEach(r => r && (hitung[r.id] = (hitung[r.id] || 0) + 1));
    [...tray.querySelectorAll("button")].forEach(b => {
      b.classList.toggle("pakai", !!hitung[b.dataset.id]);
      b.querySelector("b")?.remove();
      if (hitung[b.dataset.id] > 1) b.append(h("b", {}, "×" + hitung[b.dataset.id]));
    });
    tombol.disabled = !n; tombolPdf.disabled = !n;
    tombol.lastChild.textContent = n ? "Cetak Sekarang" : "Pilih foto dulu";
  }
  tombol.onclick = async () => {
    const tata = tataSekarang(), daftar = st.slot.map((r, i) => r && { foto: r, rect: tata.rect[i] }).filter(Boolean);
    if (!daftar.length) return;
    tombol.disabled = true;
    await jalankanCetak(daftar, tata);
    if (mine === run) segar();
  };

  tombolPdf.onclick = async () => {
    const tata = tataSekarang(), daftar = st.slot.map((r, i) => r && { foto: r, rect: tata.rect[i] }).filter(Boolean);
    if (!daftar.length) return;
    tombolPdf.disabled = true; tombolPdf.textContent = "Menyiapkan PDF…";
    try {
      const url = URL.createObjectURL(await buatPdf(daftar, tata));
      const a = h("a", { href: url, download: `cetak-${st.mode === "3R" ? "3R" : "4R"}.pdf` });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { console.error(e); toast("Gagal membuat PDF. Coba muat ulang."); }
    tombolPdf.textContent = "Simpan PDF ukuran pas (lebih aman untuk printer)"; segar();
  };

  show(h("div", { className: "cph" },
    h("div", { className: "cph-atas" }, back("#/feed"), h("h2", {}, "Cetak Foto"), h("i")),
    meja, info,
    h("div", { className: "cph-mode" }, chipMode),
    h("div", { className: "cph-bar" }, semua, kosongkan),
    h("div", { className: "cph-bar cph-tepi" }, h("span", {}, "Tepi:"), chipTepi),
    tray, tombol, tombolPdf,
    tips));
  segar();

  try { rows = (await Store.list(false)).filter(r => r.type === "photo" && r.mediaUrl); } catch (e) { tray.textContent = e.message; return; }
  if (mine !== run) return;
  tray.replaceChildren(...(rows.length ? rows.map(r => h("button", { type: "button", "data-id": r.id, "aria-label": "Foto " + (r.guest_name || ""), onclick: () => taruh(r) },
    h("img", { src: r.mediaUrl, alt: "", loading: "lazy" }))) : ["Belum ada foto di galeri."]));
  if (awal) await taruh(rows.find(x => x.id === awal.id) || awal);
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
      h("a", { href: "#/", "aria-label": "Beranda", onclick: e => {
        e.preventDefault();               // selalu ke layar depan, apa pun riwayat sebelumnya
        jejak = [];
        if (location.hash === "#/") router(); else location.hash = "#/";
      } }, ikon("rumah")),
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
cetakHalaman = lacak("cetak", cetakHalaman);

const routes = { "": home, cetak: cetakHalaman, buat: pilih, feed: profil, buku: () => galeri("buku"),
  dinding: () => galeri("dinding"), pengantin, qr, mempelai: admin };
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

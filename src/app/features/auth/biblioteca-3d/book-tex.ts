// Texturas do livro antigo da mesa: couro vermelho envelhecido com douração gravada,
// guardas marmorizadas, papel amarelado com texto impresso e a página da dedicatória.
import * as THREE from 'three';
import { BOARD_H, BOARD_W, PAGE_H, PAGE_W, SPINE } from './book-shape';
import { Ctx, FONT, Random, canvas2d, canvasTexture, rng } from './canvas';

type Mode = 'color' | 'bump';

const GOLD = '#C29A52';
const TOOL = '#1A0B09';
const INK = 'rgba(38,26,16,.82)';
const LEATHER = '#6C1D1A';

// Grão fino: repete um quadrado de pontos claros e escuros, sem ler a imagem de volta da GPU.
function noise(g: Ctx, w: number, h: number, amp: number, r: Random): void {
  const size = 256;
  const [tile, t] = canvas2d(size, size);
  const image = t.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const n = (r() - 0.5) * amp;
    image.data.fill(n > 0 ? 255 : 0, i, i + 3);
    image.data[i + 3] = Math.abs(n);
  }
  t.putImageData(image, 0, 0);
  const pattern = g.createPattern(tile, 'repeat');
  if (!pattern) return;
  g.fillStyle = pattern;
  g.fillRect(0, 0, w, h);
}
function blobs(
  g: Ctx,
  w: number,
  h: number,
  r: Random,
  n: number,
  color: string,
  aMax: number,
  sMin: number,
  sMax: number,
): void {
  for (let i = 0; i < n; i++) {
    const x = r() * w,
      y = r() * h,
      s = sMin + r() * (sMax - sMin);
    const gr = g.createRadialGradient(x, y, 0, x, y, s);
    gr.addColorStop(0, color.replace('A', (aMax * r()).toFixed(3)));
    gr.addColorStop(1, color.replace('A', '0'));
    g.fillStyle = gr;
    g.fillRect(x - s, y - s, s * 2, s * 2);
  }
}

// ---------- couro ----------
function leatherBase(
  g: Ctx,
  w: number,
  h: number,
  r: Random,
  { cracks = 26, wearEdges = true } = {},
) {
  g.fillStyle = LEATHER;
  g.fillRect(0, 0, w, h);
  blobs(g, w, h, r, 90, 'rgba(30,6,5,A)', 0.35, w * 0.03, w * 0.22);
  blobs(g, w, h, r, 70, 'rgba(170,60,50,A)', 0.22, w * 0.03, w * 0.18);
  // marcas finas de veio (como no couro marroquim)
  g.lineWidth = 1;
  for (let i = 0; i < 260; i++) {
    const x = r() * w,
      y = r() * h,
      l = 6 + r() * 26,
      a = r() * Math.PI;
    g.strokeStyle = `rgba(${r() > 0.5 ? '20,4,3' : '190,90,80'},${0.08 + r() * 0.1})`;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(
      x + Math.cos(a) * l * 0.5 + r() * 4,
      y + Math.sin(a) * l * 0.5,
      x + Math.cos(a) * l,
      y + Math.sin(a) * l,
    );
    g.stroke();
  }
  // rachaduras: caminhos quase horizontais, escuro com borda clara
  for (let i = 0; i < cracks; i++) {
    let x = r() * w,
      y = r() * h;
    const pts: [number, number][] = [[x, y]];
    const dir = r() < 0.75 ? 0 : Math.PI / 2,
      len = w * (0.05 + r() * 0.3);
    for (let s = 0; s < len; s += 8) {
      x += Math.cos(dir + (r() - 0.5) * 1.2) * 8;
      y += Math.sin(dir + (r() - 0.5) * 1.2) * 8;
      pts.push([x, y]);
    }
    const lines: [string, number, number][] = [
      ['rgba(225,150,130,.22)', 1.4, 1.2],
      ['rgba(18,4,3,.6)', 0, 1.1 + r()],
    ];
    for (const [col, off, lw] of lines) {
      g.strokeStyle = col;
      g.lineWidth = lw;
      g.beginPath();
      pts.forEach(([px, py], k) => (k ? g.lineTo(px, py + off) : g.moveTo(px, py + off)));
      g.stroke();
    }
  }
  noise(g, w, h, 22, r);
  if (wearEdges) wear(g, w, h, r);
}
// bordas e cantos gastos: o couro some e aparece o papelão marrom claro
function wear(g: Ctx, w: number, h: number, r: Random): void {
  const m = Math.min(w, h);
  for (let i = 0; i < 900; i++) {
    const side = (r() * 4) | 0,
      t = r(),
      depth = Math.pow(r(), 3) * m * 0.035;
    const corner = Math.min(t, 1 - t) < 0.08 ? 2.2 : 1;
    let x, y;
    if (side === 0) {
      x = t * w;
      y = depth * corner;
    } else if (side === 1) {
      x = t * w;
      y = h - depth * corner;
    } else if (side === 2) {
      x = depth * corner;
      y = t * h;
    } else {
      x = w - depth * corner;
      y = t * h;
    }
    const s = 1 + r() * m * 0.012;
    g.fillStyle =
      r() < 0.6 ? `rgba(168,118,78,${0.25 + r() * 0.5})` : `rgba(120,70,45,${0.3 + r() * 0.4})`;
    g.beginPath();
    g.ellipse(x, y, s, s * (0.4 + r() * 0.8), r() * 3, 0, 7);
    g.fill();
  }
  const vg = g.createRadialGradient(w / 2, h / 2, m * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.55);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(20,5,3,.35)');
  g.fillStyle = vg;
  g.fillRect(0, 0, w, h);
}

// ---------- ornamentos gravados ----------
// folha de acanto simples (ponta para cima, base na origem)
function leaf(g: Ctx, len: number, wid: number): void {
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(wid, -len * 0.25, wid * 0.7, -len * 0.7, 0, -len);
  g.bezierCurveTo(-wid * 0.7, -len * 0.7, -wid, -len * 0.25, 0, 0);
  g.closePath();
}
function scroll(g: Ctx, s: number): void {
  // voluta em S
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(s * 0.5, -s * 0.1, s * 0.7, -s * 0.6, s * 0.35, -s * 0.7);
  g.bezierCurveTo(s * 0.1, -s * 0.75, s * 0.05, -s * 0.45, s * 0.28, -s * 0.42);
}
function rosette(g: Ctx, x: number, y: number, rad: number, mode: Mode): void {
  g.save();
  g.translate(x, y);
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i * Math.PI) / 4);
    leaf(g, rad, rad * 0.35);
    paint(g, mode, rad * 0.05);
    g.restore();
  }
  g.beginPath();
  g.arc(0, 0, rad * 0.28, 0, 7);
  paint(g, mode, rad * 0.05, true);
  g.restore();
}
// mode: 'color' (preto gravado + filete dourado) ou 'bump' (afundado em cinza)
function paint(g: Ctx, mode: Mode, lw: number, gold = false): void {
  if (mode === 'bump') {
    g.fillStyle = '#3a3a3a';
    g.fill();
    g.strokeStyle = '#202020';
    g.lineWidth = lw * 1.4;
    g.stroke();
    return;
  }
  g.fillStyle = gold ? GOLD : TOOL;
  g.globalAlpha = gold ? 0.85 : 0.88;
  g.fill();
  g.globalAlpha = 0.9;
  g.strokeStyle = GOLD;
  g.lineWidth = lw;
  g.stroke();
  g.globalAlpha = 1;
}
function fillet(
  g: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  lw: number,
  mode: Mode,
  color: string,
): void {
  g.lineWidth = lw;
  g.strokeStyle = mode === 'bump' ? '#2a2a2a' : color;
  g.strokeRect(x, y, w, h);
}
function cornerPiece(g: Ctx, s: number, mode: Mode): void {
  for (const [rot, k] of [
    [0, 1],
    [-0.9, 0.8],
    [0.9, 0.8],
  ]) {
    g.save();
    g.rotate(Math.PI * 0.75 + rot);
    leaf(g, s * k, s * 0.26 * k);
    paint(g, mode, s * 0.03);
    g.restore();
  }
  for (const flip of [1, -1]) {
    g.save();
    g.scale(flip, 1);
    g.rotate(-Math.PI / 4);
    g.translate(s * 0.25, s * 0.1);
    scroll(g, s * 0.9);
    g.lineWidth = s * 0.07;
    g.strokeStyle = mode === 'bump' ? '#2a2a2a' : TOOL;
    g.stroke();
    if (mode !== 'bump') {
      g.lineWidth = s * 0.02;
      g.strokeStyle = GOLD;
      g.stroke();
    }
    g.restore();
  }
  g.beginPath();
  g.arc(0, 0, s * 0.12, 0, 7);
  paint(g, mode, s * 0.03, true);
}
function centerPiece(g: Ctx, s: number, mode: Mode): void {
  // haste vertical com folhas e rosetas, cruz de folhas no meio (como na referência)
  for (const dir of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const y = dir * s * (0.32 + k * 0.2),
        size = s * (0.42 - k * 0.07);
      for (const side of [-1, 1]) {
        g.save();
        g.translate(0, y);
        g.rotate(side * (1.05 - k * 0.12) + (dir < 0 ? 0 : Math.PI));
        leaf(g, size, size * 0.3);
        paint(g, mode, s * 0.012);
        g.restore();
      }
    }
    g.save();
    g.translate(0, dir * s * 0.3);
    g.rotate(dir < 0 ? 0 : Math.PI);
    leaf(g, s * 0.95, s * 0.16);
    paint(g, mode, s * 0.012);
    g.restore();
    rosette(g, 0, dir * s * 1.32, s * 0.12, mode);
    for (const side of [-1, 1]) {
      g.save();
      g.translate(side * s * 0.3, 0);
      g.rotate((side * Math.PI) / 2);
      leaf(g, s * 0.6, s * 0.14);
      paint(g, mode, s * 0.012);
      g.restore();
      g.save();
      g.translate(side * s * 0.5, dir * s * 0.22);
      g.scale(side, dir);
      scroll(g, s * 0.5);
      g.lineWidth = s * 0.03;
      g.strokeStyle = mode === 'bump' ? '#2a2a2a' : TOOL;
      g.stroke();
      if (mode !== 'bump') {
        g.lineWidth = s * 0.01;
        g.strokeStyle = GOLD;
        g.stroke();
      }
      g.restore();
    }
  }
  // medalhão
  g.beginPath();
  g.ellipse(0, 0, s * 0.34, s * 0.4, 0, 0, 7);
  paint(g, mode, s * 0.015);
  rosette(g, 0, 0, s * 0.22, mode);
}
function coverTooling(g: Ctx, w: number, h: number, mode: Mode): void {
  const u = w / 100;
  fillet(g, u * 3, u * 3, w - u * 6, h - u * 6, u * 0.5, mode, GOLD);
  fillet(g, u * 4.6, u * 4.6, w - u * 9.2, h - u * 9.2, u * 1.4, mode, TOOL);
  fillet(g, u * 6.2, u * 6.2, w - u * 12.4, h - u * 12.4, u * 0.35, mode, GOLD);
  fillet(g, u * 7, u * 7, w - u * 14, h - u * 14, u * 0.25, mode, GOLD);
  const m = u * 14;
  for (const [x, y, rot] of [
    [m, m, 0],
    [w - m, m, Math.PI / 2],
    [w - m, h - m, Math.PI],
    [m, h - m, -Math.PI / 2],
  ]) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    cornerPiece(g, u * 11.5, mode);
    g.restore();
  }
  for (const [y, rot] of [
    [u * 11, 0],
    [h - u * 11, Math.PI],
  ]) {
    g.save();
    g.translate(w / 2, y);
    g.rotate(rot);
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      g.translate(u * 2, 0);
      g.rotate(Math.PI / 2);
      scroll(g, u * 9);
      g.lineWidth = u * 0.9;
      g.strokeStyle = mode === 'bump' ? '#2a2a2a' : TOOL;
      g.stroke();
      if (mode !== 'bump') {
        g.lineWidth = u * 0.25;
        g.strokeStyle = GOLD;
        g.stroke();
      }
      g.restore();
    }
    g.save();
    g.rotate(Math.PI);
    leaf(g, u * 6, u * 2.2);
    paint(g, mode, u * 0.3);
    g.restore();
    g.restore();
  }
  g.save();
  g.translate(w / 2, h / 2);
  centerPiece(g, u * 27, mode);
  g.restore();
}

// ---------- papel ----------
function paper(g: Ctx, w: number, h: number, r: Random, gutterLeft: boolean): void {
  g.fillStyle = '#EBDDBE';
  g.fillRect(0, 0, w, h);
  blobs(g, w, h, r, 30, 'rgba(160,120,60,A)', 0.12, w * 0.1, w * 0.5);
  // foxing: manchinhas cor de ferrugem
  for (let i = 0; i < 26; i++) {
    const x = r() * w,
      y = r() * h,
      s = 1 + r() * w * 0.012;
    g.fillStyle = `rgba(150,95,45,${0.08 + r() * 0.18})`;
    g.beginPath();
    g.arc(x, y, s, 0, 7);
    g.fill();
  }
  // borda externa mais escura, sombra na dobra
  const ex = g.createLinearGradient(gutterLeft ? w : 0, 0, gutterLeft ? w * 0.85 : w * 0.15, 0);
  ex.addColorStop(0, 'rgba(120,80,35,.25)');
  ex.addColorStop(1, 'rgba(120,80,35,0)');
  g.fillStyle = ex;
  g.fillRect(0, 0, w, h);
  for (const [y0, y1] of [
    [0, h * 0.06],
    [h, h * 0.94],
  ]) {
    const e = g.createLinearGradient(0, y0, 0, y1);
    e.addColorStop(0, 'rgba(120,80,35,.2)');
    e.addColorStop(1, 'rgba(120,80,35,0)');
    g.fillStyle = e;
    g.fillRect(0, 0, w, h);
  }
  const gu = g.createLinearGradient(gutterLeft ? 0 : w, 0, gutterLeft ? w * 0.16 : w * 0.84, 0);
  gu.addColorStop(0, 'rgba(70,45,20,.28)');
  gu.addColorStop(1, 'rgba(70,45,20,0)');
  g.fillStyle = gu;
  g.fillRect(0, 0, w, h);
  noise(g, w, h, 10, r);
}

// Machado de Assis, Dom Casmurro (1899), cap. I — domínio público
const TEXT =
  'Uma noite destas, vindo da cidade para o Engenho Novo, encontrei no trem da Central um rapaz aqui do bairro, que eu conheço de vista e de chapéu. Cumprimentou-me, sentou-se ao pé de mim, falou da Lua e dos ministros, e acabou recitando-me versos. A viagem era curta, e os versos pode ser que não fossem inteiramente maus. Sucedeu, porém, que, como eu estava cansado, fechei os olhos três ou quatro vezes; tanto bastou para que ele interrompesse a leitura e metesse os versos no bolso.';
const WORDS = TEXT.split(' ');

function printed(g: Ctx, w: number, h: number, seed: number, gutterLeft: boolean): void {
  const inner = w * 0.1,
    outer = w * 0.14,
    x0 = gutterLeft ? inner + w * 0.02 : outer,
    x1 = w - (gutterLeft ? outer : inner + w * 0.02);
  const fs = w * 0.036,
    lh = fs * 1.42;
  g.fillStyle = INK;
  g.textBaseline = 'alphabetic';
  g.font = `400 ${fs * 0.78}px ${FONT}`;
  g.letterSpacing = `${fs * 0.18}px`;
  g.textAlign = 'center';
  g.fillText('DOM CASMURRO', (x0 + x1) / 2, h * 0.075);
  g.letterSpacing = '0px';
  let y = h * 0.13,
    wi = (seed * 7) % WORDS.length;
  if (seed % 3 === 0) {
    // início de capítulo
    g.font = `600 ${fs * 1.05}px ${FONT}`;
    g.fillText('CAPÍTULO PRIMEIRO', (x0 + x1) / 2, h * 0.2);
    g.font = `italic 400 ${fs}px ${FONT}`;
    g.fillText('Do título', (x0 + x1) / 2, h * 0.2 + lh * 1.2);
    y = h * 0.2 + lh * 3;
    wi = 0;
  }
  g.font = `400 ${fs}px ${FONT}`;
  g.textAlign = 'left';
  const space = g.measureText(' ').width;
  let indent = wi === 0;
  while (y < h * 0.9) {
    const avail = x1 - x0 - (indent ? fs * 1.4 : 0);
    const words: [string, number][] = [];
    let width = 0;
    while (true) {
      const wd = WORDS[wi % WORDS.length],
        ww = g.measureText(wd).width;
      if (words.length && width + space + ww > avail) break;
      words.push([wd, ww]);
      width += (words.length > 1 ? space : 0) + ww;
      wi++;
      if (wi % WORDS.length === 0) break;
    }
    const paraEnd = wi % WORDS.length === 0;
    const gap = !paraEnd && words.length > 1 ? (avail - width) / (words.length - 1) + space : space;
    let x = x0 + (indent ? fs * 1.4 : 0);
    for (const [wd, ww] of words) {
      g.fillText(wd, x, y);
      x += ww + gap;
    }
    indent = paraEnd;
    y += lh;
  }
  g.font = `400 ${fs * 0.8}px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(String(seed), (x0 + x1) / 2, h * 0.955);
}

function ornamentRule(g: Ctx, cx: number, y: number, wd: number, color: string): void {
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = wd * 0.006;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx + s * wd * 0.06, y);
    g.lineTo(cx + s * wd * 0.5, y);
    g.stroke();
    g.beginPath();
    g.moveTo(cx + s * wd * 0.5, y);
    g.bezierCurveTo(
      cx + s * wd * 0.56,
      y - wd * 0.05,
      cx + s * wd * 0.62,
      y + wd * 0.02,
      cx + s * wd * 0.55,
      y + wd * 0.025,
    );
    g.stroke();
  }
  g.beginPath();
  g.moveTo(cx, y - wd * 0.035);
  g.lineTo(cx + wd * 0.03, y);
  g.lineTo(cx, y + wd * 0.035);
  g.lineTo(cx - wd * 0.03, y);
  g.closePath();
  g.fill();
}

export function makeBookTextures(renderer: THREE.WebGLRenderer) {
  const [W, H, BW, BH] = [PAGE_W, PAGE_H, BOARD_W, BOARD_H];
  const r = rng(1899);
  // capa da frente (cor + relevo)
  const CW = 1024,
    CH = Math.round((CW * BH) / BW);
  const [cc, cg] = canvas2d(CW, CH);
  leatherBase(cg, CW, CH, r);
  coverTooling(cg, CW, CH, 'color');
  wear(cg, CW, CH, r);
  const [bc, bg] = canvas2d(CW / 2, CH / 2);
  bg.fillStyle = '#9a9a9a';
  bg.fillRect(0, 0, CW / 2, CH / 2);
  bg.scale(0.5, 0.5);
  coverTooling(bg, CW, CH, 'bump');
  bg.setTransform(1, 0, 0, 1, 0, 0);
  noise(bg, CW / 2, CH / 2, 30, r);
  const cover = canvasTexture(cc, renderer),
    coverBump = canvasTexture(bc, renderer, false);
  // couro liso (capa de trás, bordas e lombada)
  const [lc, lg] = canvas2d(512, 512);
  leatherBase(lg, 512, 512, r, { cracks: 10, wearEdges: false });
  const leather = canvasTexture(lc, renderer);
  leather.wrapS = leather.wrapT = THREE.RepeatWrapping;
  const [kc, kg] = canvas2d(CW / 2, CH / 2);
  leatherBase(kg, CW / 2, CH / 2, r, { cracks: 12 });
  fillet(kg, CW * 0.015, CW * 0.015, CW / 2 - CW * 0.03, CH / 2 - CW * 0.03, 2, 'color', GOLD);
  const backCover = canvasTexture(kc, renderer);
  // guarda: viragem de couro com filete dourado na borda + papel marmorizado
  const [ec, eg] = canvas2d(CW / 2, CH / 2);
  const ew = CW / 2,
    eh = CH / 2,
    turn = ew * 0.065;
  leatherBase(eg, ew, eh, r, { cracks: 4, wearEdges: false });
  eg.strokeStyle = GOLD;
  eg.lineWidth = 2;
  eg.strokeRect(turn * 0.45, turn * 0.45, ew - turn * 0.9, eh - turn * 0.9);
  eg.save();
  eg.beginPath();
  eg.rect(turn, turn, ew - turn * 2, eh - turn * 2);
  eg.clip();
  eg.fillStyle = '#2B3348';
  eg.fillRect(0, 0, ew, eh);
  for (let i = 0; i < 260; i++) {
    // marmorizado: veios curvos
    const y = r() * eh,
      amp = 6 + r() * 20,
      col = [
        'rgba(150,60,50,.5)',
        'rgba(210,180,120,.45)',
        'rgba(20,24,36,.6)',
        'rgba(90,110,140,.5)',
      ][(r() * 4) | 0];
    eg.strokeStyle = col;
    eg.lineWidth = 1 + r() * 4;
    eg.beginPath();
    for (let x = 0; x <= ew; x += 8) eg.lineTo(x, y + Math.sin(x / (20 + r() * 4) + i) * amp);
    eg.stroke();
  }
  eg.restore();
  const endpaper = canvasTexture(ec, renderer);
  // corte das páginas: papel envelhecido em lâminas
  const [dc, dg] = canvas2d(128, 512);
  dg.fillStyle = '#DCCBA6';
  dg.fillRect(0, 0, 128, 512);
  for (let x = 0; x < 128; x += 2) {
    dg.fillStyle =
      r() < 0.5 ? `rgba(110,80,40,${0.06 + r() * 0.1})` : `rgba(255,248,230,${0.1 + r() * 0.2})`;
    dg.fillRect(x, 0, 1, 512);
  }
  blobs(dg, 128, 512, r, 18, 'rgba(120,80,40,A)', 0.25, 10, 60);
  const edge = canvasTexture(dc, renderer);

  const PW = 640,
    PH = Math.round((PW * H) / W);
  const page = (draw: (g: Ctx, w: number, h: number) => void, gutterLeft: boolean) => {
    const [c, g] = canvas2d(PW, PH);
    paper(g, PW, PH, r, gutterLeft);
    draw(g, PW, PH);
    return canvasTexture(c, renderer);
  };
  const title = page((g, w, h) => {
    g.textAlign = 'center';
    g.fillStyle = INK;
    g.font = `600 ${w * 0.085}px ${FONT}`;
    g.letterSpacing = `${w * 0.012}px`;
    g.fillText('ACERVOBOX', w / 2, h * 0.36);
    g.letterSpacing = '0px';
    ornamentRule(g, w / 2, h * 0.41, w * 0.5, 'rgba(38,26,16,.7)');
    g.font = `italic 400 ${w * 0.04}px ${FONT}`;
    g.fillText('Tudo o que você leu e assistiu,', w / 2, h * 0.48);
    g.fillText('numerado na sua estante.', w / 2, h * 0.48 + w * 0.058);
    g.font = `400 ${w * 0.03}px ${FONT}`;
    g.letterSpacing = `${w * 0.008}px`;
    g.fillText('LIVROS E FILMES ENTRE AMIGOS', w / 2, h * 0.84);
  }, false);
  const exlibris = page((g, w, h) => {
    const bx = w * 0.2,
      by = h * 0.3,
      bw = w * 0.6,
      bh = h * 0.34;
    g.strokeStyle = 'rgba(38,26,16,.8)';
    g.lineWidth = w * 0.005;
    g.strokeRect(bx, by, bw, bh);
    g.lineWidth = w * 0.002;
    g.strokeRect(bx + w * 0.022, by + w * 0.022, bw - w * 0.044, bh - w * 0.044);
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.font = `400 ${w * 0.032}px ${FONT}`;
    g.letterSpacing = `${w * 0.01}px`;
    g.fillText('EX-LIBRIS', w / 2, by + bh * 0.24);
    g.letterSpacing = '0px';
    g.font = `600 ${w * 0.13}px ${FONT}`;
    g.fillText('Nº 001', w / 2, by + bh * 0.6);
    g.font = `italic 400 ${w * 0.038}px ${FONT}`;
    g.fillText('seu acervo começa aqui', w / 2, by + bh * 0.82);
  }, true);
  const dedication = page((g, w, h) => {
    g.textAlign = 'center';
    ornamentRule(g, w / 2, h * 0.37, w * 0.42, 'rgba(110,29,26,.8)');
    g.fillStyle = INK;
    g.font = `italic 400 ${w * 0.056}px ${FONT}`;
    g.fillText('Foi feito especialmente para', w / 2, h * 0.47);
    g.fillStyle = 'rgba(110,29,26,.92)';
    g.font = `italic 600 ${w * 0.15}px ${FONT}`;
    g.fillText('Ketlyn', w / 2, h * 0.575);
    ornamentRule(g, w / 2, h * 0.64, w * 0.42, 'rgba(110,29,26,.8)');
  }, true);
  // folhas de guarda: só um florão, sem texto
  const flyleaf = (gutterLeft: boolean) =>
    page((g, w, h) => ornamentRule(g, w / 2, h * 0.5, w * 0.4, 'rgba(38,26,16,.6)'), gutterLeft);
  const prints = (first: number, gutterLeft: boolean) =>
    [0, 1, 2].map((i) =>
      page((g, w, h) => printed(g, w, h, first + i * 2, gutterLeft), gutterLeft),
    );

  // lombada: nervuras, filetes e o nome gravado em ouro
  const SH = 1024,
    SW = Math.round((SH * SPINE) / BH);
  const [sc, sg] = canvas2d(SW, SH);
  leatherBase(sg, SW, SH, r, { cracks: 8, wearEdges: false });
  const rib = (SH * 0.37) / BH;
  for (let i = -2; i <= 2; i++) {
    const y = SH / 2 + i * rib;
    sg.fillStyle = 'rgba(0,0,0,.4)';
    sg.fillRect(0, y + 9, SW, 6);
    sg.fillStyle = GOLD;
    sg.fillRect(0, y - 15, SW, 2.5);
    sg.fillRect(0, y + 16, SW, 2.5);
  }
  sg.textAlign = 'center';
  sg.textBaseline = 'middle';
  sg.fillStyle = GOLD;
  sg.font = `600 ${SW * 0.17}px ${FONT}`;
  sg.fillText('ACERVO', SW / 2, SH / 2 - rib * 1.5 - SW * 0.1);
  sg.fillText('BOX', SW / 2, SH / 2 - rib * 1.5 + SW * 0.1);
  for (const i of [-0.5, 0.5, 1.5]) rosette(sg, SW / 2, SH / 2 + rib * i, SW * 0.17, 'color');
  const spine = canvasTexture(sc, renderer);

  return {
    cover,
    coverBump,
    leather,
    backCover,
    endpaper,
    edge,
    spine,
    title,
    exlibris,
    dedication,
    flyleafLeft: flyleaf(false),
    flyleafRight: flyleaf(true),
    leftPages: prints(4, false),
    rightPages: prints(3, true),
  };
}

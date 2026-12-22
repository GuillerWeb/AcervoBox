// Lombadas realistas: um atlas de 64 desenhos (couro com nervuras, tecido, pergaminho)
// e uma InstancedMesh que escolhe o desenho por instância (atributo aTile) e acende no hover (aHover).
import * as THREE from 'three';
import { Ctx, FONT, Random, canvas2d, canvasTexture, rng } from './canvas';

const COLS = 16,
  ROWS = 4,
  TW = 128,
  TH = 512;
const LEATHER = [
  '#5A1F1B',
  '#6E2A22',
  '#3D2216',
  '#2B3A2A',
  '#1F3B2E',
  '#22304A',
  '#4A2A1A',
  '#7A4A26',
  '#2A2320',
  '#5C3A1E',
  '#3E1A22',
  '#8B5A2B',
];
const CLOTH = [
  '#2E6B4F',
  '#3046A0',
  '#6E2A2A',
  '#24345A',
  '#B88A2E',
  '#7C8B6F',
  '#5B3A52',
  '#2A2724',
  '#8A6A48',
  '#C9B48A',
];
const VELLUM = ['#E6D8B8', '#DCCAA2', '#EFE3C6'];
const LABELS = ['#1B1512', '#6A1A16', '#22301F', '#1E2638'];
const WORDS = [
  'OBRAS',
  'POESIAS',
  'CARTAS',
  'ENSAIOS',
  'ANAIS',
  'CRÔNICAS',
  'MEMÓRIAS',
  'VIAGENS',
  'TEATRO',
  'HISTÓRIA',
  'CONTOS',
  'SERMÕES',
  'DIÁRIO',
  'ATLAS',
  'FÁBULAS',
  'ROMANCES',
];
const AUTHORS = [
  'ALENCAR',
  'ASSIS',
  'QUEIRÓS',
  'CAMÕES',
  'VIEIRA',
  'GARRETT',
  'HUGO',
  'DICKENS',
  'TOLSTÓI',
  'CERVANTES',
  'DANTE',
  'GOETHE',
  'BALZAC',
  'AZEVEDO',
  'LIMA',
];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

const pick = (a: string[], r: Random): string => a[(r() * a.length) | 0];
const GOLD = 'rgba(214,178,104,.95)',
  GOLD_D = 'rgba(160,122,58,.9)';

function fitText(g: Ctx, text: string, maxW: number, size: number, font: string): number {
  let s = size;
  g.font = `${font} ${s}px ${FONT}`;
  while (g.measureText(text).width > maxW && s > 8) {
    s -= 1;
    g.font = `${font} ${s}px ${FONT}`;
  }
  return s;
}
function roundness(g: Ctx, x: number, w: number, h: number, strength: number): void {
  const gr = g.createLinearGradient(x, 0, x + w, 0);
  gr.addColorStop(0, `rgba(0,0,0,${0.55 * strength})`);
  gr.addColorStop(0.18, `rgba(0,0,0,${0.12 * strength})`);
  gr.addColorStop(0.38, `rgba(255,236,205,${0.14 * strength})`);
  gr.addColorStop(0.55, 'rgba(0,0,0,0)');
  gr.addColorStop(0.85, `rgba(0,0,0,${0.22 * strength})`);
  gr.addColorStop(1, `rgba(0,0,0,${0.6 * strength})`);
  g.fillStyle = gr;
  g.fillRect(x, 0, w, h);
}
function grain(
  g: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: Random,
  n: number,
  a: number,
): void {
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * 1.6 * r()})`;
    g.fillRect(x + r() * w, y + r() * h, 1 + r() * 2, 1 + r() * 1.5);
  }
}
function wear(g: Ctx, x: number, y: number, w: number, h: number, r: Random): void {
  // cantos esfolados em cima e embaixo, riscos finos
  for (const yy of [y, y + h - 14]) {
    const gr = g.createLinearGradient(0, yy, 0, yy + 14);
    const top = yy === y;
    gr.addColorStop(top ? 0 : 1, 'rgba(225,200,160,.28)');
    gr.addColorStop(top ? 1 : 0, 'rgba(225,200,160,0)');
    g.fillStyle = gr;
    g.fillRect(x, yy, w, 14);
  }
  g.strokeStyle = 'rgba(230,210,175,.08)';
  g.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    const sx = x + r() * w,
      sy = y + r() * h;
    g.moveTo(sx, sy);
    g.lineTo(sx + (r() - 0.5) * 30, sy + r() * 40);
    g.stroke();
  }
}

function leatherTile(g: Ctx, x: number, r: Random): string {
  const base = pick(LEATHER, r);
  g.fillStyle = base;
  g.fillRect(x, 0, TW, TH);
  grain(g, x, 0, TW, TH, r, 1400, 0.06);
  // nervuras (raised bands)
  const n = 4 + ((r() * 2) | 0),
    top = 40,
    bot = TH - 40,
    step = (bot - top) / (n + 1);
  const bands: number[] = [];
  for (let i = 1; i <= n; i++) bands.push(top + step * i);
  const fancy = r() < 0.7;
  // painéis entre nervuras
  const edges = [top - 18, ...bands, bot + 18];
  for (let i = 0; i < edges.length - 1; i++) {
    const y0 = edges[i] + 9,
      y1 = edges[i + 1] - 9;
    if (fancy) {
      g.strokeStyle = GOLD_D;
      g.lineWidth = 1.2;
      g.strokeRect(x + 14, y0 + 4, TW - 28, y1 - y0 - 8);
      g.strokeStyle = GOLD;
      g.lineWidth = 1;
      g.strokeRect(x + 18, y0 + 8, TW - 36, y1 - y0 - 16);
      // florão central
      const cx = x + TW / 2,
        cy = (y0 + y1) / 2;
      g.fillStyle = GOLD;
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        g.beginPath();
        g.ellipse(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7, 4, 2.2, a, 0, 7);
        g.fill();
      }
      g.beginPath();
      g.arc(cx, cy, 2.4, 0, 7);
      g.fill();
    }
  }
  // etiqueta do título no 2º painel, volume no 3º
  const lab = (i: number, text: string, size: number, color: string) => {
    const y0 = edges[i] + 12,
      y1 = edges[i + 1] - 12;
    g.fillStyle = color;
    g.fillRect(x + 10, y0, TW - 20, y1 - y0);
    g.strokeStyle = GOLD;
    g.lineWidth = 1.2;
    g.strokeRect(x + 13, y0 + 3, TW - 26, y1 - y0 - 6);
    g.fillStyle = GOLD;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const lines = text.split('\n');
    const s = Math.min(...lines.map((l) => fitText(g, l, TW - 34, size, '600')));
    g.font = `600 ${s}px ${FONT}`;
    lines.forEach((l, k) =>
      g.fillText(l, x + TW / 2, (y0 + y1) / 2 + (k - (lines.length - 1) / 2) * s * 1.15),
    );
  };
  lab(1, `${pick(AUTHORS, r)}\n${pick(WORDS, r)}`, 22, pick(LABELS, r));
  if (r() < 0.8)
    lab(2, `TOMO\n${pick(ROMAN, r)}`, 18, r() < 0.5 ? pick(LABELS, r) : 'rgba(0,0,0,0)');
  // relevo das nervuras
  for (const y of bands) {
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillRect(x, y + 5, TW, 5);
    g.fillStyle = 'rgba(255,230,190,.16)';
    g.fillRect(x, y - 6, TW, 4);
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.fillRect(x, y - 2, TW, 7);
    g.fillStyle = GOLD;
    g.fillRect(x + 6, y - 9, TW - 12, 1.5);
    g.fillRect(x + 6, y + 11, TW - 12, 1.5);
  }
  // ano no pé
  g.fillStyle = GOLD;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `400 13px ${FONT}`;
  g.fillText(String(1820 + ((r() * 90) | 0)), x + TW / 2, TH - 24);
  wear(g, x, 0, TW, TH, r);
  roundness(g, x, TW, TH, 1);
  return base;
}

function clothTile(g: Ctx, x: number, r: Random, series: boolean): string {
  const base = series ? (r() < 0.5 ? '#2E6B4F' : '#3046A0') : pick(CLOTH, r);
  g.fillStyle = base;
  g.fillRect(x, 0, TW, TH);
  for (let y = 0; y < TH; y += 2) {
    g.fillStyle = y % 4 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.03)';
    g.fillRect(x, y, TW, 1);
  }
  grain(g, x, 0, TW, TH, r, 500, 0.04);
  const light = ['#C9B48A', '#B88A2E', '#7C8B6F'].includes(base);
  const ink = light ? '#2A2117' : r() < 0.6 ? GOLD : '#EFE6D6';
  if (series) {
    // coleção da casa: faixa com número, como no app
    g.fillStyle = '#F2EEE6';
    g.fillRect(x, 34, TW, 40);
    g.fillStyle = base;
    g.font = `600 15px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`Nº ${String(1 + ((r() * 180) | 0)).padStart(3, '0')}`, x + TW / 2, 55);
  } else if (r() < 0.6) {
    g.fillStyle = ink;
    g.fillRect(x + 10, 40, TW - 20, 2);
    g.fillRect(x + 10, TH - 44, TW - 20, 2);
  }
  // título na vertical
  g.save();
  g.translate(x + TW / 2, TH / 2 + 10);
  g.rotate(-Math.PI / 2);
  const title = pick(WORDS, r).charAt(0) + pick(WORDS, r).slice(1).toLowerCase();
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const s = fitText(g, title, TH * 0.56, 42, r() < 0.4 ? 'italic 400' : '600');
  g.fillText(title, 0, -8);
  g.font = `500 ${Math.round(s * 0.42)}px ${FONT}`;
  g.fillText(pick(AUTHORS, r), 0, s * 0.62);
  g.restore();
  // marca da editora
  g.fillStyle = ink;
  g.beginPath();
  g.arc(x + TW / 2, TH - 26, 7, 0, 7);
  g.fill();
  wear(g, x, 0, TW, TH, r);
  roundness(g, x, TW, TH, 0.8);
  return base;
}

function vellumTile(g: Ctx, x: number, r: Random): string {
  const base = pick(VELLUM, r);
  g.fillStyle = base;
  g.fillRect(x, 0, TW, TH);
  grain(g, x, 0, TW, TH, r, 1600, 0.07);
  const gr = g.createRadialGradient(x + TW / 2, TH / 2, 20, x + TW / 2, TH / 2, TH * 0.7);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(90,60,20,.35)');
  g.fillStyle = gr;
  g.fillRect(x, 0, TW, TH);
  g.fillStyle = 'rgba(60,35,15,.85)';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const lines = [pick(AUTHORS, r), pick(WORDS, r), pick(ROMAN, r)];
  lines.forEach((l, k) => {
    fitText(g, l, TW - 28, 20, 'italic 400');
    g.fillText(l.charAt(0) + l.slice(1).toLowerCase(), x + TW / 2, 110 + k * 30);
  });
  g.fillStyle = 'rgba(60,35,15,.6)';
  g.fillRect(x + 20, 70, TW - 40, 1.5);
  g.fillRect(x + 20, 210, TW - 40, 1.5);
  wear(g, x, 0, TW, TH, r);
  roundness(g, x, TW, TH, 0.7);
  return base;
}

function makeSpineAtlas(renderer: THREE.WebGLRenderer) {
  const [c, g] = canvas2d(COLS * TW, ROWS * TH);
  const r = rng(1887);
  const tiles: string[] = []; // cor de base de cada desenho
  for (let i = 0; i < COLS * ROWS; i++) {
    const col = i % COLS,
      row = (i / COLS) | 0;
    g.save();
    g.translate(0, row * TH);
    const kind = i < 40 ? 'leather' : i < 58 ? 'cloth' : 'vellum';
    const series = kind === 'cloth' && i >= 54;
    const base =
      kind === 'leather'
        ? leatherTile(g, col * TW, r)
        : kind === 'cloth'
          ? clothTile(g, col * TW, r, series)
          : vellumTile(g, col * TW, r);
    g.restore();
    tiles.push(base);
  }
  const tex = canvasTexture(c, renderer);
  return { tex, tiles };
}

// Sobrescreve o shader: ignora a cor por instância (onde pedido), aplica o atlas por aTile e o brilho do hover.
function patch(mat: THREE.MeshStandardMaterial, { atlas = false, useInstanceColor = true } = {}) {
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute float aTile;\nattribute float aHover;\nvarying float vHover;\n' + s.vertexShader;
    s.fragmentShader = 'varying float vHover;\n' + s.fragmentShader;
    s.vertexShader = s.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
      vHover = aHover;
      ${
        atlas
          ? `#ifdef USE_MAP
        vMapUv = (vMapUv + vec2(mod(aTile, ${COLS}.0), ${ROWS - 1}.0 - floor(aTile / ${COLS}.0))) / vec2(${COLS}.0, ${ROWS}.0);
      #endif`
          : ''
      }`,
    );
    if (!useInstanceColor) {
      s.vertexShader = s.vertexShader.replace(
        '#include <color_vertex>',
        `
        #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
          vColor = vec4( 1.0 );
        #endif`,
      );
    }
    s.fragmentShader = s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      diffuseColor.rgb *= 1.0 + vHover * 0.32;`,
    );
  };
  mat.customProgramCacheKey = () => `spine-${atlas}-${useInstanceColor}`;
  return mat;
}

export function makeSpineMesh(renderer: THREE.WebGLRenderer, count: number) {
  const { tex, tiles } = makeSpineAtlas(renderer);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const aTile = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  const aHover = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  geo.setAttribute('aTile', aTile);
  geo.setAttribute('aHover', aHover);
  const side = patch(new THREE.MeshStandardMaterial({ roughness: 0.7 }));
  const paper = patch(new THREE.MeshStandardMaterial({ color: '#E7DCC4', roughness: 0.95 }), {
    useInstanceColor: false,
  });
  const front = patch(
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.58, metalness: 0.02 }),
    { atlas: true, useInstanceColor: false },
  );
  // ordem das faces do BoxGeometry: +x, -x, +y, -y, +z (lombada), -z
  const mesh = new THREE.InstancedMesh(geo, [side, side, paper, paper, front, side], count);
  return { mesh, tiles, aTile, aHover };
}

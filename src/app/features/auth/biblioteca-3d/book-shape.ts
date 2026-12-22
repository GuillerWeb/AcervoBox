// Geometria do livro em corte (plano x-y), sem Three.js.
// A lombada é um segmento que sai da dobradiça da capa de trás, e a capa da frente sai da
// outra ponta dela. Cada folha está presa em um ponto da lombada e repousa sobre a pilha
// da direita ou da esquerda; virar uma folha é ir de um repouso ao outro.

export const PAGE_W = 1.5;
export const PAGE_H = 2.1;
export const BOARD = 0.045; // espessura da capa
export const BLOCK = 0.22; // espessura do miolo
export const OVER = 0.07; // sobra da capa além das páginas
export const BOARD_W = PAGE_W + OVER;
export const BOARD_H = PAGE_H + OVER * 2;
export const SPINE = BLOCK + BOARD * 2;
export const SEG = 36; // trechos ao longo da folha

const GLUE = 0.015; // distância entre a lombada e o pé das folhas
const DS = PAGE_W / SEG;
const SAMPLES = 24;

export const clamp01 = (t: number): number => Math.min(1, Math.max(0, t));
export const smooth = (t: number): number => {
  const k = clamp01(t);
  return k * k * (3 - 2 * k);
};

export interface Pose {
  /** Ângulo da lombada: 90° em pé (livro fechado), 180° deitada na mesa (aberto). */
  spine: number;
  /** Ângulo da capa da frente: 0 fechada, 180° ou um pouco mais quando apoia na mesa. */
  cover: number;
}

/** cover: quanto a capa abriu (0 a 1). left: fração do miolo que já está à esquerda. */
export function bookPose(cover: number, left: number): Pose {
  const spine = (Math.PI / 2) * (1 + smooth(left * 2));
  // Com a lombada ainda em pé, a capa desce inclinada até a beirada encostar na mesa.
  const rest = Math.PI + Math.asin(Math.min(1, (SPINE * Math.sin(spine)) / BOARD_W));
  return { spine, cover: cover * rest };
}

export interface LeafRest {
  x: number;
  y: number;
  angles: Float64Array; // direção de cada trecho da folha
}

export const createRest = (): LeafRest => ({ x: 0, y: 0, angles: new Float64Array(SEG) });

const curveX = new Float64Array(SAMPLES + 2);
const curveY = new Float64Array(SAMPLES + 2);

/** Forma da folha em repouso. u: posição no miolo, de 0 (capa de trás) a 1 (capa da frente). */
export function restLeaf(u: number, side: 'left' | 'right', pose: Pose, out: LeafRest): LeafRest {
  const ax = Math.cos(pose.spine);
  const ay = Math.sin(pose.spine);
  const at = BOARD + u * BLOCK;
  // A normal da lombada aponta para dentro do livro.
  const x0 = ax * at + ay * GLUE;
  const y0 = ay * at - ax * GLUE;

  let dx = 1;
  let dy = 0;
  let rx = 0;
  let ry = at;
  if (side === 'left') {
    dx = Math.cos(pose.cover);
    dy = Math.sin(pose.cover);
    const height = BOARD + (1 - u) * BLOCK;
    rx = ax * SPINE + dy * height;
    ry = ay * SPINE - dx * height;
  }
  const along = (x0 - rx) * dx + (y0 - ry) * dy;
  const gap = Math.hypot(x0 - rx - dx * along, y0 - ry - dy * along);
  const join = Math.max(0, along) + gap * 0.8 + 0.03;
  const jx = rx + dx * join;
  const jy = ry + dy * join;
  const pull = (join - along) * 0.6;
  const x1 = x0 + ay * gap * 0.9;
  const y1 = y0 - ax * gap * 0.9;
  const x2 = jx - dx * pull;
  const y2 = jy - dy * pull;

  // Curva saindo da lombada e, depois do encontro, reta sobre a pilha.
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const k = 1 - t;
    const b0 = k * k * k;
    const b1 = 3 * k * k * t;
    const b2 = 3 * k * t * t;
    const b3 = t * t * t;
    curveX[i] = b0 * x0 + b1 * x1 + b2 * x2 + b3 * jx;
    curveY[i] = b0 * y0 + b1 * y1 + b2 * y2 + b3 * jy;
  }
  curveX[SAMPLES + 1] = jx + dx * PAGE_W * 2;
  curveY[SAMPLES + 1] = jy + dy * PAGE_W * 2;

  let seg = 0;
  let done = 0; // comprimento já percorrido até o início do trecho
  let px = x0;
  let py = y0;
  for (let i = 0; i < SEG; i++) {
    const target = (i + 1) * DS;
    let len = Math.hypot(curveX[seg + 1] - curveX[seg], curveY[seg + 1] - curveY[seg]);
    while (done + len < target) {
      done += len;
      seg++;
      len = Math.hypot(curveX[seg + 1] - curveX[seg], curveY[seg + 1] - curveY[seg]);
    }
    const k = (target - done) / len;
    const nx = curveX[seg] + (curveX[seg + 1] - curveX[seg]) * k;
    const ny = curveY[seg] + (curveY[seg + 1] - curveY[seg]) * k;
    let angle = Math.atan2(ny - py, nx - px);
    if (angle < -1) angle += Math.PI * 2;
    out.angles[i] = angle;
    px = nx;
    py = ny;
  }
  out.x = x0;
  out.y = y0;
  return out;
}

const LAG = 0.34; // a ponta da folha atrasa em relação ao pé
const CORNER = 0.14; // o canto de baixo sai primeiro

/**
 * Folha em movimento. progress: 0 repousa à direita, 1 à esquerda. row: 0 na cabeça do
 * livro, 1 no pé. lift: quanto o canto está levantado. Escreve SEG + 1 pares x, y em out.
 */
export function turningLeaf(
  from: LeafRest,
  to: LeafRest,
  progress: number,
  row: number,
  lift: number,
  out: Float64Array,
): void {
  let x = from.x + (to.x - from.x) * progress;
  let y = from.y + (to.y - from.y) * progress;
  out[0] = x;
  out[1] = y;
  const corner = lift * row * row * (progress > 0.5 ? -1 : 1);
  for (let i = 0; i < SEG; i++) {
    const s = (i + 0.5) / SEG;
    const k = smooth(progress * (1 + LAG + CORNER) - LAG * s - CORNER * (1 - row));
    const angle = from.angles[i] + (to.angles[i] - from.angles[i]) * k + corner * s * s * s;
    x += Math.cos(angle) * DS;
    y += Math.sin(angle) * DS;
    out[i * 2 + 2] = x;
    out[i * 2 + 3] = y;
  }
}

// Livro antigo de couro sobre a mesa: abre a capa, folheia até o meio e fica na folha de rosto.
import * as THREE from 'three';
import {
  BOARD,
  BOARD_H,
  BOARD_W,
  PAGE_H,
  Pose,
  SEG,
  SPINE,
  bookPose,
  clamp01,
  createRest,
  restLeaf,
  smooth,
  turningLeaf,
} from './book-shape';
import { makeBookTextures } from './book-tex';

const INTRO = 9; // folhas que viram na abertura
const LAST = INTRO; // folha do ex-libris; só vira com os cinco toques
const LEAVES = INTRO + 1;
const DELTA = 0.5 / INTRO; // parte do miolo que cada folha leva junto
const ROWS = 6;
const LAYERS = 6;
const GAP = 0.0015; // folga para a folha não brigar com a pilha

// Tempos da abertura, em segundos.
const COVER_START = 0.7;
const COVER_TIME = 1.5;
const FLIPS = [1.75, 2.05, 2.25, 2.4, 2.52, 2.64, 2.78, 2.98, 3.3].map((start, i) => ({
  start,
  time: i === INTRO - 1 ? 1.5 : 1.05,
}));
const INTRO_END = 4.8;
const BREEZE_EVERY = 9;
const BREEZE_TIME = 2.8;

const easeInOut = (t: number): number => (1 - Math.cos(clamp01(t) * Math.PI)) / 2;
const easeCover = (t: number): number => {
  const k = clamp01(t);
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
};
const easeOut = (t: number): number => 1 - Math.pow(1 - clamp01(t), 4);

/** Grade de vértices regravável; uv recebe (coluna, linha) entre 0 e 1. */
function grid(cols: number, rows: number, uv: (c: number, r: number) => [number, number]) {
  const geometry = new THREE.BufferGeometry();
  const uvs: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      uvs.push(...uv(c / cols, r / rows));
      if (c < cols && r < rows) {
        const a = r * (cols + 1) + c;
        index.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
      }
    }
  }
  const position = new THREE.BufferAttribute(new Float32Array((cols + 1) * (rows + 1) * 3), 3);
  position.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return { geometry, position };
}

function refresh(geometry: THREE.BufferGeometry): void {
  geometry.attributes['position'].needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}

/** Metade do miolo: face de cima com a página e os três cortes com as folhas aparentes. */
class PageStack {
  readonly group = new THREE.Group();
  readonly page: THREE.MeshStandardMaterial;
  readonly top: THREE.Mesh;
  private readonly faces;
  private readonly rest = createRest();
  private readonly line = new Float64Array((SEG + 1) * 2);

  constructor(
    private readonly side: 'left' | 'right',
    edge: THREE.Material,
    page: THREE.Texture,
  ) {
    const pageU = (c: number) => (side === 'right' ? c : 1 - c);
    this.faces = {
      top: grid(SEG, 1, (c, r) => [pageU(c), 1 - r]),
      head: grid(SEG, LAYERS, (c, r) => [r, c]),
      tail: grid(SEG, LAYERS, (c, r) => [r, c]),
      fore: grid(1, LAYERS, (c, r) => [r, c]),
    };
    this.page = new THREE.MeshStandardMaterial({
      map: page,
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    this.top = new THREE.Mesh(this.faces.top.geometry, this.page);
    this.group.add(
      this.top,
      new THREE.Mesh(this.faces.head.geometry, edge),
      new THREE.Mesh(this.faces.tail.geometry, edge),
      new THREE.Mesh(this.faces.fore.geometry, edge),
    );
  }

  /** limit: até onde a pilha vai no miolo (a direita começa em 0; a esquerda, em 1). */
  update(limit: number, pose: Pose): void {
    const base = this.side === 'right' ? 0 : 1;
    this.group.visible = Math.abs(limit - base) > 1e-4;
    if (!this.group.visible) return;
    const { top, head, tail, fore } = this.faces;
    for (let layer = 0; layer <= LAYERS; layer++) {
      const u = base + ((limit - base) * layer) / LAYERS;
      restLeaf(u, this.side, pose, this.rest);
      turningLeaf(this.rest, this.rest, 0, 0, 0, this.line);
      const row = layer * (SEG + 1);
      for (let i = 0; i <= SEG; i++) {
        const x = this.line[i * 2];
        const y = this.line[i * 2 + 1];
        head.position.setXYZ(row + i, x, y, -PAGE_H / 2);
        tail.position.setXYZ(row + i, x, y, PAGE_H / 2);
        if (layer === LAYERS) {
          top.position.setXYZ(i, x, y, -PAGE_H / 2);
          top.position.setXYZ(SEG + 1 + i, x, y, PAGE_H / 2);
        }
        if (i === SEG) {
          fore.position.setXYZ(layer * 2, x, y, -PAGE_H / 2);
          fore.position.setXYZ(layer * 2 + 1, x, y, PAGE_H / 2);
        }
      }
    }
    for (const face of [top, head, tail, fore]) refresh(face.geometry);
  }
}

/** Folha no ar: duas faces que dividem os mesmos vértices, cada uma com a sua página. */
class FlyingLeaf {
  readonly group = new THREE.Group();
  progress = 0;
  lift = 0;
  private readonly surface = grid(SEG, ROWS, (c, r) => [c, 1 - r]);
  private readonly from = createRest();
  private readonly to = createRest();
  private readonly line = new Float64Array((SEG + 1) * 2);

  constructor(
    private readonly index: number,
    readonly front: THREE.Texture,
    readonly back: THREE.Texture,
  ) {
    const { geometry } = this.surface;
    const backGeometry = new THREE.BufferGeometry();
    backGeometry.setIndex(geometry.index);
    backGeometry.setAttribute('position', geometry.attributes['position']);
    const mirrored = grid(SEG, ROWS, (c, r) => [1 - c, 1 - r]).geometry.attributes['uv'];
    backGeometry.setAttribute('uv', mirrored);
    const page = (map: THREE.Texture, side: THREE.Side) =>
      new THREE.MeshStandardMaterial({ map, side, roughness: 0.95 });
    this.group.add(
      new THREE.Mesh(geometry, page(front, THREE.FrontSide)),
      new THREE.Mesh(backGeometry, page(back, THREE.BackSide)),
    );
    this.group.visible = false;
  }

  get moving(): boolean {
    return (this.progress > 0 && this.progress < 1) || this.lift > 0.002;
  }

  update(pose: Pose): void {
    this.group.visible = this.moving;
    if (!this.moving) return;
    // Sai do topo da pilha da direita e pousa sobre o papel que levou junto.
    restLeaf(1 - this.index * DELTA, 'right', pose, this.from);
    restLeaf(1 - (this.index + 1) * DELTA, 'left', pose, this.to);
    this.from.y += GAP;
    this.to.y += GAP;
    const { geometry, position } = this.surface;
    for (let r = 0; r <= ROWS; r++) {
      const row = r / ROWS;
      turningLeaf(this.from, this.to, this.progress, row, this.lift, this.line);
      for (let i = 0; i <= SEG; i++) {
        position.setXYZ(
          r * (SEG + 1) + i,
          this.line[i * 2],
          this.line[i * 2 + 1],
          (row - 0.5) * PAGE_H,
        );
      }
    }
    refresh(geometry);
    const back = (this.group.children[1] as THREE.Mesh).geometry;
    back.setAttribute('normal', geometry.attributes['normal']);
    back.boundingSphere = geometry.boundingSphere;
  }
}

export interface Book {
  group: THREE.Group;
  /** Malhas que contam como página para o clique. */
  pages: THREE.Object3D[];
  rightPage: THREE.Object3D;
  update(time: number, dt: number): void;
  /** Levanta o canto da folha enquanto o ponteiro está sobre a página da direita. */
  hoverPage(over: boolean): void;
  tapPage(): void;
}

export function createBook(renderer: THREE.WebGLRenderer, reduce: boolean): Book {
  const tex = makeBookTextures(renderer);
  const group = new THREE.Group();
  const book = new THREE.Group();
  book.position.y = 0.006;
  group.add(book);

  // ---------- capa ----------
  const leather = new THREE.MeshStandardMaterial({
    map: tex.leather,
    bumpMap: tex.leather,
    bumpScale: 0.6,
    roughness: 0.62,
  });
  const coverFront = new THREE.MeshStandardMaterial({
    map: tex.cover,
    bumpMap: tex.coverBump,
    bumpScale: 2.2,
    roughness: 0.55,
  });
  const coverBack = new THREE.MeshStandardMaterial({ map: tex.backCover, roughness: 0.6 });
  const endpaper = new THREE.MeshStandardMaterial({ map: tex.endpaper, roughness: 0.8 });
  const boardGeometry = new THREE.BoxGeometry(BOARD_W, BOARD, BOARD_H);
  const back = new THREE.Mesh(boardGeometry, [
    leather,
    leather,
    endpaper,
    coverBack,
    leather,
    leather,
  ]);
  back.position.set(BOARD_W / 2, BOARD / 2, 0);
  const front = new THREE.Mesh(boardGeometry, [
    leather,
    leather,
    coverFront,
    endpaper,
    leather,
    leather,
  ]);

  const spineFace = grid(10, 70, (c, r) => [c, 1 - r]);
  const spine = new THREE.Mesh(
    spineFace.geometry,
    new THREE.MeshStandardMaterial({ map: tex.spine, roughness: 0.58, side: THREE.DoubleSide }),
  );
  function shapeSpine(pose: Pose): void {
    const ax = Math.cos(pose.spine);
    const ay = Math.sin(pose.spine);
    const standing = clamp01(2 - pose.spine / (Math.PI / 2)); // 1 em pé, 0 deitada
    for (let r = 0; r <= 70; r++) {
      const z = (r / 70 - 0.5) * BOARD_H;
      let band = 0; // nervuras
      for (let k = -2; k <= 2; k++) band += Math.exp(-Math.pow((z - k * 0.37) / 0.022, 2));
      for (let c = 0; c <= 10; c++) {
        const round = Math.sin((c / 10) * Math.PI);
        const out = standing * (0.075 * round + 0.02 * band * Math.sqrt(round));
        const at = (c / 10) * SPINE;
        spineFace.position.setXYZ(r * 11 + c, ax * at - ay * out, ay * at + ax * out, z);
      }
    }
    refresh(spineFace.geometry);
  }

  // ---------- miolo ----------
  const edge = new THREE.MeshStandardMaterial({
    map: tex.edge,
    roughness: 1,
    side: THREE.DoubleSide,
  });
  const right = new PageStack('right', edge, tex.flyleafRight);
  const left = new PageStack('left', edge, tex.flyleafLeft);
  const leaves = Array.from({ length: LEAVES }, (_, i) => {
    if (i === LAST) return new FlyingLeaf(i, tex.exlibris, tex.flyleafLeft);
    return new FlyingLeaf(
      i,
      i === 0 ? tex.flyleafRight : tex.rightPages[i % tex.rightPages.length],
      i === INTRO - 1 ? tex.title : tex.leftPages[i % tex.leftPages.length],
    );
  });

  // ---------- fita marcadora: corre pelo meio do livro e cai sobre a mesa ----------
  const RIBBON = 40;
  const ribbonFace = grid(1, RIBBON, (c, r) => [c, r]);
  const ribbon = new THREE.Mesh(
    ribbonFace.geometry,
    new THREE.MeshStandardMaterial({ color: '#B08A3E', roughness: 0.5, side: THREE.DoubleSide }),
  );
  const middle = createRest();
  function shapeRibbon(pose: Pose): void {
    restLeaf(0.5, 'right', pose, middle);
    const ax = Math.cos(pose.spine);
    const ay = Math.sin(pose.spine);
    const x = middle.x + ay * 0.02;
    const y = middle.y - ax * 0.02;
    for (let r = 0; r <= RIBBON; r++) {
      const s = r / RIBBON;
      const inside = Math.min(1, s / 0.5);
      const fall = clamp01((s - 0.5) / 0.5);
      const z = (inside - 0.5) * (PAGE_H + 0.02) + fall * 0.5;
      const drop = y + (0.006 - y) * smooth(fall * 3);
      const sway = 0.07 * Math.sin(fall * 4.5) * fall;
      // Dentro do livro a fita acompanha a lombada; sobre a mesa ela deita.
      const flat = smooth(fall * 3);
      const wx = (ax + (-1 - ax) * flat) * 0.019;
      const wy = ay * (1 - flat) * 0.019;
      ribbonFace.position.setXYZ(r * 2, x + sway - wx, drop - wy, z);
      ribbonFace.position.setXYZ(r * 2 + 1, x + sway + wx, drop + wy, z);
    }
    refresh(ribbonFace.geometry);
  }

  book.add(back, front, spine, right.group, left.group, ribbon, ...leaves.map((l) => l.group));
  book.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });

  // ---------- movimento ----------
  let taps = 0;
  let lastTap = -Infinity;
  let pulse = 0;
  let corner = 0;
  let over = false;
  let secretOpen = false;
  let secretStart = -Infinity;
  let breezeStart = INTRO_END + 4;
  let now = 0;
  let lastState = '';
  let pose: Pose = bookPose(0, 0);

  function secretProgress(time: number): number {
    const k = reduce ? 1 : easeInOut((time - secretStart) / 1.6);
    return secretOpen ? k : secretStart === -Infinity ? 0 : 1 - k;
  }

  function leafProgress(i: number, time: number): number {
    if (i === LAST) return secretProgress(time);
    if (reduce) return 1;
    if (i === INTRO - 1 && time > breezeStart) {
      // Uma brisa levanta a folha de rosto e a devolve ao lugar.
      const k = (time - breezeStart) / BREEZE_TIME;
      if (k < 1) return 1 - Math.pow(Math.sin(k * Math.PI), 2) * 0.34;
      breezeStart = time + BREEZE_EVERY;
    }
    return easeInOut((time - FLIPS[i].start) / FLIPS[i].time);
  }

  function update(time: number, dt: number): void {
    now = time;
    const cover = reduce ? 1 : easeCover((time - COVER_START) / COVER_TIME);
    let moved = 0;
    let rightLimit = 1;
    let leftLimit = 1;
    leaves.forEach((leaf, i) => {
      leaf.progress = leafProgress(i, time);
      moved += leaf.progress * DELTA;
      rightLimit -= DELTA * smooth(leaf.progress / 0.25);
      leftLimit -= DELTA * smooth((leaf.progress - 0.75) / 0.25);
    });

    pulse *= Math.exp(-dt * 5);
    const idle = time > INTRO_END || reduce;
    corner += ((over && idle ? 0.55 : 0) - corner) * (reduce ? 1 : 1 - Math.exp(-dt * 7));
    const last = leaves[LAST];
    last.lift = idle ? corner * (last.progress > 0.5 ? 0 : 1) + pulse * 0.9 : 0;

    // Refaz as malhas só quando algo mudou.
    const state = `${cover}|${leaves.map((l) => `${l.progress},${l.moving ? l.lift : 0}`).join()}`;
    if (state !== lastState) {
      lastState = state;
      pose = bookPose(cover, Math.min(0.5, moved));
      const ex = Math.cos(pose.spine) * SPINE;
      const ey = Math.sin(pose.spine) * SPINE;
      const dx = Math.cos(pose.cover);
      const dy = Math.sin(pose.cover);
      front.position.set(
        ex + (dx * BOARD_W) / 2 + (dy * BOARD) / 2,
        ey + (dy * BOARD_W) / 2 - (dx * BOARD) / 2,
        0,
      );
      front.rotation.z = pose.cover;
      shapeSpine(pose);
      shapeRibbon(pose);
      right.update(rightLimit, pose);
      left.update(leftLimit, pose);
      for (const leaf of leaves) leaf.update(pose);
      showPages();
      // Fechado, o centro é o da capa; aberto, é a lombada.
      const opened = smooth(moved * 2);
      book.position.x = (-BOARD_W / 2) * (1 - cover) + (SPINE / 2) * opened;
    }
    const intro = reduce ? 1 : easeOut(time / 2.8);
    book.rotation.y = (1 - intro) * 0.6;
    book.position.z = (1 - intro) * 0.15;
  }

  /** Cada pilha mostra a página que de fato está por cima dela naquele instante. */
  function showPages(): void {
    const next = leaves.find((l) => l.progress === 0 && !l.moving);
    const secretMoving = leaves[LAST].progress > 0;
    right.page.map = next?.front ?? (secretMoving ? tex.dedication : tex.flyleafRight);
    const landed = leaves.filter((l) => l.progress === 1 && !l.moving);
    const top = landed.at(-1);
    if (top) left.page.map = top.back;
  }

  return {
    group,
    pages: [right.group, left.group, ...leaves.map((l) => l.group)],
    rightPage: right.top,
    update,
    hoverPage: (value) => (over = value),
    tapPage() {
      if (!reduce && now < INTRO_END) return;
      const at = performance.now();
      if (at - lastTap > 1600) taps = 0;
      lastTap = at;
      taps++;
      pulse = 1;
      if (taps < 5) return;
      taps = 0;
      pulse = 0;
      secretOpen = !secretOpen;
      secretStart = now;
    },
  };
}

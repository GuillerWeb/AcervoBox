// Biblioteca em 3D ao fundo das telas de entrar e cadastro: estantes, mesa, luminária e livro.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createBook } from './book';
import { canvas2d, canvasTexture, rng } from './canvas';
import { createLamp } from './lamp';
import { makeSpineMesh } from './spines';

const WOOD = { shelf: '#5C3D27', back: '#33231A', desk: '#4A2F1E', trim: '#6B4A31' };
const LEATHER = '#26372B';

const BAYS = 13;
const BAY_W = 1.7;
const SHELVES = 8;
const SHELF_H = 0.95;
const BASE_Y = -1.55;
const SHELF_Z = -3.4;
const DEPTH = 0.55;

const DUST = 320;
const WIDE = 960; // a partir daqui o formulário fica ao lado da cena

export interface LibraryHandle {
  /** Resolve quando os shaders estão prontos e a cena começou a rodar. */
  ready: Promise<void>;
  dispose(): void;
}

interface Spine {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  lean: number;
  flat: boolean;
  tile: number;
}

/** Aproximação suave que não depende da taxa de quadros. */
const approach = (speed: number, dt: number): number => 1 - Math.exp(-dt * speed);

function dustTexture(renderer: THREE.WebGLRenderer): THREE.Texture {
  const [canvas, g] = canvas2d(64, 64);
  const glow = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.4, 'rgba(255,255,255,.35)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, 64, 64);
  return canvasTexture(canvas, renderer);
}

function woodTexture(base: string, renderer: THREE.WebGLRenderer, seed: number): THREE.Texture {
  const [canvas, g] = canvas2d(512, 128);
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 128);
  const r = rng(seed);
  for (let i = 0; i < 70; i++) {
    g.strokeStyle = `rgba(${r() > 0.5 ? '255,235,210' : '20,10,5'},${0.03 + r() * 0.05})`;
    g.lineWidth = 1 + r() * 2;
    g.beginPath();
    const y = r() * 128;
    g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 3 * r());
    g.stroke();
  }
  const texture = canvasTexture(canvas, renderer);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Coleções em sequência, volumes avulsos e algumas pilhas deitadas. */
function arrangeSpines(left: number): Spine[] {
  const R = rng(20261218);
  const leathers = 40;
  const cloths = 18;
  const vellums = 6;
  const pickTile = () => {
    const x = R();
    if (x < 0.58) return Math.floor(R() * leathers);
    if (x < 0.93) return leathers + Math.floor(R() * cloths);
    return leathers + cloths + Math.floor(R() * vellums);
  };
  const spines: Spine[] = [];
  for (let bay = 0; bay < BAYS; bay++) {
    for (let shelf = 0; shelf < SHELVES; shelf++) {
      const y = BASE_Y + shelf * SHELF_H + 0.025;
      let x = left + BAY_W * bay + 0.1;
      const end = left + BAY_W * (bay + 1) - 0.1;
      const gap = R() < 0.25 ? 0.3 + R() * 0.3 : 0;
      const gapAt = x + 0.2 + R() * (BAY_W - 0.9);
      let run = 0;
      let rw = 0;
      let rh = 0;
      let rd = 0;
      let tile = 0;
      while (x < end - 0.06) {
        if (gap && x > gapAt && x < gapAt + gap) {
          let top = y;
          const count = 2 + Math.floor(R() * 3);
          for (let i = 0; i < count; i++) {
            const w = 0.06 + R() * 0.05;
            const h = 0.5 + R() * 0.14;
            spines.push({
              x: gapAt + gap / 2 + (R() - 0.5) * 0.04,
              y: top,
              z: SHELF_Z + DEPTH / 2 - 0.22,
              w,
              h,
              d: 0.36 + R() * 0.05,
              lean: 0,
              flat: true,
              tile: pickTile(),
            });
            top += w;
          }
          x = gapAt + gap + 0.03;
          run = 0;
          continue;
        }
        if (run <= 0) {
          tile = pickTile();
          const isLeather = tile < leathers;
          run = isLeather && R() < 0.55 ? 3 + Math.floor(R() * 6) : 1 + Math.floor(R() * 2);
          rw = isLeather ? 0.09 + R() * 0.06 : 0.06 + R() * 0.06;
          rh = (isLeather ? 0.66 + R() * 0.24 : 0.58 + R() * 0.26) * SHELF_H;
          rd = 0.36 + R() * 0.12;
        }
        const w = rw * (0.96 + R() * 0.08);
        const h = rh * (0.99 + R() * 0.02);
        if (x + w > end) break;
        const lean = x + w > end - 0.25 && R() < 0.5 ? -(0.12 + R() * 0.14) : 0;
        const z = SHELF_Z + DEPTH / 2 - rd / 2 - 0.015 - R() * 0.02;
        spines.push({ x: x + w / 2, y, z, w, h, d: rd, lean, flat: false, tile });
        run--;
        x += w + (lean ? 0.08 : 0.002 + R() * 0.006);
      }
    }
  }
  return spines;
}

export function mountLibrary(container: HTMLElement, panelWidth: number): LibraryHandle {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const isDark = () => root.classList.contains('t-dark');

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(1.75, devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.display = 'block';
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  // Reflexos suaves: sem ambiente, o latão fica preto.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  const fog = new THREE.Fog(0xffffff, 10, 30);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 60);

  // ---------- luz ----------
  const hemi = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight(); // janela à esquerda
  sun.position.set(-7.5, 5.2, 3.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.012;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: 1, far: 20 });
  scene.add(hemi, sun);

  // ---------- estante ----------
  const totalW = BAYS * BAY_W;
  const left = -totalW / 2;
  const height = SHELVES * SHELF_H;
  const woodShelf = new THREE.MeshStandardMaterial({
    map: woodTexture(WOOD.shelf, renderer, 5),
    roughness: 0.7,
  });
  const woodTrim = new THREE.MeshStandardMaterial({
    map: woodTexture(WOOD.trim, renderer, 9),
    roughness: 0.6,
  });
  const library = new THREE.Group();
  scene.add(library);

  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(totalW + 1, height + 2),
    new THREE.MeshStandardMaterial({ color: WOOD.back, roughness: 0.95 }),
  );
  back.position.set(0, BASE_Y + height / 2, SHELF_Z - DEPTH / 2);

  const matrix = new THREE.Matrix4();
  const boards = new THREE.InstancedMesh(
    new THREE.BoxGeometry(BAY_W, 0.05, DEPTH),
    woodShelf,
    BAYS * (SHELVES + 1),
  );
  for (let bay = 0; bay < BAYS; bay++) {
    for (let shelf = 0; shelf <= SHELVES; shelf++) {
      matrix.makeTranslation(left + BAY_W * (bay + 0.5), BASE_Y + shelf * SHELF_H, SHELF_Z);
      boards.setMatrixAt(bay * (SHELVES + 1) + shelf, matrix);
    }
  }
  const pillars = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.14, height + 0.3, DEPTH + 0.08),
    woodTrim,
    BAYS + 1,
  );
  for (let bay = 0; bay <= BAYS; bay++) {
    matrix.makeTranslation(left + bay * BAY_W, BASE_Y + height / 2, SHELF_Z + 0.02);
    pillars.setMatrixAt(bay, matrix);
  }
  const crown = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.5, 0.32, DEPTH + 0.25), woodTrim);
  crown.position.set(0, BASE_Y + height + 0.16, SHELF_Z + 0.06);

  // Trilho de latão e escada.
  const rail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, totalW, 10),
    new THREE.MeshStandardMaterial({ color: '#B08D4F', metalness: 0.85, roughness: 0.35 }),
  );
  rail.rotation.z = Math.PI / 2;
  rail.position.set(0, BASE_Y + height - 0.25, SHELF_Z + DEPTH / 2 + 0.14);
  const ladder = new THREE.Group();
  const ladderH = height - 0.1;
  const side = new THREE.BoxGeometry(0.06, ladderH, 0.06);
  for (const x of [-0.28, 0.28]) {
    const mesh = new THREE.Mesh(side, woodTrim);
    mesh.position.set(x, ladderH / 2, 0);
    ladder.add(mesh);
  }
  const rung = new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8);
  for (let y = 0.35; y < ladderH - 0.2; y += 0.42) {
    const mesh = new THREE.Mesh(rung, woodTrim);
    mesh.rotation.z = Math.PI / 2;
    mesh.position.y = y;
    ladder.add(mesh);
  }
  ladder.position.set(left + BAY_W * 8.5, BASE_Y, SHELF_Z + DEPTH / 2 + 0.85);
  ladder.rotation.x = -0.13;
  library.add(back, boards, pillars, crown, rail, ladder);

  // ---------- lombadas ----------
  const spines = arrangeSpines(left);
  const { mesh: spineMesh, tiles, aTile, aHover } = makeSpineMesh(renderer, spines.length);
  spineMesh.receiveShadow = true;
  const pulled = new Float32Array(spines.length); // quanto cada livro saiu da estante
  const color = new THREE.Color();
  const euler = new THREE.Euler();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const local = new THREE.Matrix4();
  function writeSpine(i: number): void {
    const s = spines[i];
    const o = pulled[i];
    if (s.flat) {
      euler.set(-o * 0.12, 0, Math.PI / 2);
      position.set(s.x + s.h / 2, s.y + s.w / 2 + o * 0.02, s.z + o * 0.22);
    } else {
      euler.set(o * 0.14, 0, s.lean * (1 - o)); // o topo vem na direção de quem olha
      position.set(s.x, s.y + o * 0.03, s.z + o * 0.34);
    }
    matrix.compose(position, quaternion.setFromEuler(euler), scale.set(1, 1, 1));
    position.set(0, s.h / 2, 0);
    local.compose(position, quaternion.identity(), scale.set(s.w, s.h, s.d));
    spineMesh.setMatrixAt(i, matrix.multiply(local));
    aHover.setX(i, o);
  }
  spines.forEach((s, i) => {
    aTile.setX(i, s.tile);
    spineMesh.setColorAt(i, color.set(tiles[s.tile]).multiplyScalar(0.72));
    writeSpine(i);
  });
  library.add(spineMesh);

  // ---------- mesa ----------
  const deskWood = woodTexture(WOOD.desk, renderer, 11);
  deskWood.repeat.set(3, 1);
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.14, 4.6),
    new THREE.MeshStandardMaterial({ map: deskWood, roughness: 0.55 }),
  );
  desk.position.set(0, -0.07, 0.3);
  desk.receiveShadow = true;
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 2.9),
    new THREE.MeshStandardMaterial({ color: LEATHER, roughness: 0.85 }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0.1, 0.002, 0.35);
  pad.receiveShadow = true;
  const lamp = createLamp(renderer);
  lamp.group.position.set(-2.4, 0, 0.1);
  lamp.group.scale.setScalar(0.86);
  const book = createBook(renderer, reduce);
  book.group.scale.setScalar(0.9);
  book.group.position.set(0.15, 0, 0.35);
  scene.add(desk, pad, lamp.group, book.group);

  // ---------- poeira na luz ----------
  const dustCount = reduce ? 0 : DUST;
  const dustPosition = new THREE.BufferAttribute(new Float32Array(dustCount * 3), 3);
  const dustSpeed = new Float32Array(dustCount * 3);
  const dustPhase = new Float32Array(dustCount);
  const dustRandom = rng(7);
  for (let i = 0; i < dustCount; i++) {
    dustPosition.setXYZ(i, -6 + dustRandom() * 9, dustRandom() * 5.5, -3 + dustRandom() * 5);
    dustPhase[i] = dustRandom() * 100;
  }
  const dustMaterial = new THREE.PointsMaterial({
    size: 0.045,
    map: dustTexture(renderer),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: '#fff1d0',
  });
  const dustGeometry = new THREE.BufferGeometry().setAttribute('position', dustPosition);
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  dust.frustumCulled = false;
  if (dustCount) scene.add(dust);

  // ---------- enquadramento ----------
  const eye = new THREE.Vector3();
  function resize(): void {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    // Com o formulário à direita, desloca a vista para centrar a cena na área livre.
    const panel = innerWidth >= WIDE ? Math.min(panelWidth, w * 0.45) : 0;
    if (panel) camera.setViewOffset(w + panel, h, panel, 0, w, h);
    else camera.clearViewOffset();
    if (w < 720) eye.set(0, 4, 9.6);
    else eye.set(0, 3.4, 8.4);
    camera.updateProjectionMatrix();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  // ---------- ponteiro ----------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const parallax = new THREE.Vector2();
  let pointerInside = false;
  let pointerMoved = false;
  let hoveredSpine = -1;
  const moving = new Set<number>(); // lombadas a caminho do lugar
  let overLamp = false;
  let lampChoice: boolean | null = null; // escolha da pessoa; sem ela, segue o tema

  function aim(event: MouseEvent): void {
    const rect = canvas.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
  }
  function wakeSpines(): void {
    if (hoveredSpine < 0) return;
    for (const i of [hoveredSpine - 1, hoveredSpine, hoveredSpine + 1]) {
      if (i >= 0 && i < spines.length) moving.add(i);
    }
  }
  function pick(): void {
    raycaster.setFromCamera(pointer, camera);
    overLamp = pointerInside && raycaster.intersectObject(lamp.hit, false).length > 0;
    const overBook =
      pointerInside && !overLamp && raycaster.intersectObjects(book.pages).length > 0;
    book.hoverPage(overBook && raycaster.intersectObject(book.rightPage).length > 0);
    wakeSpines(); // as que estavam para fora voltam
    hoveredSpine =
      pointerInside && !overLamp && !overBook
        ? (raycaster.intersectObject(spineMesh, false)[0]?.instanceId ?? -1)
        : -1;
    wakeSpines();
    canvas.style.cursor = overLamp ? 'pointer' : '';
  }
  const onMove = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return; // no toque não existe "passar por cima"
    aim(event);
    pointerInside = pointerMoved = true;
  };
  const onLeave = (): void => {
    pointerInside = false;
    pointerMoved = true;
  };
  const onClick = (event: MouseEvent): void => {
    aim(event);
    if (raycaster.intersectObject(lamp.hit, false).length) {
      lampChoice = !(lampChoice ?? isDark());
    } else if (raycaster.intersectObjects(book.pages).length) {
      book.tapPage();
    }
  };
  canvas.addEventListener('pointermove', onMove, { passive: true });
  canvas.addEventListener('pointerleave', onLeave);
  canvas.addEventListener('click', onClick);

  // ---------- tema ----------
  let dark = isDark();
  const background = new THREE.Color();
  scene.background = background;
  function applyTheme(): void {
    dark = isDark();
    // As mesmas cores do fundo de espera em `auth-scene.component.ts`.
    background.set(dark ? '#141110' : '#E6D3B3');
    fog.color.copy(background);
    fog.near = dark ? 7 : 9;
    fog.far = dark ? 18 : 30;
    hemi.intensity = dark ? 0.5 : 1.1;
    hemi.color.set(dark ? '#9fb0d8' : '#fff1de');
    hemi.groundColor.set(dark ? '#2a2230' : '#7a5a3c');
    sun.intensity = dark ? 0.7 : 2.8; // de dia, sol de fim de tarde; à noite, luar
    sun.color.set(dark ? '#8ea2f0' : '#ffd9a6');
    scene.environmentIntensity = dark ? 0.12 : 0.35;
    renderer.toneMappingExposure = dark ? 1.15 : 1;
    dustMaterial.opacity = dark ? 0.7 : 0.5;
  }
  applyTheme();
  const themeObserver = new MutationObserver(applyTheme);
  themeObserver.observe(root, { attributes: true, attributeFilter: ['class'] });

  // ---------- movimento ----------
  const lookBook = new THREE.Vector3(0, 0.35, 0.1);
  const lookRoom = new THREE.Vector3(-0.2, 1.25, -1.4);
  const look = new THREE.Vector3();
  const nearest = new THREE.Vector3();
  const mote = new THREE.Vector3();
  let lampLevel = reduce && dark ? 1 : 0;

  function pullTarget(i: number): number {
    if (hoveredSpine < 0) return 0;
    if (i === hoveredSpine) return 1;
    return Math.abs(i - hoveredSpine) === 1 ? 0.28 : 0; // as vizinhas acompanham
  }
  function moveSpines(dt: number): void {
    if (!moving.size) return;
    const step = reduce ? 1 : approach(12, dt);
    for (const i of moving) {
      const target = pullTarget(i);
      pulled[i] += (target - pulled[i]) * step;
      if (Math.abs(target - pulled[i]) < 0.001) {
        pulled[i] = target;
        moving.delete(i);
      }
      writeSpine(i);
    }
    spineMesh.instanceMatrix.needsUpdate = true;
    aHover.needsUpdate = true;
  }
  function moveDust(time: number, dt: number): void {
    const frames = dt * 60;
    const drag = Math.pow(0.96, frames);
    raycaster.setFromCamera(pointer, camera);
    for (let i = 0; i < dustCount; i++) {
      const o = i * 3;
      const phase = dustPhase[i];
      mote.fromBufferAttribute(dustPosition, i);
      dustSpeed[o] += Math.sin(time * 0.3 + phase) * 0.0004 * frames;
      dustSpeed[o + 1] += (0.0002 + Math.cos(time * 0.2 + phase) * 0.0002) * frames;
      dustSpeed[o + 2] += Math.sin(time * 0.25 + phase * 1.3) * 0.0003 * frames;
      if (pointerInside) {
        raycaster.ray.closestPointToPoint(mote, nearest);
        const distance = mote.distanceToSquared(nearest);
        if (distance < 0.36) {
          const push = (0.36 - distance) * 0.02 * frames;
          dustSpeed[o] += (mote.x - nearest.x) * push;
          dustSpeed[o + 1] += (mote.y - nearest.y) * push;
          dustSpeed[o + 2] += (mote.z - nearest.z) * push;
        }
      }
      for (let axis = 0; axis < 3; axis++) dustSpeed[o + axis] *= drag;
      mote.x += dustSpeed[o] * frames;
      mote.y += dustSpeed[o + 1] * frames;
      mote.z += dustSpeed[o + 2] * frames;
      if (mote.y > 5.6) mote.y = 0;
      if (mote.x < -6.5) mote.x = 3;
      else if (mote.x > 3.5) mote.x = -6;
      if (mote.z < -3.2) mote.z = 2;
      else if (mote.z > 2.2) mote.z = -3;
      dustPosition.setXYZ(i, mote.x, mote.y, mote.z);
    }
    dustPosition.needsUpdate = true;
  }
  function step(time: number, dt: number): void {
    // Começa perto do livro e recua enquanto ele se abre, mostrando a biblioteca.
    const close = reduce ? 0 : Math.pow(1 - Math.min(1, time / 4.2), 3);
    const follow = reduce ? 0 : approach(2.5, dt);
    parallax.x += ((pointerInside ? pointer.x : 0) - parallax.x) * follow;
    parallax.y += ((pointerInside ? pointer.y : 0) - parallax.y) * follow;
    camera.position.set(
      eye.x + parallax.x * 0.35,
      eye.y + parallax.y * 0.18 - close * 0.5,
      eye.z - close * 2.2,
    );
    camera.lookAt(look.lerpVectors(lookRoom, lookBook, close));
    camera.updateMatrixWorld();

    if (pointerMoved) {
      pointerMoved = false;
      pick();
    }
    moveSpines(dt);
    // No escuro a luminária acende logo depois que a cena aparece.
    const lit = overLamp || (lampChoice ?? (dark && (reduce || time > 0.35)));
    lampLevel += ((lit ? 1 : 0) - lampLevel) * (reduce ? 1 : approach(6, dt));
    lamp.setOn(lampLevel, dark);
    book.update(time, dt);
    if (dustCount) moveDust(time, dt);
  }

  let onScreen = true;
  const screenObserver = new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting));
  screenObserver.observe(container);
  let previous = 0;
  let clock = 0;
  const tick = (now: number): void => {
    const dt = Math.min(0.05, (now - (previous || now)) / 1000);
    previous = now;
    if (!onScreen) return;
    clock += dt;
    step(clock, dt);
    renderer.render(scene, camera);
  };

  // Compila os shaders em paralelo: no primeiro quadro, isso travaria a página por segundos.
  let disposed = false;
  step(0, 0);
  const ready = renderer.compileAsync(scene, camera).then(() => {
    if (!disposed) renderer.setAnimationLoop(tick);
  });

  return {
    ready,
    dispose() {
      disposed = true;
      renderer.setAnimationLoop(null);
      resizeObserver.disconnect();
      screenObserver.disconnect();
      themeObserver.disconnect();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
      releaseScene(scene);
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

/** Libera geometrias, materiais, texturas e mapas de sombra da GPU. */
function releaseScene(scene: THREE.Scene): void {
  scene.traverse((object) => {
    if (object instanceof THREE.InstancedMesh || object instanceof THREE.Light) object.dispose();
    if (
      !(object instanceof THREE.Mesh) &&
      !(object instanceof THREE.Points) &&
      !(object instanceof THREE.Sprite)
    ) {
      return;
    }
    object.geometry.dispose();
    const materials = [object.material].flat() as THREE.Material[];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}

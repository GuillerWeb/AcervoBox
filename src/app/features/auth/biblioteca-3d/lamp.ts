// Luminária de mesa clássica: base de latão torneada, haste com anel, cúpula de tecido plissado
// (formato império) e remate no topo. setOn(k) de 0 a 1 controla luz e brilho da cúpula.
import * as THREE from 'three';
import { canvas2d, canvasTexture } from './canvas';

function linenTex(renderer: THREE.WebGLRenderer): THREE.Texture {
  const [c, g] = canvas2d(1024, 256);
  g.fillStyle = '#EADFC6';
  g.fillRect(0, 0, 1024, 256);
  // pregas verticais
  for (let x = 0; x < 1024; x += 16) {
    const gr = g.createLinearGradient(x, 0, x + 16, 0);
    gr.addColorStop(0, 'rgba(120,90,50,.16)');
    gr.addColorStop(0.5, 'rgba(255,250,235,.10)');
    gr.addColorStop(1, 'rgba(120,90,50,.16)');
    g.fillStyle = gr;
    g.fillRect(x, 0, 16, 256);
  }
  // trama do linho
  for (let y = 0; y < 256; y += 2) {
    g.fillStyle = `rgba(90,70,40,${0.03 + (y % 6 === 0 ? 0.03 : 0)})`;
    g.fillRect(0, y, 1024, 1);
  }
  // vivo nas bordas
  g.fillStyle = '#B9974F';
  g.fillRect(0, 0, 1024, 7);
  g.fillRect(0, 249, 1024, 7);
  const t = canvasTexture(c, renderer);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}
function glowSprite(renderer: THREE.WebGLRenderer): THREE.Texture {
  const [c, g] = canvas2d(128, 128);
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,226,170,1)');
  gr.addColorStop(0.25, 'rgba(255,200,120,.45)');
  gr.addColorStop(1, 'rgba(255,180,90,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return canvasTexture(c, renderer);
}

export interface Lamp {
  group: THREE.Group;
  /** Volume invisível que recebe o ponteiro. */
  hit: THREE.Mesh;
  /** level: de 0 (apagada) a 1 (acesa). */
  setOn(level: number, dark: boolean): void;
}

export function createLamp(renderer: THREE.WebGLRenderer): Lamp {
  const lamp = new THREE.Group();
  const brass = new THREE.MeshPhysicalMaterial({
    color: '#B8924E',
    metalness: 1,
    roughness: 0.28,
    clearcoat: 0.3,
  });
  const brassDark = new THREE.MeshStandardMaterial({
    color: '#6E5228',
    metalness: 1,
    roughness: 0.45,
  });

  // perfil torneado da base (raio, altura)
  const prof = [
    [0, 0],
    [0.36, 0],
    [0.37, 0.02],
    [0.35, 0.05],
    [0.3, 0.07],
    [0.24, 0.09],
    [0.2, 0.12],
    [0.19, 0.16],
    [0.22, 0.2],
    [0.26, 0.27],
    [0.27, 0.34],
    [0.25, 0.42],
    [0.2, 0.5],
    [0.14, 0.56],
    [0.09, 0.6],
    [0.07, 0.64],
    [0.08, 0.67],
    [0.06, 0.7],
    [0.04, 0.72],
    [0.035, 0.74],
    [0, 0.74],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const base = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), brass);
  lamp.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.62, 24), brass);
  stem.position.y = 1.04;
  lamp.add(stem);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.014, 12, 32), brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.92;
  lamp.add(ring);
  const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.14, 24), brassDark);
  socket.position.y = 1.4;
  lamp.add(socket);
  // harpa
  const harp = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.009, 8, 48, Math.PI), brass);
  harp.position.y = 1.4;
  lamp.add(harp);
  const harp2 = harp.clone();
  harp2.rotation.y = Math.PI / 2;
  lamp.add(harp2);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.075, 24, 16),
    new THREE.MeshStandardMaterial({
      color: '#f4efe4',
      emissive: '#ffd08a',
      emissiveIntensity: 0,
      roughness: 0.2,
    }),
  );
  bulb.position.y = 1.53;
  bulb.scale.y = 1.25;
  lamp.add(bulb);
  const finial = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0, 0],
        [0.03, 0],
        [0.035, 0.02],
        [0.02, 0.04],
        [0.035, 0.07],
        [0, 0.1],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      24,
    ),
    brass,
  );
  finial.position.y = 1.86;
  lamp.add(finial);

  // cúpula império de tecido
  const linen = linenTex(renderer);
  const shadeProf: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    shadeProf.push(
      new THREE.Vector2(0.52 - 0.3 * t + Math.sin(t * Math.PI) * 0.015, 1.3 + 0.55 * t),
    );
  }
  const shadeGeo = new THREE.LatheGeometry(shadeProf, 72);
  const shadeOut = new THREE.MeshStandardMaterial({
    map: linen,
    emissiveMap: linen,
    emissive: '#ffb866',
    emissiveIntensity: 0,
    roughness: 0.95,
    side: THREE.FrontSide,
  });
  const shadeIn = new THREE.MeshStandardMaterial({
    color: '#f5ead2',
    emissive: '#ffcf8a',
    emissiveIntensity: 0,
    roughness: 1,
    side: THREE.BackSide,
  });
  const shade = new THREE.Mesh(shadeGeo, shadeOut),
    shadeInner = new THREE.Mesh(shadeGeo, shadeIn);
  lamp.add(shade, shadeInner);
  for (const [r, y] of [
    [0.52, 1.3],
    [0.22, 1.85],
  ]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 6, 72), brassDark);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = y;
    lamp.add(rim);
  }

  // luzes: cone para baixo (com sombra), luz geral suave e um pouco para cima
  const down = new THREE.SpotLight(0xffc98a, 0, 12, 1.05, 0.55, 1.5);
  down.position.set(0, 1.45, 0);
  down.castShadow = true;
  down.shadow.mapSize.set(1024, 1024);
  down.shadow.bias = -0.0008;
  down.shadow.radius = 4;
  const downT = new THREE.Object3D();
  downT.position.set(0, -1, 0);
  lamp.add(downT);
  down.target = downT;
  const up = new THREE.SpotLight(0xffd8a0, 0, 10, 0.7, 0.8, 1.5);
  up.position.set(0, 1.6, 0);
  const upT = new THREE.Object3D();
  upT.position.set(0, 4, 0);
  lamp.add(upT);
  up.target = upT;
  const fill = new THREE.PointLight(0xffc27a, 0, 7, 1.8);
  fill.position.set(0, 1.55, 0);
  lamp.add(down, up, fill);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowSprite(renderer),
      color: '#ffcf8a',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  glow.position.y = 1.56;
  glow.scale.setScalar(1.5);
  lamp.add(glow);

  [base, stem, ring, socket, shade, finial].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
  });
  const hit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.4, 1.95, 12),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hit.position.y = 0.97;
  lamp.add(hit);

  function setOn(k: number, dark: boolean): void {
    down.intensity = k * (dark ? 44 : 32);
    up.intensity = k * (dark ? 14 : 6);
    fill.intensity = k * (dark ? 3 : 1.5);
    shadeOut.emissiveIntensity = k * (dark ? 0.75 : 0.45);
    shadeIn.emissiveIntensity = k * 1.1;
    bulb.material.emissiveIntensity = k * 3;
    glow.material.opacity = k * (dark ? 0.55 : 0.3);
  }
  setOn(0, false);
  return { group: lamp, hit, setOn };
}

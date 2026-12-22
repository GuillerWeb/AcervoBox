import {
  BOARD,
  BLOCK,
  PAGE_W,
  SEG,
  SPINE,
  bookPose,
  createRest,
  restLeaf,
  turningLeaf,
} from './book-shape';

function points(u: number, cover: number, left: number, progress: number, row = 1): number[][] {
  const pose = bookPose(cover, left);
  const out = new Float64Array((SEG + 1) * 2);
  turningLeaf(
    restLeaf(u, 'right', pose, createRest()),
    restLeaf(u, 'left', pose, createRest()),
    progress,
    row,
    0,
    out,
  );
  return Array.from({ length: SEG + 1 }, (_, i) => [out[i * 2], out[i * 2 + 1]]);
}

describe('forma do livro', () => {
  it('fechado, a folha fica plana dentro do miolo', () => {
    for (const [, y] of points(0.5, 0, 0, 0)) expect(y).toBeCloseTo(BOARD + BLOCK / 2, 5);
  });

  it('aberto, a lombada deita e as duas metades ficam espelhadas', () => {
    expect(bookPose(1, 0.5).spine).toBeCloseTo(Math.PI, 6);
    expect(bookPose(1, 0.5).cover).toBeCloseTo(Math.PI, 6);
    const right = points(0.5, 1, 0.5, 0);
    const left = points(0.5, 1, 0.5, 1);
    right.forEach(([x, y], i) => {
      expect(left[i][0] + SPINE / 2).toBeCloseTo(-(x + SPINE / 2), 5);
      expect(left[i][1]).toBeCloseTo(y, 5);
    });
  });

  it('nenhuma folha atravessa a mesa nem estica enquanto vira', () => {
    for (let left = 0; left <= 0.5; left += 0.1) {
      for (let progress = 0; progress <= 1; progress += 0.05) {
        for (const row of [0, 1]) {
          const leaf = points(1 - left, 1, left, progress, row);
          for (const [, y] of leaf) expect(y).toBeGreaterThan(0);
          const length = leaf
            .slice(1)
            .reduce((sum, [x, y], i) => sum + Math.hypot(x - leaf[i][0], y - leaf[i][1]), 0);
          expect(length).toBeCloseTo(PAGE_W, 5);
        }
      }
    }
  });

  it('as folhas empilhadas não se cruzam', () => {
    const below = points(0.2, 1, 0.5, 0);
    const above = points(0.4, 1, 0.5, 0);
    above.forEach(([x, y], i) => {
      if (i < 6) return; // perto da lombada as folhas sobem quase na vertical
      const j = below.findIndex((p) => p[0] >= x);
      if (j > 0) expect(y).toBeGreaterThan(below[j][1]);
    });
  });
});

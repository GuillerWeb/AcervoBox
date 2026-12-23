import { escapeCell, toCsv } from './csv';

describe('toCsv', () => {
  it('começa com BOM, separa por ; e termina as linhas com CRLF', () => {
    expect(
      toCsv(
        ['a', 'b'],
        [
          [1, 'x'],
          [null, 'y'],
        ],
      ),
    ).toBe('\uFEFFa;b\r\n1;x\r\n;y\r\n');
  });
});

describe('escapeCell', () => {
  it('deixa texto simples como está', () => {
    expect(escapeCell('Dom Casmurro')).toBe('Dom Casmurro');
    expect(escapeCell(1899)).toBe('1899');
    expect(escapeCell(null)).toBe('');
  });

  it('põe aspas quando tem ;, aspas ou quebra de linha, e dobra as aspas', () => {
    expect(escapeCell('Bom; muito bom')).toBe('"Bom; muito bom"');
    expect(escapeCell('O "Bentinho"')).toBe('"O ""Bentinho"""');
    expect(escapeCell('linha 1\nlinha 2')).toBe('"linha 1\nlinha 2"');
    expect(escapeCell('fim\r\n')).toBe('"fim\r\n"');
  });

  it('impede que a planilha leia o texto como fórmula', () => {
    expect(escapeCell('=1+1')).toBe("'=1+1");
    expect(escapeCell('+55')).toBe("'+55");
    expect(escapeCell('-x')).toBe("'-x");
    expect(escapeCell('@soma')).toBe("'@soma");
    expect(escapeCell('=A1;B1')).toBe(`"'=A1;B1"`);
    expect(escapeCell(-1)).toBe('-1');
  });

  it('mantém acentos e emoji', () => {
    expect(escapeCell('Ação e 🎬')).toBe('Ação e 🎬');
  });
});

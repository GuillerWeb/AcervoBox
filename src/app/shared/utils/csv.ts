/** Valor de uma célula. `null` vira célula vazia. */
export type CsvValue = string | number | null;

/** Marca de ordem de bytes: faz o Excel abrir o arquivo como UTF-8. */
const BOM = '\uFEFF';
const SEPARATOR = ';';

/**
 * Monta um CSV no formato que o Excel em português abre direto:
 * `;` entre colunas, linhas com CRLF e UTF-8 com BOM.
 */
export function toCsv(headers: string[], rows: CsvValue[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCell).join(SEPARATOR));
  return BOM + lines.join('\r\n') + '\r\n';
}

/**
 * Aspas em volta quando o texto tem `;`, aspas ou quebra de linha, e aspas dobradas por dentro.
 * Texto que começa com `=`, `+`, `-` ou `@` ganha um apóstrofo, para a planilha não tratar como fórmula.
 */
export function escapeCell(value: CsvValue): string {
  if (value === null) return '';
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Baixa o texto como arquivo `.csv`, sem passar por servidor. */
export function downloadCsv(content: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // O navegador já começou o download; a URL pode ser liberada logo depois.
  setTimeout(() => URL.revokeObjectURL(url));
}

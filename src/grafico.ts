// grafico.ts — assets/grafico.svg gerado pelo próprio código:
// o DAG do currículo (colunas = profundidade) com a barra de domínio
// de cada habilidade no estado da demo. Determinístico byte a byte.

import { executarDemo, pct } from "./demo.ts";
import { LIMIAR_DESBLOQUEIO, LIMIAR_DOMINIO } from "./curriculo.ts";

function esc(texto: string): string {
  return texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const f = (n: number): string => n.toFixed(1);

export function gerarGrafico(): string {
  const demo = executarDemo();
  const a = demo.analise;
  const porProf = new Map<number, typeof a.linhas>();
  for (const l of a.linhas) {
    const lista = porProf.get(l.profundidade) ?? [];
    lista.push(l);
    porProf.set(l.profundidade, lista);
  }
  const colunas = Math.max(...a.linhas.map((l) => l.profundidade)) + 1;
  const larguraColuna = 150;
  const largura = 40 + colunas * larguraColuna;
  const maxLinhas = Math.max(...[...porProf.values()].map((v) => v.length));
  const altura = 110 + maxLinhas * 92 + 46;
  const pos = new Map<string, { x: number; y: number }>();
  for (const [prof, lista] of porProf) {
    lista.forEach((l, i) => {
      pos.set(l.id, { x: 30 + prof * larguraColuna, y: 96 + i * 92 });
    });
  }
  const partes: string[] = [];
  partes.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${largura}" height="${altura}" viewBox="0 0 ${largura} ${altura}">`,
  );
  partes.push(`<rect width="${largura}" height="${altura}" fill="#274435"/>`);
  partes.push(
    `<text x="30" y="40" font-family="Georgia, serif" font-size="24" fill="#f4f1e4">ARA 925 · Educação do Futuro</text>`,
  );
  partes.push(
    `<text x="30" y="64" font-family="Georgia, serif" font-size="14" fill="#cfd8c8">Currículo como DAG de pré-requisitos — barra = domínio (BKT simplificado, modelo de brinquedo)</text>`,
  );
  // Setas pré-requisito -> habilidade.
  for (const l of a.linhas) {
    const destino = pos.get(l.id) as { x: number; y: number };
    for (const p of l.prerequisitos) {
      const origem = pos.get(p) as { x: number; y: number };
      partes.push(
        `<line x1="${f(origem.x + 118)}" y1="${f(origem.y + 26)}" x2="${f(destino.x)}" y2="${f(destino.y + 26)}" stroke="#e8e3c8" stroke-width="1.6" stroke-dasharray="4 3" opacity="0.75"/>`,
      );
    }
  }
  for (const l of a.linhas) {
    const { x, y } = pos.get(l.id) as { x: number; y: number };
    const cor = l.dominada ? "#ffd75e" : l.desbloqueada ? "#f4f1e4" : "#9db3a4";
    partes.push(`<rect x="${x}" y="${y}" width="118" height="54" rx="7" fill="#1d3327" stroke="${cor}" stroke-width="1.8"/>`);
    partes.push(
      `<text x="${x + 9}" y="${y + 20}" font-family="Georgia, serif" font-size="13" fill="${cor}">${esc(l.id)}</text>`,
    );
    partes.push(`<rect x="${x + 9}" y="${y + 28}" width="100" height="9" fill="#3a5a47"/>`);
    partes.push(
      `<rect x="${x + 9}" y="${y + 28}" width="${f(100 * l.dominio)}" height="9" fill="${l.dominada ? "#ffd75e" : "#8fd0a0"}"/>`,
    );
    partes.push(
      `<line x1="${f(x + 9 + 100 * LIMIAR_DESBLOQUEIO)}" y1="${y + 26}" x2="${f(x + 9 + 100 * LIMIAR_DESBLOQUEIO)}" y2="${y + 39}" stroke="#f4f1e4" stroke-width="1.4"/>`,
    );
    partes.push(
      `<text x="${x + 9}" y="${y + 50}" font-family="monospace" font-size="10.5" fill="#cfd8c8">${pct(l.dominio)}${l.dominada ? " ★" : ""}</text>`,
    );
  }
  const proxima = a.proxima ? `${a.proxima.id} (${pct(a.proxima.dominio)})` : "nenhuma";
  partes.push(
    `<text x="30" y="${altura - 16}" font-family="Georgia, serif" font-size="13.5" fill="#f4f1e4">Próxima lição: ${esc(proxima)} · ★ dominada (&gt;= ${pct(LIMIAR_DOMINIO)}) · traço branco = limiar de desbloqueio (${pct(LIMIAR_DESBLOQUEIO)}) · dados sintéticos</text>`,
  );
  partes.push("</svg>");
  return partes.join("\n") + "\n";
}

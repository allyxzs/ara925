// demo.ts — demonstração determinística e offline do ARA 925.
//
// Carrega o currículo sintético de exemplo/curriculo.json e aplica uma
// sequência FIXA de respostas sintéticas (aluna fictícia, dados
// inventados e rotulados) ao BKT simplificado. Sem relógio, sem rede,
// sem aleatoriedade: a saída é a mesma byte a byte em qualquer clone.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  analisar,
  atualizarDominio,
  dominiosIniciais,
  validarCurriculo,
  BKT,
  LIMIAR_DESBLOQUEIO,
  LIMIAR_DOMINIO,
} from "./curriculo.ts";
import type { Analise, Curriculo, Dominios } from "./curriculo.ts";

export function carregarCurriculoExemplo(): Curriculo {
  const caminho = join(dirname(fileURLToPath(import.meta.url)), "..", "exemplo", "curriculo.json");
  return validarCurriculo(JSON.parse(readFileSync(caminho, "utf8")) as unknown);
}

/** Respostas sintéticas da aluna fictícia "Lia" (true = acertou). */
export const RESPOSTAS_DEMO: { habilidade: string; correta: boolean }[] = [
  { habilidade: "contar", correta: true },
  { habilidade: "contar", correta: true },
  { habilidade: "contar", correta: true },
  { habilidade: "formas", correta: true },
  { habilidade: "formas", correta: false },
  { habilidade: "formas", correta: true },
  { habilidade: "somar", correta: true },
  { habilidade: "somar", correta: true },
  { habilidade: "somar", correta: false },
  { habilidade: "somar", correta: true },
  { habilidade: "medidas", correta: true },
  { habilidade: "subtrair", correta: true },
  { habilidade: "subtrair", correta: true },
  { habilidade: "multiplicar", correta: false },
  { habilidade: "multiplicar", correta: true },
];

export interface ResultadoDemo {
  curriculo: string;
  aluna: string;
  respostas: number;
  acertos: number;
  parametrosBkt: typeof BKT;
  limiarDesbloqueio: number;
  limiarDominio: number;
  dominios: Dominios;
  analise: Analise;
}

export function executarDemo(): ResultadoDemo {
  const curriculo = carregarCurriculoExemplo();
  const dominios = dominiosIniciais(curriculo);
  for (const r of RESPOSTAS_DEMO) {
    dominios[r.habilidade] = atualizarDominio(dominios[r.habilidade], r.correta);
  }
  return {
    curriculo: curriculo.nome,
    aluna: "Lia (fictícia — respostas sintéticas)",
    respostas: RESPOSTAS_DEMO.length,
    acertos: RESPOSTAS_DEMO.filter((r) => r.correta).length,
    parametrosBkt: BKT,
    limiarDesbloqueio: LIMIAR_DESBLOQUEIO,
    limiarDominio: LIMIAR_DOMINIO,
    dominios,
    analise: analisar(curriculo, dominios),
  };
}

export function pct(valor: number): string {
  return `${(valor * 100).toFixed(1).replace(".", ",")}%`;
}

export function relatorioDemo(resultado: ResultadoDemo): string {
  const a = resultado.analise;
  const linhas: string[] = [];
  linhas.push("ARA 925 · Educação do Futuro — demonstração");
  linhas.push("Sala de aula com quadro de giz, carteiras e pegadas no chão.");
  linhas.push("");
  linhas.push(`Currículo: ${resultado.curriculo}`);
  linhas.push(`Aluna: ${resultado.aluna} · ${resultado.acertos}/${resultado.respostas} acertos`);
  linhas.push(
    `BKT simplificado (modelo de brinquedo): pInicial=${BKT.pInicial} pAprender=${BKT.pAprender} ` +
      `pChute=${BKT.pChute} pDeslize=${BKT.pDeslize}`,
  );
  linhas.push(
    `Limiares: desbloqueio >= ${pct(LIMIAR_DESBLOQUEIO)} · dominada >= ${pct(LIMIAR_DOMINIO)}`,
  );
  linhas.push("");
  linhas.push(`Ordem topológica: ${a.ordem.join(" → ")}`);
  linhas.push(`Caminho mais longo (${a.caminhoMaisLongo.length} habilidades): ${a.caminhoMaisLongo.join(" → ")}`);
  linhas.push("");
  linhas.push("Domínio por habilidade (na ordem topológica):");
  for (const l of a.linhas) {
    const estado = l.dominada ? "dominada" : l.desbloqueada ? "fronteira" : `trancada (faltam: ${l.faltam.join(", ")})`;
    linhas.push(
      `  ${l.id.padEnd(12)} ${pct(l.dominio).padStart(6)}  prof. ${l.profundidade}  ${estado}  — ${l.titulo}`,
    );
  }
  linhas.push("");
  linhas.push(`Dominadas: ${a.dominadas.join(", ") || "nenhuma"}`);
  linhas.push(`Fronteira desbloqueada: ${a.fronteira.join(", ") || "nenhuma"}`);
  if (a.proxima) {
    linhas.push(`Próxima lição recomendada: ${a.proxima.id} — ${a.proxima.titulo} (${pct(a.proxima.dominio)})`);
    linhas.push(`Regra: ${a.proxima.motivo}.`);
  } else {
    linhas.push("Próxima lição recomendada: nenhuma — currículo dominado.");
  }
  linhas.push("");
  linhas.push("Modelo de brinquedo rotulado: não avalia aluno de verdade.");
  return linhas.join("\n") + "\n";
}

// curriculo.ts — núcleo do ARA 925 Educação do Futuro.
//
// Currículo como DAG de pré-requisitos + domínio por habilidade com
// BKT (Bayesian Knowledge Tracing) SIMPLIFICADO e rotulado: é um
// modelo de brinquedo com parâmetros declarados abaixo, útil para
// experimentar a mecânica de um tutor — NÃO avalia aluno de verdade,
// não foi calibrado com dados reais e não substitui professor nenhum.
//
// Regra explícita da próxima lição (documentada, sem caixa-preta):
// entre as habilidades da fronteira (pré-requisitos com domínio
// >= LIMIAR_DESBLOQUEIO e ela mesma ainda não dominada), recomenda a
// de MENOR domínio; empate desfeito por mais dependentes diretos
// (quem destrava mais caminho vem antes) e, persistindo, pela ordem
// topológica do currículo.

export class ErroCurriculo extends Error {}

export interface Habilidade {
  id: string;
  titulo: string;
  prerequisitos: string[];
}

export interface Curriculo {
  nome: string;
  habilidades: Habilidade[];
}

/** Parâmetros declarados do BKT simplificado (modelo de brinquedo). */
export const BKT = {
  /** P(já saber antes da primeira resposta) */
  pInicial: 0.15,
  /** P(aprender a cada oportunidade de prática) */
  pAprender: 0.2,
  /** P(acertar chutando, sem saber) */
  pChute: 0.2,
  /** P(errar mesmo sabendo — deslize) */
  pDeslize: 0.1,
} as const;

/** Domínio mínimo de um pré-requisito para destravar a habilidade. */
export const LIMIAR_DESBLOQUEIO = 0.7;
/** Domínio a partir do qual a habilidade conta como dominada. */
export const LIMIAR_DOMINIO = 0.85;

export type Dominios = Record<string, number>;

export function validarCurriculo(dados: unknown): Curriculo {
  if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
    throw new ErroCurriculo("o currículo precisa ser um objeto JSON");
  }
  const obj = dados as Record<string, unknown>;
  const nome = typeof obj.nome === "string" && obj.nome.trim() ? obj.nome : "Currículo sem nome";
  if (!Array.isArray(obj.habilidades) || obj.habilidades.length === 0) {
    throw new ErroCurriculo("o currículo precisa de uma lista não vazia de habilidades");
  }
  const habilidades: Habilidade[] = [];
  const ids = new Set<string>();
  for (const item of obj.habilidades) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new ErroCurriculo("cada habilidade precisa ser um objeto {id, titulo, prerequisitos}");
    }
    const h = item as Record<string, unknown>;
    if (typeof h.id !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(h.id)) {
      throw new ErroCurriculo(`id de habilidade inválido: ${String(h.id)} (use minúsculas, dígitos e hífen)`);
    }
    if (ids.has(h.id)) throw new ErroCurriculo(`habilidade duplicada: ${h.id}`);
    ids.add(h.id);
    const titulo = typeof h.titulo === "string" && h.titulo.trim() ? h.titulo : h.id;
    const prerequisitos = h.prerequisitos ?? [];
    if (!Array.isArray(prerequisitos) || prerequisitos.some((p) => typeof p !== "string")) {
      throw new ErroCurriculo(`prerequisitos de ${h.id} precisam ser uma lista de ids`);
    }
    if ((prerequisitos as string[]).includes(h.id)) {
      throw new ErroCurriculo(`${h.id} não pode ser pré-requisito de si mesma`);
    }
    habilidades.push({ id: h.id, titulo, prerequisitos: [...(prerequisitos as string[])] });
  }
  for (const h of habilidades) {
    for (const p of h.prerequisitos) {
      if (!ids.has(p)) throw new ErroCurriculo(`pré-requisito desconhecido de ${h.id}: ${p}`);
    }
  }
  const ciclo = detectarCiclo({ nome, habilidades });
  if (ciclo) {
    throw new ErroCurriculo(`currículo com ciclo de pré-requisitos: ${ciclo.join(" → ")}`);
  }
  return { nome, habilidades };
}

/** Devolve um ciclo (lista de ids, primeiro repetido no fim) ou null. */
export function detectarCiclo(curriculo: Curriculo): string[] | null {
  const porId = new Map(curriculo.habilidades.map((h) => [h.id, h]));
  const estado = new Map<string, "visitando" | "pronto">();
  const pilha: string[] = [];
  let ciclo: string[] | null = null;
  const visitar = (id: string): void => {
    if (ciclo) return;
    estado.set(id, "visitando");
    pilha.push(id);
    for (const p of porId.get(id)?.prerequisitos ?? []) {
      if (ciclo) return;
      if (estado.get(p) === "visitando") {
        ciclo = [...pilha.slice(pilha.indexOf(p)), p];
        return;
      }
      if (!estado.has(p)) visitar(p);
    }
    pilha.pop();
    estado.set(id, "pronto");
  };
  for (const h of curriculo.habilidades) {
    if (!estado.has(h.id)) visitar(h.id);
    if (ciclo) break;
  }
  return ciclo;
}

/**
 * Ordem topológica determinística (Kahn): entre as habilidades prontas,
 * vence sempre a que aparece primeiro no arquivo do currículo.
 */
export function ordemTopologica(curriculo: Curriculo): string[] {
  const pendentes = new Map(curriculo.habilidades.map((h) => [h.id, h.prerequisitos.length]));
  const dependentes = dependentesDiretos(curriculo);
  const ordem: string[] = [];
  const restantes = new Set(curriculo.habilidades.map((h) => h.id));
  while (restantes.size > 0) {
    const pronta = curriculo.habilidades.find(
      (h) => restantes.has(h.id) && (pendentes.get(h.id) ?? 0) === 0,
    );
    if (!pronta) {
      const ciclo = detectarCiclo(curriculo);
      throw new ErroCurriculo(
        `currículo com ciclo de pré-requisitos${ciclo ? `: ${ciclo.join(" → ")}` : ""}`,
      );
    }
    ordem.push(pronta.id);
    restantes.delete(pronta.id);
    for (const d of dependentes.get(pronta.id) ?? []) {
      pendentes.set(d, (pendentes.get(d) ?? 0) - 1);
    }
  }
  return ordem;
}

/** id -> ids que dependem diretamente dele. */
export function dependentesDiretos(curriculo: Curriculo): Map<string, string[]> {
  const mapa = new Map<string, string[]>(curriculo.habilidades.map((h) => [h.id, []]));
  for (const h of curriculo.habilidades) {
    for (const p of h.prerequisitos) mapa.get(p)?.push(h.id);
  }
  return mapa;
}

/** Profundidade de cada habilidade: 0 sem pré-requisitos, senão 1+max(pré). */
export function profundidades(curriculo: Curriculo): Map<string, number> {
  const porId = new Map(curriculo.habilidades.map((h) => [h.id, h]));
  const prof = new Map<string, number>();
  for (const id of ordemTopologica(curriculo)) {
    const pre = porId.get(id)?.prerequisitos ?? [];
    prof.set(id, pre.length === 0 ? 0 : 1 + Math.max(...pre.map((p) => prof.get(p) ?? 0)));
  }
  return prof;
}

/** Caminho de pré-requisitos mais longo (lista de ids, raiz → ponta). */
export function caminhoMaisLongo(curriculo: Curriculo): string[] {
  const porId = new Map(curriculo.habilidades.map((h) => [h.id, h]));
  const melhor = new Map<string, string[]>();
  let campeao: string[] = [];
  for (const id of ordemTopologica(curriculo)) {
    const pre = porId.get(id)?.prerequisitos ?? [];
    let caminho = [id];
    for (const p of pre) {
      const candidato = [...(melhor.get(p) ?? [p]), id];
      if (candidato.length > caminho.length) caminho = candidato;
    }
    melhor.set(id, caminho);
    if (caminho.length > campeao.length) campeao = caminho;
  }
  return campeao;
}

/** Domínios iniciais: todo mundo parte de BKT.pInicial. */
export function dominiosIniciais(curriculo: Curriculo): Dominios {
  const dominios: Dominios = {};
  for (const h of curriculo.habilidades) dominios[h.id] = BKT.pInicial;
  return dominios;
}

export function validarDominios(curriculo: Curriculo, dados: unknown): Dominios {
  const dominios = dominiosIniciais(curriculo);
  if (dados === undefined || dados === null) return dominios;
  if (typeof dados !== "object" || Array.isArray(dados)) {
    throw new ErroCurriculo("dominios precisa ser um objeto {habilidade: 0..1}");
  }
  for (const [id, valor] of Object.entries(dados as Record<string, unknown>)) {
    if (!(id in dominios)) throw new ErroCurriculo(`habilidade desconhecida nos domínios: ${id}`);
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0 || valor > 1) {
      throw new ErroCurriculo(`domínio de ${id} precisa ser um número entre 0 e 1`);
    }
    dominios[id] = valor;
  }
  return dominios;
}

/**
 * Um passo do BKT simplificado: primeiro o posterior bayesiano dado o
 * acerto/erro (com chute e deslize), depois a chance de ter aprendido
 * com a prática. Modelo de brinquedo — parâmetros em BKT.
 */
export function atualizarDominio(dominioAtual: number, correta: boolean): number {
  const p = Math.min(1, Math.max(0, dominioAtual));
  const posterior = correta
    ? (p * (1 - BKT.pDeslize)) / (p * (1 - BKT.pDeslize) + (1 - p) * BKT.pChute)
    : (p * BKT.pDeslize) / (p * BKT.pDeslize + (1 - p) * (1 - BKT.pChute));
  return posterior + (1 - posterior) * BKT.pAprender;
}

export interface LinhaHabilidade {
  id: string;
  titulo: string;
  prerequisitos: string[];
  profundidade: number;
  dependentes: number;
  dominio: number;
  dominada: boolean;
  desbloqueada: boolean;
  /** Pré-requisitos ainda abaixo do limiar de desbloqueio. */
  faltam: string[];
}

export interface Analise {
  nome: string;
  ordem: string[];
  caminhoMaisLongo: string[];
  linhas: LinhaHabilidade[];
  fronteira: string[];
  dominadas: string[];
  proxima: { id: string; titulo: string; dominio: number; motivo: string } | null;
}

export function analisar(curriculo: Curriculo, dominiosBrutos?: unknown): Analise {
  const dominios = validarDominios(curriculo, dominiosBrutos);
  const ordem = ordemTopologica(curriculo);
  const prof = profundidades(curriculo);
  const dependentes = dependentesDiretos(curriculo);
  const porId = new Map(curriculo.habilidades.map((h) => [h.id, h]));
  const linhas: LinhaHabilidade[] = ordem.map((id) => {
    const h = porId.get(id) as Habilidade;
    const faltam = h.prerequisitos.filter((p) => (dominios[p] ?? 0) < LIMIAR_DESBLOQUEIO);
    return {
      id,
      titulo: h.titulo,
      prerequisitos: [...h.prerequisitos],
      profundidade: prof.get(id) ?? 0,
      dependentes: dependentes.get(id)?.length ?? 0,
      dominio: dominios[id] ?? BKT.pInicial,
      dominada: (dominios[id] ?? 0) >= LIMIAR_DOMINIO,
      desbloqueada: faltam.length === 0,
      faltam,
    };
  });
  const fronteira = linhas.filter((l) => l.desbloqueada && !l.dominada).map((l) => l.id);
  const dominadas = linhas.filter((l) => l.dominada).map((l) => l.id);
  return {
    nome: curriculo.nome,
    ordem,
    caminhoMaisLongo: caminhoMaisLongo(curriculo),
    linhas,
    fronteira,
    dominadas,
    proxima: recomendar(linhas, fronteira),
  };
}

/** A regra explícita documentada no topo deste arquivo. */
export function recomendar(
  linhas: LinhaHabilidade[],
  fronteira: string[],
): Analise["proxima"] {
  const candidatas = linhas.filter((l) => fronteira.includes(l.id));
  if (candidatas.length === 0) return null;
  const ordenadas = [...candidatas].sort(
    (a, b) =>
      a.dominio - b.dominio ||
      b.dependentes - a.dependentes ||
      linhas.indexOf(a) - linhas.indexOf(b),
  );
  const escolhida = ordenadas[0];
  return {
    id: escolhida.id,
    titulo: escolhida.titulo,
    dominio: escolhida.dominio,
    motivo:
      `menor domínio da fronteira (${(escolhida.dominio * 100).toFixed(1).replace(".", ",")}%); ` +
      `empate desfeito por dependentes diretos (${escolhida.dependentes}) e ordem topológica`,
  };
}

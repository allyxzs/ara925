// main.ts — CLI do ARA 925 Educação do Futuro.
//
//   bin/ara925 demo [--json]                 demonstração determinística
//   bin/ara925 curriculo <arquivo.json>      analisa um currículo (DAG)
//   bin/ara925 proxima [--estado arq]        próxima lição pela regra
//   bin/ara925 responder <hab> certo|errado  registra resposta (BKT)
//   bin/ara925 grafico [arquivo]             SVG determinístico
//   bin/ara925 serve [--porta 9250]          sala de aula web local
//
// Estado do aluno (domínios) em JSON local, padrão estado-925.json.
// Modelo de brinquedo rotulado: não avalia aluno de verdade.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import {
  analisar,
  atualizarDominio,
  dominiosIniciais,
  validarCurriculo,
  validarDominios,
  ErroCurriculo,
} from "./curriculo.ts";
import type { Curriculo, Dominios } from "./curriculo.ts";
import { carregarCurriculoExemplo, executarDemo, pct, relatorioDemo } from "./demo.ts";
import { gerarGrafico } from "./grafico.ts";
import { servir, PORTA_PADRAO } from "./servidor.ts";

export const VERSAO = "1.0.0";
export const ESTADO_PADRAO = "estado-925.json";

const AJUDA = `ARA 925 · Educação do Futuro ${VERSAO}
Currículo vivo no quadro de giz — cada pegada destrava a próxima carteira.

Tutor local determinístico (TypeScript no Node 22+, zero dependências):
currículo como DAG de pré-requisitos, domínio por habilidade com BKT
simplificado (modelo de brinquedo, parâmetros declarados — não avalia
aluno de verdade) e próxima lição por regra explícita documentada.

Uso:
  ./bin/ara925 demo                          demonstração (aluna fictícia Lia)
  ./bin/ara925 demo --json                   a mesma demo em JSON
  ./bin/ara925 curriculo exemplo/curriculo.json
  ./bin/ara925 curriculo meu.json --estado estado-925.json
  ./bin/ara925 proxima                       próxima lição do estado salvo
  ./bin/ara925 responder somar certo         registra acerto e atualiza o BKT
  ./bin/ara925 responder somar errado        registra erro e atualiza o BKT
  ./bin/ara925 grafico                       imprime assets/grafico.svg
  ./bin/ara925 grafico arq.svg               grava o gráfico em arq.svg
  ./bin/ara925 serve                         sala em http://127.0.0.1:${PORTA_PADRAO}/
  ./bin/ara925 serve --porta 9250
  ./bin/ara925 --version | --help

Opções de proxima/responder: --curriculo arq.json (padrão: exemplo
embutido) e --estado arq.json (padrão: ${ESTADO_PADRAO}; criado na
primeira resposta, partindo do domínio inicial do BKT).
`;

function opcao(args: string[], nome: string): string | undefined {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : undefined;
}

function posicionais(args: string[]): string[] {
  const resultado: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--")) i++; // pula opção e seu valor
    else resultado.push(args[i]);
  }
  return resultado;
}

function carregarCurriculo(caminho: string | undefined): Curriculo {
  if (!caminho) return carregarCurriculoExemplo();
  let texto: string;
  try {
    texto = readFileSync(caminho, "utf8");
  } catch {
    throw new ErroCurriculo(`não consegui ler o currículo: ${caminho}`);
  }
  try {
    return validarCurriculo(JSON.parse(texto) as unknown);
  } catch (erro) {
    if (erro instanceof ErroCurriculo) throw erro;
    throw new ErroCurriculo(`JSON inválido em ${caminho}`);
  }
}

function carregarEstado(curriculo: Curriculo, caminho: string): Dominios {
  if (!existsSync(caminho)) return dominiosIniciais(curriculo);
  let dados: unknown;
  try {
    dados = JSON.parse(readFileSync(caminho, "utf8")) as unknown;
  } catch {
    throw new ErroCurriculo(`JSON inválido no estado: ${caminho}`);
  }
  const obj = dados as Record<string, unknown>;
  return validarDominios(curriculo, obj?.dominios ?? dados);
}

function imprimirAnalise(curriculo: Curriculo, dominios: Dominios): void {
  const a = analisar(curriculo, dominios);
  console.log(`Currículo: ${a.nome}`);
  console.log(`Ordem topológica: ${a.ordem.join(" → ")}`);
  console.log(`Caminho mais longo (${a.caminhoMaisLongo.length}): ${a.caminhoMaisLongo.join(" → ")}`);
  for (const l of a.linhas) {
    const estado = l.dominada
      ? "dominada"
      : l.desbloqueada
        ? "fronteira"
        : `trancada (faltam: ${l.faltam.join(", ")})`;
    console.log(`  ${l.id.padEnd(12)} ${pct(l.dominio).padStart(6)}  prof. ${l.profundidade}  ${estado}  — ${l.titulo}`);
  }
  console.log(`Dominadas: ${a.dominadas.join(", ") || "nenhuma"}`);
  console.log(`Fronteira: ${a.fronteira.join(", ") || "nenhuma"}`);
  console.log(
    a.proxima
      ? `Próxima lição: ${a.proxima.id} — ${a.proxima.titulo} (${pct(a.proxima.dominio)}); regra: ${a.proxima.motivo}.`
      : "Próxima lição: nenhuma — currículo dominado.",
  );
}

export function executar(argv: string[]): number {
  const [comando, ...args] = argv;
  try {
    switch (comando) {
      case undefined:
      case "help":
      case "--help":
      case "-h":
        console.log(AJUDA);
        return 0;
      case "--version":
      case "versao":
        console.log(`ara925-educacao-do-futuro ${VERSAO}`);
        return 0;
      case "demo": {
        const resultado = executarDemo();
        if (args.includes("--json")) console.log(JSON.stringify(resultado, null, 2));
        else process.stdout.write(relatorioDemo(resultado));
        return 0;
      }
      case "grafico": {
        const svg = gerarGrafico();
        const destino = posicionais(args)[0];
        if (destino) {
          writeFileSync(destino, svg);
          console.log(`Gráfico gravado em ${destino}`);
        } else {
          process.stdout.write(svg);
        }
        return 0;
      }
      case "serve": {
        const porta = Number(opcao(args, "--porta") ?? PORTA_PADRAO);
        if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
          throw new ErroCurriculo(`porta inválida: ${opcao(args, "--porta")}`);
        }
        servir(porta);
        return 0;
      }
      case "curriculo": {
        const arquivo = posicionais(args)[0];
        if (!arquivo) throw new ErroCurriculo("uso: curriculo <arquivo.json> [--estado arq.json]");
        const curriculo = carregarCurriculo(arquivo);
        const estado = opcao(args, "--estado");
        imprimirAnalise(curriculo, estado ? carregarEstado(curriculo, estado) : dominiosIniciais(curriculo));
        return 0;
      }
      case "proxima": {
        const curriculo = carregarCurriculo(opcao(args, "--curriculo"));
        const caminhoEstado = opcao(args, "--estado") ?? ESTADO_PADRAO;
        const a = analisar(curriculo, carregarEstado(curriculo, caminhoEstado));
        if (a.proxima) {
          console.log(`Próxima lição: ${a.proxima.id} — ${a.proxima.titulo} (${pct(a.proxima.dominio)})`);
          console.log(`Regra: ${a.proxima.motivo}.`);
          console.log(`Fronteira: ${a.fronteira.join(", ")}`);
        } else {
          console.log("Nenhuma próxima lição — currículo dominado. Fim da trilha de pegadas!");
        }
        return 0;
      }
      case "responder": {
        const [habilidade, resultado] = posicionais(args);
        if (!habilidade || (resultado !== "certo" && resultado !== "errado")) {
          throw new ErroCurriculo("uso: responder <habilidade> certo|errado [--estado arq.json]");
        }
        const curriculo = carregarCurriculo(opcao(args, "--curriculo"));
        const caminhoEstado = opcao(args, "--estado") ?? ESTADO_PADRAO;
        const dominios = carregarEstado(curriculo, caminhoEstado);
        if (!(habilidade in dominios)) {
          throw new ErroCurriculo(
            `habilidade desconhecida: ${habilidade} (conhecidas: ${Object.keys(dominios).join(", ")})`,
          );
        }
        const antes = dominios[habilidade];
        dominios[habilidade] = atualizarDominio(antes, resultado === "certo");
        writeFileSync(caminhoEstado, JSON.stringify({ dominios }, null, 2) + "\n");
        const a = analisar(curriculo, dominios);
        console.log(
          `${habilidade}: ${resultado} — domínio ${pct(antes)} → ${pct(dominios[habilidade])} (BKT simplificado)`,
        );
        console.log(`Estado salvo em ${caminhoEstado}.`);
        console.log(
          a.proxima
            ? `Próxima lição: ${a.proxima.id} — ${a.proxima.titulo} (${pct(a.proxima.dominio)})`
            : "Currículo dominado. Fim da trilha de pegadas!",
        );
        return 0;
      }
      default:
        console.error(`Comando desconhecido: ${comando}\n`);
        console.error(AJUDA);
        return 2;
    }
  } catch (erro) {
    console.error(`Erro: ${erro instanceof Error ? erro.message : String(erro)}`);
    return 1;
  }
}

const executadoDireto =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (executadoDireto) {
  process.exitCode = executar(process.argv.slice(2));
}

import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { executarDemo, relatorioDemo } from "../src/demo.ts";
import { gerarGrafico } from "../src/grafico.ts";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const BIN = join(RAIZ, "bin", "ara925");

function rodar(args: string[], cwd = RAIZ): string {
  return execFileSync(BIN, args, { cwd, encoding: "utf8" });
}

test("--version e --help", () => {
  assert.match(rodar(["--version"]), /ara925-educacao-do-futuro 1\.0\.0/);
  assert.match(rodar(["--help"]), /responder somar certo/);
});

test("demo determinística com valores-chave", () => {
  const saida = rodar(["demo"]);
  assert.equal(saida, relatorioDemo(executarDemo()));
  assert.match(saida, /12\/15 acertos/);
  assert.match(saida, /contar\s+97,6%/);
  assert.match(saida, /Próxima lição recomendada: medidas/);
  assert.match(saida, /modelo de brinquedo/);
  const json = JSON.parse(rodar(["demo", "--json"])) as { analise: { proxima: { id: string } } };
  assert.equal(json.analise.proxima.id, "medidas");
});

test("grafico determinístico e igual ao assets/grafico.svg", () => {
  const svg = rodar(["grafico"]);
  assert.equal(svg, gerarGrafico());
  assert.equal(svg, readFileSync(join(RAIZ, "assets", "grafico.svg"), "utf8"));
  assert.match(svg, /Próxima lição: medidas \(55,4%\)/);
});

test("curriculo exemplo/curriculo.json pela CLI", () => {
  const saida = rodar(["curriculo", "exemplo/curriculo.json"]);
  assert.match(saida, /Ordem topológica: contar → formas → somar/);
  assert.match(saida, /Caminho mais longo \(8\)/);
  assert.match(saida, /Próxima lição: contar/); // tudo no pInicial: desempate por dependentes
});

test("responder + proxima com estado em pasta temporária", () => {
  const pasta = mkdtempSync(join(tmpdir(), "ara925-cli-"));
  try {
    const estado = join(pasta, "estado-925.json");
    const r1 = rodar(["responder", "contar", "certo", "--estado", estado], pasta);
    assert.match(r1, /contar: certo — domínio 15,0% → 55,4%/);
    const salvo = JSON.parse(readFileSync(estado, "utf8")) as { dominios: Record<string, number> };
    assert.ok(Math.abs(salvo.dominios.contar - 0.554098) < 1e-6);
    rodar(["responder", "contar", "certo", "--estado", estado], pasta);
    rodar(["responder", "contar", "certo", "--estado", estado], pasta);
    const proxima = rodar(["proxima", "--estado", estado], pasta);
    // contar dominada (97,6%); fronteira: formas, somar, medidas(trancada? formas<70%)
    assert.match(proxima, /Próxima lição: (formas|somar)/);
    assert.throws(() => rodar(["responder", "nada", "certo", "--estado", estado], pasta));
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
});

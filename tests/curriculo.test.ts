import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analisar,
  atualizarDominio,
  caminhoMaisLongo,
  detectarCiclo,
  ordemTopologica,
  profundidades,
  validarCurriculo,
  BKT,
  ErroCurriculo,
} from "../src/curriculo.ts";
import { carregarCurriculoExemplo, executarDemo } from "../src/demo.ts";

test("ordem topológica do exemplo respeita todos os pré-requisitos", () => {
  const curriculo = carregarCurriculoExemplo();
  const ordem = ordemTopologica(curriculo);
  assert.equal(ordem.length, 12);
  const pos = new Map(ordem.map((id, i) => [id, i]));
  for (const h of curriculo.habilidades) {
    for (const p of h.prerequisitos) assert.ok((pos.get(p) ?? 99) < (pos.get(h.id) ?? -1));
  }
  assert.deepEqual(ordem.slice(0, 2), ["contar", "formas"]);
});

test("profundidades e caminho mais longo", () => {
  const curriculo = carregarCurriculoExemplo();
  const prof = profundidades(curriculo);
  assert.equal(prof.get("contar"), 0);
  assert.equal(prof.get("dividir"), 3);
  assert.equal(prof.get("equacoes"), 7);
  assert.deepEqual(caminhoMaisLongo(curriculo), [
    "contar", "somar", "multiplicar", "dividir",
    "fracoes", "decimais", "porcentagem", "equacoes",
  ]);
});

test("ciclo é detectado e rejeitado com o caminho", () => {
  const ciclico = {
    nome: "x",
    habilidades: [
      { id: "a", titulo: "A", prerequisitos: ["c"] },
      { id: "b", titulo: "B", prerequisitos: ["a"] },
      { id: "c", titulo: "C", prerequisitos: ["b"] },
    ],
  };
  assert.throws(() => validarCurriculo(ciclico), /ciclo/);
  const ciclo = detectarCiclo(ciclico);
  assert.ok(ciclo && ciclo[0] === ciclo[ciclo.length - 1] && ciclo.length === 4);
});

test("validação rejeita duplicada, desconhecido e id inválido", () => {
  assert.throws(
    () => validarCurriculo({ habilidades: [
      { id: "a", titulo: "A", prerequisitos: [] },
      { id: "a", titulo: "A2", prerequisitos: [] },
    ] }),
    ErroCurriculo,
  );
  assert.throws(
    () => validarCurriculo({ habilidades: [{ id: "a", titulo: "A", prerequisitos: ["zzz"] }] }),
    /desconhecido/,
  );
  assert.throws(
    () => validarCurriculo({ habilidades: [{ id: "A B", titulo: "A", prerequisitos: [] }] }),
    /inválido/,
  );
});

test("BKT simplificado: acerto sobe, erro desce, valores conferidos", () => {
  // posterior(acerto) = .15*.9/(.15*.9+.85*.2) = .4426; + aprendizado => .5541
  assert.ok(Math.abs(atualizarDominio(BKT.pInicial, true) - 0.554098) < 1e-6);
  // posterior(erro) = .15*.1/(.15*.1+.85*.8) = .0216; + aprendizado => .2172
  assert.ok(Math.abs(atualizarDominio(BKT.pInicial, false) - 0.217266) < 1e-6);
  assert.ok(atualizarDominio(0.5, true) > 0.5);
  assert.ok(atualizarDominio(0.5, false) < 0.5);
  assert.ok(atualizarDominio(0.999, true) <= 1);
});

test("fronteira, dominadas e próxima lição da demo", () => {
  const demo = executarDemo();
  assert.deepEqual(demo.analise.dominadas, ["contar", "somar", "subtrair"]);
  assert.deepEqual(demo.analise.fronteira, ["formas", "medidas", "multiplicar"]);
  assert.equal(demo.analise.proxima?.id, "medidas");
  assert.ok(Math.abs((demo.analise.proxima?.dominio ?? 0) - 0.554098) < 1e-6);
  const dividir = demo.analise.linhas.find((l) => l.id === "dividir");
  assert.deepEqual(dividir?.faltam, ["multiplicar"]);
});

test("regra de recomendação: desempate por dependentes diretos", () => {
  const curriculo = validarCurriculo({
    nome: "empate",
    habilidades: [
      { id: "raiz", titulo: "Raiz", prerequisitos: [] },
      { id: "folha", titulo: "Folha", prerequisitos: ["raiz"] },
      { id: "tronco", titulo: "Tronco", prerequisitos: ["raiz"] },
      { id: "galho", titulo: "Galho", prerequisitos: ["tronco"] },
    ],
  });
  // folha e tronco empatam em domínio; tronco destrava galho => vem antes.
  const a = analisar(curriculo, { raiz: 0.9, folha: 0.3, tronco: 0.3, galho: 0.15 });
  assert.equal(a.proxima?.id, "tronco");
  const tudo = analisar(curriculo, { raiz: 0.9, folha: 0.9, tronco: 0.9, galho: 0.9 });
  assert.equal(tudo.proxima, null);
});

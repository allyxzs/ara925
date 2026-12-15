import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { criarServidor } from "../src/servidor.ts";

let servidor: Server;
let base: string;

async function chamar(caminho: string, metodo = "GET", corpo?: unknown) {
  const r = await fetch(`${base}${caminho}`, {
    method: metodo,
    headers: { "content-type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: r.status, dados: (await r.json().catch(() => ({}))) as Record<string, any> };
}

before(async () => {
  servidor = criarServidor();
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((resolve) => servidor.close(() => resolve()));
});

test("GET / serve a sala de aula sem CDN", async () => {
  const r = await fetch(`${base}/`);
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /quadro-negro|quadro de giz/);
  assert.match(html, /carteiras/);
  assert.match(html, /pegadas/);
  assert.match(html, /\/api\/responder/);
  assert.doesNotMatch(html, /https?:\/\/(?!127\.0\.0\.1)/);
});

test("health, demo e estado inicial", async () => {
  const health = await chamar("/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.dados.agente, "ara925-educacao-do-futuro");
  assert.equal(health.dados.porta, 9250);
  const demo = await chamar("/api/demo");
  assert.equal(demo.dados.analise.proxima.id, "medidas");
  assert.deepEqual(demo.dados.analise.dominadas, ["contar", "somar", "subtrair"]);
  const estado = await chamar("/api/estado");
  assert.equal(estado.dados.analise.proxima.id, "medidas");
});

test("POST /api/responder atualiza o BKT e a próxima lição", async () => {
  const r = await chamar("/api/responder", "POST", { habilidade: "medidas", correta: true });
  assert.equal(r.status, 200);
  assert.ok(Math.abs(r.dados.resposta.dominioAntes - 0.554098) < 1e-6);
  assert.ok(r.dados.resposta.dominioDepois > r.dados.resposta.dominioAntes);
  // medidas sobe para ~87,9% (dominada): a fronteira muda de figura.
  assert.ok(r.dados.analise.dominadas.includes("medidas"));
  const erro = await chamar("/api/responder", "POST", { habilidade: "nada", correta: true });
  assert.equal(erro.status, 400);
  const reinicio = await chamar("/api/reiniciar", "POST", {});
  assert.equal(reinicio.dados.analise.proxima.id, "medidas");
  const rota = await chamar("/api/inexistente");
  assert.equal(rota.status, 404);
});

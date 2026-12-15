// servidor.ts — HTTP local do ARA 925, só em 127.0.0.1:9250.
// O estado da sala (domínios da aluna fictícia) vive na memória do
// processo, começando no estado final da demo sintética.

import { createServer } from "node:http";
import type { IncomingMessage, Server, ServerResponse } from "node:http";
import { analisar, atualizarDominio, ErroCurriculo } from "./curriculo.ts";
import type { Curriculo, Dominios } from "./curriculo.ts";
import { carregarCurriculoExemplo, executarDemo } from "./demo.ts";
import { paginaHtml } from "./pagina.ts";

export const PORTA_PADRAO = 9250;
const LIMITE_CORPO = 256 * 1024;

function responderJson(res: ServerResponse, status: number, dados: unknown): void {
  const corpo = JSON.stringify(dados);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(corpo),
    "cache-control": "no-store",
  });
  res.end(corpo);
}

async function lerJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const pedacos: Buffer[] = [];
  let total = 0;
  for await (const pedaco of req) {
    const buffer = pedaco as Buffer;
    total += buffer.length;
    if (total > LIMITE_CORPO) throw new ErroCurriculo("corpo da requisição grande demais");
    pedacos.push(buffer);
  }
  const texto = Buffer.concat(pedacos).toString("utf8").trim();
  if (!texto) return {};
  try {
    const dados = JSON.parse(texto) as unknown;
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) {
      throw new ErroCurriculo("o corpo precisa ser um objeto JSON");
    }
    return dados as Record<string, unknown>;
  } catch (erro) {
    if (erro instanceof ErroCurriculo) throw erro;
    throw new ErroCurriculo("JSON inválido no corpo da requisição");
  }
}

const ROTAS: Record<string, string[]> = {
  "/": ["GET"],
  "/api/health": ["GET"],
  "/api/saude": ["GET"],
  "/api/demo": ["GET"],
  "/api/estado": ["GET"],
  "/api/responder": ["POST"],
  "/api/reiniciar": ["POST"],
};

export function criarServidor(): Server {
  const curriculo: Curriculo = carregarCurriculoExemplo();
  let dominios: Dominios = { ...executarDemo().dominios };
  const estadoJson = () => ({
    ok: true,
    curriculo: curriculo.nome,
    dominios,
    analise: analisar(curriculo, dominios),
  });

  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://127.0.0.1");
      const caminho = url.pathname;
      const metodo = req.method ?? "GET";
      const metodos = ROTAS[caminho];
      if (!metodos) return responderJson(res, 404, { ok: false, erro: `rota não encontrada: ${caminho}` });
      if (!metodos.includes(metodo)) {
        res.setHeader("allow", metodos.join(", "));
        return responderJson(res, 405, { ok: false, erro: `método ${metodo} não permitido em ${caminho}` });
      }
      if (caminho === "/") {
        const html = paginaHtml();
        res.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "content-length": Buffer.byteLength(html),
          "cache-control": "no-store",
        });
        return res.end(html);
      }
      if (caminho === "/api/health" || caminho === "/api/saude") {
        return responderJson(res, 200, {
          ok: true,
          agente: "ara925-educacao-do-futuro",
          porta: PORTA_PADRAO,
        });
      }
      if (caminho === "/api/demo") {
        const demo = executarDemo();
        return responderJson(res, 200, { ok: true, ...demo });
      }
      if (caminho === "/api/estado") return responderJson(res, 200, estadoJson());
      if (caminho === "/api/reiniciar") {
        await lerJson(req);
        dominios = { ...executarDemo().dominios };
        return responderJson(res, 200, estadoJson());
      }
      // POST /api/responder {habilidade, correta}
      const corpo = await lerJson(req);
      const habilidade = corpo.habilidade;
      if (typeof habilidade !== "string" || !(habilidade in dominios)) {
        throw new ErroCurriculo(`habilidade desconhecida: ${String(habilidade)}`);
      }
      if (typeof corpo.correta !== "boolean") {
        throw new ErroCurriculo("correta precisa ser true ou false");
      }
      const antes = dominios[habilidade];
      dominios[habilidade] = atualizarDominio(antes, corpo.correta);
      return responderJson(res, 200, {
        ...estadoJson(),
        resposta: { habilidade, correta: corpo.correta, dominioAntes: antes, dominioDepois: dominios[habilidade] },
      });
    } catch (erro) {
      return responderJson(res, 400, {
        ok: false,
        erro: erro instanceof Error ? erro.message : "erro inesperado",
      });
    }
  });
}

export function servir(porta = PORTA_PADRAO): Server {
  const servidor = criarServidor();
  servidor.listen(porta, "127.0.0.1", () => {
    console.log(`ARA 925 · Educação do Futuro — sala de aula em http://127.0.0.1:${porta}/`);
    console.log("Estado só na memória; Ctrl+C encerra a aula.");
  });
  return servidor;
}

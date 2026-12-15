// pagina.ts — a sala de aula do ARA 925: quadro-negro de giz com moldura
// de madeira, carteiras de madeira enfileiradas (uma por habilidade) e
// trilha de pegadas no chão de tábuas marcando o avanço. HTML/CSS/JS
// inline, sem CDN e sem fonte externa. Interação real: os botões de
// giz chamam a API local (POST /api/responder) e a sala se redesenha.

export function paginaHtml(): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ARA 925 · Educação do Futuro — sala de aula</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Georgia, "Times New Roman", serif;
    background: linear-gradient(#e8dcc0 0 62%, #8a5a33 62% 100%); color: #2b2118; }
  .parede { max-width: 1020px; margin: 0 auto; padding: 22px 18px 0; }
  .quadro-moldura { background: linear-gradient(#7a4a24, #5d3717); padding: 14px 14px 8px;
    border-radius: 6px; box-shadow: 0 10px 24px rgba(0,0,0,.35); }
  .quadro { background: radial-gradient(ellipse at 30% 20%, #31543f, #223d2d 70%);
    color: #f4f1e4; border-radius: 3px; padding: 20px 26px 16px; min-height: 300px; }
  .quadro h1 { margin: 0; font-size: 30px; font-weight: normal; letter-spacing: .5px;
    text-shadow: 0 0 2px rgba(244,241,228,.7); }
  .quadro .slogan { font-style: italic; color: #d9e2cf; margin: 4px 0 14px; }
  .quadro .licao { font-size: 21px; border-top: 2px dashed rgba(244,241,228,.45);
    border-bottom: 2px dashed rgba(244,241,228,.45); padding: 10px 2px; }
  .quadro .licao b { color: #ffd75e; font-weight: normal; }
  .quadro .regra { color: #cfd8c8; font-size: 14px; margin: 10px 0 2px; }
  .quadro .aviso { color: #a9bfa9; font-size: 13px; font-style: italic; margin: 2px 0 0; }
  .calha { height: 12px; background: #4a2c11; border-radius: 3px; margin-top: 8px;
    display: flex; align-items: center; gap: 10px; padding: 0 14px; }
  .giz { width: 44px; height: 7px; background: #fdfdf4; border-radius: 3px;
    box-shadow: 1px 1px 2px rgba(0,0,0,.5); }
  .giz.rosa { background: #f3c6d3; width: 32px; }
  .apagador { width: 58px; height: 10px; background: #6b4423; border-radius: 2px; margin-left: auto; }
  .controles { display: flex; flex-wrap: wrap; gap: 12px; align-items: center;
    margin: 18px 0 4px; }
  .controles span { font-size: 16px; }
  button { font-family: inherit; font-size: 16px; cursor: pointer; border-radius: 6px;
    border: 2px solid #5d3717; padding: 9px 18px; background: #fdf6df; color: #3a2812;
    box-shadow: 0 3px 0 #5d3717; }
  button:active { transform: translateY(2px); box-shadow: 0 1px 0 #5d3717; }
  button.certo { background: #dcefd2; } button.errado { background: #f6d9d2; }
  button:disabled { opacity: .45; cursor: default; }
  .carteiras { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 16px 14px; padding: 22px 0 6px; }
  .carteira { background: linear-gradient(#c98f4e, #a96f35); border: 2px solid #6e451c;
    border-radius: 8px 8px 4px 4px; padding: 10px 12px 12px; position: relative;
    box-shadow: 0 6px 10px rgba(0,0,0,.30); }
  .carteira::after { content: ""; position: absolute; left: 14px; right: 14px; bottom: -12px;
    height: 10px; border-left: 6px solid #4c3520;
    border-right: 6px solid #4c3520; }
  .carteira .tampo { background: #e5b877; border: 1px solid #8a5a2b; border-radius: 5px;
    padding: 7px 9px; min-height: 74px; }
  .carteira h3 { margin: 0 0 2px; font-size: 15px; font-weight: normal; }
  .carteira .id { font-family: monospace; font-size: 12px; color: #6e451c; }
  .carteira .barra { height: 9px; background: #fff8e6; border: 1px solid #8a5a2b;
    border-radius: 4px; margin: 7px 0 4px; overflow: hidden; }
  .carteira .barra i { display: block; height: 100%; background: #5d9c6e; }
  .carteira .estado { font-size: 12.5px; font-style: italic; }
  .carteira.dominada .tampo { background: #ffe9a8; }
  .carteira.dominada .barra i { background: #d9a51f; }
  .carteira.trancada { filter: saturate(.45) brightness(.88); }
  .carteira.proxima { outline: 3px dashed #274435; outline-offset: 3px; }
  .chao { max-width: 1020px; margin: 0 auto; padding: 26px 18px 34px; }
  .pegadas { display: flex; gap: 26px; padding: 6px 10px 0 30px; }
  .pegada { width: 17px; height: 34px; background: rgba(43,26,12,.28);
    border-radius: 50% 50% 46% 46% / 62% 62% 38% 38%; position: relative; flex: none; }
  .pegada::before { content: ""; position: absolute; top: -11px; left: 2px; width: 13px;
    height: 11px; background: inherit; border-radius: 50%; }
  .pegada:nth-child(even) { transform: translateY(16px) rotate(9deg); }
  .pegada:nth-child(odd) { transform: rotate(-9deg); }
  .pegada.feita { background: rgba(30,17,7,.85); }
  .chao p { color: #f7ecd4; font-style: italic; margin: 26px 0 0; font-size: 14px; }
  .erro { color: #7c1d12; font-weight: bold; }
</style>
</head>
<body>
<div class="parede">
  <div class="quadro-moldura">
    <div class="quadro">
      <h1>ARA 925 · Educação do Futuro</h1>
      <p class="slogan">Currículo vivo no quadro de giz — cada pegada destrava a próxima carteira.</p>
      <div class="licao" id="licao">Carregando a sala…</div>
      <p class="regra" id="regra"></p>
      <p class="aviso">Domínio por BKT simplificado (modelo de brinquedo, parâmetros declarados) — não avalia aluno de verdade. Aluna da demo: Lia, fictícia, respostas sintéticas.</p>
    </div>
    <div class="calha"><div class="giz"></div><div class="giz rosa"></div><div class="apagador"></div></div>
  </div>
  <div class="controles">
    <span>Na próxima lição, a Lia…</span>
    <button class="certo" id="btn-certo">✎ acertou</button>
    <button class="errado" id="btn-errado">✎ errou</button>
    <button id="btn-reiniciar">apagar o quadro (reiniciar)</button>
    <span class="erro" id="erro"></span>
  </div>
  <div class="carteiras" id="carteiras"></div>
</div>
<div class="chao">
  <div class="pegadas" id="pegadas"></div>
  <p id="resumo-chao"></p>
</div>
<script>
var estadoAtual = null;
function pct(v) { return (v * 100).toFixed(1).replace(".", ",") + "%"; }
function desenhar(dados) {
  estadoAtual = dados;
  var a = dados.analise;
  var licao = document.getElementById("licao");
  if (a.proxima) {
    licao.innerHTML = "Próxima lição: <b>" + a.proxima.titulo + "</b> (" + a.proxima.id +
      ") — domínio atual " + pct(a.proxima.dominio);
    document.getElementById("regra").textContent = "Regra explícita: " + a.proxima.motivo + ".";
  } else {
    licao.innerHTML = "Currículo dominado — <b>fim da trilha de pegadas!</b>";
    document.getElementById("regra").textContent = "";
  }
  document.getElementById("btn-certo").disabled = !a.proxima;
  document.getElementById("btn-errado").disabled = !a.proxima;
  var html = "";
  a.linhas.forEach(function (l) {
    var classe = l.dominada ? "dominada" : (l.desbloqueada ? "" : "trancada");
    if (a.proxima && a.proxima.id === l.id) classe += " proxima";
    var estado = l.dominada ? "★ dominada" : (l.desbloqueada ? "na fronteira" :
      "trancada — faltam: " + l.faltam.join(", "));
    html += '<div class="carteira ' + classe + '"><div class="tampo"><h3>' + l.titulo +
      '</h3><div class="id">' + l.id + " · prof. " + l.profundidade + '</div>' +
      '<div class="barra"><i style="width:' + (l.dominio * 100).toFixed(1) + '%"></i></div>' +
      '<div class="estado">' + pct(l.dominio) + " — " + estado + "</div></div></div>";
  });
  document.getElementById("carteiras").innerHTML = html;
  var peg = "";
  a.linhas.forEach(function (l) {
    peg += '<div class="pegada' + (l.dominada ? " feita" : "") + '" title="' + l.id + '"></div>';
  });
  document.getElementById("pegadas").innerHTML = peg;
  document.getElementById("resumo-chao").textContent =
    a.dominadas.length + " de " + a.linhas.length + " habilidades dominadas · fronteira: " +
    (a.fronteira.join(", ") || "nenhuma") + " · caminho mais longo: " +
    a.caminhoMaisLongo.join(" → ") + " · tudo local, nada sai desta máquina.";
}
function chamar(caminho, metodo, corpo) {
  return fetch(caminho, { method: metodo, headers: { "content-type": "application/json" },
    body: corpo ? JSON.stringify(corpo) : undefined })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (!d.ok) throw new Error(d.erro || "erro inesperado");
      document.getElementById("erro").textContent = "";
      desenhar(d);
    })
    .catch(function (e) { document.getElementById("erro").textContent = e.message; });
}
function responder(correta) {
  if (!estadoAtual || !estadoAtual.analise.proxima) return;
  chamar("/api/responder", "POST",
    { habilidade: estadoAtual.analise.proxima.id, correta: correta });
}
document.getElementById("btn-certo").addEventListener("click", function () { responder(true); });
document.getElementById("btn-errado").addEventListener("click", function () { responder(false); });
document.getElementById("btn-reiniciar").addEventListener("click", function () {
  chamar("/api/reiniciar", "POST", {});
});
chamar("/api/estado", "GET");
</script>
</body>
</html>
`;
}

# Changelog

## 1.0.0 — 2026-12-15

- Currículo como DAG de pré-requisitos: ordem topológica determinística,
  detecção de ciclo com o caminho do ciclo, profundidades, caminho mais
  longo, fronteira de habilidades desbloqueadas.
- Domínio por habilidade com BKT simplificado de parâmetros declarados
  (modelo de brinquedo rotulado — não avalia aluno de verdade).
- Próxima lição por regra explícita documentada (menor domínio da
  fronteira; desempate por dependentes diretos e ordem topológica).
- CLI: `demo`, `curriculo`, `proxima`, `responder` (estado JSON local),
  `grafico`, `serve`, `--version`/`--help`.
- Sala de aula web local em 127.0.0.1:9250: quadro-negro de giz,
  carteiras por habilidade e trilha de pegadas; API `/api/health`,
  `/api/demo`, `/api/estado`, `POST /api/responder`, `POST /api/reiniciar`.
- Demo determinística offline com aluna fictícia e respostas sintéticas;
  `grafico.svg` gerado pelo próprio código, byte a byte.

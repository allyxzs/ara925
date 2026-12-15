# ARA 925 · Educação do Futuro

![Demonstração do ARA 925](assets/demo.gif)

<p align="center"><img src="assets/logo.svg" width="96" alt="Logo do ARA 925: quadro-negro com trilha de pegadas"></p>

**Currículo vivo no quadro de giz — cada pegada destrava a próxima carteira.**

Tutor local e determinístico (TypeScript no Node 22+, zero dependências,
nada sai da sua máquina): o currículo é um **DAG de pré-requisitos**, o
domínio de cada habilidade é estimado por um **BKT simplificado com
parâmetros declarados** e a **próxima lição** sai de uma regra explícita
documentada — sem caixa-preta, sem fingir IA.

> ⚠️ **Honestidade científica:** o BKT aqui é um **modelo de brinquedo**
> (parâmetros inventados, sem calibração com dados reais). Ele serve para
> experimentar a mecânica de um tutor adaptativo; **não avalia aluno de
> verdade** e não substitui professor nenhum. A aluna da demonstração
> ("Lia") é fictícia e as respostas são sintéticas.

![Sala de aula do ARA 925](assets/print.png)

## O que ele faz

- **Currículo como DAG**: ordem topológica determinística, detecção de
  ciclo (com o caminho do ciclo no erro), profundidade de cada
  habilidade, caminho de pré-requisitos mais longo e a **fronteira** —
  habilidades cujos pré-requisitos já passaram do limiar de desbloqueio.
- **Domínio por habilidade (BKT simplificado)**: a cada resposta, um
  passo bayesiano com chute e deslize, seguido da chance de aprendizado.
  Parâmetros declarados em `src/curriculo.ts`:
  `pInicial=0,15`, `pAprender=0,20`, `pChute=0,20`, `pDeslize=0,10`.
  Limiares: desbloqueio ≥ 70%, dominada ≥ 85%.
- **Próxima lição por regra explícita**: entre as habilidades da
  fronteira ainda não dominadas, a de **menor domínio**; empate desfeito
  por **mais dependentes diretos** (quem destrava mais caminho vem
  antes) e, persistindo, pela ordem topológica.
- **Sala de aula web local**: quadro-negro de giz com a próxima lição,
  uma carteira de madeira por habilidade (barra de domínio no tampo) e
  a trilha de pegadas no chão de tábuas. Os botões "acertou/errou"
  chamam a API local e a sala se redesenha.

## Demonstração (valores reais conferidos)

`./bin/ara925 demo` carrega `exemplo/curriculo.json` (currículo
sintético "Matemática viva", 12 habilidades) e aplica 15 respostas
sintéticas da Lia (12 acertos). Saída determinística, offline:

```
Ordem topológica: contar → formas → somar → medidas → subtrair → multiplicar → dividir → area → fracoes → decimais → porcentagem → equacoes
Caminho mais longo (8 habilidades): contar → somar → multiplicar → dividir → fracoes → decimais → porcentagem → equacoes

  contar        97,6%  prof. 0  dominada  — Contar e ordenar
  formas        73,3%  prof. 0  fronteira  — Formas e figuras
  somar         88,9%  prof. 1  dominada  — Somar
  medidas       55,4%  prof. 1  fronteira  — Medidas e unidades
  subtrair      87,9%  prof. 2  dominada  — Subtrair
  multiplicar   64,4%  prof. 2  fronteira  — Multiplicar
  dividir       15,0%  prof. 3  trancada (faltam: multiplicar)  — Dividir
  ...

Dominadas: contar, somar, subtrair
Fronteira desbloqueada: formas, medidas, multiplicar
Próxima lição recomendada: medidas — Medidas e unidades (55,4%)
```

![DAG do currículo com barras de domínio](assets/grafico.svg)

`assets/grafico.svg` é gerado pelo próprio código (`./bin/ara925
grafico`): colunas = profundidade no DAG, setas tracejadas =
pré-requisitos, barra = domínio no estado da demo. Determinístico byte
a byte (o CI confere com `diff`).

## Como rodar

Requer Node 22+ (type stripping nativo; sem build, sem `npm install`).

```sh
./bin/ara925 demo                                  # demonstração determinística
./bin/ara925 demo --json                           # a mesma demo em JSON
./bin/ara925 curriculo exemplo/curriculo.json      # analisa um currículo seu
./bin/ara925 responder contar certo                # registra resposta (cria estado-925.json)
./bin/ara925 responder somar errado                # idem, registrando erro
./bin/ara925 proxima                               # próxima lição do estado salvo
./bin/ara925 grafico                               # imprime o SVG do DAG
./bin/ara925 serve                                 # sala em http://127.0.0.1:9250/
./bin/ara925 --version
./bin/ara925 --help
```

`proxima`/`responder` aceitam `--curriculo meu.json` e `--estado
arquivo.json`. O estado é um JSON local simples
(`{"dominios": {"contar": 0.554, ...}}`), partindo do `pInicial` do BKT
quando ainda não existe. Um currículo seu é um JSON
`{"nome": "...", "habilidades": [{"id": "somar", "titulo": "Somar",
"prerequisitos": ["contar"]}]}` — ciclo, id duplicado ou pré-requisito
desconhecido são rejeitados com mensagem clara.

Exemplo conferido: partindo do zero, `./bin/ara925 responder contar
certo` imprime `contar: certo — domínio 15,0% → 55,4% (BKT
simplificado)`.

## Interface web e API

`./bin/ara925 serve` sobe a sala **só em `127.0.0.1:9250`** (estado na
memória, começando no fim da demo). Rotas JSON:

| Rota | Método | O que devolve |
|---|---|---|
| `/` | GET | a sala de aula (quadro, carteiras, pegadas) |
| `/api/health` | GET | `{ok, agente, porta}` |
| `/api/demo` | GET | demo completa (domínios, análise, próxima lição) |
| `/api/estado` | GET | estado atual da sala + análise |
| `/api/responder` | POST | `{habilidade, correta}` → atualiza o BKT e devolve o novo estado |
| `/api/reiniciar` | POST | volta ao estado final da demo |

## Testes

```sh
node --test tests/*.test.ts   # ou: make test
make check                    # testes + grafico byte a byte + demo
make assets                   # regenera print.png/demo.gif (PIL)
```

15 testes cobrindo o núcleo (ordem topológica, ciclo, profundidades,
caminho mais longo, passo do BKT com valores conferidos, regra de
recomendação com desempate), a CLI/demo/gráfico e o servidor
(health, demo, responder, reiniciar) em porta efêmera.

## Privacidade

Tudo local e privado: servidor só em `127.0.0.1`, sem rede externa, sem
CDN, sem dependências, sem telemetria. O único arquivo gravado é o
estado JSON que você pedir (`estado-925.json` por padrão, fora do git).

## Licença

MIT — Copyright (c) 2026 allyxzs. Veja [LICENSE](LICENSE).

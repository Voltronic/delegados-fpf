# CLAUDE.md

App de apoio à função de delegado da FPF em jogos de futebol, futsal e futebol de praia.
Antes de escrever código, lê `docs/PLANO.md`. Para a fase atual, lê `docs/ARRANQUE.md`.
**No início de cada sessão, lê `docs/ESTADO.md` antes de tudo o resto.** Atualiza-o no fim da sessão.

## Regras invioláveis

1. **Tudo no dispositivo.** Não há cloud, contas nem servidor. IndexedDB é a única fonte de verdade. Nunca assumir rede. A transferência entre dispositivos é por ficheiro `.dfpf` (um ou vários jogos, à escolha) ou `.dfpfconf`, via partilha nativa do Android (ex.: Quick Share). A app tem de conseguir criar esses ficheiros e ler os que recebe.
2. **Persistência imediata.** Todo o registo escreve em disco no momento. Não existe estado de jogo apenas em memória nem ação de "guardar" no fim.
3. **O relógio é derivado, nunca acumulado.** Guardar timestamps e calcular a partir da hora do sistema. Nada de contadores de ticks.
4. **Nada de lógica de desporto ou competição em código.** Tudo vem de configuração (`seed/`). Se aparecer um `if (desporto === ...)`, está errado. Em particular, o modo Jogo nunca lê o campo `desporto` — lê apenas `cronometro`, `estruturaTempo`, `tiposEvento` e `catalogoVerificacoes`. Escrever um teste que corre o mesmo componente com os três desportos de `seed/` e confirma que qualquer diferença de comportamento vem só desses campos, nunca de um identificador de desporto.
5. **Velocidade acima da estética — só nos cinco modos de jogo** (Preparar, Pré-jogo, Reunião, Jogo, Pós-jogo). Qualquer registo em três toques ou menos, nunca mais de um ecrã de profundidade. Sem diálogos encadeados — mas eliminar dados já persistidos exige sempre confirmação explícita (ver "Confirmações" abaixo); para tudo o resto, desfazer em vez de confirmar.
   Os ecrãs de configuração são o oposto: usados em casa, sem pressa — clareza acima de velocidade, e "guardar" explícito é desejável (perder uma edição de guião a meio dói mais do que um toque a mais). Remover uma linha de um rascunho ainda por gravar (ex.: um bullet ao editar um guião, antes de "Guardar") não é uma eliminação persistida — não pede confirmação, o próprio "Guardar" é que confirma.
6. **TypeScript strict.** Sem `any`. Domínio puro e testável, separado de adaptadores e UI.
7. **Nunca apagar dados em silêncio.** Desligar uma condição oculta, não elimina. Toda a eliminação de dados já persistidos — um jogo, uma foto, um anexo, um documento, um evento, um registo — exige confirmação explícita, sem exceção; ver "Confirmações" abaixo. Eliminar uma imagem, um documento ou um jogo apaga também todos os ficheiros associados (nunca deixar Blobs órfãos numa tabela Dexie sem nada a referenciá-los).
8. **Português europeu** em toda a interface, comentários e documentação.
9. **Telemóvel e tablet, retrato e paisagem.** Nenhum ecrã pode assumir um tamanho ou uma orientação fixos. Testar sempre os quatro casos (telemóvel retrato/paisagem, tablet retrato/paisagem) antes de dar um ecrã como pronto — não só o layout mais comum durante o desenvolvimento.
10. **Aspeto profissional em todo o lado.** Isto vai ser mostrado a coordenadores da FPF — nunca fica um ecrã com ar de protótipo (placeholders visíveis, espaçamento inconsistente, componentes por estilizar). Isto não contradiz a regra 5: um ecrã rápido de usar pode e deve continuar visualmente cuidado — a velocidade está no número de toques, não na aparência.
11. **Material Design 3, a sério.** Não é só o shadcn/ui por omissão — a app usa padrões nativos Android: barra de navegação inferior (não separadores no topo) para os cinco modos, botão de ação flutuante (FAB) para ações primárias, feedback tátil (ripple) nos toques, paleta de cores e elevação Material 3 (ver `src/index.css`), status bar e fundo da janela nativos a condizer com o tema. Qualquer ecrã novo deve seguir estes padrões, não reinventar.

## Confirmações

Duas categorias exigem confirmação explícita — tudo o resto usa desfazer, nunca "tens a certeza?".

**Eliminar dados persistidos — sempre, sem exceção.** Qualquer botão de eliminar/apagar que atue sobre algo já gravado em Dexie: um jogo, uma foto, um anexo, um documento geral, um evento, um registo do BOJ, uma ocorrência, um ponto a validar, uma linha/opção de um campo já preenchido. Reutilizar `useConfirmarEliminar` (`ui/comum/`) em vez de reinventar o diálogo. Não se aplica a remover uma linha de um rascunho ainda por gravar num ecrã de Configuração (guiões, frases-modelo, competições, condições) — aí o próprio "Guardar" é o momento de confirmar.

**Outras ações não óbvias — lista fechada, só estas:**
- Resolver duplicado na importação de `.dfpf`
- Sobrescrever configuração ao importar `.dfpfconf`
- Mudar de período (1.ª parte/2.ª parte/etc.) com o relógio a correr numa parte diferente
- Parar o relógio antes de a parte atual ter atingido o tempo limite (`duracaoMin`)

Se surgir necessidade de mais alguma nesta segunda lista, perguntar ao utilizador antes de a acrescentar — não decidir sozinho.

## `versaoEsquema`

Aplica-se a jogos, `.dfpf` e `.dfpfconf`. Comparação estrita na importação:

- **Versão do ficheiro > versão da app** → recusar, com mensagem clara a pedir atualização da app. Nunca importar parcialmente.
- **Versão igual** → importar.
- **Versão < versão da app** → migrar, com uma função de migração explícita e testada por cada salto de versão.

## Stack

React + TypeScript + Vite + Tailwind + shadcn/ui, empacotado com Capacitor (Android).
Dexie (IndexedDB), pdf.js, Vitest. Distribuição por APK.
Custo zero: sem servidor, sem serviços pagos, sem loja de aplicações.

## Estrutura

```
src/
├─ domain/      puro, sem I/O, testável
├─ adapters/
│   ├─ storage/    Dexie
│   ├─ ficheiros/  export, import, partilha nativa
│   └─ nativo/     foreground service, câmara
└─ ui/
```

Regra de dependência: `ui` → `domain`, `adapters` → `domain`. O `domain` não importa de ninguém.

## Método

- Uma fase de cada vez. Não avançar sem a atual a funcionar.
- Tipos e esquemas de configuração primeiro; UI depois, gerada a partir deles.
- Testes onde interessa: motor de frases-modelo, regras de tempo por desporto, condições e pendentes, import/export.
- `versaoEsquema` em cada jogo desde o início — um ficheiro exportado de uma versão mais recente não pode ser lido em silêncio por uma versão antiga.

import { Fragment, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { definirValorCampo } from '@/adapters/storage/valoresCampos'
import { campoPreenchido } from '@/domain/pendentes'
import { formatarTempo } from '@/domain/relogio'
import type { SlideResolvido } from '@/domain/resolucaoGuiao'
import { segmentosPessoaApresentacao, textoPessoa } from '@/domain/guiao'
import type { Guiao } from '@/domain/guiao'
import { resumoValorCampo, textosEditaveisApresentacao } from '@/domain/campo'
import type { Campo, ValorCampo } from '@/domain/campo'
import { TextoComEnfase } from '@/ui/comum/TextoComEnfase'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { ChevronLeft, ChevronRight, Play, Timer, X } from 'lucide-react'

interface ModoApresentacaoProps {
  jogoId: string
  guiao: Guiao
  resolvidos: SlideResolvido[]
  bibliotecaCampos: Campo[]
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
  onFechar: () => void
}

export function ModoApresentacao({
  jogoId,
  guiao,
  resolvidos,
  bibliotecaCampos,
  nomeEquipaVisitada,
  nomeEquipaVisitante,
  onFechar,
}: ModoApresentacaoProps) {
  const [indice, setIndice] = useState(0)
  const valoresCampos = useLiveQuery(() => db.valoresCampos.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const verificacoes = useLiveQuery(() => db.verificacoes.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const condicoesJogo = useLiveQuery(() => db.condicoesJogo.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const inicioXRef = useRef<number | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  /**
   * Momento em que o delegado carregou em "Iniciar" — `null` até lá, o tempo não conta enquanto a
   * reunião ainda não arrancou a sério (pedido do utilizador: "o tempo não deve começar logo a
   * contar, deve ficar um botão Iniciar visível"). Regra 3 do `CLAUDE.md` continua a aplicar-se: o
   * timer é sempre derivado deste instante, nunca um contador acumulado.
   */
  const [inicioApresentacao, setInicioApresentacao] = useState<number | null>(null)
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    if (inicioApresentacao === null) return
    const intervalo = window.setInterval(() => setAgora(Date.now()), 1000)
    return () => window.clearInterval(intervalo)
  }, [inicioApresentacao])

  const indiceSeguro = Math.min(indice, Math.max(resolvidos.length - 1, 0))

  // Cada slide começa sempre no topo — sem isto, mudar de slide mantinha a posição do scroll do
  // slide anterior.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [indiceSeguro])

  // Só as setas esquerda/direita mudam de slide — pedido explícito do utilizador para remover a
  // seleção de bullet a bullet ("é difícil estar no meio da reunião a passar 1 a 1"), cima/baixo/
  // espaço deixaram de fazer alguma coisa. Ignorado a escrever num campo de texto ou com um botão
  // focado (Presente/Ausente, Anterior/Seguinte, ...), para nunca roubar a tecla ao que já lá está
  // focado.
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      const alvo = e.target as HTMLElement | null
      if (alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.tagName === 'BUTTON')) return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        irPara(indiceSeguro + 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        irPara(indiceSeguro - 1)
      }
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [indiceSeguro])

  if (!valoresCampos || !verificacoes || !condicoesJogo || resolvidos.length === 0) return null

  const atual = resolvidos[indiceSeguro]!
  // Nomes já com o rótulo separado (`segmentosPessoaApresentacao`) — só para poder pôr o nome a
  // negrito, nunca o rótulo, pedido do utilizador ("os nomes das pessoas devem ficar em bold na
  // apresentação"). Vazio sem nome nenhum capturado ainda, ou sem `pessoa` — nesse caso
  // `textoPessoa` trata do texto de placeholder/`textoQuandoNao`. Versão só de apresentação
  // (pedido explícito do utilizador, "tudo isto era apenas em modo de apresentação") — mostra
  // "Ausente" para quem foi marcado como tal, e nunca mostra o Gestor de Segurança da equipa
  // visitante; a Reunião normal (`EcraReuniao.tsx`, via `textoPessoa`/`segmentosPessoa`) continua
  // sem nenhuma destas duas coisas.
  const segmentosNomePessoa = atual.slide.pessoa
    ? segmentosPessoaApresentacao(guiao, atual.slide, bibliotecaCampos, valoresCampos, condicoesJogo, nomeEquipaVisitada, nomeEquipaVisitante)
    : []
  // Todos os campos do slide ficam sempre visíveis (pedido do utilizador — deixou de haver seleção
  // de bullet a bullet, não faz sentido nenhum campo continuar escondido à espera de um destaque
  // que já não existe). Campos de presença (`tipo: 'presenca'`, sem `ambito: 'por-equipa'`)
  // marcados "Ausente" continuam de fora — mesma condição de `ocultarAusentes` em `CampoComNome`,
  // aqui só para o "sm:border-l" do painel lateral não aparecer vazio quando todos os campos
  // restantes forem pessoas ausentes (`CampoComNome` já devolve `null` para esses, individualmente).
  // Campo "Iluminação" (slide Diretor de Campo) e o bullet que lhe corresponde desaparecem por
  // completo daqui quando respondido "Não" — pedido do utilizador: "nem deve aparecer, assim como
  // o campo". Só em modo de apresentação (a Reunião normal, `EcraReuniao.tsx`, continua a mostrar
  // o campo sempre, editável) — sem isto, uma vez escondido aqui não haveria forma nenhuma de voltar
  // a mudar a resposta, já que o campo deixaria de estar alcançável em lado nenhum.
  const iluminacaoEhNao =
    (valoresCampos.find((v) => v.campoId === 'iluminacao' && v.equipa === undefined)?.valor as { estado?: string } | null | undefined)
      ?.estado === 'nao'

  const camposVisiveis = atual.campos.filter((campo) => {
    if (campo.id === 'iluminacao' && iluminacaoEhNao) return false
    if (campo.tipo === 'presenca' && campo.ambito !== 'por-equipa') {
      const valor = valoresCampos.find((v) => v.campoId === campo.id && v.equipa === undefined)?.valor
      if (valor === false) return false
    }
    return true
  })
  // Mesma regra do campo "Iluminação" acima, agora para o bullet que lhe corresponde.
  const bulletsVisiveis = atual.bullets.filter((bullet) => !(bullet.texto === 'Iluminação' && iluminacaoEhNao))

  // Campos que algum bullet reclama para si (`Bullet.camposApos`) saem do painel/coluna normal —
  // aparecem só ao lado do bullet a que pertencem, nunca duplicados.
  const idsCamposInline = new Set(bulletsVisiveis.flatMap((bullet) => (bullet.camposApos ?? []).map((ref) => ref.campoId)))
  const camposPainel = camposVisiveis.filter((campo) => !idsCamposInline.has(campo.id))

  function irPara(novoIndice: number) {
    const alvo = Math.max(0, Math.min(resolvidos.length - 1, novoIndice))
    if (alvo === indiceSeguro) return
    setIndice(alvo)
  }

  function aoTocarInicio(e: React.TouchEvent) {
    inicioXRef.current = e.touches[0]!.clientX
  }

  function aoTocarFim(e: React.TouchEvent) {
    if (inicioXRef.current === null) return
    const delta = e.changedTouches[0]!.clientX - inicioXRef.current
    inicioXRef.current = null
    if (delta > 60) irPara(indiceSeguro - 1)
    else if (delta < -60) irPara(indiceSeguro + 1)
  }

  function nomesDeCondicao(condicaoId: string): string[] {
    return condicoesJogo!.find((c) => c.condicaoId === condicaoId)?.nomes ?? []
  }

  function textoCondicaoDe(condicaoId: string): string {
    return condicoesJogo!.find((c) => c.condicaoId === condicaoId)?.texto ?? ''
  }

  function pendente(campo: Campo): boolean {
    return !campoPreenchido(campo, valoresCampos!, verificacoes!)
  }

  // Extraído porque o painel de campos aparece em dois sítios do JSX (empilhado por baixo dos
  // bullets em telemóvel/retrato, coluna própria em tablet/paisagem — ver nota mais abaixo), e os
  // campos inline (`camposApos`) reutilizam a mesma renderização junto ao bullet a que pertencem.
  function renderCampos(lista: Campo[], compacto = false) {
    return lista.map((campo) => (
      <CampoApresentacao
        key={campo.id}
        campo={campo}
        jogoId={jogoId}
        valoresCampos={valoresCampos!}
        pendente={pendente(campo)}
        nomeEquipaVisitada={nomeEquipaVisitada}
        nomeEquipaVisitante={nomeEquipaVisitante}
        compacto={compacto}
      />
    ))
  }

  // Extraído porque os botões Anterior/Seguinte aparecem em dois sítios: fundo da coluna única em
  // telemóvel/retrato, fundo da coluna lateral (sidebar) em tablet/paisagem — pedido do utilizador,
  // deixaram de ficar do lado esquerdo em ecrãs com sidebar.
  function renderBotoesNavegacao() {
    return (
      <>
        <Button
          variant="outline"
          size="sm"
          disabled={indiceSeguro === 0}
          onClick={() => irPara(indiceSeguro - 1)}
          className="h-9 flex-1 gap-1"
        >
          <ChevronLeft className="size-4" />
          Anterior
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={indiceSeguro === resolvidos.length - 1}
          onClick={() => irPara(indiceSeguro + 1)}
          className="h-9 flex-1 gap-1"
        >
          Seguinte
          <ChevronRight className="size-4" />
        </Button>
      </>
    )
  }

  return (
    <div
      className="bg-background fixed inset-0 z-50 flex flex-col sm:flex-row"
      onTouchStart={aoTocarInicio}
      onTouchEnd={aoTocarFim}
    >
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div
          className="flex items-center justify-between p-3"
          style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
        >
          <Button variant="ghost" size="icon" onClick={onFechar} aria-label="Fechar apresentação">
            <X className="size-6" />
          </Button>
          <div className="flex items-center gap-3">
            {inicioApresentacao === null ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  const instante = Date.now()
                  setInicioApresentacao(instante)
                  setAgora(instante)
                }}
                className="gap-1.5"
              >
                <Play className="size-4" />
                Iniciar
              </Button>
            ) : (
              <span className="text-foreground flex items-center gap-2 text-2xl font-semibold tabular-nums" aria-label="Tempo de apresentação">
                <Timer className="size-6" />
                {formatarTempo(Math.floor((agora - inicioApresentacao) / 1000))}
              </span>
            )}
            <span className="text-muted-foreground text-sm">
              {indiceSeguro + 1} de {resolvidos.length}
            </span>
          </div>
        </div>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-6 pt-2 pb-6">
          <h1 className="mb-4 text-2xl font-bold tracking-tight break-words text-balance">{atual.slide.tema || 'Slide sem tema'}</h1>

          {atual.slide.pessoa && (
            <p className="text-muted-foreground mb-4 text-lg break-words">
              {segmentosNomePessoa.length > 0
                ? segmentosNomePessoa.map((segmento, index) => (
                    <Fragment key={index}>
                      {index > 0 && ' · '}
                      {segmento.etiqueta && `${segmento.etiqueta}: `}
                      <strong className="text-foreground font-semibold">{segmento.nome}</strong>
                    </Fragment>
                  ))
                : textoPessoa(guiao, atual.slide, bibliotecaCampos, valoresCampos, condicoesJogo, nomeEquipaVisitada, nomeEquipaVisitante)}
              {atual.slide.pessoa.descricao && <span className="block text-sm">{atual.slide.pessoa.descricao}</span>}
            </p>
          )}

          {atual.slide.avisoDestacado && (
            <p className="mb-6 rounded-lg bg-amber-500/15 p-4 text-lg font-medium break-words text-amber-700 dark:text-amber-400">
              {atual.slide.avisoDestacado}
            </p>
          )}

          {atual.slide.notaCondicao && (
            <p className="mb-6 rounded-lg bg-amber-500/15 p-4 text-lg font-medium break-words text-amber-700 dark:text-amber-400">
              {textoCondicaoDe(atual.slide.notaCondicao)}
            </p>
          )}

          {bulletsVisiveis.length > 0 && (
            <ol className="flex flex-col gap-2 text-xl leading-snug">
              {bulletsVisiveis.map((bullet, index) => {
                const nomes = bullet.condicao ? nomesDeCondicao(bullet.condicao.id) : []
                const camposInline = (bullet.camposApos ?? []).flatMap((ref) => {
                  const campo = camposVisiveis.find((c) => c.id === ref.campoId)
                  return campo ? [{ campo, larga: ref.larga }] : []
                })
                return (
                  <Fragment key={index}>
                    {bullet.notaAntes && <p className="text-primary pl-9 text-base italic break-words opacity-80">{bullet.notaAntes}</p>}
                    <li className="flex gap-3 rounded-md px-2 py-1 font-semibold break-words text-foreground">
                      <span className="text-primary shrink-0 font-bold">{index + 1}.</span>
                      <span>
                        {bullet.texto}
                        {bullet.descricao && (
                          <span className="block text-base font-normal opacity-80">
                            <TextoComEnfase texto={bullet.descricao} />
                          </span>
                        )}
                        {nomes.length > 0 && <span className="block text-base font-normal opacity-80">Nomes: {nomes.join(', ')}</span>}
                      </span>
                    </li>
                    {camposInline.length > 0 && (
                      <div className="grid grid-cols-2 gap-x-2 gap-y-1 pl-9 sm:grid-cols-4">
                        {camposInline.map(({ campo, larga }) => (
                          <div key={campo.id} className={larga ? 'col-span-full' : undefined}>
                            <CampoApresentacao
                              campo={campo}
                              jogoId={jogoId}
                              valoresCampos={valoresCampos!}
                              pendente={pendente(campo)}
                              nomeEquipaVisitada={nomeEquipaVisitada}
                              nomeEquipaVisitante={nomeEquipaVisitante}
                              compacto
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </Fragment>
                )
              })}
            </ol>
          )}

          {atual.slide.notaFinal && (
            <p className="text-primary pl-9 text-base italic break-words opacity-80">{atual.slide.notaFinal}</p>
          )}

          {/* Em telemóvel/retrato os campos ficam empilhados aqui, dentro da mesma coluna com scroll
              — o ecrã não tem largura para uma coluna à parte. Em tablet/paisagem (`sm:`), saem daqui
              (`sm:hidden`) e passam para a coluna própria mais abaixo, a toda a altura do ecrã. Os
              campos inline (`camposApos`), já mostrados junto ao bullet a que pertencem, ficam de
              fora em ambos os casos — nunca duplicados. */}
          {camposPainel.length > 0 && (
            <div className="mt-6 flex flex-col gap-3 border-t pt-4 sm:hidden">{renderCampos(camposPainel)}</div>
          )}
        </div>

        {/* Só em telemóvel/retrato — em tablet/paisagem os botões passam para o fundo da sidebar
            (pedido do utilizador: deixaram de ficar do lado esquerdo em ecrãs com sidebar). */}
        <div
          className="flex items-center gap-3 border-t p-4 sm:hidden"
          style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
        >
          {renderBotoesNavegacao()}
        </div>
      </div>

      {/* Coluna própria, a toda a altura do ecrã (não só a partir de baixo do cabeçalho) — pedido do
          utilizador: slides com muitos campos ficavam sem espaço vertical suficiente e saíam do
          ecrã. Ao sair da mesma linha do cabeçalho, o relógio/"X de Y" deixam de ficar por cima
          desta coluna (ficam só por cima da coluna principal, à esquerda), e o bloco de campos
          começa mesmo no topo do ecrã, com o mesmo `paddingTop` do cabeçalho para alinhar com ele.
          Aparece sempre, mesmo sem campos nenhuns para mostrar (pedido do utilizador: "todos os
          slides devem ter sidebar") — os botões Anterior/Seguinte, sempre lá, garantem que nunca
          fica vazia. */}
      <div
        className="hidden overflow-y-auto border-l sm:flex sm:w-96 sm:shrink-0 sm:flex-col"
        style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">{renderCampos(camposPainel)}</div>
        <div className="flex items-center gap-3 border-t p-4" style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}>
          {renderBotoesNavegacao()}
        </div>
      </div>
    </div>
  )
}

interface CampoApresentacaoProps {
  campo: Campo
  jogoId: string
  valoresCampos: ValorCampo[]
  pendente: boolean
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
  /**
   * Layout compacto — label do campo ao lado em vez de em cima, tudo mais pequeno — usado só nos
   * campos inline entre bullets (`Bullet.camposApos`), pedido do utilizador para caberem 2 por
   * linha em vez de 1 campo a ocupar uma coluna inteira de largura.
   */
  compacto?: boolean
}

/**
 * Como `CampoComNome`, mas só em modo de apresentação: nada se liga/desliga aqui — uma escolha
 * (Sim/Não, Presente/Ausente, Policiamento, ...) que ainda não tinha sido feita antes de entrar em
 * apresentação fica assim mesmo, sem botões nenhuns para a mudar. Só as partes de texto livre
 * (`textosEditaveisApresentacao`, `domain/campo.ts`) ficam editáveis, sempre por caixa de texto —
 * pedido do utilizador: "todos os campos devem ser editáveis, mas apenas os textos, não devem
 * existir botões... em modo de apresentação não se habilita/desabilita nada... se não estiver
 * habilitado/ligado até à apresentação, vai ficar desabilitado". Um campo N/A (`estado:
 * 'nao-aplicavel'`) fica sempre só "N/A", mesmo que o `valor` por trás ainda tenha texto de antes
 * de ser marcado N/A (mesma regra do ponto do bullet do countdown — nunca mostrar/editar um valor
 * que já não é para contar). Sem escolha nenhuma feita e sem texto nenhum (`textosEditaveisApresentacao`
 * devolve `[]`), o campo mostra só o resumo atual (`resumoValorCampo`), sem nada para tocar.
 */
function CampoApresentacao({
  campo,
  jogoId,
  valoresCampos,
  pendente,
  nomeEquipaVisitada,
  nomeEquipaVisitante,
  compacto,
}: CampoApresentacaoProps) {
  function registoDe(equipa?: 'visitada' | 'visitante') {
    return valoresCampos.find((v) => v.campoId === campo.id && v.equipa === equipa)
  }

  function nomeEquipa(equipa: 'visitada' | 'visitante') {
    return equipa === 'visitada' ? `${nomeEquipaVisitada} (Visitada)` : `${nomeEquipaVisitante} (Visitante)`
  }

  // Mesma regra de `ocultarAusentes` em `CampoComNome` — uma equipa marcada "Ausente" não aparece
  // aqui, nunca há nada para editar sobre alguém que não vai estar na reunião.
  const equipasVisiveis =
    campo.ambito === 'por-equipa'
      ? (['visitada', 'visitante'] as const).filter((equipa) => !(campo.tipo === 'presenca' && registoDe(equipa)?.valor === false))
      : []
  if (campo.ambito === 'por-equipa' && equipasVisiveis.length === 0) return null

  return (
    <div
      className={cn(
        'rounded-md',
        compacto ? 'flex items-center gap-1 p-0.5' : 'flex flex-col gap-1.5 p-1.5',
        pendente && 'bg-destructive/10 ring-1 ring-destructive',
      )}
    >
      <Label className={cn('text-primary shrink-0', compacto ? 'text-[10px] leading-tight' : 'text-xs')}>{campo.etiqueta}</Label>
      {campo.ambito === 'por-equipa' ? (
        <div className={cn('flex flex-col', compacto ? 'min-w-0 flex-1 gap-1.5' : 'gap-3')}>
          {equipasVisiveis.map((equipa) => (
            <div key={equipa} className="flex flex-col gap-1">
              <span className="text-muted-foreground text-[11px]">{nomeEquipa(equipa)}</span>
              <CampoApresentacaoUnitario campo={campo} jogoId={jogoId} equipa={equipa} registo={registoDe(equipa)} compacto={compacto} />
            </div>
          ))}
        </div>
      ) : (
        <div className={compacto ? 'min-w-0 flex-1' : undefined}>
          <CampoApresentacaoUnitario campo={campo} jogoId={jogoId} equipa={undefined} registo={registoDe(undefined)} compacto={compacto} />
        </div>
      )}
    </div>
  )
}

function CampoApresentacaoUnitario({
  campo,
  jogoId,
  equipa,
  registo,
  compacto,
}: {
  campo: Campo
  jogoId: string
  equipa: 'visitada' | 'visitante' | undefined
  registo: ValorCampo | undefined
  compacto?: boolean
}) {
  if (registo?.estado === 'nao-aplicavel') {
    return <p className="text-muted-foreground text-xs">N/A</p>
  }

  const textos = textosEditaveisApresentacao(campo, registo?.valor)
  const mostraNome = campo.tipo === 'presenca' && registo?.valor === true

  if (textos.length === 0 && !mostraNome) {
    return (
      <p className={cn('text-muted-foreground', compacto ? 'truncate text-[10px]' : 'text-xs')}>
        {resumoValorCampo(campo, registo?.valor, registo?.nome, registo?.estado) || '—'}
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-1.5">
      {mostraNome && (
        <CaixaTextoApresentacao
          valor={registo?.nome ?? ''}
          onCommitar={(novoNome) => definirValorCampo(jogoId, campo.id, true, equipa, novoNome)}
          compacto={compacto}
        />
      )}
      {textos.map((item) => (
        <CaixaTextoApresentacao
          key={item.id}
          etiqueta={item.etiqueta}
          valor={item.valor}
          numerico={item.numerico}
          onCommitar={(novoTexto) => definirValorCampo(jogoId, campo.id, item.aplicar(novoTexto), equipa, registo?.nome)}
          compacto={compacto}
        />
      ))}
    </div>
  )
}

/**
 * Só grava `onBlur` (perder o foco) — pedido do utilizador, nunca por cada tecla — com rascunho
 * local entretanto, mesmo princípio de `LinhaPendente`/`LinhaConfirmacaoAcao`. Campos numéricos
 * usam sempre uma única linha (`Input`, valores sempre curtos); os restantes usam `Textarea`,
 * altura ajustada por JS (`scrollHeight`, `ajustarAltura`) — não por `field-sizing: content`
 * (`components/ui/textarea.tsx`), desligado aqui via `field-sizing-fixed`: sem suporte em versões
 * mais antigas do WebView Android usado para gerar o APK, a caixa ficava presa numa linha só e o
 * texto de uma 2.ª linha aparecia cortado, sem a caixa crescer para o conter (bug reportado pelo
 * utilizador em dispositivo real). Só uma linha por omissão, só cresce para 2 se o texto chegar ao
 * limite da linha (pedido do utilizador), nunca mais do que isso (a partir daí passa a ter scroll
 * interno em vez de continuar a crescer).
 */
function CaixaTextoApresentacao({
  etiqueta,
  valor,
  numerico,
  onCommitar,
  compacto,
}: {
  etiqueta?: string
  valor: string
  numerico?: boolean
  onCommitar: (novoTexto: string) => void
  compacto?: boolean
}) {
  const [local, setLocal] = useState(valor)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  useEffect(() => setLocal(valor), [valor])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    const minPx = compacto ? 18 : 28 // min-h-[18px] / min-h-7
    const maxPx = compacto ? 34 : 56 // max-h-[34px] / max-h-14
    el.style.height = 'auto'
    el.style.height = `${Math.min(Math.max(el.scrollHeight, minPx), maxPx)}px`
  }, [local, compacto])

  function aoPerderFoco() {
    if (local !== valor) onCommitar(local)
  }

  return (
    <div className={cn('flex flex-col', compacto ? 'gap-0.5' : 'gap-1')}>
      {etiqueta && <span className="text-muted-foreground text-[11px]">{etiqueta}</span>}
      {numerico ? (
        <Input
          type="number"
          value={local}
          onChange={(e) => setLocal(e.target.value)}
          onBlur={aoPerderFoco}
          className={compacto ? 'h-[18px] px-1.5 py-0 text-[10px]' : 'h-7 text-xs'}
        />
      ) : (
        <Textarea
          ref={textareaRef}
          value={local}
          onChange={(e) => setLocal(e.target.value)}
          onBlur={aoPerderFoco}
          rows={1}
          className={cn(
            'field-sizing-fixed resize-none overflow-y-auto',
            compacto ? 'min-h-[18px] max-h-[34px] px-1.5 py-0.5 text-[10px]' : 'min-h-7 max-h-14 text-xs',
          )}
        />
      )}
    </div>
  )
}

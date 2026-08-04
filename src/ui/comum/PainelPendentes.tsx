import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { agruparCamposGuiaoPorSlide, agruparCamposPorMomento, agruparPendentesPorCategoria, calcularPendentes, type ItemPendente } from '@/domain/pendentes'
import type { MomentoCampo } from '@/domain/campo'
import { cn } from '@/lib/utils'
import { CampoPendente } from './CampoPendente'
import { ConfirmacaoAcoesPendente, ConfirmacaoComposicaoPendente } from './ConfirmacaoAcoesPendente'
import { PontoValidarPendente } from './PontoValidarPendente'
import { VerificacaoPendente } from './VerificacaoPendente'
import { Badge } from '@/components/ui/badge'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

interface PainelPendentesProps {
  jogoId: string
}

const ROTULOS_MOMENTO: Record<MomentoCampo, string> = {
  pre: 'Pré-jogo',
  jogo: 'Durante o jogo',
  pos: 'Pós-jogo',
}

/** Tema do primeiro slide de todos os guiões (`seed/guiao-*.json`) — só uma alteração visual: destacado
 * do resto de "Campos da Reunião" para o seu próprio bloco, ao lado de "Campos da competição". */
const TEMA_DADOS_JOGO = 'Dados do jogo'

export function PainelPendentes({ jogoId }: PainelPendentesProps) {
  const dados = useLiveQuery(async () => {
    const jogo = await db.jogos.get(jogoId)
    if (!jogo) return null
    const competicao = await db.competicoes.get(jogo.competicaoId)
    if (!competicao) return null

    const desporto = await db.desportos.get(competicao.desportoId)
    if (!desporto) return null

    const [valoresCampos, verificacoes, pontosValidar, condicoesJogo, bibliotecaCampos, equipas, clubes] = await Promise.all([
      db.valoresCampos.where('jogoId').equals(jogoId).toArray(),
      db.verificacoes.where('jogoId').equals(jogoId).toArray(),
      db.pontosValidar.where('jogoId').equals(jogoId).toArray(),
      db.condicoesJogo.where('jogoId').equals(jogoId).toArray(),
      db.campos.toArray(),
      db.equipas.toArray(),
      db.clubes.toArray(),
    ])

    function nomeEquipa(equipaId: string): string {
      const equipa = equipas.find((e) => e.id === equipaId)
      const clube = equipa && clubes.find((c) => c.id === equipa.clubeId)
      return clube?.nome ?? '—'
    }

    const pendentes = calcularPendentes({
      guiao: jogo.guiaoCongelado,
      competicao,
      bibliotecaCampos,
      valoresCampos,
      verificacoes,
      catalogoVerificacoes: desporto.catalogoVerificacoes,
      pontosValidar,
      condicoesJogo,
    })

    return {
      pendentes,
      valoresCampos,
      nomeEquipaVisitada: nomeEquipa(jogo.equipaVisitadaId),
      nomeEquipaVisitante: nomeEquipa(jogo.equipaVisitanteId),
    }
  }, [jogoId])

  if (!dados || dados.pendentes.length === 0) return null

  const { pendentes, valoresCampos, nomeEquipaVisitada, nomeEquipaVisitante } = dados
  const porMomento = agruparCamposPorMomento(pendentes)
  const {
    'pontos-validar': pontosValidar,
    verificacoes,
    'dependentes-confirmacao': dependentes,
  } = agruparPendentesPorCategoria(pendentes)
  const totalBloqueante = pendentes.filter((p) => p.bloqueiaFecho).length

  const secoes: { chave: string; rotulo: string; itens: ItemPendente[]; tipo: 'campos' | 'pontos-validar' | 'verificacoes' | 'so-texto' }[] = [
    { chave: 'dependentes-confirmacao', rotulo: 'Dependentes de confirmação', itens: dependentes, tipo: 'so-texto' },
    { chave: 'pontos-validar', rotulo: 'Pontos a validar', itens: pontosValidar, tipo: 'pontos-validar' },
    { chave: 'verificacoes', rotulo: 'Verificações', itens: verificacoes, tipo: 'verificacoes' },
    ...(['pre', 'jogo', 'pos'] as const).map((momento) => ({
      chave: momento,
      rotulo: ROTULOS_MOMENTO[momento],
      itens: porMomento[momento],
      tipo: 'campos' as const,
    })),
  ]

  function listaDeCampos(lista: ItemPendente[]) {
    return (
      <ul className="flex flex-col gap-3 text-sm">
        {lista.map((item) => {
          const registo = item.confirmacaoPos
            ? valoresCampos.find((v) => v.campoId === item.campo!.id && v.equipa === undefined)
            : undefined
          return (
            <li key={item.id}>
              {item.confirmacaoPos ? (
                Array.isArray(registo?.valor) ? (
                  <ConfirmacaoAcoesPendente campo={item.campo!} jogoId={jogoId} valoresCampos={valoresCampos} />
                ) : (
                  <ConfirmacaoComposicaoPendente campo={item.campo!} jogoId={jogoId} valoresCampos={valoresCampos} />
                )
              ) : (
                <CampoPendente
                  campo={item.campo!}
                  jogoId={jogoId}
                  valoresCampos={valoresCampos}
                  nomeEquipaVisitada={nomeEquipaVisitada}
                  nomeEquipaVisitante={nomeEquipaVisitante}
                  equipa={item.equipa}
                />
              )}
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className="bg-muted/50 rounded-lg border p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm font-medium">Pendentes</span>
        <Badge variant={totalBloqueante > 0 ? 'destructive' : 'secondary'}>{totalBloqueante} por obter</Badge>
      </div>
      <Accordion type="single" collapsible>
        {secoes.map(({ chave, rotulo, itens, tipo }) => {
          if (itens.length === 0) return null
          return (
            <AccordionItem key={chave} value={chave}>
              <AccordionTrigger className="text-sm">
                {rotulo} ({itens.length})
              </AccordionTrigger>
              <AccordionContent>
                {tipo === 'campos' && (
                  <div className="flex flex-col gap-3">
                    {(['campos-competicao', 'dados-jogo', 'procedimentos', 'campos-guiao'] as const).map((categoria) => {
                      const doGrupo =
                        categoria === 'dados-jogo'
                          ? itens.filter((item) => item.categoria === 'campos-guiao' && item.campo && item.slideTema === TEMA_DADOS_JOGO)
                          : itens.filter(
                              (item) =>
                                item.categoria === categoria &&
                                item.campo &&
                                !(categoria === 'campos-guiao' && item.slideTema === TEMA_DADOS_JOGO),
                            )
                      if (doGrupo.length === 0) return null
                      const daCompeticao = categoria === 'campos-competicao'
                      const daGuiao = categoria === 'campos-guiao'
                      const dadosJogo = categoria === 'dados-jogo'
                      const rotuloGrupo = daCompeticao
                        ? 'Campos da competição'
                        : dadosJogo
                          ? 'Dados do Jogo'
                          : daGuiao
                            ? 'Campos da Reunião'
                            : 'Procedimentos'
                      return (
                        <div
                          key={categoria}
                          className={cn(
                            'flex flex-col gap-3 rounded-md border p-2.5',
                            daCompeticao && 'border-2 border-accent bg-accent/15',
                            dadosJogo && 'border-2 border-secondary bg-secondary/15',
                            !daCompeticao && !dadosJogo && 'bg-background/70',
                          )}
                        >
                          <p
                            className={cn(
                              'text-base font-semibold tracking-wide uppercase',
                              daCompeticao ? 'text-accent-foreground' : dadosJogo ? 'text-secondary-foreground' : 'text-foreground',
                            )}
                          >
                            {rotuloGrupo}
                          </p>
                          {daGuiao ? (
                            <div className="flex flex-col gap-4">
                              {agruparCamposGuiaoPorSlide(doGrupo).map(({ tema, itens: doSlide }, index) => (
                                <div
                                  key={tema ?? '—'}
                                  className={cn('flex flex-col gap-2', index > 0 && 'border-border/70 border-t pt-4')}
                                >
                                  {tema && (
                                    <p className="text-foreground text-sm font-semibold tracking-wide uppercase">{tema}</p>
                                  )}
                                  {listaDeCampos(doSlide)}
                                </div>
                              ))}
                            </div>
                          ) : (
                            listaDeCampos(doGrupo)
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
                {tipo === 'pontos-validar' && (
                  <ul className="flex flex-col gap-3 text-sm">
                    {itens.map((item) => (
                      <li key={item.id}>
                        <PontoValidarPendente ponto={item.pontoValidar!} />
                      </li>
                    ))}
                  </ul>
                )}
                {tipo === 'verificacoes' && (
                  <ul className="flex flex-col gap-3 text-sm">
                    {itens.map((item) => (
                      <li key={item.id}>
                        <VerificacaoPendente jogoId={jogoId} itemId={item.itemVerificacao!.id} etiqueta={item.itemVerificacao!.etiqueta} />
                      </li>
                    ))}
                  </ul>
                )}
                {tipo === 'so-texto' && (
                  <ul className="flex flex-col gap-3 text-sm">
                    {itens.map((item) => (
                      <li key={item.id} className="text-muted-foreground">
                        {item.descricao}
                      </li>
                    ))}
                  </ul>
                )}
              </AccordionContent>
            </AccordionItem>
          )
        })}
      </Accordion>
    </div>
  )
}

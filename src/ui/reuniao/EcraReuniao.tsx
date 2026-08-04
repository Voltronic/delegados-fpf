import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { definirEstadoCondicao, definirNomesCondicao } from '@/adapters/storage/condicoesJogo'
import { definirValorCampo } from '@/adapters/storage/valoresCampos'
import { avaliarCondicao } from '@/domain/condicaoJogo'
import { condicoesReferenciadas, resolverSlides } from '@/domain/resolucaoGuiao'
import type { EstadoCondicaoJogo } from '@/domain/jogo'
import { encontrarCampoPorId } from '@/domain/guiao'
import type { Slide } from '@/domain/guiao'
import { nomesCapturados, valorComEstado } from '@/domain/campo'
import { ListaDeValores } from '@/ui/comum/InputValorCampo'
import { CampoComNome } from '@/ui/comum/CampoComNome'
import { ModoApresentacao } from './ModoApresentacao'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { Play } from 'lucide-react'

interface EcraReuniaoProps {
  jogoId: string
}

/** Tema do primeiro slide de todos os guiões — só destaque visual (fundo ligeiramente diferente). */
const TEMA_DADOS_JOGO = 'Dados do jogo'

const ROTULOS_ESTADO: { valor: EstadoCondicaoJogo; etiqueta: string }[] = [
  { valor: 'sim', etiqueta: 'Sim' },
  { valor: 'nao', etiqueta: 'Não' },
  { valor: 'indeterminado', etiqueta: 'Por confirmar' },
]

function posicaoIncerta(slide: Slide, condicoesJogo: Parameters<typeof avaliarCondicao>[1]): boolean {
  if (slide.ordemAlternativa) return avaliarCondicao(slide.ordemAlternativa.condicao, condicoesJogo) === 'indeterminado'
  if (slide.condicao) return avaliarCondicao(slide.condicao, condicoesJogo) === 'indeterminado'
  return false
}

export function EcraReuniao({ jogoId }: EcraReuniaoProps) {
  const [aApresentar, setAApresentar] = useState(false)
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const condicoesJogo = useLiveQuery(() => db.condicoesJogo.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const valoresCampos = useLiveQuery(() => db.valoresCampos.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const bibliotecaCondicoes = useLiveQuery(() => db.condicoes.toArray())
  const bibliotecaCampos = useLiveQuery(() => db.campos.toArray())
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())

  if (!jogo || !condicoesJogo || !valoresCampos || !bibliotecaCampos) return null

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas?.find((e) => e.id === equipaId)
    const clube = equipa && clubes?.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  const guiao = jogo.guiaoCongelado
  const idsReferenciados = condicoesReferenciadas(guiao).filter((id) => {
    const condicao = bibliotecaCondicoes?.find((c) => c.id === id)
    return !condicao?.campoOrigem || condicao.mostrarNaReuniao
  })
  const resolvidos = resolverSlides(guiao, condicoesJogo, bibliotecaCampos)

  function estadoDe(condicaoId: string, equipa?: 'visitada' | 'visitante'): EstadoCondicaoJogo {
    return condicoesJogo?.find((c) => c.condicaoId === condicaoId && c.equipa === equipa)?.estado ?? 'indeterminado'
  }

  /**
   * Responder a partir do card "Condições desta reunião" tem de espelhar no campo de origem
   * (quando `mostrarNaReuniao`) — sem isto, os dois controlos ficam dessincronizados: a condição
   * muda (reordena slides, revela campos condicionais) mas o próprio campo continua por
   * responder, pedindo a mesma resposta outra vez lá dentro do slide.
   */
  function definirCondicao(condicaoId: string, novoEstado: EstadoCondicaoJogo, equipa?: 'visitada' | 'visitante') {
    definirEstadoCondicao(jogoId, condicaoId, novoEstado, equipa)
    if (novoEstado === 'indeterminado') return
    const condicao = bibliotecaCondicoes?.find((c) => c.id === condicaoId)
    const campo = condicao?.campoOrigem ? bibliotecaCampos?.find((c) => c.id === condicao.campoOrigem) : undefined
    if (!campo) return
    const valorAtual = valoresCampos?.find((v) => v.campoId === campo.id && v.equipa === equipa)
    definirValorCampo(jogoId, campo.id, valorComEstado(campo, valorAtual?.valor, novoEstado), equipa, valorAtual?.nome)
  }

  function nomesDe(condicaoId: string): string[] {
    return condicoesJogo?.find((c) => c.condicaoId === condicaoId)?.nomes ?? []
  }

  function textoPessoa(slide: Slide): string {
    const pessoa = slide.pessoa!
    const campoOrigem = pessoa.campoOrigem && encontrarCampoPorId(guiao, pessoa.campoOrigem, bibliotecaCampos!)
    const nomes = campoOrigem ? nomesCapturados(campoOrigem, valoresCampos!) : []
    if (nomes.length > 0) {
      return nomes
        .map((n) => (n.equipa ? `${nomeEquipa(n.equipa === 'visitada' ? jogo!.equipaVisitadaId : jogo!.equipaVisitanteId)}: ${n.nome}` : n.nome))
        .join(' · ')
    }
    return `${pessoa.etiqueta}${pessoa.multiplo ? ' (várias pessoas)' : ''}${pessoa.obrigatorio ? ' · obrigatório' : ''}`
  }

  return (
    <div className="flex flex-col gap-4 pb-20">
      {aApresentar && (
        <ModoApresentacao
          jogoId={jogoId}
          guiao={guiao}
          resolvidos={resolvidos}
          bibliotecaCampos={bibliotecaCampos}
          nomeEquipaVisitada={nomeEquipa(jogo.equipaVisitadaId)}
          nomeEquipaVisitante={nomeEquipa(jogo.equipaVisitanteId)}
          onFechar={() => setAApresentar(false)}
        />
      )}

      <Button
        size="lg"
        className="shadow-elevation-3 fixed right-6 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] h-14 gap-2 rounded-full pr-6 pl-5 text-base"
        onClick={() => setAApresentar(true)}
      >
        <Play className="size-5" />
        Apresentar
      </Button>

      {idsReferenciados.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Condições desta reunião</CardTitle>
            <CardDescription>Mudar aqui atualiza logo a ordem e as perguntas dos slides abaixo.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {idsReferenciados.map((id) => {
              const condicao = bibliotecaCondicoes?.find((c) => c.id === id)
              const nome = condicao?.nome ?? id
              const estado = estadoDe(id)
              return (
                <div key={id} className="flex flex-col gap-2">
                  {condicao?.ambito === 'por-equipa' ? (
                    <div className="flex flex-col gap-2">
                      <span className="text-sm">{nome}</span>
                      {(['visitada', 'visitante'] as const).map((equipa) => (
                        <div key={equipa} className="flex flex-col gap-1">
                          <span className="text-muted-foreground text-xs">
                            {nomeEquipa(equipa === 'visitada' ? jogo.equipaVisitadaId : jogo.equipaVisitanteId)}
                          </span>
                          <div className="flex gap-1">
                            {ROTULOS_ESTADO.map((r) => (
                              <Button
                                key={r.valor}
                                type="button"
                                size="sm"
                                variant={estadoDe(id, equipa) === r.valor ? 'default' : 'outline'}
                                onClick={() => definirCondicao(id, r.valor, equipa)}
                              >
                                {r.etiqueta}
                              </Button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <span className="text-sm">{nome}</span>
                      <div className="flex gap-1">
                        {ROTULOS_ESTADO.map((r) => (
                          <Button
                            key={r.valor}
                            type="button"
                            size="sm"
                            variant={estado === r.valor ? 'default' : 'outline'}
                            onClick={() => definirCondicao(id, r.valor)}
                          >
                            {r.etiqueta}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                  {condicao?.capturaNomes && estado === 'sim' && (
                    <div className="flex flex-col gap-1">
                      <span className="text-muted-foreground text-xs">Nome(s)</span>
                      <ListaDeValores
                        valores={nomesDe(id)}
                        tipo="texto"
                        onAlterar={(nomes) => definirNomesCondicao(jogoId, id, nomes)}
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3">
        {resolvidos.map(({ slide, bullets, campos }) => (
          <Card key={slide.id ?? slide.tema} className={cn(slide.tema === TEMA_DADOS_JOGO && 'bg-muted/40')}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">{slide.tema || 'Slide sem tema'}</CardTitle>
                {posicaoIncerta(slide, condicoesJogo) && <Badge variant="secondary">Posição pode mudar</Badge>}
              </div>
              {slide.pessoa && <CardDescription>{textoPessoa(slide)}</CardDescription>}
            </CardHeader>
            <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                {slide.avisoDestacado && (
                  <p className="rounded-md bg-amber-500/15 p-2 text-sm font-medium text-amber-700 dark:text-amber-400">
                    {slide.avisoDestacado}
                  </p>
                )}
                {bullets.length > 0 && (
                  <ul className="flex flex-col gap-1.5 text-sm">
                    {bullets.map((bullet, index) => {
                      const nomes = bullet.condicao ? nomesDe(bullet.condicao.id) : []
                      return (
                        <li key={index}>
                          {bullet.texto}
                          {bullet.descricao && <span className="text-muted-foreground"> — {bullet.descricao}</span>}
                          {nomes.length > 0 && <span className="text-muted-foreground block text-xs">Nomes: {nomes.join(', ')}</span>}
                        </li>
                      )
                    })}
                  </ul>
                )}
                {bullets.length === 0 && campos.length === 0 && (
                  <p className="text-muted-foreground text-sm">Sem perguntas nem campos.</p>
                )}
              </div>
              {campos.length > 0 && (
                <div className="flex flex-col gap-3 sm:w-72 sm:shrink-0">
                  {campos.map((campo) => (
                    <CampoComNome
                      key={campo.id}
                      campo={campo}
                      jogoId={jogoId}
                      valoresCampos={valoresCampos}
                      nomeEquipaVisitada={nomeEquipa(jogo.equipaVisitadaId)}
                      nomeEquipaVisitante={nomeEquipa(jogo.equipaVisitanteId)}
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

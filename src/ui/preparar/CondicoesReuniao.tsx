import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { definirEstadoCondicao, definirNomesCondicao } from '@/adapters/storage/condicoesJogo'
import { definirValorCampo } from '@/adapters/storage/valoresCampos'
import { condicoesReferenciadas } from '@/domain/resolucaoGuiao'
import type { EstadoCondicaoJogo } from '@/domain/jogo'
import { valorComEstado } from '@/domain/campo'
import { ListaDeValores } from '@/ui/comum/InputValorCampo'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface CondicoesReuniaoProps {
  jogoId: string
}

const ROTULOS_ESTADO: { valor: EstadoCondicaoJogo; etiqueta: string }[] = [
  { valor: 'sim', etiqueta: 'Sim' },
  { valor: 'nao', etiqueta: 'Não' },
  { valor: 'indeterminado', etiqueta: 'Por confirmar' },
]

/** Nunca aparece antes de haver alguma condição referenciada pelo guião congelado deste jogo. */
export function CondicoesReuniao({ jogoId }: CondicoesReuniaoProps) {
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const condicoesJogo = useLiveQuery(() => db.condicoesJogo.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const valoresCampos = useLiveQuery(() => db.valoresCampos.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const bibliotecaCondicoes = useLiveQuery(() => db.condicoes.toArray())
  const bibliotecaCampos = useLiveQuery(() => db.campos.toArray())
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())

  if (!jogo || !condicoesJogo || !valoresCampos) return null

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas?.find((e) => e.id === equipaId)
    const clube = equipa && clubes?.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  const idsReferenciados = condicoesReferenciadas(jogo.guiaoCongelado).filter((id) => {
    const condicao = bibliotecaCondicoes?.find((c) => c.id === id)
    return !condicao?.campoOrigem || condicao.mostrarNaReuniao
  })

  if (idsReferenciados.length === 0) return null

  function estadoDe(condicaoId: string, equipa?: 'visitada' | 'visitante'): EstadoCondicaoJogo {
    return condicoesJogo?.find((c) => c.condicaoId === condicaoId && c.equipa === equipa)?.estado ?? 'indeterminado'
  }

  /**
   * Responder a partir daqui tem de espelhar no campo de origem (quando `mostrarNaReuniao`) —
   * sem isto, os dois controlos ficam dessincronizados: a condição muda (reordena slides da
   * Reunião, revela campos condicionais) mas o próprio campo continua por responder, pedindo a
   * mesma resposta outra vez lá dentro do slide.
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Condições da Reunião</CardTitle>
        <CardDescription>Mudar aqui atualiza logo a ordem e as perguntas dos slides da Reunião.</CardDescription>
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
  )
}

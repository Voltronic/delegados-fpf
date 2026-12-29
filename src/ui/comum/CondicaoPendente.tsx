import { useEffect, useState } from 'react'
import { definirEstadoCondicao, definirNomesCondicao, definirTextoCondicao } from '@/adapters/storage/condicoesJogo'
import { definirValorCampo } from '@/adapters/storage/valoresCampos'
import { valorComEstado } from '@/domain/campo'
import type { Campo, ValorCampo } from '@/domain/campo'
import type { Condicao } from '@/domain/condicao'
import type { CondicaoJogo, EstadoCondicaoJogo } from '@/domain/jogo'
import { ListaDeValores } from './InputValorCampo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

interface CondicaoPendenteProps {
  jogoId: string
  condicao: Condicao
  condicoesJogo: CondicaoJogo[]
  valoresCampos: ValorCampo[]
  bibliotecaCampos: Campo[]
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
}

const ROTULOS_ESTADO: { valor: EstadoCondicaoJogo; etiqueta: string }[] = [
  { valor: 'sim', etiqueta: 'Sim' },
  { valor: 'nao', etiqueta: 'Não' },
  { valor: 'indeterminado', etiqueta: 'Por confirmar' },
]

/** Uma condição, com os controlos para a responder — usado tanto em "Condições da Reunião" (Contexto) como no painel de Pendentes. */
export function CondicaoPendente({
  jogoId,
  condicao,
  condicoesJogo,
  valoresCampos,
  bibliotecaCampos,
  nomeEquipaVisitada,
  nomeEquipaVisitante,
}: CondicaoPendenteProps) {
  function estadoDe(equipa?: 'visitada' | 'visitante'): EstadoCondicaoJogo {
    return condicoesJogo.find((c) => c.condicaoId === condicao.id && c.equipa === equipa)?.estado ?? 'indeterminado'
  }

  /** `false` só numa sugestão por competição (`Competicao.mvpPadrao`) ainda por confirmar — ver `avaliarCondicao`. */
  function confirmadoDe(equipa?: 'visitada' | 'visitante'): boolean {
    return condicoesJogo.find((c) => c.condicaoId === condicao.id && c.equipa === equipa)?.confirmado ?? true
  }

  /**
   * Responder a partir daqui tem de espelhar no campo de origem (quando `mostrarNaReuniao`) —
   * sem isto, os dois controlos ficam dessincronizados: a condição muda (reordena slides da
   * Reunião, revela campos condicionais) mas o próprio campo continua por responder, pedindo a
   * mesma resposta outra vez lá dentro do slide.
   */
  function definirCondicao(novoEstado: EstadoCondicaoJogo, equipa?: 'visitada' | 'visitante') {
    definirEstadoCondicao(jogoId, condicao.id, novoEstado, equipa)
    if (novoEstado === 'indeterminado') return
    const campo = condicao.campoOrigem ? bibliotecaCampos.find((c) => c.id === condicao.campoOrigem) : undefined
    if (!campo) return
    const valorAtual = valoresCampos.find((v) => v.campoId === campo.id && v.equipa === equipa)
    definirValorCampo(jogoId, campo.id, valorComEstado(campo, valorAtual?.valor, novoEstado), equipa, valorAtual?.nome)
  }

  function nomesDe(): string[] {
    return condicoesJogo.find((c) => c.condicaoId === condicao.id)?.nomes ?? []
  }

  function textoDe(): string {
    return condicoesJogo.find((c) => c.condicaoId === condicao.id)?.texto ?? ''
  }

  const estado = estadoDe()
  const confirmada = confirmadoDe()

  return (
    <div className="flex flex-col gap-2">
      {condicao.ambito === 'por-equipa' ? (
        <div className="flex flex-col gap-2">
          <span className="text-sm">{condicao.nome}</span>
          {(['visitada', 'visitante'] as const).map((equipa) => (
            <div key={equipa} className="flex flex-col gap-1">
              <span className="text-muted-foreground text-xs">{equipa === 'visitada' ? nomeEquipaVisitada : nomeEquipaVisitante}</span>
              <div className="flex flex-wrap items-center gap-1">
                {ROTULOS_ESTADO.map((r) => (
                  <Button
                    key={r.valor}
                    type="button"
                    size="sm"
                    variant={estadoDe(equipa) === r.valor ? (confirmadoDe(equipa) ? 'default' : 'secondary') : 'outline'}
                    onClick={() => definirCondicao(r.valor, equipa)}
                  >
                    {r.etiqueta}
                  </Button>
                ))}
                {!confirmadoDe(equipa) && (
                  <Badge variant="outline" className="border-amber-500/50 text-amber-700 dark:text-amber-400">
                    Sugestão — por confirmar
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={cn('flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between', !confirmada && 'rounded-lg border border-amber-500/40 bg-amber-500/10 p-2')}>
          <span className="flex flex-wrap items-center gap-1.5 text-sm">
            {condicao.nome}
            {!confirmada && (
              <Badge variant="outline" className="border-amber-500/50 text-amber-700 dark:text-amber-400">
                Sugestão — por confirmar
              </Badge>
            )}
          </span>
          <div className="flex gap-1">
            {ROTULOS_ESTADO.map((r) => (
              <Button
                key={r.valor}
                type="button"
                size="sm"
                variant={estado === r.valor ? (confirmada ? 'default' : 'secondary') : 'outline'}
                onClick={() => definirCondicao(r.valor)}
              >
                {r.etiqueta}
              </Button>
            ))}
          </div>
        </div>
      )}
      {condicao.capturaNomes && estado === 'sim' && (
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground text-xs">Nome(s)</span>
          <ListaDeValores valores={nomesDe()} tipo="texto" onAlterar={(nomes) => definirNomesCondicao(jogoId, condicao.id, nomes)} />
        </div>
      )}
      {condicao.capturaTexto && estado === 'sim' && (
        <CaixaTextoCondicao valor={textoDe()} onCommitar={(texto) => definirTextoCondicao(jogoId, condicao.id, texto)} />
      )}
    </div>
  )
}

/** Só grava `onBlur` — mesmo princípio de `CaixaTextoApresentacao`/`LinhaPendente`, rascunho local entretanto. */
function CaixaTextoCondicao({ valor, onCommitar }: { valor: string; onCommitar: (texto: string) => void }) {
  const [local, setLocal] = useState(valor)
  useEffect(() => setLocal(valor), [valor])

  function aoPerderFoco() {
    if (local !== valor) onCommitar(local)
  }

  return <Textarea value={local} onChange={(e) => setLocal(e.target.value)} onBlur={aoPerderFoco} placeholder="Escrever…" />
}

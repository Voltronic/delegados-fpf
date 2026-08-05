import { definirEstadoCondicao, definirNomesCondicao } from '@/adapters/storage/condicoesJogo'
import { definirValorCampo } from '@/adapters/storage/valoresCampos'
import { valorComEstado } from '@/domain/campo'
import type { Campo, ValorCampo } from '@/domain/campo'
import type { Condicao } from '@/domain/condicao'
import type { CondicaoJogo, EstadoCondicaoJogo } from '@/domain/jogo'
import { ListaDeValores } from './InputValorCampo'
import { Button } from '@/components/ui/button'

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

/** Uma condição, com os controlos para a responder — usado tanto em "Condições da Reunião" (Preparar) como no painel de Pendentes. */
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

  const estado = estadoDe()

  return (
    <div className="flex flex-col gap-2">
      {condicao.ambito === 'por-equipa' ? (
        <div className="flex flex-col gap-2">
          <span className="text-sm">{condicao.nome}</span>
          {(['visitada', 'visitante'] as const).map((equipa) => (
            <div key={equipa} className="flex flex-col gap-1">
              <span className="text-muted-foreground text-xs">{equipa === 'visitada' ? nomeEquipaVisitada : nomeEquipaVisitante}</span>
              <div className="flex gap-1">
                {ROTULOS_ESTADO.map((r) => (
                  <Button
                    key={r.valor}
                    type="button"
                    size="sm"
                    variant={estadoDe(equipa) === r.valor ? 'default' : 'outline'}
                    onClick={() => definirCondicao(r.valor, equipa)}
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
          <span className="text-sm">{condicao.nome}</span>
          <div className="flex gap-1">
            {ROTULOS_ESTADO.map((r) => (
              <Button
                key={r.valor}
                type="button"
                size="sm"
                variant={estado === r.valor ? 'default' : 'outline'}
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
    </div>
  )
}

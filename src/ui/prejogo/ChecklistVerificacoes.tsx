import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { definirEstadoVerificacao, definirNotaVerificacao, definirFotosVerificacao } from '@/adapters/storage/verificacoes'
import { avaliarCondicao } from '@/domain/condicaoJogo'
import { aplicavelACompeticao, etiquetaResolvidaVerificacao } from '@/domain/desporto'
import type { EstadoVerificacao } from '@/domain/jogo'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { GaleriaFotos } from '@/ui/comum/GaleriaFotos'
import { cn } from '@/lib/utils'

interface ChecklistVerificacoesProps {
  jogoId: string
  desportoId: string
  competicaoId: string
}

const ESTADOS: { valor: EstadoVerificacao; etiqueta: string }[] = [
  { valor: 'ok', etiqueta: 'OK' },
  { valor: 'anomalia', etiqueta: 'Anomalia' },
  { valor: 'na', etiqueta: 'N/A' },
]

export function ChecklistVerificacoes({ jogoId, desportoId, competicaoId }: ChecklistVerificacoesProps) {
  const desporto = useLiveQuery(() => db.desportos.get(desportoId), [desportoId])
  const verificacoes = useLiveQuery(() => db.verificacoes.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const condicoesJogo = useLiveQuery(() => db.condicoesJogo.where('jogoId').equals(jogoId).toArray(), [jogoId])

  if (!desporto || !condicoesJogo) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Verificações</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {desporto.catalogoVerificacoes
          .filter((item) => aplicavelACompeticao(item, competicaoId) && avaliarCondicao(item.condicao, condicoesJogo) !== 'nao')
          .map((item) => {
            const registo = verificacoes?.find((v) => v.item === item.id)
            return (
              <LinhaVerificacao
                key={item.id}
                jogoId={jogoId}
                itemId={item.id}
                etiqueta={etiquetaResolvidaVerificacao(item, condicoesJogo)}
                estado={registo?.estado}
                nota={registo?.nota}
                fotos={registo?.fotos ?? []}
                verificacaoId={registo?.id}
              />
            )
          })}
      </CardContent>
    </Card>
  )
}

interface LinhaVerificacaoProps {
  jogoId: string
  itemId: string
  etiqueta: string
  estado: EstadoVerificacao | undefined
  nota: string | undefined
  fotos: string[]
  verificacaoId: string | undefined
}

function LinhaVerificacao({ jogoId, itemId, etiqueta, estado, nota, fotos, verificacaoId }: LinhaVerificacaoProps) {
  return (
    <div className="flex flex-col gap-2 border-b pb-3 last:border-b-0 last:pb-0">
      <span className="text-sm font-medium">{etiqueta}</span>
      <div className="flex flex-wrap gap-1">
        {ESTADOS.map((e) => (
          <Button
            key={e.valor}
            type="button"
            size="sm"
            variant={estado === e.valor ? 'default' : 'outline'}
            className={cn(estado === e.valor && e.valor === 'anomalia' && 'bg-destructive text-destructive-foreground')}
            onClick={() => definirEstadoVerificacao(jogoId, itemId, e.valor)}
          >
            {e.etiqueta}
          </Button>
        ))}
      </div>

      {estado === 'anomalia' && (
        <div className="flex flex-col gap-2 pl-1">
          <Textarea
            placeholder="Descreve a anomalia…"
            defaultValue={nota ?? ''}
            onBlur={(e) => definirNotaVerificacao(jogoId, itemId, e.target.value)}
            className="text-sm"
          />
          {!nota?.trim() && <p className="text-destructive text-sm">Falta descrever a anomalia — a verificação não fica completa sem isto.</p>}
          {verificacaoId && (
            <GaleriaFotos
              jogoId={jogoId}
              fotoIds={fotos}
              onAlterar={(novasFotos) => definirFotosVerificacao(verificacaoId, novasFotos)}
            />
          )}
        </div>
      )}
    </div>
  )
}

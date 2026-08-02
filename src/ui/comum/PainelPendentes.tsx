import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { agruparCamposPorMomento, agruparPendentesPorCategoria, calcularPendentes, type ItemPendente } from '@/domain/pendentes'
import type { MomentoCampo } from '@/domain/campo'
import { CampoPendente } from './CampoPendente'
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

export function PainelPendentes({ jogoId }: PainelPendentesProps) {
  const dados = useLiveQuery(async () => {
    const jogo = await db.jogos.get(jogoId)
    if (!jogo) return null
    const competicao = await db.competicoes.get(jogo.competicaoId)
    if (!competicao) return null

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
  const { 'pontos-validar': pontosValidar, 'dependentes-confirmacao': dependentes } = agruparPendentesPorCategoria(pendentes)
  const totalBloqueante = pendentes.filter((p) => p.bloqueiaFecho).length

  const secoes: { chave: string; rotulo: string; itens: ItemPendente[]; editavel: boolean }[] = [
    ...(['pre', 'jogo', 'pos'] as const).map((momento) => ({
      chave: momento,
      rotulo: ROTULOS_MOMENTO[momento],
      itens: porMomento[momento],
      editavel: true,
    })),
    { chave: 'pontos-validar', rotulo: 'Pontos a validar', itens: pontosValidar, editavel: false },
    { chave: 'dependentes-confirmacao', rotulo: 'Dependentes de confirmação', itens: dependentes, editavel: false },
  ]

  return (
    <div className="bg-muted/50 rounded-lg border p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm font-medium">Pendentes</span>
        <Badge variant={totalBloqueante > 0 ? 'destructive' : 'secondary'}>{totalBloqueante} por obter</Badge>
      </div>
      <Accordion type="single" collapsible>
        {secoes.map(({ chave, rotulo, itens, editavel }) => {
          if (itens.length === 0) return null
          return (
            <AccordionItem key={chave} value={chave}>
              <AccordionTrigger className="text-sm">
                {rotulo} ({itens.length})
              </AccordionTrigger>
              <AccordionContent>
                <ul className="flex flex-col gap-3 text-sm">
                  {itens.map((item) =>
                    editavel && item.campo ? (
                      <li key={item.id}>
                        <CampoPendente
                          campo={item.campo}
                          jogoId={jogoId}
                          valoresCampos={valoresCampos}
                          nomeEquipaVisitada={nomeEquipaVisitada}
                          nomeEquipaVisitante={nomeEquipaVisitante}
                        />
                      </li>
                    ) : (
                      <li key={item.id} className="text-muted-foreground">
                        {item.descricao}
                      </li>
                    ),
                  )}
                </ul>
              </AccordionContent>
            </AccordionItem>
          )
        })}
      </Accordion>
    </div>
  )
}

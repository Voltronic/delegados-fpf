import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { condicoesReferenciadas } from '@/domain/resolucaoGuiao'
import { CondicaoPendente } from '@/ui/comum/CondicaoPendente'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface CondicoesReuniaoProps {
  jogoId: string
}

/** Nunca aparece antes de haver alguma condição referenciada pelo guião congelado deste jogo. */
export function CondicoesReuniao({ jogoId }: CondicoesReuniaoProps) {
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const condicoesJogo = useLiveQuery(() => db.condicoesJogo.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const valoresCampos = useLiveQuery(() => db.valoresCampos.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const bibliotecaCondicoes = useLiveQuery(() => db.condicoes.toArray())
  const bibliotecaCampos = useLiveQuery(() => db.campos.toArray())
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())
  const competicao = useLiveQuery(() => (jogo ? db.competicoes.get(jogo.competicaoId) : undefined), [jogo?.competicaoId])
  const desporto = useLiveQuery(() => (competicao ? db.desportos.get(competicao.desportoId) : undefined), [competicao?.desportoId])

  if (!jogo || !condicoesJogo || !valoresCampos) return null

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas?.find((e) => e.id === equipaId)
    const clube = equipa && clubes?.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  const idsReferenciados = condicoesReferenciadas(jogo.guiaoCongelado, desporto?.catalogoVerificacoes ?? []).filter((id) => {
    const condicao = bibliotecaCondicoes?.find((c) => c.id === id)
    return !condicao?.campoOrigem || condicao.mostrarNaReuniao
  })

  if (idsReferenciados.length === 0) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>Condições do Jogo</CardTitle>
        <CardDescription>Mudar aqui atualiza logo a ordem e as perguntas dos slides da Reunião.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {idsReferenciados.map((id) => {
          const condicao = bibliotecaCondicoes?.find((c) => c.id === id)
          if (!condicao) return null
          return (
            <CondicaoPendente
              key={id}
              jogoId={jogoId}
              condicao={condicao}
              condicoesJogo={condicoesJogo}
              valoresCampos={valoresCampos}
              bibliotecaCampos={bibliotecaCampos ?? []}
              nomeEquipaVisitada={nomeEquipa(jogo.equipaVisitadaId)}
              nomeEquipaVisitante={nomeEquipa(jogo.equipaVisitanteId)}
            />
          )
        })}
      </CardContent>
    </Card>
  )
}

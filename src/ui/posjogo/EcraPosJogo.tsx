import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { fecharJogo, reabrirPosJogo } from '@/adapters/storage/jogos'
import { avaliarCondicao } from '@/domain/condicaoJogo'
import { formatarDataHora } from '@/domain/formatacao'
import { segmentosJogo } from '@/domain/jogo'
import { resolverCampo } from '@/domain/campo'
import type { Campo } from '@/domain/campo'
import { ControloDisciplina } from './ControloDisciplina'
import { CampoPosJogo } from './CampoPosJogo'
import { EcraGeracaoBoj } from './boj/EcraGeracaoBoj'
import { EcraGeracaoRo } from './ro/EcraGeracaoRo'
import { EcraDebriefing } from './debriefing/EcraDebriefing'
import { DicaEcra } from '@/ui/comum/DicaEcra'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FileText, ListChecks, Lock, MessagesSquare, Play, ShieldCheck, Square } from 'lucide-react'

interface EcraPosJogoProps {
  jogoId: string
}

export function EcraPosJogo({ jogoId }: EcraPosJogoProps) {
  const [bojAberto, setBojAberto] = useState(false)
  const [roAberto, setRoAberto] = useState(false)
  const [debriefingAberto, setDebriefingAberto] = useState(false)
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const competicao = useLiveQuery(() => (jogo ? db.competicoes.get(jogo.competicaoId) : undefined), [jogo])
  const desporto = useLiveQuery(() => (competicao ? db.desportos.get(competicao.desportoId) : undefined), [competicao])
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())
  const bibliotecaCampos = useLiveQuery(() => db.campos.toArray())
  const valoresCampos = useLiveQuery(() => db.valoresCampos.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const condicoesJogo = useLiveQuery(() => db.condicoesJogo.where('jogoId').equals(jogoId).toArray(), [jogoId])

  if (!jogo) return null

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas?.find((e) => e.id === equipaId)
    const clube = equipa && clubes?.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  const fechado = !!jogo.fechadoEm
  const nomeEquipaVisitada = nomeEquipa(jogo.equipaVisitadaId)
  const nomeEquipaVisitante = nomeEquipa(jogo.equipaVisitanteId)

  function campoDaBiblioteca(id: string): Campo | undefined {
    return bibliotecaCampos?.find((c) => c.id === id)
  }

  const condicaoMvpSim = !!condicoesJogo && avaliarCondicao({ id: 'mvp', quando: 'sim' }, condicoesJogo) === 'sim'
  const condicaoAntidopagemSim =
    !!condicoesJogo && avaliarCondicao({ id: 'controlo-antidopagem', quando: 'sim' }, condicoesJogo) === 'sim'
  const condicaoMediaSim = !!condicoesJogo && avaliarCondicao({ id: 'flash', quando: 'sim' }, condicoesJogo) === 'sim'

  const campoMvp = campoDaBiblioteca('mvp')
  const campoAntidopagem = campoDaBiblioteca('controlo-antidopagem')
  const campoComoCorreuAntidopagem = campoDaBiblioteca('como-correu-controlo-antidopagem')
  const campoComoCorreuMedia = campoDaBiblioteca('como-correu-media')
  const campoApanhaBolas = campoDaBiblioteca('comportamento-apanha-bolas')

  // "Ranking Puro Futebol" só existe nas competições que o referenciarem em `camposObrigatorios`
  // (hoje só a Liga 3 Placard, mas nunca fixado por id — a própria referência é que decide,
  // igual ao que já determina se aparece como Pendente); `resolverCampo` traz os overrides dessa
  // referência (ex.: `ambito: 'por-equipa'`), nunca só o campo base da biblioteca.
  const refRanking = competicao?.camposObrigatorios.find((c) => c.campoRef === 'ranking-puro-futebol')
  const campoRanking = refRanking && bibliotecaCampos ? resolverCampo(refRanking, bibliotecaCampos) : null

  return (
    <div className="flex flex-col gap-3">
      <DicaEcra
        ecraId="pos-jogo"
        titulo="Pós-jogo"
        itens={[
          { Icone: ShieldCheck, titulo: 'Controlo de Disciplina', descricao: 'Revê e corrige os eventos disciplinares registados durante o jogo, por equipa.' },
          { Icone: ListChecks, titulo: 'Campos finais', descricao: 'MVP, antidopagem, flash/media e outros — só aparecem quando a condição do jogo se aplica.' },
          { Icone: FileText, titulo: 'BOJ e RO', descricao: 'Rascunhos gerados automaticamente a partir do que já registaste — revê, ajusta e envia.' },
          {
            Icone: MessagesSquare,
            titulo: 'Debriefing final',
            descricao: 'Ocorrências a reportar e problemas a mencionar na reunião com forças de segurança e clubes.',
          },
          { Icone: Lock, titulo: 'Fechar jogo', descricao: 'Encerra o processo; confirma o BOJ e o RO antes de fechares.' },
        ]}
      />
      {desporto?.registaEventos && competicao && (
        <ControloDisciplina
          jogoId={jogoId}
          tiposEvento={desporto.tiposEvento}
          segmentos={segmentosJogo(desporto, competicao)}
          nomeEquipaVisitada={nomeEquipaVisitada}
          nomeEquipaVisitante={nomeEquipaVisitante}
        />
      )}

      {condicaoMvpSim && campoMvp && valoresCampos && (
        <CampoPosJogo
          // Forçado a `momento: 'pos'` — o campo base é `momento: 'jogo'` (a aparição como
          // Procedimento "Receber SMS do MVP"), mas aqui queremos sempre a vista completa de
          // pós-jogo (inclui "cerimónia decorreu conforme o estabelecido"), o mesmo `campoId`
          // partilhado entre as duas aparições.
          campo={{ ...campoMvp, momento: 'pos' }}
          jogoId={jogoId}
          valoresCampos={valoresCampos}
          nomeEquipaVisitada={nomeEquipaVisitada}
          nomeEquipaVisitante={nomeEquipaVisitante}
        />
      )}

      {campoRanking && valoresCampos && (
        <CampoPosJogo
          campo={campoRanking}
          jogoId={jogoId}
          valoresCampos={valoresCampos}
          nomeEquipaVisitada={nomeEquipaVisitada}
          nomeEquipaVisitante={nomeEquipaVisitante}
        />
      )}

      {condicaoAntidopagemSim && campoAntidopagem && valoresCampos && (
        <CampoPosJogo
          campo={campoAntidopagem}
          jogoId={jogoId}
          valoresCampos={valoresCampos}
          nomeEquipaVisitada={nomeEquipaVisitada}
          nomeEquipaVisitante={nomeEquipaVisitante}
        />
      )}

      {condicaoAntidopagemSim && campoComoCorreuAntidopagem && valoresCampos && (
        <CampoPosJogo
          campo={campoComoCorreuAntidopagem}
          jogoId={jogoId}
          valoresCampos={valoresCampos}
          nomeEquipaVisitada={nomeEquipaVisitada}
          nomeEquipaVisitante={nomeEquipaVisitante}
        />
      )}

      {condicaoMediaSim && campoComoCorreuMedia && valoresCampos && (
        <CampoPosJogo
          campo={campoComoCorreuMedia}
          jogoId={jogoId}
          valoresCampos={valoresCampos}
          nomeEquipaVisitada={nomeEquipaVisitada}
          nomeEquipaVisitante={nomeEquipaVisitante}
        />
      )}

      {campoApanhaBolas && valoresCampos && (
        <CampoPosJogo
          campo={campoApanhaBolas}
          jogoId={jogoId}
          valoresCampos={valoresCampos}
          nomeEquipaVisitada={nomeEquipaVisitada}
          nomeEquipaVisitante={nomeEquipaVisitante}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle>Boletim de Organização de Jogo</CardTitle>
          <CardDescription>Rascunho gerado a partir do que já foi recolhido neste jogo — depois é só ajustar.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" variant="outline" className="gap-1" onClick={() => setBojAberto(true)}>
            <FileText className="size-4" />
            Abrir BOJ
          </Button>
        </CardContent>
      </Card>
      {bojAberto && <EcraGeracaoBoj jogoId={jogoId} onFechar={() => setBojAberto(false)} />}

      <Card>
        <CardHeader>
          <CardTitle>Relatório de Ocorrências</CardTitle>
          <CardDescription>Rascunho gerado a partir do que já está registado neste jogo — depois é só ajustar.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" variant="outline" className="gap-1" onClick={() => setRoAberto(true)}>
            <FileText className="size-4" />
            Abrir RO
          </Button>
        </CardContent>
      </Card>
      {roAberto && <EcraGeracaoRo jogoId={jogoId} onFechar={() => setRoAberto(false)} />}

      <Card>
        <CardHeader>
          <CardTitle>Debriefing final</CardTitle>
          <CardDescription>
            Reunião com as forças de segurança, gestor de segurança e delegados dos clubes — ocorrências a reportar e sugestões de melhoria.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" variant="outline" className="gap-1" onClick={() => setDebriefingAberto(true)}>
            <MessagesSquare className="size-4" />
            Abrir debriefing
          </Button>
        </CardContent>
      </Card>
      {debriefingAberto && (
        <EcraDebriefing
          jogoId={jogoId}
          nomeEquipaVisitada={nomeEquipaVisitada}
          nomeEquipaVisitante={nomeEquipaVisitante}
          onFechar={() => setDebriefingAberto(false)}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle>{fechado ? 'Terminado' : 'Pós-jogo'}</CardTitle>
          <CardDescription>
            {fechado && jogo.fechadoEm
              ? `Fechado às ${formatarDataHora(jogo.fechadoEm)}.`
              : 'Confirma o BOJ e o RO acima antes de fechar o jogo.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {fechado ? (
            <Button type="button" variant="outline" className="gap-1" onClick={() => reabrirPosJogo(jogoId)}>
              <Play className="size-4" />
              Voltar a Pós-jogo
            </Button>
          ) : (
            <Button type="button" variant="destructive" className="gap-1" onClick={() => fecharJogo(jogoId)}>
              <Square className="size-4" />
              Fechar jogo
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { definirFaseAoAbrir, eliminarJogo } from '@/adapters/storage/jogos'
import { exportarJogo } from '@/adapters/ficheiros/dfpf'
import logoFpf from '@/assets/fpf-logo.png'
import { correspondePesquisa, formatarDataHora } from '@/domain/formatacao'
import { calcularEstadoJogo, formatarEstadoJogo } from '@/domain/contagem'
import type { Jogo } from '@/domain/jogo'
import { NovoJogoDialog } from './NovoJogoDialog'
import { BadgeAvisoReuniao } from './BadgeAvisoReuniao'
import { BadgeEstadoJogo } from './BadgeEstadoJogo'
import { RegulamentoOverlay } from '@/ui/regulamentos/RegulamentoOverlay'
import { EcraImportarJogo } from '@/ui/importar/EcraImportarJogo'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { CalendarClock, Download, Files, FileText, HelpCircle, MapPin, Search, Settings, Share2, Trash2, X } from 'lucide-react'

interface ListaJogosProps {
  onAbrirJogo: (jogoId: string) => void
  onAbrirConfiguracao: () => void
  onAbrirDocumentos: () => void
  onAbrirTour: () => void
}

export function ListaJogos({ onAbrirJogo, onAbrirConfiguracao, onAbrirDocumentos, onAbrirTour }: ListaJogosProps) {
  const jogos = useLiveQuery(() =>
    db.jogos.toArray().then((lista) => lista.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))),
  )
  const clubes = useLiveQuery(() => db.clubes.toArray())
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const competicoes = useLiveQuery(() => db.competicoes.toArray())
  const regulamentos = useLiveQuery(() => db.regulamentos.toArray())
  const [aEliminar, setAEliminar] = useState<string | null>(null)
  const [pesquisa, setPesquisa] = useState('')
  const [aVerRegulamentoDe, setAVerRegulamentoDe] = useState<string | null>(null)
  const [erroPartilha, setErroPartilha] = useState<string | null>(null)
  const inputImportarRef = useRef<HTMLInputElement>(null)
  const [ficheiroEscolhido, setFicheiroEscolhido] = useState<{ conteudo: string | null; erroLeitura: string | null } | null>(
    null,
  )

  async function partilharJogo(jogoId: string) {
    setErroPartilha(null)
    try {
      await exportarJogo(jogoId)
    } catch (e) {
      setErroPartilha(e instanceof Error ? e.message : 'Não foi possível partilhar o jogo.')
    }
  }

  async function ficheiroEscolhidoParaImportar(ficheiro: File) {
    try {
      setFicheiroEscolhido({ conteudo: await ficheiro.text(), erroLeitura: null })
    } catch (e) {
      setFicheiroEscolhido({ conteudo: null, erroLeitura: e instanceof Error ? e.message : 'Não foi possível ler o ficheiro.' })
    }
  }

  const competicoesComRegulamento = new Set(regulamentos?.map((r) => r.competicaoId))

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas?.find((e) => e.id === equipaId)
    const clube = equipa && clubes?.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  function nomeCompeticao(competicaoId: string): string {
    return competicoes?.find((c) => c.id === competicaoId)?.nome ?? '—'
  }

  async function abrirJogo(jogoId: string) {
    await definirFaseAoAbrir(jogoId)
    onAbrirJogo(jogoId)
  }

  function rotuloEstado(jogo: Jogo): string {
    const estado = calcularEstadoJogo(
      jogo.dataHora,
      Date.now(),
      jogo.apresentacaoAtivaDesde,
      jogo.iniciadoEm,
      jogo.terminadoEm,
      jogo.fechadoEm,
    )
    return formatarEstadoJogo(estado)
  }

  const jogosFiltrados = jogos?.filter((jogo) =>
    correspondePesquisa(pesquisa, [
      nomeCompeticao(jogo.competicaoId),
      jogo.numero,
      jogo.jornada,
      nomeEquipa(jogo.equipaVisitadaId),
      nomeEquipa(jogo.equipaVisitanteId),
      formatarDataHora(jogo.dataHora),
      jogo.estadio,
      rotuloEstado(jogo),
    ]),
  )

  if (ficheiroEscolhido) {
    return (
      <EcraImportarJogo
        conteudo={ficheiroEscolhido.conteudo}
        erroLeitura={ficheiroEscolhido.erroLeitura}
        onConcluido={() => setFicheiroEscolhido(null)}
      />
    )
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header
        className="bg-primary text-primary-foreground shadow-elevation-2 flex shrink-0 items-center justify-between gap-2 p-4"
        style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
      >
        <div className="flex items-center gap-3">
          <img src={logoFpf} alt="" className="h-10 w-auto shrink-0" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Jogos</h1>
            <p className="text-primary-foreground/80 text-sm">Delegado FPF</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <input
            ref={inputImportarRef}
            type="file"
            accept=".dfpf"
            className="hidden"
            onChange={(e) => {
              const ficheiro = e.target.files?.[0]
              e.target.value = ''
              if (ficheiro) ficheiroEscolhidoParaImportar(ficheiro)
            }}
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => inputImportarRef.current?.click()}
            aria-label="Importar jogo de um ficheiro"
            title="Importar jogo de um ficheiro"
            className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
          >
            <Download className="size-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onAbrirDocumentos}
            aria-label="Documentos"
            className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
          >
            <Files className="size-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onAbrirTour}
            aria-label="Como funciona a app"
            title="Como funciona a app"
            className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
          >
            <HelpCircle className="size-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={onAbrirConfiguracao}
            aria-label="Configuração"
            className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
          >
            <Settings className="size-5" />
          </Button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6 pb-24">
        <NovoJogoDialog onCriado={onAbrirJogo} />

      {erroPartilha && <p className="text-destructive text-sm">{erroPartilha}</p>}

      {jogos !== undefined && jogos.length > 0 && (
        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
          <Input
            value={pesquisa}
            onChange={(e) => setPesquisa(e.target.value)}
            placeholder="Pesquisar jogos…"
            aria-label="Pesquisar jogos"
            className="bg-muted h-11 rounded-full border-none pl-10 pr-10"
          />
          {pesquisa && (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label="Limpar pesquisa"
              onClick={() => setPesquisa('')}
              className="absolute top-1/2 right-2 -translate-y-1/2"
            >
              <X className="size-3.5" />
            </Button>
          )}
        </div>
      )}

      {jogos?.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Ainda não há jogos. Cria o primeiro com o botão abaixo.
          </CardContent>
        </Card>
      )}

      {jogos && jogos.length > 0 && jogosFiltrados?.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="text-muted-foreground py-10 text-center text-sm">
            Nenhum jogo encontrado para “{pesquisa}”.
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-3">
        {jogosFiltrados?.map((jogo) => (
          <Card key={jogo.id} className="cursor-pointer rounded-lg transition-colors hover:bg-accent/50">
            <CardHeader onClick={() => abrirJogo(jogo.id)}>
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline">{nomeCompeticao(jogo.competicaoId)}</Badge>
                  {jogo.numero && <Badge variant="outline">Nº {jogo.numero}</Badge>}
                  {jogo.jornada && <Badge variant="outline">Jornada {jogo.jornada}</Badge>}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="min-w-0 text-base">
                    {nomeEquipa(jogo.equipaVisitadaId)} — {nomeEquipa(jogo.equipaVisitanteId)}
                  </CardTitle>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <BadgeAvisoReuniao
                      jogoId={jogo.id}
                      dataHoraJogo={jogo.dataHora}
                      apresentacaoAtivaDesde={jogo.apresentacaoAtivaDesde}
                      iniciadoEm={jogo.iniciadoEm}
                      terminadoEm={jogo.terminadoEm}
                      fechadoEm={jogo.fechadoEm}
                      reuniaoConcluidaEm={jogo.reuniaoConcluidaEm}
                      avisoReuniaoDispensadoEm={jogo.avisoReuniaoDispensadoEm}
                    />
                    <BadgeEstadoJogo
                      dataHoraJogo={jogo.dataHora}
                      apresentacaoAtivaDesde={jogo.apresentacaoAtivaDesde}
                      iniciadoEm={jogo.iniciadoEm}
                      terminadoEm={jogo.terminadoEm}
                      fechadoEm={jogo.fechadoEm}
                    />
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label="Partilhar jogo"
                      onClick={(e) => {
                        e.stopPropagation()
                        partilharJogo(jogo.id)
                      }}
                    >
                      <Share2 className="size-3.5" />
                    </Button>
                    {competicoesComRegulamento.has(jogo.competicaoId) && (
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label="Ver regulamento"
                        onClick={(e) => {
                          e.stopPropagation()
                          setAVerRegulamentoDe(jogo.competicaoId)
                        }}
                      >
                        <FileText className="size-3.5" />
                      </Button>
                    )}
                    <AlertDialog open={aEliminar === jogo.id} onOpenChange={(v) => setAEliminar(v ? jogo.id : null)}>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label="Eliminar jogo"
                          onClick={(e) => {
                            e.stopPropagation()
                            setAEliminar(jogo.id)
                          }}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Eliminar este jogo?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Apaga todos os registos, fotos, anexos e relatórios associados. Não pode ser desfeito.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction onClick={() => eliminarJogo(jogo.id)}>Eliminar</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
                <div className="text-muted-foreground flex flex-col gap-1 text-sm">
                  <span className="flex items-center gap-1.5">
                    <CalendarClock className="size-3.5 shrink-0" />
                    {formatarDataHora(jogo.dataHora)}
                  </span>
                  {jogo.estadio && (
                    <span className="flex items-center gap-1.5">
                      <MapPin className="size-3.5 shrink-0" />
                      {jogo.estadio}
                    </span>
                  )}
                </div>
              </div>
            </CardHeader>
          </Card>
        ))}
      </div>

        {aVerRegulamentoDe && <RegulamentoOverlay competicaoId={aVerRegulamentoDe} onFechar={() => setAVerRegulamentoDe(null)} />}
      </div>
    </div>
  )
}

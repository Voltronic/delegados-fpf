import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import {
  criarOcorrencia,
  definirDescricaoOcorrencia,
  definirEquipaOcorrencia,
  definirFotosOcorrencia,
  definirTempoOcorrencia,
  definirTemaOcorrencia,
  eliminarOcorrencia,
} from '@/adapters/storage/ocorrencias'
import { configuracaoRo } from '@/adapters/storage/relatorios'
import { formatarMomentoOcorrencia } from '@/domain/formatacao'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { GaleriaFotos } from '@/ui/comum/GaleriaFotos'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'
import { Pencil, Trash2 } from 'lucide-react'
import type { Ocorrencia } from '@/domain/jogo'

const TEMA_OUTRO = 'outro'

interface RegistoOcorrenciasProps {
  jogoId: string
  tempoAtual: string
  periodoAtualId: string | undefined
  nomeEquipaVisitada: string
  nomeEquipaVisitante: string
}

const MOMENTOS = [
  ['pre', 'Antes do jogo'],
  ['jogo', 'Tempo atual'],
  ['pos', 'Após o jogo'],
] as const

/**
 * Registo "o mais possível acelerado" (pedido explícito): ao contrário do BOJ (só texto,
 * fotos só depois de criado), aqui tempo/equipa/fotos ficam disponíveis logo de início, antes de
 * escrever nada — pode ser algo detetado no momento, sem tempo para descrever primeiro. "Registar
 * primeiro, detalhar depois" (regra 2): a primeira interação (tempo, equipa ou uma foto) já cria
 * o registo; o texto é só mais um campo a preencher a seguir, nunca a única coisa que decide se
 * existe registo.
 */
export function RegistoOcorrencias({
  jogoId,
  tempoAtual,
  periodoAtualId,
  nomeEquipaVisitada,
  nomeEquipaVisitante,
}: RegistoOcorrenciasProps) {
  const ocorrencias = useLiveQuery(
    () =>
      db.ocorrencias
        .where('jogoId')
        .equals(jogoId)
        .toArray()
        .then((lista) => lista.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))),
    [jogoId],
  )
  const config = useLiveQuery(() => configuracaoRo(), [])
  const temas = config?.temas ?? []
  const [draftId, setDraftId] = useState<string | null>(null)
  const draft = useLiveQuery(() => (draftId ? db.ocorrencias.get(draftId) : undefined), [draftId])
  const [descricao, setDescricao] = useState('')
  const [aEditarExistente, setAEditarExistente] = useState(false)

  function tituloTema(seccaoRelatorio: string | undefined): string | null {
    if (!seccaoRelatorio) return null
    if (seccaoRelatorio === TEMA_OUTRO) return 'Outro'
    return temas.find((t) => t.id === seccaoRelatorio)?.etiqueta ?? null
  }
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarOcorrencia(id), {
    titulo: 'Eliminar registo?',
  })

  async function garantirRascunho(): Promise<string> {
    if (draftId) return draftId
    const id = await criarOcorrencia(jogoId)
    setDraftId(id)
    return id
  }

  async function escolherMomento(momento: 'pre' | 'jogo' | 'pos') {
    const id = await garantirRascunho()
    await definirTempoOcorrencia(id, momento, tempoAtual, periodoAtualId ?? '')
  }

  async function escolherEquipa(equipa: 'visitada' | 'visitante') {
    const id = await garantirRascunho()
    await definirEquipaOcorrencia(id, draft?.equipa === equipa ? undefined : equipa)
  }

  async function escolherTema(tema: string) {
    const id = await garantirRascunho()
    await definirTemaOcorrencia(id, tema)
  }

  async function concluir() {
    if (!descricao.trim() && !draftId) return
    const id = await garantirRascunho()
    await definirDescricaoOcorrencia(id, descricao.trim())
    setDraftId(null)
    setDescricao('')
    setAEditarExistente(false)
  }

  /** Reabre um registo já fechado no composer de cima — reaproveita os mesmos botões (momento/equipa/tema/fotos), que já escrevem direto na BD independentemente de estar a criar ou a editar. */
  function editar(o: Ocorrencia) {
    setDraftId(o.id)
    setDescricao(o.descricao)
    setAEditarExistente(true)
  }

  function cancelarEdicao() {
    setDraftId(null)
    setDescricao('')
    setAEditarExistente(false)
  }

  // O rascunho já está persistido (regra 2) — não aparece duplicado na lista de baixo enquanto se compõe.
  const ocorrenciasFechadas = ocorrencias?.filter((o) => o.id !== draftId)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Registo de Ocorrências</CardTitle>
        <CardDescription>Tudo o que vale a pena reportar, mesmo sem corresponder a um item do catálogo.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 rounded-lg border p-3">
          <div className="flex flex-wrap gap-2">
            {MOMENTOS.map(([momento, etiqueta]) => (
              <Button
                key={momento}
                type="button"
                size="sm"
                variant={draft?.momento === momento ? 'default' : 'outline'}
                onClick={() => escolherMomento(momento)}
              >
                {etiqueta}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={draft?.equipa === 'visitada' ? 'default' : 'outline'}
              onClick={() => escolherEquipa('visitada')}
            >
              {nomeEquipaVisitada}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={draft?.equipa === 'visitante' ? 'default' : 'outline'}
              onClick={() => escolherEquipa('visitante')}
            >
              {nomeEquipaVisitante}
            </Button>
          </div>

          <Select value={draft?.seccaoRelatorio || undefined} onValueChange={escolherTema}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Tema do reporte (opcional)" />
            </SelectTrigger>
            <SelectContent>
              {temas.map((tema) => (
                <SelectItem key={tema.id} value={tema.id}>
                  {tema.etiqueta}
                </SelectItem>
              ))}
              <SelectItem value={TEMA_OUTRO}>Outro</SelectItem>
            </SelectContent>
          </Select>

          <GaleriaFotos
            jogoId={jogoId}
            fotoIds={draft?.fotos ?? []}
            onAlterar={async (fotos) => {
              const id = await garantirRascunho()
              await definirFotosOcorrencia(id, fotos)
            }}
          />

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              placeholder="Descrever…"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && concluir()}
              className="flex-1"
            />
            {aEditarExistente && (
              <Button type="button" variant="ghost" onClick={cancelarEdicao}>
                Cancelar
              </Button>
            )}
            <Button type="button" onClick={concluir} disabled={!descricao.trim() && !draftId}>
              {aEditarExistente ? 'Guardar' : 'Adicionar'}
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {ocorrenciasFechadas?.length === 0 && <p className="text-muted-foreground text-sm">Ainda sem registos.</p>}
          {ocorrenciasFechadas?.map((o) => (
            <div key={o.id} className="flex flex-col gap-2 border-b pb-3 last:border-b-0 last:pb-0">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                  {o.numero && <span className="text-muted-foreground shrink-0 text-xs font-medium">#{o.numero}</span>}
                  {(o.momento || o.tempo) && (
                    <Badge variant="outline" className="shrink-0">
                      {formatarMomentoOcorrencia(o.momento, o.tempo)}
                    </Badge>
                  )}
                  {o.equipa && (
                    <Badge variant="secondary" className="shrink-0">
                      {o.equipa === 'visitada' ? nomeEquipaVisitada : nomeEquipaVisitante}
                    </Badge>
                  )}
                  {tituloTema(o.seccaoRelatorio) && (
                    <Badge variant="secondary" className="shrink-0">
                      {tituloTema(o.seccaoRelatorio)}
                    </Badge>
                  )}
                  {o.descricao && <span className="text-sm">{o.descricao}</span>}
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button type="button" variant="ghost" size="icon" aria-label="Editar registo" onClick={() => editar(o)}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" aria-label="Eliminar registo" onClick={() => pedirConfirmacao(o.id)}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
              <GaleriaFotos jogoId={jogoId} fotoIds={o.fotos} onAlterar={(fotos) => definirFotosOcorrencia(o.id, fotos)} />
            </div>
          ))}
        </div>
      </CardContent>
      {dialogo}
    </Card>
  )
}

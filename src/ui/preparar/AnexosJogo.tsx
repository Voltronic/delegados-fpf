import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { adicionarAnexo, eliminarAnexo, moverAnexo } from '@/adapters/storage/anexos'
import { capturarFotoComCamara, escolherFotoDaGaleria } from '@/adapters/nativo/fotos'
import { descarregarFicheiro, extensaoDoTipo } from '@/adapters/ficheiros/download'
import { enviarPorEmail, envioEmailDisponivel } from '@/adapters/nativo/email'
import { formatarAssuntoEmailLineup } from '@/domain/formatacao'
import { ordenarAnexos } from '@/domain/jogo'
import { PreviewImagem } from '@/ui/comum/PreviewImagem'
import { PreviewPdf } from '@/ui/comum/PreviewPdf'
import { useConfirmarEliminar } from '@/ui/comum/useConfirmarEliminar'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Trash2, Camera, ImagePlus, FileText, Download, Mail, ChevronUp, ChevronDown } from 'lucide-react'
import type { Anexo } from '@/domain/jogo'

interface AnexosJogoProps {
  jogoId: string
}

/** Junto a cada anexo, se e só se `Anexo.campoId` apontar para um campo com `emailDestino` definido. */
interface EmailAnexo {
  destinatario: string
  assunto: string
}

export function AnexosJogo({ jogoId }: AnexosJogoProps) {
  const anexos = useLiveQuery(() => db.anexos.where('jogoId').equals(jogoId).toArray(), [jogoId])
  const jogo = useLiveQuery(() => db.jogos.get(jogoId), [jogoId])
  const competicao = useLiveQuery(() => (jogo ? db.competicoes.get(jogo.competicaoId) : undefined), [jogo])
  const equipas = useLiveQuery(() => db.equipas.toArray())
  const clubes = useLiveQuery(() => db.clubes.toArray())
  const bibliotecaCampos = useLiveQuery(() => db.campos.toArray())
  const inputPdfRef = useRef<HTMLInputElement>(null)
  const [etiqueta, setEtiqueta] = useState('')
  const [aImportar, setAImportar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const { pedirConfirmacao, dialogo } = useConfirmarEliminar<string>((id) => eliminarAnexo(id), {
    titulo: 'Eliminar documento?',
  })

  function nomeEquipa(equipaId: string): string {
    const equipa = equipas?.find((e) => e.id === equipaId)
    const clube = equipa && clubes?.find((c) => c.id === equipa.clubeId)
    return clube?.nome ?? '—'
  }

  /** Só os anexos nascidos de `AnexosCampo` (ex.: lineups) ganham o botão "Enviar por email", e só se esse campo tiver `emailDestino` — documentos gerais adicionados diretamente aqui nunca têm. */
  function emailDoAnexo(anexo: Anexo): EmailAnexo | undefined {
    if (!anexo.campoId) return undefined
    const campo = bibliotecaCampos?.find((c) => c.id === anexo.campoId)
    if (!campo?.emailDestino) return undefined
    const assunto =
      campo.assuntoEmail && competicao && jogo
        ? formatarAssuntoEmailLineup(competicao.nome, campo.assuntoEmail, nomeEquipa(jogo.equipaVisitadaId), nomeEquipa(jogo.equipaVisitanteId))
        : (campo.assuntoEmail ?? campo.etiqueta)
    return { destinatario: campo.emailDestino, assunto }
  }

  async function adicionar(ficheiro: Blob) {
    setAImportar(true)
    setErro(null)
    try {
      await adicionarAnexo(jogoId, etiqueta.trim(), ficheiro)
      setEtiqueta('')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível importar o documento')
    } finally {
      setAImportar(false)
    }
  }

  async function adicionarFoto(origem: 'camara' | 'galeria') {
    try {
      const blob = origem === 'camara' ? await capturarFotoComCamara() : await escolherFotoDaGaleria()
      await adicionar(blob)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível obter a foto')
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Documentos do jogo</CardTitle>
        <CardDescription>Maquetes, plantas, cartazes, PDFs — consultáveis em qualquer modo.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Input
            placeholder="Etiqueta (ex.: Equipa visitada)…"
            value={etiqueta}
            onChange={(e) => setEtiqueta(e.target.value)}
          />
          <input
            ref={inputPdfRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={(e) => {
              const ficheiro = e.target.files?.[0]
              e.target.value = ''
              if (ficheiro) adicionar(ficheiro)
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!etiqueta.trim() || aImportar}
              onClick={() => adicionarFoto('camara')}
              className="gap-1"
            >
              <Camera className="size-4" />
              Câmara
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!etiqueta.trim() || aImportar}
              onClick={() => adicionarFoto('galeria')}
              className="gap-1"
            >
              <ImagePlus className="size-4" />
              Galeria
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!etiqueta.trim() || aImportar}
              onClick={() => inputPdfRef.current?.click()}
              className="gap-1"
            >
              <FileText className="size-4" />
              PDF
            </Button>
          </div>
        </div>
        {erro && <p className="text-destructive text-sm">{erro}</p>}

        <div className="flex flex-wrap gap-3">
          {anexos?.length === 0 && <p className="text-muted-foreground text-sm">Ainda sem documentos.</p>}
          {anexos &&
            ordenarAnexos(anexos).map((anexo, indice, lista) => (
              <MiniaturaAnexo
                key={anexo.id}
                anexo={anexo}
                onEliminar={() => pedirConfirmacao(anexo.id)}
                email={emailDoAnexo(anexo)}
                mover={{
                  podeMoverCima: indice > 0,
                  podeMoverBaixo: indice < lista.length - 1,
                  onMoverCima: () => moverAnexo(jogoId, anexo.id, 'cima'),
                  onMoverBaixo: () => moverAnexo(jogoId, anexo.id, 'baixo'),
                }}
              />
            ))}
        </div>
      </CardContent>
      {dialogo}
    </Card>
  )
}

interface MoverAnexo {
  podeMoverCima: boolean
  podeMoverBaixo: boolean
  onMoverCima: () => void
  onMoverBaixo: () => void
}

interface MiniaturaAnexoProps {
  anexo: Anexo
  onEliminar: () => void
  /** Só definido para anexos de um campo com `emailDestino` (ex.: lineups) — mostra um botão extra "Enviar por email". */
  email?: EmailAnexo
  /** Só definido em "Documentos do jogo" (`AnexosJogo.tsx`) — mostra as setas de reordenar; sem sentido nos anexos de um único campo (`AnexosCampo.tsx`, no máximo `maxAnexos`, raramente vale a pena reordenar). */
  mover?: MoverAnexo
}

export function MiniaturaAnexo({ anexo, onEliminar, email, mover }: MiniaturaAnexoProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [aVerGrande, setAVerGrande] = useState(false)
  const [aEnviar, setAEnviar] = useState(false)
  const ePdf = anexo.ficheiro.type === 'application/pdf'

  useEffect(() => {
    const objectUrl = URL.createObjectURL(anexo.ficheiro)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [anexo.ficheiro])

  async function enviarEmail() {
    if (!email || aEnviar) return
    setAEnviar(true)
    try {
      await enviarPorEmail(email.destinatario, email.assunto, '', [
        { nome: `${anexo.etiqueta}.${extensaoDoTipo(anexo.ficheiro.type)}`, ficheiro: anexo.ficheiro },
      ])
    } catch (e) {
      console.error('Falha ao abrir a app de email', e)
    } finally {
      setAEnviar(false)
    }
  }

  return (
    <div className="group relative w-36 overflow-hidden rounded-md border">
      {url && (
        <button type="button" onClick={() => setAVerGrande(true)} aria-label={`Ver ${anexo.etiqueta} em grande`} className="block">
          {ePdf ? (
            <div className="bg-muted flex h-36 w-36 items-center justify-center">
              <FileText className="text-muted-foreground size-10" />
            </div>
          ) : (
            <img src={url} alt={anexo.etiqueta} className="h-36 w-36 object-cover" />
          )}
        </button>
      )}
      <p className="line-clamp-2 p-1 text-xs break-words">{anexo.etiqueta}</p>
      {mover && (
        <div className="flex items-center justify-center gap-1 border-t p-1">
          <button
            type="button"
            onClick={mover.onMoverCima}
            disabled={!mover.podeMoverCima}
            aria-label={`Mover ${anexo.etiqueta} para cima`}
            className="hover:bg-muted flex size-6 items-center justify-center rounded disabled:opacity-30"
          >
            <ChevronUp className="size-4" />
          </button>
          <button
            type="button"
            onClick={mover.onMoverBaixo}
            disabled={!mover.podeMoverBaixo}
            aria-label={`Mover ${anexo.etiqueta} para baixo`}
            className="hover:bg-muted flex size-6 items-center justify-center rounded disabled:opacity-30"
          >
            <ChevronDown className="size-4" />
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => descarregarFicheiro(anexo.ficheiro, `${anexo.etiqueta}.${extensaoDoTipo(anexo.ficheiro.type)}`)}
        aria-label={`Descarregar ${anexo.etiqueta}`}
        className="bg-background/80 text-foreground absolute top-0 left-0 flex size-5 items-center justify-center rounded-br-md"
      >
        <Download className="size-3" />
      </button>
      <button
        type="button"
        onClick={onEliminar}
        aria-label={`Eliminar ${anexo.etiqueta}`}
        className="bg-destructive text-destructive-foreground absolute top-0 right-0 flex size-5 items-center justify-center rounded-bl-md"
      >
        <Trash2 className="size-3" />
      </button>
      {email && envioEmailDisponivel() && (
        <button
          type="button"
          onClick={enviarEmail}
          disabled={aEnviar}
          aria-label={`Enviar ${anexo.etiqueta} por email`}
          className="bg-background/80 text-foreground absolute right-0 bottom-0 flex size-5 items-center justify-center rounded-tl-md disabled:opacity-50"
        >
          <Mail className="size-3" />
        </button>
      )}
      {aVerGrande && url && ePdf && <PreviewPdf url={url} etiqueta={anexo.etiqueta} onFechar={() => setAVerGrande(false)} />}
      {aVerGrande && url && !ePdf && <PreviewImagem url={url} etiqueta={anexo.etiqueta} onFechar={() => setAVerGrande(false)} />}
    </div>
  )
}

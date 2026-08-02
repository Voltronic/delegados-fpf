import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { substituirRegulamento } from '@/adapters/storage/regulamentos'
import { formatarDataHora } from '@/domain/formatacao'
import { VisualizadorRegulamento } from '@/ui/regulamentos/VisualizadorRegulamento'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Upload } from 'lucide-react'

interface SeccaoRegulamentoProps {
  competicaoId: string
}

export function SeccaoRegulamento({ competicaoId }: SeccaoRegulamentoProps) {
  const regulamento = useLiveQuery(
    () => db.regulamentos.where('competicaoId').equals(competicaoId).first(),
    [competicaoId],
  )
  const inputRef = useRef<HTMLInputElement>(null)
  const [versao, setVersao] = useState('')
  const [aImportar, setAImportar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [aVer, setAVer] = useState(false)
  const [urlVisualizacao, setUrlVisualizacao] = useState<string | null>(null)

  useEffect(() => {
    if (!aVer || !regulamento) {
      setUrlVisualizacao(null)
      return
    }
    const objectUrl = URL.createObjectURL(regulamento.ficheiro)
    setUrlVisualizacao(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [aVer, regulamento])

  async function importar(ficheiro: File) {
    setAImportar(true)
    setErro(null)
    try {
      await substituirRegulamento(competicaoId, versao.trim(), ficheiro)
      setVersao('')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível importar o regulamento')
    } finally {
      setAImportar(false)
    }
  }

  if (aVer && urlVisualizacao) {
    return (
      <div className="flex flex-col gap-2">
        <Button variant="ghost" size="sm" onClick={() => setAVer(false)} className="w-fit gap-1">
          <ArrowLeft className="size-4" />
          Voltar à competição
        </Button>
        <VisualizadorRegulamento origem={urlVisualizacao} />
      </div>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Regulamento</CardTitle>
        <CardDescription>
          {regulamento
            ? `Importado ${formatarDataHora(regulamento.criadoEm)}${regulamento.versao ? ` · ${regulamento.versao}` : ''}`
            : 'Ainda sem regulamento importado.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="versao-regulamento">Versão (opcional)</Label>
          <Input
            id="versao-regulamento"
            value={versao}
            onChange={(e) => setVersao(e.target.value)}
            placeholder="Ex.: 2024/25"
          />
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(e) => {
            const ficheiro = e.target.files?.[0]
            e.target.value = ''
            if (ficheiro) importar(ficheiro)
          }}
        />

        {erro && <p className="text-destructive text-sm">{erro}</p>}

        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={aImportar}
            onClick={() => inputRef.current?.click()}
            className="gap-1"
          >
            <Upload className="size-4" />
            {aImportar ? 'A importar…' : regulamento ? 'Substituir' : 'Importar'}
          </Button>
          {regulamento && (
            <Button type="button" onClick={() => setAVer(true)}>
              Ver
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

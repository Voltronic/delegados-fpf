import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { guardarCondicoes } from '@/adapters/storage/condicoes'
import { normalizarIdsNovos } from '@/domain/desporto'
import { slugificar } from '@/domain/formatacao'
import type { Condicao } from '@/domain/condicao'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { EditorListaLinhas } from '@/ui/comum/EditorListaLinhas'

interface LinhaCondicao {
  id: string
  etiqueta: string
}

export function ListaCondicoes() {
  const condicoesExistentes = useLiveQuery(() => db.condicoes.toArray())
  const [carregado, setCarregado] = useState(false)
  const [linhas, setLinhas] = useState<LinhaCondicao[]>([])
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    if (!carregado && condicoesExistentes) {
      setLinhas(condicoesExistentes.map((c) => ({ id: c.id, etiqueta: c.nome })))
      setCarregado(true)
    }
  }, [carregado, condicoesExistentes])

  async function guardar() {
    setAGuardar(true)
    setErro(null)
    try {
      const idsExistentes = new Set((condicoesExistentes ?? []).map((c) => c.id))
      const normalizadas = normalizarIdsNovos(linhas, idsExistentes, slugificar)
      const condicoes: Condicao[] = normalizadas
        .filter((l) => l.etiqueta.trim() !== '')
        .map((l) => ({ id: l.id, nome: l.etiqueta.trim() }))
      await guardarCondicoes(condicoes)
      setCarregado(false)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível guardar as condições')
    } finally {
      setAGuardar(false)
    }
  }

  if (!carregado) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Condições</CardTitle>
        <CardDescription>
          Partilhadas por guiões, campos e verificações — marcadas uma vez, aplicam-se em todo o lado por id.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <EditorListaLinhas itens={linhas} onAlterar={setLinhas} criarItem={() => ({ id: crypto.randomUUID(), etiqueta: '' })} placeholder="Ex.: Flash interview" />

        {erro && <p className="text-destructive text-sm">{erro}</p>}

        <Button onClick={guardar} disabled={aGuardar} className="self-end">
          {aGuardar ? 'A guardar…' : 'Guardar'}
        </Button>
      </CardContent>
    </Card>
  )
}

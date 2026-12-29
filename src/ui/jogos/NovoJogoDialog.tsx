import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { criarJogo, CAMPO_LOCAL } from '@/adapters/storage/jogos'
import { obterPerfilEquipa } from '@/adapters/storage/perfilEquipa'
import { formatarNumeroJogoInput } from '@/domain/formatacao'
import { ComboboxClube } from '@/ui/comum/ComboboxClube'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus } from 'lucide-react'

interface NovoJogoDialogProps {
  onCriado: (jogoId: string) => void
}

export function NovoJogoDialog({ onCriado }: NovoJogoDialogProps) {
  const competicoes = useLiveQuery(() =>
    db.competicoes.toArray().then((lista) => lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))),
  )
  const clubes = useLiveQuery(() => db.clubes.toArray().then((lista) => lista.sort((a, b) => a.nome.localeCompare(b.nome, 'pt')))) ?? []

  const [aberto, setAberto] = useState(false)
  const [numero, setNumero] = useState('')
  const [competicaoId, setCompeticaoId] = useState('')
  const [jornada, setJornada] = useState('')
  const [equipaVisitada, setEquipaVisitada] = useState('')
  const [equipaVisitante, setEquipaVisitante] = useState('')
  const [dataHora, setDataHora] = useState('')
  const [estadio, setEstadio] = useState('')
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  function limpar() {
    setNumero('')
    setCompeticaoId('')
    setJornada('')
    setEquipaVisitada('')
    setEquipaVisitante('')
    setDataHora('')
    setEstadio('')
    setErro(null)
  }

  // Sugestão de estádio a partir da ficha desta equipa (clube+competição) como visitada — só
  // enquanto o campo ainda estiver vazio, nunca substitui o que o delegado já escreveu. Lê a ficha
  // (`valoresPerfilEquipa`), nunca jogos passados diretamente — sobrevive a `eliminarJogo` (bug
  // real corrigido: a sugestão desaparecia depois de apagar todos os jogos dessa equipa).
  useEffect(() => {
    if (!competicaoId || !equipaVisitada.trim() || estadio.trim() !== '') return
    let cancelado = false
    ;(async () => {
      const nomeNormalizado = equipaVisitada.trim().toLowerCase()
      const clube = await db.clubes.filter((c) => c.nome.toLowerCase() === nomeNormalizado).first()
      if (!clube) return
      const equipa = await db.equipas.where({ clubeId: clube.id, competicaoId }).first()
      if (!equipa) return
      const perfil = await obterPerfilEquipa(equipa.id)
      if (cancelado) return
      const local = perfil.find((v) => v.campoId === CAMPO_LOCAL)
      if (typeof local?.valor === 'string' && local.valor.trim()) setEstadio(local.valor)
    })()
    return () => {
      cancelado = true
    }
  }, [competicaoId, equipaVisitada, estadio])

  const valido =
    numero.trim() !== '' &&
    competicaoId !== '' &&
    equipaVisitada.trim() !== '' &&
    equipaVisitante.trim() !== '' &&
    dataHora !== ''

  async function guardar() {
    if (!valido) return
    setAGuardar(true)
    setErro(null)
    try {
      const jogoId = await criarJogo({
        numero,
        competicaoId,
        jornada,
        nomeEquipaVisitada: equipaVisitada,
        nomeEquipaVisitante: equipaVisitante,
        dataHora,
        estadio,
      })
      setAberto(false)
      limpar()
      onCriado(jogoId)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível criar o jogo')
    } finally {
      setAGuardar(false)
    }
  }

  return (
    <Dialog
      open={aberto}
      onOpenChange={(v) => {
        setAberto(v)
        if (!v) limpar()
      }}
    >
      <DialogTrigger asChild>
        <Button
          size="lg"
          // `z-10`: bug real corrigido, reportado ao vivo ("o botão de novo jogo fica por baixo dos
          // ícones dos cartões de jogos"). `Button` já é sempre `relative` (ripple, ver o próprio
          // componente) — sem um `z-index` próprio aqui, o FAB (`fixed`, mas com `z-index: auto`
          // como qualquer outro botão) perde o desempate de empilhamento para os botões dos cartões
          // da lista (Partilhar/Regulamento/Eliminar), que vêm depois no DOM e por isso ganham.
          className="shadow-elevation-3 fixed right-6 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] z-10 h-14 gap-2 rounded-full pr-6 pl-5 text-base"
        >
          <Plus className="size-5" />
          Novo jogo
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Novo jogo</DialogTitle>
          <DialogDescription>
            O guião e as verificações são escolhidos automaticamente a partir da competição.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="numero">Número do jogo</Label>
            <Input
              id="numero"
              inputMode="numeric"
              placeholder="000.00.000.0"
              value={numero}
              onChange={(e) => setNumero(formatarNumeroJogoInput(e.target.value))}
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="competicao">Competição</Label>
            <Select value={competicaoId} onValueChange={setCompeticaoId}>
              <SelectTrigger id="competicao" className="w-full">
                <SelectValue placeholder="Escolher competição" />
              </SelectTrigger>
              <SelectContent>
                {competicoes?.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="visitada">Equipa visitada</Label>
              <ComboboxClube id="visitada" value={equipaVisitada} onChange={setEquipaVisitada} clubes={clubes} placeholder="Escolher ou criar" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="visitante">Equipa visitante</Label>
              <ComboboxClube id="visitante" value={equipaVisitante} onChange={setEquipaVisitante} clubes={clubes} placeholder="Escolher ou criar" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="jornada">Jornada</Label>
              <Input id="jornada" value={jornada} onChange={(e) => setJornada(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="data-hora">Data e hora</Label>
              <Input
                id="data-hora"
                type="datetime-local"
                value={dataHora}
                onChange={(e) => setDataHora(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="estadio">Estádio</Label>
            <Input id="estadio" value={estadio} onChange={(e) => setEstadio(e.target.value)} />
          </div>

          {erro && <p className="text-sm text-destructive">{erro}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setAberto(false)}>
            Cancelar
          </Button>
          <Button onClick={guardar} disabled={!valido} loading={aGuardar}>
            Criar jogo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

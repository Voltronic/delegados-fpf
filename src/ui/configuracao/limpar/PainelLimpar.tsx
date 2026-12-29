import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/adapters/storage/db'
import { apagarJogosESugestoes } from '@/adapters/storage/jogos'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Trash2 } from 'lucide-react'

/**
 * Separador dedicado a limpar dados, à parte de "Equipas" (essa só apaga clubes) — pedido do
 * utilizador. Apaga todos os jogos e toda a ficha de sugestões (`db.valoresPerfilEquipa`,
 * `db.linhaPublicidadeEquipa`); nunca clubes/equipas nem o resto da configuração (competições,
 * guiões, campos, condições, frases).
 */
export function PainelLimpar() {
  const jogos = useLiveQuery(() => db.jogos.toArray())
  const sugestoesCampos = useLiveQuery(() => db.valoresPerfilEquipa.toArray())
  const sugestoesLinhaPublicidade = useLiveQuery(() => db.linhaPublicidadeEquipa.toArray())
  const [aConfirmar, setAConfirmar] = useState(false)
  const [aApagar, setAApagar] = useState(false)

  async function apagarTudo() {
    setAApagar(true)
    try {
      await apagarJogosESugestoes()
      setAConfirmar(false)
    } finally {
      setAApagar(false)
    }
  }

  const numJogos = jogos?.length ?? 0
  const numSugestoes = (sugestoesCampos?.length ?? 0) + (sugestoesLinhaPublicidade?.length ?? 0)
  const numEquipasComSugestoes = new Set([
    ...(sugestoesCampos ?? []).map((s) => s.equipaId),
    ...(sugestoesLinhaPublicidade ?? []).map((s) => s.equipaId),
  ]).size
  const semNada = numJogos === 0 && numSugestoes === 0

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">Limpar</h2>
        <p className="text-muted-foreground text-sm">
          Apaga todos os jogos e toda a informação guardada como sugestão para jogos futuros (contactos, infraestrutura do recinto, etc.). Clubes, equipas,
          competições, guiões e restante configuração ficam intactos.
        </p>
      </div>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-base">Zona de risco</CardTitle>
          <CardDescription>
            {numJogos} jogo{numJogos === 1 ? '' : 's'} e {numSugestoes} valor{numSugestoes === 1 ? '' : 'es'} de sugestão guardados.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" variant="destructive" className="gap-1" disabled={semNada} onClick={() => setAConfirmar(true)}>
            <Trash2 className="size-4" />
            Apagar jogos e sugestões
          </Button>
        </CardContent>
      </Card>

      <AlertDialog open={aConfirmar} onOpenChange={(v) => !aApagar && setAConfirmar(v)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar jogos e sugestões?</AlertDialogTitle>
            <AlertDialogDescription>
              Apaga {numJogos} jogo{numJogos === 1 ? '' : 's'} — incluindo todos os eventos, ocorrências, relatórios e fotos — e toda a ficha de sugestões de{' '}
              {numEquipasComSugestoes} equipa{numEquipasComSugestoes === 1 ? '' : 's'}. Clubes, equipas, competições, guiões e restante configuração ficam
              intactos. Não pode ser desfeito.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={aApagar}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={apagarTudo} disabled={aApagar}>
              {aApagar ? 'A apagar…' : 'Apagar tudo'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

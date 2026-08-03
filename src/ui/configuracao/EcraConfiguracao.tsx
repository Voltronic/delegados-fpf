import logoFpf from '@/assets/fpf-logo.png'
import { ListaDesportos } from './desportos/ListaDesportos'
import { ListaCondicoes } from './condicoes/ListaCondicoes'
import { ListaCampos } from './campos/ListaCampos'
import { ListaCompeticoes } from './competicoes/ListaCompeticoes'
import { ListaGuioes } from './guioes/ListaGuioes'
import { ListaConfiguracoesRelatorio } from './frases/ListaConfiguracoesRelatorio'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ArrowLeft } from 'lucide-react'

interface EcraConfiguracaoProps {
  onVoltar: () => void
}

export function EcraConfiguracao({ onVoltar }: EcraConfiguracaoProps) {
  return (
    <div
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6 pb-24"
      style={{ paddingTop: 'max(1.5rem, env(safe-area-inset-top))' }}
    >
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={onVoltar} aria-label="Voltar">
          <ArrowLeft className="size-5" />
        </Button>
        <img src={logoFpf} alt="" className="h-10 w-auto shrink-0" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Configuração</h1>
          <p className="text-muted-foreground text-sm">Valores por omissão da app — editar sem pressa.</p>
        </div>
      </div>

      <Tabs defaultValue="desportos">
        <TabsList className="h-auto! w-full flex-wrap justify-start gap-y-1">
          <TabsTrigger value="desportos">Desportos</TabsTrigger>
          <TabsTrigger value="condicoes">Condições</TabsTrigger>
          <TabsTrigger value="campos">Campos</TabsTrigger>
          <TabsTrigger value="competicoes">Competições</TabsTrigger>
          <TabsTrigger value="guioes">Guiões</TabsTrigger>
          <TabsTrigger value="frases">Frases</TabsTrigger>
        </TabsList>
        <TabsContent value="desportos">
          <ListaDesportos />
        </TabsContent>
        <TabsContent value="condicoes">
          <ListaCondicoes />
        </TabsContent>
        <TabsContent value="campos">
          <ListaCampos />
        </TabsContent>
        <TabsContent value="competicoes">
          <ListaCompeticoes />
        </TabsContent>
        <TabsContent value="guioes">
          <ListaGuioes />
        </TabsContent>
        <TabsContent value="frases">
          <ListaConfiguracoesRelatorio />
        </TabsContent>
      </Tabs>
    </div>
  )
}

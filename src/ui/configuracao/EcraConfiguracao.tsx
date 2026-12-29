import { useRef, useState } from 'react'
import logoFpf from '@/assets/fpf-logo.png'
import { ListaDesportos } from './desportos/ListaDesportos'
import { ListaCondicoes } from './condicoes/ListaCondicoes'
import { ListaCampos } from './campos/ListaCampos'
import { ListaCompeticoes } from './competicoes/ListaCompeticoes'
import { ListaEquipas } from './equipas/ListaEquipas'
import { ListaGuioes } from './guioes/ListaGuioes'
import { ListaConfiguracoesRelatorio } from './frases/ListaConfiguracoesRelatorio'
import { PainelLimpar } from './limpar/PainelLimpar'
import { exportarConfiguracao } from '@/adapters/ficheiros/dfpfconf'
import { EcraImportarConfiguracao } from '@/ui/importar/EcraImportarConfiguracao'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ArrowLeft, Download, Share2 } from 'lucide-react'

interface EcraConfiguracaoProps {
  onVoltar: () => void
}

export function EcraConfiguracao({ onVoltar }: EcraConfiguracaoProps) {
  const inputImportarRef = useRef<HTMLInputElement>(null)
  const [ficheiroEscolhido, setFicheiroEscolhido] = useState<{ conteudo: string | null; erroLeitura: string | null } | null>(
    null,
  )
  const [erroPartilha, setErroPartilha] = useState<string | null>(null)

  async function partilharConfiguracao() {
    setErroPartilha(null)
    try {
      await exportarConfiguracao()
    } catch (e) {
      setErroPartilha(e instanceof Error ? e.message : 'Não foi possível partilhar a configuração.')
    }
  }

  async function ficheiroEscolhidoParaImportar(ficheiro: File) {
    try {
      setFicheiroEscolhido({ conteudo: await ficheiro.text(), erroLeitura: null })
    } catch (e) {
      setFicheiroEscolhido({ conteudo: null, erroLeitura: e instanceof Error ? e.message : 'Não foi possível ler o ficheiro.' })
    }
  }

  if (ficheiroEscolhido) {
    return (
      <EcraImportarConfiguracao
        conteudo={ficheiroEscolhido.conteudo}
        erroLeitura={ficheiroEscolhido.erroLeitura}
        onConcluido={() => setFicheiroEscolhido(null)}
      />
    )
  }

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
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">Configuração</h1>
          <p className="text-muted-foreground text-sm">Valores por omissão da app — editar sem pressa.</p>
        </div>
        <input
          ref={inputImportarRef}
          type="file"
          accept=".dfpfconf"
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
          aria-label="Importar configuração de um ficheiro"
          title="Importar configuração de um ficheiro"
        >
          <Download className="size-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={partilharConfiguracao}
          aria-label="Partilhar configuração"
          title="Partilhar configuração"
        >
          <Share2 className="size-5" />
        </Button>
      </div>

      {erroPartilha && <p className="text-destructive text-sm">{erroPartilha}</p>}

      <Tabs defaultValue="desportos">
        <TabsList className="h-auto! w-full flex-wrap justify-start gap-y-1">
          <TabsTrigger value="desportos">Desportos</TabsTrigger>
          <TabsTrigger value="condicoes">Condições</TabsTrigger>
          <TabsTrigger value="campos">Campos</TabsTrigger>
          <TabsTrigger value="competicoes">Competições</TabsTrigger>
          <TabsTrigger value="equipas">Equipas</TabsTrigger>
          <TabsTrigger value="guioes">Guiões</TabsTrigger>
          <TabsTrigger value="frases">Frases</TabsTrigger>
          <TabsTrigger value="limpar">Limpar</TabsTrigger>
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
        <TabsContent value="equipas">
          <ListaEquipas />
        </TabsContent>
        <TabsContent value="guioes">
          <ListaGuioes />
        </TabsContent>
        <TabsContent value="frases">
          <ListaConfiguracoesRelatorio />
        </TabsContent>
        <TabsContent value="limpar">
          <PainelLimpar />
        </TabsContent>
      </Tabs>
    </div>
  )
}

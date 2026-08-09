import { useRef, useState } from 'react'
import { Clipboard } from '@capacitor/clipboard'
import { db } from '@/adapters/storage/db'
import logoFpf from '@/assets/fpf-logo.png'
import { ListaDesportos } from './desportos/ListaDesportos'
import { ListaCondicoes } from './condicoes/ListaCondicoes'
import { ListaCampos } from './campos/ListaCampos'
import { ListaCompeticoes } from './competicoes/ListaCompeticoes'
import { ListaGuioes } from './guioes/ListaGuioes'
import { ListaConfiguracoesRelatorio } from './frases/ListaConfiguracoesRelatorio'
import { exportarConfiguracao } from '@/adapters/ficheiros/dfpfconf'
import { EcraImportarConfiguracao } from '@/ui/importar/EcraImportarConfiguracao'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ArrowLeft, Check, Copy, Share2, Upload } from 'lucide-react'

interface EcraConfiguracaoProps {
  onVoltar: () => void
}

export function EcraConfiguracao({ onVoltar }: EcraConfiguracaoProps) {
  const inputImportarRef = useRef<HTMLInputElement>(null)
  const [ficheiroEscolhido, setFicheiroEscolhido] = useState<{ conteudo: string | null; erroLeitura: string | null } | null>(
    null,
  )
  const [erroPartilha, setErroPartilha] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)

  async function partilharConfiguracao() {
    setErroPartilha(null)
    try {
      await exportarConfiguracao()
    } catch (e) {
      setErroPartilha(e instanceof Error ? e.message : 'Não foi possível partilhar a configuração.')
    }
  }

  // TEMPORÁRIO — só para extrair as associações campo→bullet já configuradas neste dispositivo e
  // as gravar como valores por omissão no seed. Copiar o `.dfpfconf` completo (ponto 149) falhava
  // mesmo com o plugin nativo (ponto 150): a área de transferência do Android tem um limite de
  // tamanho (~1MB) e o pacote completo inclui documentos/regulamentos em base64, que o ultrapassa
  // facilmente — testado ao vivo, reportado como "check verde mas falha ao copiar" (a escrita no
  // clipboard falha ao nível do sistema, sem o plugin conseguir detetar isso). Este botão volta a
  // "Partilhar configuração" (`textoConfiguracao`) assim que os dados tiverem sido extraídos.
  async function copiarConfiguracao() {
    setErroPartilha(null)
    try {
      await Clipboard.write({ string: JSON.stringify(await db.destaquesBulletGuiao.toArray()) })
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch (e) {
      setErroPartilha(e instanceof Error ? e.message : 'Não foi possível copiar a configuração.')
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
          <Upload className="size-5" />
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
        <Button
          variant="ghost"
          size="icon"
          onClick={copiarConfiguracao}
          aria-label="Copiar texto da configuração"
          title="Copiar texto da configuração"
        >
          {copiado ? <Check className="size-5 text-green-600" /> : <Copy className="size-5" />}
        </Button>
      </div>

      {erroPartilha && <p className="text-destructive text-sm">{erroPartilha}</p>}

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

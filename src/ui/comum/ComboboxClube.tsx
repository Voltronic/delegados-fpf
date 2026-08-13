import { useState } from 'react'
import { Check, ChevronsUpDown, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

interface ComboboxClubeProps {
  id?: string
  value: string
  onChange: (nome: string) => void
  clubes: readonly { id: string; nome: string }[]
  placeholder?: string
}

/**
 * Escolher um clube já existente (com pesquisa, filtro do `cmdk` já embutido no `Command`) ou
 * escrever um nome novo — `onChange` recebe sempre só o nome (string), tal como o `Input` de texto
 * livre que isto substitui: `criarJogo`/`encontrarOuCriarClube` continuam a resolver/criar o clube
 * pelo nome, sem precisar de saber se veio da lista ou foi escrito de novo.
 */
export function ComboboxClube({ id, value, onChange, clubes, placeholder }: ComboboxClubeProps) {
  const [aberto, setAberto] = useState(false)
  const [pesquisa, setPesquisa] = useState('')

  const correspondeExato = clubes.some((c) => c.nome.toLowerCase() === pesquisa.trim().toLowerCase())

  function escolher(nome: string) {
    onChange(nome)
    setPesquisa('')
    setAberto(false)
  }

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" role="combobox" aria-expanded={aberto} className="w-full justify-between font-normal">
          <span className={cn('truncate', !value && 'text-muted-foreground')}>{value || placeholder || 'Escolher clube'}</span>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0">
        <Command>
          <CommandInput placeholder="Pesquisar clube…" value={pesquisa} onValueChange={setPesquisa} />
          <CommandList>
            <CommandEmpty>Nenhum clube encontrado.</CommandEmpty>
            <CommandGroup>
              {clubes.map((clube) => (
                <CommandItem key={clube.id} value={clube.nome} onSelect={() => escolher(clube.nome)}>
                  <Check className={cn('mr-2 size-4', value === clube.nome ? 'opacity-100' : 'opacity-0')} />
                  {clube.nome}
                </CommandItem>
              ))}
              {pesquisa.trim() !== '' && !correspondeExato && (
                <CommandItem value={`__criar__${pesquisa}`} onSelect={() => escolher(pesquisa.trim())}>
                  <Plus className="mr-2 size-4" />
                  Criar "{pesquisa.trim()}"
                </CommandItem>
              )}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

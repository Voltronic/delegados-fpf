import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"
import { useRipple } from "@/components/ui/ripple"
import { LoaderCircle } from "lucide-react"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/80",
        outline:
          "border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          "bg-destructive/10 text-destructive hover:bg-destructive/20 focus-visible:border-destructive/40 focus-visible:ring-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 dark:focus-visible:ring-destructive/40",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        xs: "h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
        icon: "size-8",
        "icon-xs":
          "size-6 rounded-[min(var(--radius-md),10px)] in-data-[slot=button-group]:rounded-lg [&_svg:not([class*='size-'])]:size-3",
        "icon-sm":
          "size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  loading = false,
  disabled,
  onPointerDown,
  children,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
    /**
     * Ação em curso neste botão específico (ex.: a carregar uma foto) — mostra um loader a
     * substituir o conteúdo normal e desativa o botão, sempre no próprio elemento onde a ação
     * está a decorrer, nunca um indicador global à parte. `disabled` continua a poder ser `true`
     * por outro motivo qualquer, em simultâneo (ex.: um campo obrigatório ainda vazio).
     */
    loading?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"
  // Feedback tátil Material em todos os botões da app (regra 11 do CLAUDE.md) — só quando `Comp`
  // é mesmo um `<button>`; `asChild` funde as props num único elemento filho arbitrário (`Slot`,
  // ex.: um `<a>`), onde injetar o `<span>` do ripple como filho extra rebentava esse contrato de
  // "um só filho" do Radix Slot.
  const { onPointerDown: aoPousarRipple, rippleElement } = useRipple()

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      // `relative overflow-hidden` primeiro, `buttonVariants(...)` depois — `cn`/`tailwind-merge`
      // deixa sempre a última classe da mesma categoria ganhar; um `className` do chamador com a
      // sua própria posição (`fixed`, `absolute`, ...) tem de vencer sempre o nosso `relative` por
      // omissão, nunca o contrário (reportado ao vivo: o FAB "Novo jogo" perdeu o `fixed` e saiu
      // do canto inferior direito, porque o `relative` vinha depois e ganhava).
      className={cn(!asChild && "relative overflow-hidden", buttonVariants({ variant, size, className }))}
      onPointerDown={
        asChild
          ? onPointerDown
          : (e: React.PointerEvent<HTMLButtonElement>) => {
              aoPousarRipple(e)
              onPointerDown?.(e)
            }
      }
      {...props}
    >
      {/* `asChild` funde as props num único filho (`Slot` do Radix, ex.: `AlertDialogAction`) — o
          `Slot` exige exatamente UM filho, mesmo um `{false}` a mais (o ripple desativado) já
          conta como um segundo e rebenta ("An error occurred in the <Slot.Slot> component",
          reportado ao vivo: eliminar um evento crashava a app — o botão "Eliminar" do diálogo de
          confirmação usa sempre `asChild`). Por isso, quando `asChild`, `children` é o ÚNICO nó
          passado a `Comp`, nunca ladeado por mais nada. */}
      {asChild ? (
        children
      ) : (
        <>
          {rippleElement}
          {loading ? <LoaderCircle className="animate-spin" /> : children}
        </>
      )}
    </Comp>
  )
}

export { Button, buttonVariants }

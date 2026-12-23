import { ArrowUp, Check, ChevronDown, Square } from "lucide-react"

import { EffortMark } from "@/components/brand"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Textarea } from "@/components/ui/textarea"
import { EFFORTS, type Effort, type Model } from "@/lib/api"

/** "Lemon 1  Medium ▾": the model menu, with reasoning effort as a submenu. */
export function ModelPicker({ models, model, setModel, effort, setEffort }: {
  models: Model[]; model: string; setModel: (id: string) => void; effort: Effort; setEffort: (e: Effort) => void
}) {
  const info = models.find((m) => m.id === model) ?? models[0]
  const eff = EFFORTS.find((e) => e.id === effort) ?? EFFORTS[1]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="picker flex h-9 items-center gap-1.5 px-2.5 text-[14px] transition-colors hover:bg-accent data-[state=open]:bg-accent">
          <EffortMark key={effort} level={effort} scale={1} build className="mark-pop now" />
          <span className="font-medium">{info.name}</span>
          <span className="roll text-muted-foreground"><span key={effort}>{eff.name}</span></span>
          <ChevronDown className="size-3.5 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" sideOffset={6} className="lemon-menu w-60 p-1">
        <DropdownMenuLabel className="px-2 py-1.5 text-[12px] font-normal text-muted-foreground">Model</DropdownMenuLabel>
        {models.map((m) => (
          <DropdownMenuItem key={m.id} onSelect={() => setModel(m.id)} className="px-2 py-1.5 text-[14px]">
            <span className="flex flex-1 flex-col"><span>{m.name}</span><span className="text-[12px] text-muted-foreground">{m.blurb}</span></span>
            {m.id === model && <Check className="size-4" />}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="px-2 py-1.5 text-[14px]">
            <span className="flex-1">Reasoning effort</span>
            <span className="flex items-center gap-2 text-muted-foreground"><EffortMark key={effort} level={effort} scale={1} build className="now" />{eff.name}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent sideOffset={6} className="lemon-sub w-56 p-1">
            <DropdownMenuRadioGroup value={effort} onValueChange={(v) => setEffort(v as Effort)}>
              {EFFORTS.map((e) => (
                <DropdownMenuRadioItem key={e.id} value={e.id} className="py-1.5 text-[14px]">
                  <EffortMark level={e.id} scale={1} className="mr-1" />
                  <span className="flex flex-col">
                    <span>{e.name}</span>
                    <span className="text-[12px] text-muted-foreground">{e.blurb}</span>
                  </span>
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The message box used by both the chat and the landing page. */
export function Composer({ value, onChange, onSubmit, onStop, busy = false, models, model, setModel, effort, setEffort, taRef, autoFocus, id = "msg" }: {
  value: string; onChange: (v: string) => void; onSubmit: () => void; onStop?: () => void; busy?: boolean
  models: Model[]; model: string; setModel: (id: string) => void; effort: Effort; setEffort: (e: Effort) => void
  taRef?: React.Ref<HTMLTextAreaElement>; autoFocus?: boolean; id?: string
}) {
  return (
    <form className="w-full" onSubmit={(e) => { e.preventDefault(); if (busy) onStop?.(); else onSubmit() }}>
      <div className="bg-panel p-2 shadow-[0_0_0_1px_var(--ink),5px_5px_0_0_var(--ink)]">
        <label htmlFor={id} className="sr-only">Message Lemon</label>
        <Textarea id={id} ref={taRef} rows={1} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Ask anything" autoFocus={autoFocus}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!busy) onSubmit() } }}
          className="max-h-56 min-h-10 resize-none border-0 bg-transparent px-3 pt-2 text-[15px] shadow-none placeholder:text-dim focus-visible:ring-0 focus-visible:outline-none" />
        <div className="flex items-center gap-2 pt-1">
          <ModelPicker models={models} model={model} setModel={setModel} effort={effort} setEffort={setEffort} />
          <Button type="submit" size="icon" className="mr-1 ml-auto size-9 bg-lemon transition-[transform,background-color] duration-200 active:scale-90 hover:-translate-y-0.5 text-ink shadow-[inset_0_-3px_0_0_var(--lemon-deep),0_0_0_1px_var(--ink)] hover:bg-[#ffdc5c] disabled:bg-secondary disabled:text-dim disabled:shadow-[0_0_0_1px_var(--line)] disabled:opacity-100"
            disabled={!busy && !value.trim()} aria-label={busy ? "Stop" : "Send"}>
            {busy ? <Square key="stop" className="icon-swap size-3.5 fill-current" /> : <ArrowUp key="go" className="icon-swap size-[18px]" />}
          </Button>
        </div>
      </div>
    </form>
  )
}

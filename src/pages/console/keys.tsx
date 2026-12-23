import { useEffect, useState } from "react"
import { KeyRound, Plus } from "lucide-react"

import { createKey, keyInfo, revokeKey, store, type KeyInfo, type SavedKey } from "@/lib/console"
import { cn } from "@/lib/utils"
import { CopyButton, Dot, Empty, field, Head, num, RED, when } from "./ui"

/* API keys: the keys this browser holds for the current environment, with live usage from the server. */

export function useKeyInfo(base: string, keys: SavedKey[], tick = 0) {
  const [info, setInfo] = useState<Record<string, KeyInfo | "revoked" | "offline">>({})
  useEffect(() => {
    let off = false
    for (const k of keys) {
      keyInfo(base, k.key)
        .then((i) => !off && setInfo((m) => ({ ...m, [k.id]: i })))
        .catch((e) => !off && setInfo((m) => ({ ...m, [k.id]: /invalid api key/i.test(e.message) ? "revoked" : "offline" })))
    }
    return () => { off = true }
  }, [base, keys.map((k) => k.id).join(), tick])
  return info
}

export default function Keys({ base, keys, active }: { base: string; keys: SavedKey[]; active: string | null }) {
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState("")
  const [paste, setPaste] = useState("")
  const [fresh, setFresh] = useState<SavedKey | null>(null)
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)
  const info = useKeyInfo(base, keys)

  async function make() {
    setBusy(true); setErr("")
    try {
      const k = await createKey(base, name.trim() || "Untitled key")
      const saved = { id: k.id, name: k.name, prefix: k.prefix, key: k.key, created: k.created, base }
      store.addKey(saved); setFresh(saved); setCreating(false); setName("")
    } catch (e) { setErr((e as Error).message === "Failed to fetch" ? `Can't reach ${base}.` : (e as Error).message) }
    setBusy(false)
  }

  async function addExisting() {
    const key = paste.trim()
    if (!key) return
    setErr("")
    try {
      const i = await keyInfo(base, key)
      store.addKey({ id: i.id, name: i.name, prefix: i.prefix, key, created: i.created, base }); setPaste("")
    } catch (e) { setErr((e as Error).message === "Failed to fetch" ? `Can't reach ${base}.` : "That key isn't valid on this environment.") }
  }

  async function revoke(k: SavedKey) {
    if (!confirm(`Revoke "${k.name}"? Anything using it stops working right away.`)) return
    try { await revokeKey(base, k.key) } catch { /* already gone */ }
    store.removeKey(k.id)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <Head title="API keys" sub="Keys authenticate requests to the API. They're kept in this browser only: copy a new key somewhere safe.">
        <button className="btn-ink !h-9" onClick={() => setCreating((v) => !v)}><Plus className="size-4" /> Create key</button>
      </Head>

      <div className="flex flex-col gap-6 px-6 py-6 md:px-8">
        {creating && (
          <div data-reveal="up" data-shown className="flex flex-wrap items-end gap-3 bg-panel p-4 shadow-[0_0_0_1px_var(--ink)]">
            <label className="min-w-[240px] flex-1 text-[13px]">
              <span className="mb-1.5 block font-medium">Name</span>
              <input autoFocus className={cn(field, "h-9")} placeholder="e.g. repo-agent, staging" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && make()} />
            </label>
            <button className="btn-ink !h-9" disabled={busy} onClick={make}>{busy ? "Creating…" : "Create"}</button>
            <button className="h-9 px-2 text-[13px] text-dim hover:text-ink" onClick={() => setCreating(false)}>Cancel</button>
          </div>
        )}

        {fresh && (
          <div data-reveal="wipe" data-shown className="bg-lemon/40 p-4 shadow-[0_0_0_1px_var(--lemon-deep)]">
            <p className="text-[14px] font-medium">Copy "{fresh.name}" now. The server won't show it again.</p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <code className="min-w-0 flex-1 bg-panel px-3 py-2 font-mono text-[13px] break-all shadow-[0_0_0_1px_var(--ink)]">{fresh.key}</code>
              <CopyButton text={fresh.key} label="Copy key" className="!text-ink" />
              <button className="text-[13px] text-dim hover:text-ink" onClick={() => setFresh(null)}>Done</button>
            </div>
          </div>
        )}

        {err && <p className="text-[14px]" style={{ color: RED }}>{err}</p>}

        {keys.length ? (
          <div className="overflow-x-auto shadow-[0_0_0_1px_var(--line)]">
            <table className="w-full min-w-[760px] text-left text-[14px]">
              <thead className="bg-secondary/60 text-[12px] tracking-[0.02em] text-dim uppercase">
                <tr>{["Name", "Key", "Created", "Last used", "Requests", "Tokens", ""].map((h, i) => <th key={i} className={cn("px-4 py-2.5 font-medium", i >= 4 && i < 6 && "text-right")}>{h}</th>)}</tr>
              </thead>
              <tbody className="stagger">
                {keys.map((k) => {
                  const i = info[k.id], live = typeof i === "object" ? i : null
                  return (
                    <tr key={k.id} className="border-t border-line">
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-2">
                          <Dot tone={i === "revoked" ? "bad" : i === "offline" ? "warn" : live ? "ok" : "idle"} />
                          <span className="font-medium">{k.name}</span>
                          {k.id === active && <span className="bg-ink px-1.5 py-0.5 text-[10px] font-medium tracking-[0.04em] text-paper uppercase">In use</span>}
                        </span>
                        {i === "revoked" && <span className="mt-0.5 block text-[12px]" style={{ color: RED }}>Revoked or unknown on this server</span>}
                      </td>
                      <td className="px-4 py-3"><span className="flex items-center gap-2"><code className="font-mono text-[12.5px] text-dim">{k.prefix}</code><CopyButton text={k.key} label="" /></span></td>
                      <td className="px-4 py-3 text-dim">{when(k.created)}</td>
                      <td className="px-4 py-3 text-dim">{live ? when(live.last_used) : "—"}</td>
                      <td className="px-4 py-3 text-right font-mono text-[13px]">{live ? num(live.requests) : "—"}</td>
                      <td className="px-4 py-3 text-right font-mono text-[13px]">{live ? num(live.tokens) : "—"}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {k.id !== active && <button className="mr-4 text-[13px] text-dim hover:text-ink" onClick={() => store.setActive(k.id)}>Use</button>}
                        {i === "revoked"
                          ? <button className="text-[13px] text-dim hover:text-ink" onClick={() => store.removeKey(k.id)}>Remove</button>
                          : <button className="text-[13px] text-dim hover:text-[#c2412d]" onClick={() => revoke(k)}>Revoke</button>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : !creating && (
          <div className="shadow-[0_0_0_1px_var(--line)]">
            <Empty title="No API keys yet">
              <KeyRound className="mx-auto mb-2 size-5" />
              Create a key to call the API from your code, or to run requests in the Playground.
            </Empty>
          </div>
        )}

        <div className="max-w-[560px]">
          <p className="mb-2 text-[13px] font-medium">Have a key already?</p>
          <div className="flex gap-2">
            <input className={cn(field, "h-9 font-mono text-[13px]")} placeholder="lk-…" value={paste} onChange={(e) => setPaste(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addExisting()} aria-label="Existing API key" />
            <button className="btn-line !h-9 shrink-0" onClick={addExisting}>Add</button>
          </div>
        </div>
      </div>
    </div>
  )
}

import { useEffect, useState } from "react"

import { Logo, Wordmark } from "@/components/brand"
import { cn } from "@/lib/utils"

type Tab = "signin" | "signup"

function Field({ id, label, hint, type = "text", placeholder, autoComplete, error }: {
  id: string; label: string; hint?: string; type?: string; placeholder?: string; autoComplete?: string; error?: string
}) {
  const [show, setShow] = useState(false)
  const pw = type === "password"
  return (
    <div className="mb-[18px]">
      <label htmlFor={id} className="mb-2 flex justify-between text-[13px] text-dim">
        {label}{hint && <span>{hint}</span>}
      </label>
      <div key={error} className={cn("flex items-center bg-panel shadow-[0_0_0_1px_var(--ink)] transition-shadow duration-200 focus-within:shadow-[0_0_0_2px_var(--ink)]", error && "shake shadow-[0_0_0_2px_#c2412d]")}>
        <input id={id} name={id} type={pw && !show ? "password" : pw ? "text" : type} placeholder={placeholder} autoComplete={autoComplete}
          aria-invalid={!!error} className="h-12 min-w-0 flex-1 bg-transparent px-3.5 text-[16px] outline-none placeholder:text-[#b3ad9c]" />
        {pw && (
          <button type="button" onClick={() => setShow((s) => !s)} aria-controls={id}
            className="px-3.5 text-[13px] text-dim hover:text-ink">{show ? "hide" : "show"}</button>
        )}
      </div>
      {error && <p className="mt-2 text-[13px] text-[#c2412d]">{error}</p>}
    </div>
  )
}

export default function LoginPage() {
  const params = new URLSearchParams(location.search)
  const upgrade = params.get("next") === "upgrade"
  const [tab, setTab] = useState<Tab>(location.hash === "#signup" ? "signup" : "signin")
  const [note, setNote] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    document.title = tab === "signin" ? "Log in · Lemon" : "Sign up · Lemon"
    history.replaceState(null, "", location.pathname + location.search + (tab === "signup" ? "#signup" : ""))
    setErrors({}); setNote("")
  }, [tab])

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (k: string) => String(f.get(k) ?? "").trim()
    const errs: Record<string, string> = {}
    if (tab === "signin") {
      if (!v("in-id")) errs["in-id"] = "Enter your username or email."
      if (!v("in-pw")) errs["in-pw"] = "Enter your password."
    } else {
      if (!/^[\w-]{3,32}$/.test(v("up-name"))) errs["up-name"] = "3 to 32 letters, numbers, _ or -."
      if (!/^\S+@\S+\.\S+$/.test(v("up-email"))) errs["up-email"] = "That doesn't look like an email."
      if (v("up-pw").length < 8) errs["up-pw"] = "Use at least 8 characters."
      else if (v("up-pw") !== v("up-pw2")) errs["up-pw2"] = "The passwords don't match."
    }
    setErrors(errs)
    setNote(Object.keys(errs).length ? "" : "Accounts aren't open yet. You can keep chatting without one.")
  }

  return (
    <div className="grid min-h-dvh md:grid-cols-[minmax(380px,1fr)_1.15fr]">
      <section className="flex flex-col px-5 py-8 md:min-h-dvh md:px-[clamp(20px,5vw,72px)]">
        <Logo />
        <div className="mx-auto my-auto w-full max-w-[400px] py-10">
          <div role="tablist" className="relative mb-[30px] flex">
            {([["signin", "Log in"], ["signup", "Create account"]] as const).map(([id, l]) => (
              <button key={id} role="tab" type="button" aria-selected={tab === id} onClick={() => setTab(id)}
                className={cn("relative flex-1 py-2.5 text-[15px] transition-colors duration-300 after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-line",
                  tab === id ? "text-ink" : "text-dim hover:text-ink")}>{l}</button>
            ))}
            <span aria-hidden className="tab-bar" style={{ transform: `translateX(${tab === "signin" ? 0 : 100}%)` }} />
          </div>

          {upgrade && (
            <p className="mb-6 flex items-center gap-2 bg-lemon/40 px-3 py-2 text-[14px] shadow-[0_0_0_1px_var(--lemon-deep)]">
              Log in first, then you can upgrade your plan.
            </p>
          )}

          <form key={tab} noValidate onSubmit={submit} className="stagger">
            {tab === "signin" ? (
              <>
                <h1 className="mb-1.5 text-[34px] leading-[1.1] font-semibold tracking-[-0.035em]">Welcome back</h1>
                <p className="mb-7 text-[15px] text-dim">Log in to keep your chats on every device.</p>
                <Field id="in-id" label="Username or email" placeholder="Username" autoComplete="username" error={errors["in-id"]} />
                <Field id="in-pw" label="Password" type="password" placeholder="••••••••" autoComplete="current-password" error={errors["in-pw"]} />
                <div className="mt-1.5 mb-[26px] flex items-center justify-between gap-3 text-[14px]">
                  <label className="flex cursor-pointer items-center gap-2.5 text-dim select-none hover:text-ink">
                    <input type="checkbox" defaultChecked className="size-4 accent-[#15130e]" /> Keep me logged in
                  </label>
                  <button type="button" className="text-dim hover:text-ink" onClick={() => setNote("Password reset isn't available yet.")}>Forgot password?</button>
                </div>
                <button type="submit" className="btn-lemon !h-12 w-full justify-center shadow-[inset_0_-3px_0_0_var(--lemon-deep),0_0_0_1px_var(--ink)]">Log in</button>
                <p className="mt-[26px] text-center text-[14px] text-dim">New here? <button type="button" onClick={() => setTab("signup")} className="text-ink underline underline-offset-4">Create an account</button></p>
              </>
            ) : (
              <>
                <h1 className="mb-1.5 text-[34px] leading-[1.1] font-semibold tracking-[-0.035em]">Create your account</h1>
                <p className="mb-7 text-[15px] text-dim">One account for chat, on every device.</p>
                <Field id="up-name" label="Username" hint="3–32 characters" placeholder="Username" autoComplete="username" error={errors["up-name"]} />
                <Field id="up-email" label="Email" type="email" placeholder="you@example.com" autoComplete="email" error={errors["up-email"]} />
                <Field id="up-pw" label="Password" hint="8+ characters" type="password" placeholder="••••••••" autoComplete="new-password" error={errors["up-pw"]} />
                <Field id="up-pw2" label="Confirm password" type="password" placeholder="••••••••" autoComplete="new-password" error={errors["up-pw2"]} />
                <button type="submit" className="btn-lemon mt-2 !h-12 w-full justify-center shadow-[inset_0_-3px_0_0_var(--lemon-deep),0_0_0_1px_var(--ink)]">Create account</button>
                <p className="mt-[26px] text-center text-[14px] text-dim">Already have one? <button type="button" onClick={() => setTab("signin")} className="text-ink underline underline-offset-4">Log in</button></p>
              </>
            )}
            <p role="status" className={cn("mt-4 text-center text-[14px]", !note && "sr-only")}>{note}</p>
          </form>
        </div>
        <div className="flex justify-between gap-3 text-[12px] text-dim">
          <span>© 2026 Lemon</span>
          <a href="chat.html" className="no-underline hover:text-ink">Continue without an account →</a>
        </div>
      </section>

      {/* the picture side: the launch cover, full height */}
      <aside aria-hidden data-reveal className="relative isolate order-first grid h-60 place-items-center overflow-hidden border-b border-ink bg-white md:order-none md:h-auto md:border-b-0 md:border-l">
        <div className="cover-glow pour-in -z-10"><span /><span /><span /></div>
        <Wordmark build mono k={1.8} className="-translate-y-[60%] text-ink md:hidden" /><Wordmark build mono k={3} className="hidden -translate-y-[120%] text-ink md:inline-flex" />
      </aside>
    </div>
  )
}

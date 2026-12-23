/**
 * Copy text. navigator.clipboard only exists on HTTPS and localhost, so on plain HTTP (e.g. a Tailscale address)
 * fall back to a hidden textarea and execCommand("copy"), which still works there. Resolves to whether it copied.
 */
export async function copyText(text: string): Promise<boolean> {
  if (window.isSecureContext && navigator.clipboard) {
    try { await navigator.clipboard.writeText(text); return true } catch { /* fall through */ }
  }
  const ta = document.createElement("textarea")
  ta.value = text
  ta.setAttribute("readonly", "")
  ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none"
  document.body.appendChild(ta)
  const sel = document.getSelection(), prev = sel && sel.rangeCount ? sel.getRangeAt(0) : null
  ta.select(); ta.setSelectionRange(0, text.length)   // iOS needs the explicit range
  let ok = false
  try { ok = document.execCommand("copy") } catch { ok = false }
  ta.remove()
  if (prev && sel) { sel.removeAllRanges(); sel.addRange(prev) }
  return ok
}

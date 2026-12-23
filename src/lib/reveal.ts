/* Scroll reveals for the whole site: anything with [data-reveal] gets [data-shown] the first time it scrolls into view.
   What "shown" looks like is in motion.css. Imported once by every page's entry file. */
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches

const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue
    ;(e.target as HTMLElement).setAttribute("data-shown", "")
    io.unobserve(e.target)
  }
}, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 })

function watch(el: Element) {
  if (el.hasAttribute("data-shown")) return
  if (reduce) el.setAttribute("data-shown", "")
  else io.observe(el)
}
function scan(root: Element | Document) {
  if (root instanceof Element && root.matches("[data-reveal]")) watch(root)
  root.querySelectorAll("[data-reveal]").forEach(watch)
}

new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n instanceof Element) scan(n) })))
  .observe(document.documentElement, { childList: true, subtree: true })
scan(document)

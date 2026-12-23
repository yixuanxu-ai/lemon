// Tiny, safe markdown: everything is HTML-escaped first, then a small subset is turned into tags.
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

const inline = (s: string) =>
  s
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')

export function markdown(src: string): string {
  let html = ""
  src.split("```").forEach((part, i) => {
    if (i % 2 === 1) {
      const nl = part.indexOf("\n")
      const code = nl >= 0 ? part.slice(nl + 1) : part
      html += `<pre><button class="copy" type="button">Copy</button><code>${esc(code.replace(/\n$/, ""))}</code></pre>`
      return
    }
    let list: { t: "ul" | "ol"; items: string[] } | null = null
    let para: string[] = []
    const flushP = () => {
      if (para.length) html += `<p>${inline(para.join("<br>"))}</p>`
      para = []
    }
    const flushL = () => {
      if (list) html += `<${list.t}>${list.items.map((x) => `<li>${inline(x)}</li>`).join("")}</${list.t}>`
      list = null
    }
    for (const line of esc(part).split("\n")) {
      const ul = line.match(/^\s*[-*•]\s+(.*)/)
      const ol = line.match(/^\s*\d+[.)]\s+(.*)/)
      const h = line.match(/^#{1,4}\s+(.*)/)
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
        flushP(); flushL()
        html += "<hr>"
      } else if (ul || ol) {
        flushP()
        const t = ul ? "ul" : "ol"
        if (!list || list.t !== t) {
          flushL()
          list = { t, items: [] }
        }
        list.items.push((ul || ol)![1])
      } else if (h) {
        flushP(); flushL()
        html += `<h4>${inline(h[1])}</h4>`
      } else if (!line.trim()) {
        flushP(); flushL()
      } else {
        flushL()
        para.push(line)
      }
    }
    flushP(); flushL()
  })
  return html
}

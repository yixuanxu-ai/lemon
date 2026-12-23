import { useEffect, useState } from "react"
import { ArrowLeft, ArrowRight } from "lucide-react"

import { Wordmark } from "@/components/brand"
import { Words } from "@/components/motion"
import { PAD, SiteFooter, SiteHeader } from "@/components/site"
import { POSTS, type Post } from "@/lib/posts"
import { cn } from "@/lib/utils"

const H1 = "text-[40px] leading-[1.02] font-semibold tracking-[-0.04em] md:text-[52px]"

function useSlug() {
  const read = () => decodeURIComponent(location.hash.slice(1))
  const [slug, setSlug] = useState(read)
  useEffect(() => {
    const on = () => { setSlug(read()); window.scrollTo(0, 0) }
    window.addEventListener("hashchange", on)
    return () => window.removeEventListener("hashchange", on)
  }, [])
  return slug
}

/** Post cover: white, the black lemon silhouette in the middle, the chat gradient along the bottom. */
function Cover({ big = false, className }: { big?: boolean; className?: string }) {
  return (
    <div data-reveal className={cn("relative isolate grid aspect-[2/1] place-items-center overflow-hidden bg-white", className)}>
      <div aria-hidden className="cover-glow pour-in -z-10"><span /><span /><span /></div>
      <Wordmark build mono k={big ? 2.6 : 1.1} className="-translate-y-[45%] text-ink" />
    </div>
  )
}

function Block({ text }: { text: string }) {
  if (text.startsWith("## ")) return <h2 className="mt-10 text-[24px] font-semibold tracking-[-0.03em]">{text.slice(3)}</h2>
  if (text.startsWith("- ")) {
    return (
      <ul className="mt-4 grid gap-2.5">
        {text.split("\n").map((l) => (
          <li key={l} className="flex gap-3"><span className="mt-[11px] size-1.5 shrink-0 bg-rind" />{l.slice(2)}</li>
        ))}
      </ul>
    )
  }
  return <p className="mt-4">{text}</p>
}

function Article({ post }: { post: Post }) {
  const i = POSTS.indexOf(post)
  const next = POSTS[i + 1]
  return (
    <article className="frame w-full border-b border-ink">
      <div data-reveal="up" className={cn("pt-14 pb-12 md:pt-20", PAD)}>
        <a href="blog.html" className="inline-flex items-center gap-1.5 text-[14px] text-dim no-underline hover:text-ink"><ArrowLeft className="size-4" /> Blog</a>
        <p className="cap mt-10">{post.date} · {post.tag}</p>
        <h1 className={cn(H1, "mt-4 max-w-[760px] text-balance")}>{post.title}</h1>
        <p className="mt-5 max-w-[640px] text-[19px] leading-[1.5] text-dim">{post.excerpt}</p>
      </div>
      {post.cover && <Cover big className="border-t border-ink" />}
      <div className={cn("border-t border-ink py-12 md:py-16", PAD)}>
        <div data-reveal="up" className="max-w-[640px] text-[17px] leading-[1.7]">{post.body.map((b, k) => <Block key={k} text={b} />)}</div>
      </div>
      {next && (
        <a href={`#${next.slug}`} className={cn("group flex items-center justify-between border-t border-ink py-8 no-underline hover:bg-secondary", PAD)}>
          <span>
            <span className="cap block">Next</span>
            <span className="mt-1 block text-[20px] font-semibold tracking-[-0.02em]">{next.title}</span>
          </span>
          <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
        </a>
      )}
    </article>
  )
}

function Index() {
  return (
    <section className="frame w-full border-b border-ink">
      <h1 data-reveal className={cn(H1, PAD, "pt-20 pb-12")}><Words text="Blog" /></h1>
      <ul data-reveal="up">
        {POSTS.map((p) => (
          <li key={p.slug} className="border-t border-ink">
            <a href={`#${p.slug}`} className={cn("group grid gap-y-2 py-8 no-underline hover:bg-secondary md:grid-cols-2", PAD)}>
              <span className="flex flex-col gap-5">
                <span className="cap pt-1.5">{p.date} · {p.tag}</span>
                {p.cover && <Cover className="w-full max-w-[360px] shadow-[0_0_0_1px_var(--ink)]" />}
              </span>
              <span className="md:pl-12">
                <span className="flex items-center justify-between gap-4 text-[24px] font-semibold tracking-[-0.03em]">
                  {p.title}<ArrowRight className="size-5 shrink-0 transition-transform group-hover:translate-x-1" />
                </span>
                <span className="mt-2 block text-[16px] leading-relaxed text-dim">{p.excerpt}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function BlogPage() {
  const slug = useSlug()
  const post = POSTS.find((p) => p.slug === slug)
  useEffect(() => { document.title = post ? `${post.title} · Lemon` : "Blog · Lemon" }, [post])
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader current="blog" />
      <main className="flex flex-1 flex-col">{post ? <Article post={post} /> : <Index />}<div className="frame w-full flex-1" /></main>
      <SiteFooter />
    </div>
  )
}

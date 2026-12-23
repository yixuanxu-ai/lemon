/* Blog posts. Each block is a paragraph, a "## heading", or a "- " list (lines joined by \n). Newest first. */

export type Post = { slug: string; date: string; tag: string; title: string; excerpt: string; body: string[]; cover?: "launch" }

export const POSTS: Post[] = [
  {
    slug: "introducing-lemon-1",
    date: "Dec 23, 2026",
    tag: "Announcement",
    title: "Introducing Lemon 1",
    cover: "launch",
    excerpt: "Our first reasoning model: chat, code and tools, with reasoning effort you set for every message.",
    body: [
      "Today we're releasing Lemon 1, our first reasoning model. It's built for three things: conversation, writing code, and using tools when an answer shouldn't be guessed.",
      "## What's new",
      "- Reasoning effort. Every message can be low, medium or high. Lemon thinks longer on harder settings before it answers.\n- Visible thinking. When Lemon thinks, you can open its reasoning and read along.\n- Tool use. For exact math and live facts, Lemon calls a tool and uses the result.",
      "## Try it",
      "Lemon 1 is available now in Lemon chat. Pick an effort level from the model menu, or leave it on medium.",
      "Lemon can make mistakes, so check anything important. We'd love to hear what works and what doesn't.",
    ],
  },
  {
    slug: "reasoning-effort",
    date: "Dec 23, 2026",
    tag: "Product",
    title: "Reasoning effort, explained",
    excerpt: "Low, medium and high: what each one does, and when to use it.",
    body: [
      "Not every question needs the same amount of thought. Saying hello shouldn't take ten seconds, and a tricky word problem shouldn't get a snap answer. Reasoning effort lets you choose.",
      "## The three levels",
      "- Low answers right away, with no thinking step. Use it for conversation, quick facts and small rewrites.\n- Medium thinks briefly, then answers. It's the default and the right choice for most questions.\n- High works the problem through and checks itself. Use it for math, logic and code that has to be right.",
      "## Where to find it",
      "Open the model menu in the message box and choose Reasoning effort. The slice next to the model name shows the level: one segment for low, two for medium, three for high.",
      "Higher effort takes longer, so start at medium and turn it up when an answer needs more care.",
    ],
  },
  {
    slug: "tools",
    date: "Dec 23, 2026",
    tag: "Product",
    title: "Why Lemon reaches for tools",
    excerpt: "A model shouldn't guess at arithmetic or the weather. So Lemon doesn't.",
    body: [
      "Language models are good with words and unreliable with exact numbers and live facts. Rather than guess, Lemon 1 calls a tool, reads the result, and answers with it.",
      "## Tools today",
      "- Calculator, for exact arithmetic.\n- Search, for facts it shouldn't make up.\n- Weather and time, for questions about right now.",
      "## What's next",
      "We're building tools for working in code repositories: reading files, searching a codebase, and making changes. More on that soon.",
    ],
  },
]

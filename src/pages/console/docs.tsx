import { useState } from "react"

import { PUBLIC_BASE } from "@/lib/console"
import { cn } from "@/lib/utils"
import { CopyButton, Head } from "./ui"

/* Docs: quickstart and reference for the API. Everything here matches openai.mjs. */

function Code({ children, lang }: { children: string; lang?: string }) {
  return (
    <div className="group relative">
      <pre className="overflow-x-auto bg-ink px-4 py-3.5 font-mono text-[12.5px] leading-[1.65] text-paper">{children}</pre>
      <CopyButton text={children} label="" className="absolute top-2.5 right-3 !text-paper/50 opacity-0 group-hover:opacity-100 hover:!text-paper" />
      {lang && <span className="absolute right-10 top-2.5 font-mono text-[11px] text-paper/30">{lang}</span>}
    </div>
  )
}

const PARAMS: [string, string, string][] = [
  ["model", "string, required", "\"lemon-1\". List models with GET /models."],
  ["messages", "array, required", "Roles system, developer, user, assistant and tool. Content is a string or text parts. Up to 400 messages."],
  ["reasoning_effort", "\"low\" | \"medium\" | \"high\"", "How long Lemon thinks before answering. Default medium. \"minimal\" is treated as low."],
  ["stream", "boolean", "Send server-sent events as the answer is written. Default false."],
  ["stream_options", "object", "{ \"include_usage\": true } adds a final chunk with token usage."],
  ["temperature", "number, 0–2", "Defaults to each model's recommended value, which can differ between thinking and direct answers."],
  ["top_p", "number, 0–1", "Defaults to each model's recommended value."],
  ["max_tokens", "integer, 1–8192", "Cap on the answer's length. max_completion_tokens is accepted too."],
  ["stop", "string or array", "Up to 4 sequences that end the answer."],
  ["seed", "integer", "Makes sampling repeatable for the same request."],
  ["tools", "array", "Function tools, in the OpenAI format. Lemon replies with tool_calls when it wants one run."],
  ["tool_choice", "\"auto\" | \"none\"", "\"none\" hides the tools for this request. Default auto."],
  ["n", "1", "Only one choice per request."],
]

const ERRORS: [string, string, string][] = [
  ["400", "invalid_request_error", "The body isn't valid: bad JSON, an unknown role, a bad parameter value."],
  ["401", "authentication_error", "Missing or invalid API key."],
  ["404", "invalid_request_error", "Unknown model (code model_not_found) or endpoint."],
  ["429", "rate_limit_error", "More than 30 requests a minute on one key. Wait and retry."],
  ["503", "server_error", "Lemon is unavailable for a moment. Retry with backoff."],
]

const TOC = [["quickstart", "Quickstart"], ["auth", "Authentication"], ["endpoints", "Endpoints"], ["params", "Parameters"], ["reasoning", "Reasoning"], ["streaming", "Streaming"], ["tools", "Tools"], ["errors", "Errors and limits"]]

export default function Docs() {
  const [lang, setLang] = useState<"python" | "node" | "curl">("python")
  const quick = {
    python: `from openai import OpenAI\nimport os\n\nclient = OpenAI(base_url="${PUBLIC_BASE}", api_key=os.environ["LEMON_API_KEY"])\n\nresponse = client.chat.completions.create(\n    model="lemon-1",\n    reasoning_effort="medium",\n    messages=[{"role": "user", "content": "Explain recursion in one paragraph."}],\n)\nprint(response.choices[0].message.content)`,
    node: `import OpenAI from "openai"\n\nconst client = new OpenAI({ baseURL: "${PUBLIC_BASE}", apiKey: process.env.LEMON_API_KEY })\n\nconst response = await client.chat.completions.create({\n  model: "lemon-1",\n  reasoning_effort: "medium",\n  messages: [{ role: "user", content: "Explain recursion in one paragraph." }],\n})\nconsole.log(response.choices[0].message.content)`,
    curl: `curl ${PUBLIC_BASE}/chat/completions \\\n  -H "Content-Type: application/json" \\\n  -H "Authorization: Bearer $LEMON_API_KEY" \\\n  -d '{\n    "model": "lemon-1",\n    "reasoning_effort": "medium",\n    "messages": [{"role": "user", "content": "Explain recursion in one paragraph."}]\n  }'`,
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      <Head title="Docs" sub="The Lemon API follows the OpenAI chat completions format. Existing OpenAI code works with two changes: the base URL and the key." />
      <div className="grid gap-10 px-6 py-8 md:px-8 xl:grid-cols-[minmax(0,720px)_200px]">
        <article className="flex min-w-0 flex-col gap-12 text-[15px] leading-7 [&_h2]:mb-3 [&_h2]:text-[20px] [&_h2]:font-semibold [&_h2]:tracking-[-0.02em] [&_section]:scroll-mt-6 [&_code:not(pre_code)]:font-mono [&_code:not(pre_code)]:text-[13px] [&_code:not(pre_code)]:bg-secondary [&_code:not(pre_code)]:px-1">
          <section id="quickstart">
            <h2>Quickstart</h2>
            <ol className="mb-4 list-decimal pl-5 marker:text-dim">
              <li>Create a key under <a href="#keys" className="underline">API keys</a> and set it as <code>LEMON_API_KEY</code>.</li>
              <li>Install an OpenAI SDK: <code>pip install openai</code> or <code>npm install openai</code>.</li>
              <li>Point it at <code>{PUBLIC_BASE}</code> and send a message.</li>
            </ol>
            <div className="mb-2 flex gap-1">
              {(["python", "node", "curl"] as const).map((l) => (
                <button key={l} onClick={() => setLang(l)} className={cn("h-7 px-2.5 text-[12px] font-medium", lang === l ? "bg-ink text-paper" : "text-dim hover:bg-secondary hover:text-ink")}>{l === "node" ? "Node" : l === "python" ? "Python" : "curl"}</button>
              ))}
            </div>
            <Code>{quick[lang]}</Code>
          </section>

          <section id="auth">
            <h2>Authentication</h2>
            <p>Send your key as a bearer token on every request. Keys start with <code>lk-</code>. The server stores only a hash, so a lost key can't be recovered: revoke it and make a new one.</p>
            <div className="mt-3"><Code>{`Authorization: Bearer lk-…`}</Code></div>
          </section>

          <section id="endpoints">
            <h2>Endpoints</h2>
            <p className="mb-3">Base URL <code>{PUBLIC_BASE}</code></p>
            <table className="w-full text-[14px]">
              <tbody>
                {[["GET", "/models", "The models you can use."], ["GET", "/models/{id}", "One model."], ["POST", "/chat/completions", "Generate a reply to a conversation."]].map(([m, p, d]) => (
                  <tr key={p} className="border-t border-line"><td className="w-16 py-2 font-mono text-[12px] font-semibold">{m}</td><td className="py-2 font-mono text-[13px]">{p}</td><td className="py-2 text-dim">{d}</td></tr>
                ))}
              </tbody>
            </table>
          </section>

          <section id="params">
            <h2>Parameters</h2>
            <p className="mb-3">Request body for <code>POST /chat/completions</code>.</p>
            <dl className="border-t border-line">
              {PARAMS.map(([n, t, d]) => (
                <div key={n} className="grid gap-1 border-b border-line py-3 sm:grid-cols-[190px_1fr]">
                  <dt><code className="!bg-transparent !px-0 font-semibold">{n}</code><div className="text-[12px] text-dim">{t}</div></dt>
                  <dd className="text-[14px] leading-6">{d}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section id="reasoning">
            <h2>Reasoning</h2>
            <p>Lemon can think before it answers. <code>reasoning_effort</code> sets how long: low answers straight away, medium thinks briefly, high thinks longest. The thinking comes back as <code>reasoning_content</code> on the message (or on each streamed delta), separate from <code>content</code>, and is counted in <code>usage.completion_tokens_details.reasoning_tokens</code>.</p>
            <div className="mt-3"><Code lang="json">{`"message": {\n  "role": "assistant",\n  "reasoning_content": "13 × 17: 13 × 10 = 130, 13 × 7 = 91, so 221.",\n  "content": "221"\n}`}</Code></div>
          </section>

          <section id="streaming">
            <h2>Streaming</h2>
            <p>With <code>stream: true</code> the reply arrives as server-sent events: <code>chat.completion.chunk</code> objects, each on a <code>data:</code> line. Deltas carry <code>reasoning_content</code>, <code>content</code> or <code>tool_calls</code>. The last chunk has a <code>finish_reason</code>, and the stream ends with <code>data: [DONE]</code>.</p>
            <div className="mt-3"><Code lang="sse">{`data: {"object":"chat.completion.chunk","choices":[{"index":0,"delta":{"content":"Recursion is"},"finish_reason":null}]}\n\ndata: {"object":"chat.completion.chunk","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]`}</Code></div>
          </section>

          <section id="tools">
            <h2>Tools</h2>
            <p>Describe functions in <code>tools</code>. When Lemon wants one run, the reply has <code>finish_reason: "tool_calls"</code> and a <code>tool_calls</code> list. Run them, then send each result back as a <code>tool</code> message with the matching <code>tool_call_id</code>, and call again for the final answer. You can try the whole loop in the Playground.</p>
            <div className="mt-3"><Code lang="json">{`{"role": "tool", "tool_call_id": "call_8Fq…", "content": "{\\"temp_c\\": 18, \\"sky\\": \\"clear\\"}"}`}</Code></div>
          </section>

          <section id="errors">
            <h2>Errors and limits</h2>
            <p className="mb-3">Errors use the OpenAI shape: <code>{`{"error": {"message", "type", "param", "code"}}`}</code>. Each key can make 30 requests a minute.</p>
            <table className="w-full text-[14px]">
              <tbody>
                {ERRORS.map(([s, t, d]) => (
                  <tr key={s} className="border-t border-line align-top"><td className="w-14 py-2 font-mono text-[13px] font-semibold">{s}</td><td className="py-2 pr-4 font-mono text-[12.5px] whitespace-nowrap">{t}</td><td className="py-2 text-dim">{d}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
        </article>
        <nav aria-label="On this page" className="hidden xl:block">
          <div className="sticky top-6 flex flex-col gap-2 text-[13px]">
            <span className="text-[11px] tracking-[0.04em] text-dim uppercase">On this page</span>
            {TOC.map(([id, l]) => <a key={id} href={`#docs/${id}`} onClick={(e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }) }} className="text-dim no-underline hover:text-ink">{l}</a>)}
          </div>
        </nav>
      </div>
    </div>
  )
}

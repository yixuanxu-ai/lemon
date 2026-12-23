# Lemon website

The Lemon landing page and chat. Plain HTML, CSS and JS, with a 3D lemon in three.js.

- `public/` is the static site. GitHub Pages deploys it on every push to `main` (`.github/workflows/pages.yml`).
- `server.mjs` serves the site locally and runs the chat API (`/api/chat`, `/api/models`, `/api/health`), which talks to the model through Ollama.

## Run locally

```bash
npm install
node server.mjs            # http://localhost:8787
```

Env: `LEMON_OLLAMA` (default `http://127.0.0.1:11434`), `LEMON_MODEL` (default `lemon-1`), `PORT` (8787), `HOST` (127.0.0.1),
`LEMON_ALLOWED_ORIGINS` (sites allowed to call the API, e.g. your GitHub Pages URL).

## GitHub Pages + the model server

Pages only hosts static files, so the chat API runs on the Lemon server. Put that server's public URL in `public/config.json`
as `api_base`, and add the Pages URL to `LEMON_ALLOWED_ORIGINS` on the server.

three.js is vendored in `public/vendor/` (MIT, see `THREE-LICENSE`). Fonts: Anton, Inter, JetBrains Mono (SIL OFL).

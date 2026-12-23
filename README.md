# Lemon website

Landing page and chat for Lemon 1. React + Vite + Tailwind + [shadcn/ui](https://ui.shadcn.com), with a three.js lemon planet.

- `src/pages/landing.tsx`: landing page; `src/lib/lemon-scene.ts`: the 3D scene (planet, orbits, moon, starfield, phase lighting)
- `src/pages/chat.tsx`: chat UI; `src/lib/api.ts`: chat API client
- `server.mjs`: serves `dist/` and runs the chat API (`/api/chat`, `/api/models`, `/api/health`) against Ollama

## Develop

```bash
npm install
node server.mjs &          # API on :8787
npm run dev                # site on :5173, /api proxied to :8787
```

## Production

```bash
npm run build && node server.mjs      # http://localhost:8787
```

Env for `server.mjs`: `LEMON_OLLAMA` (default `http://127.0.0.1:11434`), `LEMON_MODEL` (default `lemon-1`), `PORT` (8787),
`HOST` (127.0.0.1), `LEMON_ALLOWED_ORIGINS` (sites allowed to call the API, e.g. the GitHub Pages URL).

## GitHub Pages

`.github/workflows/pages.yml` builds and deploys `dist/` on every push to `main`. Pages only hosts static files, so the chat
API runs on the Lemon server: put its public URL in `public/config.json` (`api_base`) and add the Pages URL to
`LEMON_ALLOWED_ORIGINS` there.

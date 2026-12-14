# Lets Shortly Now! (frontend)

React + Vite frontend for the URL shortener. See the [main README](../README.md) for the full project.

```bash
npm install
cp .env.example .env   # VITE_API_URL points at the backend
npm run dev            # http://localhost:5173
npm run lint           # oxlint
npm run build          # production build in dist/
```

Only variables starting with `VITE_` are exposed to the browser, so never put secrets in this `.env`.

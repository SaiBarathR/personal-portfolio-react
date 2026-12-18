# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh
# personal-portfolio-react

## GitHub data

The Projects and Activity pages read GitHub through a Netlify Function
(`netlify/functions/github.js`), so the token stays on the server. Private
repositories are counted but always shown as "Private repository", with no
name or link.

- Set `GIT_PERSONAL_KEY` in Netlify (Site configuration → Environment
  variables) and in a local `.env`. Do not prefix it with `VITE_` — that would
  bundle it into the browser code.
- Run locally with `npm start` (http://localhost:5173): the Vite dev server
  runs the function itself, reading the token from `.env`.
- `npm run dev` runs the real Netlify runtime instead (needs the Netlify CLI:
  `npm i -g netlify-cli`) and serves the site on http://localhost:8888.

## Caching

- Every hashed file under `/assets` is cached for a year as `immutable`,
  through a `_headers` file the build writes with each file's name
  (`vite.config.js`). Not an `/assets/*` rule: that would also cache the 404 for
  a missing name for a year. Live media (`/live/<project>/*`) and background videos
  (`/backgrounds/*`) keep their names across releases, so they get a day plus a
  week of stale-while-revalidate. Not `/live/*`: Netlify matches that against
  the `/live` page itself.
- A missing file under `/assets`, `/fonts`, `/live/<project>` or `/backgrounds`
  gets `public/404.html` with status 404 (`public/_redirects`), never
  `index.html`.
- The GitHub function's responses are cached on Netlify's durable CDN cache
  with stale-while-revalidate: 10 minutes for the current year, events and
  repos; a day for a past year's contributions. Errors are `no-store`.
- In the browser, `src/service/gitService.js` reuses an identical request for
  60 seconds.

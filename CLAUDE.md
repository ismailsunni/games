# CLAUDE.md — Games Project

A browser-based multi-game collection built with React 19, Vite, and Tailwind CSS. Deployed to GitHub Pages.

## Stack

- **React 19** + **Vite 7** (no TypeScript — plain JSX)
- **Tailwind CSS v3** (custom theme: `bg-paper`, `bg-canvas`, `text-ink`, `text-accent`, `font-display`, `font-body`)
- **GitHub Actions** for deployment (auto-deploys on push to `main`)
- **No router library** — path-based routing via custom `useRoute` hook

## Project Structure

```
src/
  App.jsx              # Route switcher (path → component)
  main.jsx             # React entry point
  index.css            # Tailwind base styles
  App.css
  hooks/
    useRoute.js        # Custom path router: useRoute() → { route, navigate }
  pages/
    GameList.jsx        # Home/hub — lists all games
    TicTacToe.jsx       # Configurable board (2×2–10×10), 3 AI difficulties
    TicTacToe3D.jsx     # 3-layer 3D board, 49 winning lines
    GinRummy.jsx        # Card game: draw/discard, sets+runs, knock ≤10
  utils/
    tictactoeAI.js      # AI logic: easyMove, mediumMove, hardMove
  assets/
    react.svg
```

## Routing

Path-based (`/games/semantika`) — no React Router. `useRoute` uses `history.pushState` and intercepts clicks on plain `<a href="/games/...">` links, so just write normal links. Old `#/...` URLs are redirected on load.

```js
const { route, navigate } = useRoute()
navigate('/games/tictactoe')   // route === '/tictactoe'
```

GitHub Pages has no SPA rewrites, so the `static-pages` plugin in `vite.config.js` emits `dist/<game>/index.html` for every entry in `src/data/games.js` (own title/description/canonical), plus `404.html` (fallback for deeper routes), `sitemap.xml` and `robots.txt`.

Routes: `/` (GameList), `/tictactoe`, `/tictactoe3d`, `/ginrummy`

## Adding a New Game

1. Create `src/pages/MyGame.jsx`
2. Add it to `App.jsx`:
   ```jsx
   if (route === '/mygame') return <MyGame />
   ```
3. Add an entry to `src/data/games.js` (`daily: true` puts it in the Daily puzzles row; `unavailable: "<reason>"` shows it greyed out with a request link; `category` drives the filter chips; `tile` is the card gradient):
   ```js
   { id: 'mygame', name: 'My Game', description: '...', emoji: '🎲', href: '/games/mygame', category: 'Puzzle', tile: 'from-sky-400 to-indigo-600' }
   ```
4. Page shell: `<header className="app-header px-4 py-3 flex items-center gap-3">` with `<HomeLink />` (`src/components/HomeLink.jsx`) as the way home; `back-link` (in `src/index.css`) is for going back to a parent screen. Pass the rules as `help={...}` to `AppHeader`: it adds a ❓ button that opens a "How to play" sheet (auto-opens on the first visit to each game). For stats, call `useRecord(id, date, over, score)` (`src/utils/stats.js`, date = null for practice, score = null for a loss) and put `<StatsButton id=... />` (`src/components/Stats.jsx`) in the header.

## AI (Tic-Tac-Toe)

`src/utils/tictactoeAI.js` exports three difficulty levels:

| Export | Strategy |
|---|---|
| `easyMove(squares, boardSize)` | Random valid move |
| `mediumMove(squares, boardSize, winLength)` | Threat-aware heuristic (win → block → fork → build) |
| `hardMove(squares, boardSize, winLength)` | Minimax (3×3 full; larger boards use alpha-beta + depth limit) |

AI always plays as `'O'`, human as `'X'`.

## Styling Conventions

Uses a custom Tailwind theme. Prefer existing tokens over raw colors:
- `bg-paper` / `bg-canvas` / `bg-white` for backgrounds
- `text-ink` / `text-ink/60` / `text-ink/40` for text
- `text-accent` / `border-accent` / `hover:border-accent` for highlights
- `font-display` (Bricolage Grotesque) for headings, `font-body` (Inter) for body text
- `app-header` / `back-link` component classes for page headers and back buttons
- Dark mode: `ink`/`paper`/`canvas`/`surface`/`accent` are CSS variables flipped by `.dark` on `<html>` (toggle on the home page, defaults to system). Prefer tokens (`bg-surface` over `bg-white`); legacy light utilities are remapped at the bottom of `src/index.css`

## Dev Commands

```bash
npm run dev       # Start dev server (Vite HMR)
npm run build     # Production build → dist/
npm run preview   # Preview built output locally
npm run lint      # ESLint
```

## Deployment

**DO NOT run `npm run deploy` manually.** Deployment is handled automatically by GitHub Actions.

- Push commits to `main` branch → GH Actions builds and deploys to GitHub Pages
- Workflow: `.github/workflows/deploy.yml`
- To deploy: `git push origin main` — that's it
- Version: `vite.config.js` defines `import.meta.env.VITE_VERSION` as `<short commit> · <build date>`. `<Version lang=... />` (`src/components/Version.jsx`) shows it with a "Check for update" button that applies a new deploy in place; it sits in every "How to play" sheet and the home page footer.
- Updates (PWA, `registerType: 'prompt'`): `UpdateToast` in `App.jsx` checks hourly and on refocus, shows "Update available", and applies a pending update on the next route change so games aren't interrupted.

## Notes

- No TypeScript — keep it plain JSX unless migrating intentionally
- No test suite currently
- Board state is flat arrays (`squares[i]`, index = `row * boardSize + col`)

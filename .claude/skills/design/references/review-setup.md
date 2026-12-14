# Tool for `/design review` in a terminal: Agentation or Playwright

Only for terminal and IDE sessions. On the web and in the desktop app, `/design review` uses artifacts and the browser pane, without any setup.

| | Agentation | Playwright |
|---|---|---|
| How the user comments | clicks elements in the running app, copies all comments, pastes them into Claude | draws boxes on screenshots, **Submit** sends them |
| Works with | React 18+ in the browser (`react-dom`) | every web app |
| In the project | one dev dependency and a few lines, dev server only | nothing (`scripts/ui-review.sh` runs a pinned version through `npx`) |
| Licence | PolyForm Shield: free to use, also commercially, but not to build a competing product | Apache-2.0 |

`scripts/ui-review.sh` uses Agentation if it's in `package.json`, and Playwright otherwise. So Playwright needs no setup. Apps
without a web UI (CLI, API, native mobile) have no design review.

## Setting up Agentation

1. `npm install -D agentation`. Don't add `agentation-mcp`: copy and paste works without a server and saves over 100 packages.
2. Mount it next to the app's root component. Vite (`src/main.tsx`):

   ```tsx
   // Toolbar for /design review: dev server only, and hidden from Playwright so tests and screenshots stay clean.
   const Agentation =
     import.meta.env.DEV && !navigator.webdriver
       ? lazy(() => import('agentation').then((m) => ({ default: m.Agentation })))
       : null;
   …
   <App />
   {Agentation && (
     <Suspense fallback={null}>
       <Agentation />
     </Suspense>
   )}
   ```

   Other bundlers: the same with `process.env.NODE_ENV === 'development'`. With server rendering, put it in a client
   component that mounts it after the first render. The condition must be decided at build time, or it ends up in production.
   If the app routes with the URL hash, add `useHashLocation`.
3. `npm run build`, then `scripts/ui-review.sh check` must end with `ready`. It also looks for Agentation in the production build.

# RecipeTempo

Cook at your own tempo — recipes as an editable, drag-and-resize timeline, with a live cook-along mode.

This is a standalone React + TypeScript app (no backend database — recipes are stored in your browser's `localStorage`). The only server-side piece is a single Vercel serverless function that fetches and parses a recipe URL's schema.org/JSON-LD data for the "Import from a URL" feature.

## Features

- Splash → home → recipe overview → live "Start cooking" flow
- Gantt-style timeline: steps in lanes (default 2), drag to move/retime, drag the bottom edge to resize
- Ingredients editor
- Import a recipe from a URL (e.g. bbcgoodfood.com) or from a previously-exported `.json` file
- Native JSON export/import — no account, no cloud database
- Live cook-along: a playhead moves through the timeline, with a chime + spoken alert one minute before the next step, plus pause/rewind/fast-forward and inline editing while paused

## Local development

```bash
npm install
npm run dev
```

This starts the Vite dev server for the frontend. The `/api/import-url` serverless function only runs in Vercel's environment, so to test recipe-URL imports locally, use the Vercel CLI instead:

```bash
npm install -g vercel
vercel dev
```

## Deploying to Vercel (free Hobby tier)

**Option A — Vercel CLI (fastest):**

```bash
npm install -g vercel
vercel login
vercel --prod
```

Follow the prompts (accept the defaults — it auto-detects Vite). That's it; you'll get a live `https://your-project.vercel.app` URL.

**Option B — GitHub + Vercel dashboard:**

1. Push this folder to a new GitHub repo.
2. Go to https://vercel.com/new, import the repo.
3. Leave the build settings as detected (Framework: Vite, Build Command: `npm run build`, Output Directory: `dist`).
4. Click Deploy.

No environment variables or database provisioning are required — everything needed is already in this repo.

## Project structure

```
src/
  base.css                 — design tokens + global styles
  App.tsx                  — routes
  lib/                      — recipe types, localStorage store, audio cues, ISO-duration parsing, JSON export
  components/
    ui/                     — small hand-built UI kit (Button, Input, Dialog, Popover, Tabs, ToggleGroup, FileDropzone)
    TimelineEditor.tsx      — the Gantt-style drag/resize timeline
    IngredientEditor.tsx
    RecipeCard.tsx
    ImportRecipeDialog.tsx
  pages/
    SplashPage.tsx
    RecipesHomePage.tsx
    RecipeOverviewPage.tsx
    RecipeLivePage.tsx
api/
  import-url.ts             — Vercel serverless function: fetches a URL, extracts schema.org Recipe JSON-LD
vercel.json                 — SPA rewrites (keeps /api/* working, everything else → index.html)
```

## Notes

- Data lives entirely in your browser's `localStorage` (key `recipetempo.recipes.v1`). Use Export/Import to move recipes between browsers or devices.
- Not every recipe site publishes schema.org Recipe JSON-LD, so import will occasionally fail with a clear message — you can always add the recipe by hand instead.

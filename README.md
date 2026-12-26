# ThumbCraft — YouTube Thumbnail Studio

ThumbCraft is a **100% static React + TypeScript + Vite** YouTube thumbnail studio engineered specifically for **GitHub Pages** and **GitHub Actions**. It runs directly in the browser with no Express server, no Node.js backend, no environment variables, and no exposed API keys.

## Features

- **Smart Concept Generator (No API Key Required)**: Generates 3 distinct layout blueprints (`Split-Left Hook`, `Center Impact`, `Editorial Lower`) with headlines, color palettes, composition guidance, and copyable image prompts based on your video hook and selected creator style.
- **Optional Live AI Backend**: Includes a built-in **AI Proxy** settings dialog where you can connect a custom HTTPS serverless endpoint (e.g., Cloudflare Worker, Vercel Function, or Netlify Function holding `GEMINI_API_KEY` server-side).
- **6 Bundled Studio Templates**: High-contrast photography for `Gaming`, `Football`, `Technology`, `Education`, `Vlogs`, and `Entertainment` — bundled via ES imports so they work on any GitHub Pages subpath (like `/thumbcraft/`).
- **Layered Canvas Editor**: HTML5 `<canvas>` editor with drag-and-drop positioning, center snap guides, undo/redo history, custom text fonts/outlines/pill backgrounds, shape overlays (rectangles, rounded labels, circles, arrows, gradient scrims), custom image uploads, solid/gradient backdrops with angle control, and brightness/contrast/saturation/blur/vignette filters.
- **Crisp PNG & JPG Exports**: Export native YouTube resolutions (`16:9` `1280×720`, `1:1` `1080×1080`, `9:16` `1080×1920`) with adjustable JPG quality.
- **Local Project Management**: Save, search, filter, sort, duplicate, quick-export, and delete projects in `localStorage`.
- **Pricing & Local Usage Tracker**: Clean pricing page with Monthly/Annual toggle, local usage meter with reset button, and feature comparison matrix.
- **Refresh-Safe Hash Routing**: Uses `#/create`, `#/editor`, `#/projects`, and `#/pricing` (plus a `public/404.html` redirect fallback) so refreshing any route on GitHub Pages never produces a 404 or blank screen.
- **In-Browser Source ZIP Download**: Click **Download ZIP** in the header anytime to download the complete GitHub-Pages-ready project archive (`thumbcraft-github-pages.zip`).

## Project Structure

```text
thumbcraft/
├── .github/
│   └── workflows/
│       └── deploy.yml          # GitHub Actions workflow for GitHub Pages
├── public/
│   └── 404.html                # Subpath-aware SPA fallback for GitHub Pages
├── src/
│   ├── assets/
│   │   └── images/             # 6 bundled studio photographs (ES imported)
│   ├── components/
│   │   ├── ApiIntegrationModal.tsx
│   │   ├── CreateView.tsx
│   │   ├── EditorView.tsx
│   │   ├── Footer.tsx
│   │   ├── Header.tsx
│   │   ├── PricingView.tsx
│   │   └── ProjectsView.tsx
│   ├── config/
│   │   └── plans.ts
│   ├── data/
│   │   └── templates.ts
│   ├── types/
│   │   └── index.ts
│   ├── utils/
│   │   ├── canvasMath.ts
│   │   ├── canvasMath.test.ts
│   │   ├── canvasRenderer.ts
│   │   ├── conceptEngine.ts
│   │   ├── conceptEngine.test.ts
│   │   ├── storage.ts
│   │   └── zipExporter.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .gitignore
├── index.html
├── package.json
├── README.md
├── tsconfig.json
└── vite.config.ts
```

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Verify Type-Checking, Tests, and Production Build

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

To test a GitHub Pages repository subpath locally:

```bash
VITE_BASE_PATH=/thumbcraft/ npm run build
```

## Deploying to GitHub Pages (GitHub Actions)

1. Unzip `thumbcraft-github-pages.zip` and enter the `thumbcraft/` folder.
2. Create a new repository on GitHub (for example, `thumbcraft`).
3. Push the files to the `main` branch:

```bash
git init
git add .
git commit -m "Initial ThumbCraft static site"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/thumbcraft.git
git push -u origin main
```

4. On GitHub, open **Settings → Pages**.
5. Under **Build and deployment → Source**, choose **GitHub Actions**.
6. Wait for the **Deploy ThumbCraft to GitHub Pages** workflow in the **Actions** tab to finish.
7. Your site will be live at `https://YOUR_USERNAME.github.io/thumbcraft/`.

The included `.github/workflows/deploy.yml` automatically sets `VITE_BASE_PATH`:
- For project repositories (`username.github.io/repo-name/`), it builds with `/repo-name/`.
- For user/organization root repositories (`username.github.io`), it builds with `/`.

## Optional: Connecting a Secure Live AI Backend

Because GitHub Pages serves static JavaScript to every visitor, **never put `GEMINI_API_KEY` or Stripe secret keys in frontend code**.

To add paid AI concept generation later:
1. Deploy a small serverless function (Cloudflare Worker, Vercel Function, or Netlify Function) that reads `GEMINI_API_KEY` from its encrypted environment secrets.
2. Expose `POST /concepts` with CORS enabled for your GitHub Pages domain, accepting:
   ```json
   { "prompt": "...", "style": "Technology", "aspectRatio": "16:9" }
   ```
   and returning:
   ```json
   {
     "concepts": [
       {
         "id": "c1",
         "title": "Split-Left Hook",
         "headline": "WORTH $999?",
         "subline": "HONEST TEST",
         "badgeText": "REVIEW",
         "primaryColor": "#4F46E5",
         "secondaryColor": "#0EA5E9",
         "textColor": "#FFFFFF",
         "accentColor": "#A5B4FC",
         "compositionNote": "...",
         "visualPrompt": "...",
         "layoutPreset": "split-left"
       }
     ]
   }
   ```
3. In ThumbCraft, click **AI Proxy** on the Create page (or **AI Backend Guide** in the footer) and paste your HTTPS endpoint URL. It is saved only in the user's browser `localStorage`.

# Publishing on Cloudflare Pages

The Pages project `phnom-penh-3d-map-gh` follows this GitHub repository. No build command is needed and the output folder is the repository root.

- Push to `v5-dev`: only the preview changes, https://v5-dev.phnom-penh-3d-map-gh.pages.dev
- Push to `main`: **production changes**, https://phnom-penh-3d-map-gh.pages.dev. GitHub Pages also publishes `main`.

## Preview an update
1. In `tools`: `npm run serve` in one window, `node test/ui.mjs desktop` in another.
2. Commit and `git push origin v5-dev`. The preview is ready after about a minute.

## Go live, after approval
1. Keep a way back: `git tag v4-final origin/main`, then `git push origin v4-final`.
2. Merge `v5-dev` into `main` with a pull request.
3. Open the production address and check search, a bridge and a phone.

To go back: Cloudflare dashboard, Workers & Pages, the project, Deployments, choose the last version 4 deployment, Rollback.

## Good to know
- `_headers` sets caching. Tiles are kept for a year. Their address carries the data version from `data/index.json`, so new data shows at once.
- `404.html` must stay. Without it Cloudflare answers missing files with the home page.
- Pages allows 25 MB per file. The largest file here is 1.3 MB.

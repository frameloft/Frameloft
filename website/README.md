# Frameloft website

The public website for Frameloft: one static page (`index.html`, `style.css`, `main.js`) with screenshots in `img/` and the promo video in `media/`. There is no build step.

## Preview locally

```bash
cd website
python3 -m http.server 8000   # then open http://localhost:8000
```

## Hosting on Cloudflare Pages

The site is set up once in the Cloudflare dashboard and then redeploys itself whenever `website/` changes on `main`.

1. In the Cloudflare dashboard, open **Workers & Pages → Create → Pages → Connect to Git**.
2. Sign in to GitHub when asked and give Cloudflare access to the `frameloft/Frameloft` repository.
3. Choose the repository and set:
   - Project name: `frameloft` (the site appears at `frameloft.pages.dev`)
   - Production branch: `main`
   - Framework preset: **None**
   - Build command: *(leave empty)*
   - Build output directory: `website`
4. Click **Save and Deploy**.
5. Optional, under the project's **Settings → Build → Build watch paths**: include only `website/*`, so changes to the app don't redeploy the site.

Pull requests that change `website/` get their own preview address from Cloudflare.

### Your own domain

Once you own a domain (for example `frameloft.app` or `frameloft.co.uk`), open the Pages project, go to **Custom domains → Set up a custom domain**, and follow the steps. If the domain is registered with Cloudflare, it's connected in one click. Then change `og:image` in `index.html` to the full address (`https://<domain>/img/social.jpg`) so link previews show the picture.

## Files

- `_headers`: security headers and caching, read by Cloudflare Pages.
- `img/`: screenshots taken from the Frameloft 2.1 promo video (1440 × 810 WebP), the app icon and the link-preview picture (`social.jpg`).
- `media/frameloft-promo.mp4`: the promo video at 720p, served from the site itself so visitors aren't tracked by a video service.

Download buttons use `https://github.com/frameloft/Frameloft/releases/latest/download/<file>`, so they always fetch the newest release; installer file names must stay the same in `release.yml`.

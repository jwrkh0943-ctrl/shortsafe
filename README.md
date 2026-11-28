# ShortSafe — Safe Zone & Hook Previewer

A single-page, 100% client-side web tool for short-form creators. It overlays the
YouTube Shorts, TikTok, Instagram Reels and Naver Clip interfaces on a 9:16 video
or image, tests a hook and caption against the safe area, and exports a transparent
1080×1920 PNG guide for CapCut / Premiere / DaVinci.

Live: https://jwrkh0943-ctrl.github.io/shortsafe/

---

## Files

```
short-safe-tool/
├── index.html              main tool + landing page (SEO copy, FAQ, affiliate slots, kit promo)
├── privacy.html            privacy policy (required before AdSense)
├── terms.html              terms of use
├── assets/
│   ├── css/styles.css      design system + all layouts
│   ├── js/app.js           overlay engine, canvas, text tester, PNG export
│   ├── favicon.svg
│   ├── og-image.png        1200×630 social card
│   ├── sample-kitchen.jpg  built-in demo frame (941×1672)
│   └── sample-product.jpg  built-in demo frame
├── robots.txt
├── sitemap.xml
├── .nojekyll               tells GitHub Pages to serve files as-is
└── digital-product-plan.md product spec for the $15 Gumroad kit (not part of the site)
```

No build step, no dependencies. Open the folder with any static server, or push it
to GitHub Pages / Cloudflare Pages / Netlify.

## Local preview

```bash
cd short-safe-tool
python3 -m http.server 8080
# http://localhost:8080
```

(`file://` also works, but a local server matches the deployed environment.)

## Safe-zone values used

| Platform | Top | Bottom | Left | Right | Safe box |
|---|---|---|---|---|---|
| YouTube Shorts | 288 | 672 | 48 | 192 | 840 × 960 |
| TikTok | 240 | 660 | 120 | 120 | 840 × 1020 |
| Instagram Reels | 269 | 672 | 65 | 65 | 950 × 979 |
| Naver Clip (guide) | 240 | 600 | 80 | 180 | 820 × 1080 |

Shorts / TikTok / Reels are the 9:16 ad margins published by Google, TikTok and Meta
(cross-checked November 2026), which are conservative for organic posts. Naver
publishes no spec, so that row is a measured guide. Every value is editable in the
tool and persists per platform in localStorage.

## Before going live (checklist)

1. **Domain in meta tags** — search `jwrkh0943-ctrl.github.io/shortsafe` in
   `index.html`, `privacy.html`, `terms.html`, `sitemap.xml`, `robots.txt` and
   `assets/js/app.js`, then replace with the custom domain when one exists
   (canonical, OG, Twitter, JSON-LD, sitemap, spec copy).
2. **Affiliate URLs** — the three cards in `index.html` (`data-aff="elevenlabs"`,
   `vidiq`, `opus`) currently point at the vendors' home pages. Replace each
   `href` with your affiliate link. Keep `rel="noopener sponsored"` and the
   disclosure line.
3. **Kit link** — set `KIT_URL` at the top of `assets/js/app.js` to the Gumroad
   product URL. Until it is set the CTA reads "Kit launching soon" and is inert.
4. **Email** — `hello@shortsafe.app` appears in the footer and legal pages;
   replace with a real inbox.
5. **AdSense** — after approval, paste the AdSense script in `<head>` and put ad
   units in the affiliate section. There is no analytics or tracking code right now.
6. **OG image** — regenerate `assets/og-image.png` if the headline or domain changes.

## Deploying

GitHub Pages (current):
```bash
cd short-safe-tool
git init -b main
git add .
git commit -m "ShortSafe v1"
git remote add origin git@github.com:USER/shortsafe.git
git push -u origin main
# Settings → Pages → Source: Deploy from a branch → main / (root)
```

Cloudflare Pages: create a project, upload the folder (or connect the repo), leave
the build command empty and the output directory as `/`.

## QA notes

Verified in headless Chrome 159 at 1280×900, 768×1024 and 390×844:
layout, all four overlays, video and image upload, toggles, drag-to-test,
margin editing, PNG export (tinted and lines-only), keyboard focus states, and
the text tester's warning state. No console errors; no horizontal overflow at
390 or 768. Review screenshots live in `downloads/shortsafe-qa/` (outside this folder).

## Licence

Site code: MIT for your own use. Platform names and interface representations
belong to their owners; ShortSafe is not affiliated with any of them.

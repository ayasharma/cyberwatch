# CyberWatch

CyberWatch is a student-led dashboard for exploring countries mentioned in cybersecurity reporting. Select a country on the map, in the country menu, or in the ranked chart to filter the latest headlines. **View all news** carries that selection to the searchable News page. Resources and About complete the main navigation.

## Run locally

Use Node.js 24.x to match the production engine. The app also ran locally during development on Node.js 26. The project uses Node built-ins, browser JavaScript, HTML, CSS and a vendored SAX XML parser. No build step, mapping service or API key is required.

```sh
cd ~/Documents/ChatGPT/cyberwatch
npm test
npm run dev
```

Open http://127.0.0.1:3000. If another server already occupies that port, use `PORT=3001 npm run dev` and open http://127.0.0.1:3001. Press Control-C in the server terminal to stop it. The automated suite uses synthetic records and runs offline. Live news requires outbound HTTPS.

## News and geographic data

- The default provider fetches the UK National Cyber Security Centre’s [News](https://www.ncsc.gov.uk/api/1/services/v1/news-rss-feed.xml) and [Blog](https://www.ncsc.gov.uk/api/1/services/v1/blog-post-rss-feed.xml) RSS feeds. Both belong to one publisher. Contains NCSC public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
- The server cleans article URLs, removes tracking parameters, deduplicates URLs, classifies topics and sorts by publication date. The interface displays metadata and links to original reporting. Available descriptions are used for classification and omitted from the API response.
- Country matching uses English region names from JavaScript’s Intl data, IANA time zone country codes, and a local alias list. It searches titles and descriptions, prioritizes longer phrases, and checks the case of acronyms. Bare ambiguous terms such as Georgia are skipped. Each article contributes at most once per country. Counts for several countries can therefore sum to more than the article total.
- Country mentions measure the selected feeds’ editorial coverage. English-language and UK publisher bias, missing descriptions, unrecognized aliases and ambiguous references limit interpretation. Multiple articles may describe the same event.
- The bundled map in `public/assets/data/world.json` contains 177 country and territory geometries converted from [Natural Earth Admin 0, 1:110m](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_admin_0_countries.geojson) into rounded equirectangular SVG paths. [Natural Earth terms](https://www.naturalearthdata.com/about/terms-of-use/) place the data in the public domain. Some small territories are absent at this scale. Countries mentioned in the news remain selectable even when they lack a map shape.
- When the map asset is unavailable, the selector, ranking and headlines still work. A failed feed produces a warning. If all feeds fail, the interface offers a retry. The displayed retrieval time belongs to the returned sample.

## Environment

The default RSS configuration works without an environment file. For optional GNews access, copy `.env.example` to `.env.local` and set values there. For hosting, enter secrets in the hosting provider’s environment settings.

| Variable | Purpose |
| --- | --- |
| NEWS_PROVIDER | Defaults to RSS. Set to gnews to request GNews. |
| GNEWS_API_KEY | Server-side API key for optional GNews access. |
| GNEWS_PUBLIC_USE_CONFIRMED | Set true only after confirming your plan permits the intended public display. Public mode otherwise falls back to RSS. |
| GNEWS_MAX_ARTICLES | Requested sample size, default 10. The server enforces its configured cap. |
| GNEWS_DELAY_HOURS | Displayed configured provider delay, default 12 hours. Set it to match your plan. |
| PORT | Local preview port, default 3000. |

## GitHub and Vercel

When ready to upload, create an empty GitHub repository and run the following in the project root. Replace YOUR-ACCOUNT with the repository owner. Review the staged filenames before committing. The existing .gitignore excludes local environment files.

```sh
git init -b main
git add .
git diff --cached --name-only
git commit -m "Build CyberWatch country news dashboard"
git remote add origin https://github.com/YOUR-ACCOUNT/cyberwatch.git
git push -u origin main
```

For a later deployment, import the repository in Vercel. Use the repository root, framework preset **Other**, output directory **public**, no build command and Node.js **24.x**. The root-level `api/news.js` exports the Node serverless handler and imports the server libraries in `lib/`. Static assets and the map are served from `public/`. The development server is local-only. `vercel.json` configures static output and response headers. RSS deployments need no environment variables.

After deploying, check the homepage and /api/news, then select a country and follow View all news. The Vercel CDN can cache a successful sample for 30 minutes with a further 10-minute stale-while-revalidate window.

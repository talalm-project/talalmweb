# TalaLM Web

The web frontend for TalaLM

## Tech Stack

* [`esbuild`](https://esbuild.github.io/)
* [`react-bootstrap`](https://react-bootstrap.netlify.app/)
* [`dotenv`](https://github.com/motdotla/dotenv)
* [`postcss`](https://github.com/postcss/postcss)
* [`sass`](https://sass-lang.com/)
* [`axios`](https://github.com/axios/axios)
* [`react-markdown`](https://github.com/remarkjs/react-markdown)


## Setup

Start the Rails API and worker from the parent workspace. For a separate web development process, run the following in this directory with Node 24.

```sh
npm ci
test -f .env || cp .env.dist .env
npm run start
```

Open http://localhost:8000. The dev server listens on all interfaces for Docker Compose. To restrict it to the local machine or change the port, run `HOST=127.0.0.1 PORT=8080 npm run dev`.

Both modes require `API_BASE_URL`, `API_VERSION`, `TOKEN_BEARER` and `CURRENT_USER` in the environment or `.env`. These values are compiled into browser code, so keep secrets out of them. The default API URL is http://localhost:3000. Restart the dev server after changing the environment or HTML template.

## Build commands

| Command | Behavior |
| --- | --- |
| `npm start` or `npm run dev` | Serve `build/dev/` with source maps and reload the browser after JS or SCSS changes. |
| `npm run watch` | Rebuild `build/dev/` with source maps for a separate static server. |
| `npm run build` | Generate minified bundles and hashed assets in `build/production/` without source maps. |

Deploy the contents of `build/production/` at the site root. The Docker image copies this directory into nginx. Each production build replaces its assets directory. Old bundles in `public/assets/` and `public/index.html` are no longer used.

## Settings and routing

The application uses hash routing. Sign in and open Settings to configure the inference and embedding services independently. Each administrator can save and test the global endpoints. Old connector and local model links redirect to Settings. Changing embedding parameters requires confirmation when files need reindexing. The worker must be running to finish reindexing and compile papers.

## Browser regressions

Run `npm run test:workspace` with a local development stack running. This uses Playwright Core with an existing Chromium installation. Set CHROMIUM_PATH to the browser executable if chromium is outside PATH. The default web and API addresses are http://localhost:8000 and http://localhost:3000. Override WEB_URL and API_BASE_URL together to match the running build. TEST_EMAIL and TEST_PASSWORD default to the local development seed credentials.

The tests create temporary notebooks and papers and remove them after each case. They exercise real login, file access and autosave, simulate a provider timeout and reindex failure, and delay a paper read to test out-of-order responses. No configured provider is required.

## Clone for a new project

Use this repo as a starting point for your own project named `myprojectweb`.

```bash
git clone <REPO_URL> myprojectweb
cd myprojectweb
rm -rf .git
git init
```

## Upgrading all packages

Run first `npm-check-updates`:

```bash
npx npm-check-updates -u
```

Confrim updates then run `npm install`.

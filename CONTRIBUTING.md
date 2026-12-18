# Working on the portfolio

Use Node.js 24 to match CI. From the repository root, install dependencies and start the development server.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Stop the development server before building or running the tests.

## Check a change

Install the browsers once and repeat this step when Playwright changes. On Linux, add `--with-deps` after `install` to include system libraries.

```sh
npx playwright-core install chromium webkit
```

Run lint and test both browsers against one production build.

```sh
npm run lint
npm test && BROWSER=webkit node --test scripts/portfolio.test.cjs
```

`npm test` builds the site and tests Chromium. Use `BROWSER=webkit npm test` for WebKit alone. Each suite starts a local server on a free port and shuts it down afterward.

To test a running server, use `PORT=3000 node --test scripts/portfolio.test.cjs` with its port.

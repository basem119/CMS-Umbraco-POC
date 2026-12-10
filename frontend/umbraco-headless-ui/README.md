# umbraco-headless-ui

Angular 22 frontend of the Umbraco Headless CMS POC. See the [root README](../../README.md) and [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md).

```bash
npm install
npm start                    # http://localhost:4200 (expects Umbraco on http://localhost:5100)
npm run build                # production build -> dist/umbraco-headless-ui
npx ng test --watch=false    # unit tests (Vitest)
```

The API URLs are configured in `src/environments/environment*.ts`.

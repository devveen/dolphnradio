# Offline preview

Runs the real Dolphn Radio pages and stylesheet without the server, the
database or real sign-in, so every flow can be tested and screenshotted
anywhere, including the desk with a test admin.

What is real: every route component, every component in `src/components`, the
server functions' own validators and handlers in `src/lib`, `src/styles.css`
compiled with Tailwind, the audio and files in `public/`.

What is stood in for (in `shims/`):

- `@tanstack/react-router`: routes, loaders, search params, links, head tags.
- `@tanstack/react-start`: a server function runs in the page, with its input
  and result passed through JSON like the wire.
- `@/lib/db`: an in-memory store saved in localStorage. It answers exactly the
  SQL the server functions send and throws on any query it does not know, so
  a changed query fails loudly here until the shim learns it.
- Sign-in: `window.__harness.signInAdmin()` signs in `desk@dolphnradio.test`,
  which the preview build puts on the admin list. On `/login`, Google signs in
  the test admin and X a non-admin member.

Not covered here: server rendering, real Postgres, real OAuth, the Grok
platform's share cards. `npm run dev` covers those.

## Use

```sh
npm install --no-save esbuild         # once; the app itself does not need it
node tools/offline-preview/build.mjs  # writes .preview/
node tools/offline-preview/serve.mjs  # http://127.0.0.1:8090
npx playwright install chromium       # once, for the tests and screenshots
npm run test:e2e                      # 38 browser tests
node tools/offline-preview/shoot.mjs  # screenshots/ of every page
```

In the browser console: `__harness.seed()` loads test data (example.test
addresses), `__harness.reset()` empties it, `__harness.signInAdmin()`,
`__harness.signInMember()`, `__harness.signOut()`.

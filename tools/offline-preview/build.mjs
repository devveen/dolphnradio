// Offline preview build: node tools/offline-preview/build.mjs [projectRoot] [outDir]
// Bundles the real pages with esbuild and compiles src/styles.css with Tailwind.
// Needs esbuild, which the app itself does not: `npm install --no-save esbuild`.
import { build } from "esbuild";
import { compile } from "tailwindcss";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, cpSync, statSync } from "node:fs";
import { join, dirname, resolve, relative } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const srcRoot = resolve(process.argv[2] ?? join(here, "../.."));
const out = resolve(process.argv[3] ?? join(srcRoot, ".preview"));
const require = createRequire(join(here, "package.json"));
mkdirSync(out, { recursive: true });

const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const srcFiles = walk(join(srcRoot, "src"));
const routeFiles = walk(join(srcRoot, "src/routes")).filter((f) => /\.tsx$/.test(f) && !f.endsWith("__root.tsx"));

// 1. CSS: the project's styles.css compiled with Tailwind v4 against class candidates in src.
const twDir = dirname(require.resolve("tailwindcss/package.json"));
const css = readFileSync(join(srcRoot, "src/styles.css"), "utf8");
const compiler = await compile(css, {
  base: join(srcRoot, "src"),
  loadStylesheet: async (id, base) => {
    const file = id === "tailwindcss" ? join(twDir, "index.css") : id.startsWith("tailwindcss/") ? join(twDir, id.slice(12)) : resolve(base, id);
    return { path: file, base: dirname(file), content: readFileSync(file, "utf8") };
  },
});
const candidates = new Set();
for (const f of srcFiles.filter((f) => /\.(tsx?|css)$/.test(f))) {
  for (const t of readFileSync(f, "utf8").split(/[\s"'`{}<>]+/)) if (t && t.length < 80) candidates.add(t);
}
writeFileSync(join(out, "app.css"), compiler.build([...candidates]));

// 2. JS bundle: real src with stand-ins for packages that are not installed here.
const shims = join(here, "shims");
const alias = {
  "@tanstack/react-router": join(shims, "router.tsx"),
  "@tanstack/react-start": join(shims, "start.ts"),
  "lucide-react": join(shims, "lucide.tsx"),
  "@radix-ui/react-slot": join(shims, "slot.tsx"),
  "@/lib/db": join(shims, "db.ts"),
  "@/lib/auth/client": join(shims, "auth.ts"),
  "@/lib/auth/use-current-user": join(shims, "auth.ts"),
  "@/lib/auth/admin-middleware": join(shims, "auth.ts"),
  "@/lib/auth/middleware": join(shims, "auth.ts"),
};
const plugin = {
  name: "dolphn-preview",
  setup(b) {
    b.onResolve({ filter: /^virtual:/ }, (a) => ({ path: a.path, namespace: "virtual" }));
    b.onLoad({ filter: /.*/, namespace: "virtual" }, (a) => {
      if (a.path === "virtual:routes") return { contents: routeFiles.map((f, i) => `import { Route as R${i} } from ${JSON.stringify(f)};`).join("\n") + `\nexport const routes = [${routeFiles.map((_, i) => `R${i}`).join(",")}];`, resolveDir: srcRoot, loader: "ts" };
      const nf = join(srcRoot, "src/components/not-found.tsx");
      return existsSync(nf)
        ? { contents: `export { NotFound as default } from ${JSON.stringify(nf)};`, resolveDir: srcRoot, loader: "tsx" }
        : { contents: `export default function NotFound(){ return <p>Not Found</p>; }`, resolveDir: srcRoot, loader: "tsx" };
    });
    b.onResolve({ filter: /.*/ }, (a) => {
      if (alias[a.path]) return { path: alias[a.path] };
      if (a.path.startsWith("@/")) {
        const base = join(srcRoot, "src", a.path.slice(2));
        for (const ext of ["", ".ts", ".tsx", "/index.ts"]) if (existsSync(base + ext) && statSync(base + ext).isFile()) return { path: base + ext };
      }
      if (/^(react|react-dom|clsx|tailwind-merge|class-variance-authority|zod|scheduler)(\/|$)/.test(a.path)) {
        return { path: require.resolve(a.path) };
      }
      return undefined;
    });
    // articles.ts reads markdown with import.meta.glob; inline the files instead.
    b.onLoad({ filter: /src\/lib\/articles\.ts$/ }, (a) => {
      const dir = join(dirname(a.path), "../content/articles");
      const files = Object.fromEntries(readdirSync(dir).filter((n) => n.endsWith(".md")).map((n) => [`../content/articles/${n}`, readFileSync(join(dir, n), "utf8")]));
      const text = readFileSync(a.path, "utf8").replace(/import\.meta\.glob\([\s\S]*?\}\)/, JSON.stringify(files));
      return { contents: text, loader: "ts" };
    });
  },
};
await build({
  entryPoints: [join(here, "main.tsx")],
  bundle: true,
  outfile: join(out, "app.js"),
  format: "esm",
  jsx: "automatic",
  sourcemap: true,
  plugins: [plugin],
  define: { "import.meta.env": JSON.stringify({ VITE_ADMIN_EMAILS: "desk@dolphnradio.test", VITE_AUTH_ENABLED: "true", DEV: true }), "process.env.NODE_ENV": '"development"' },
  logLevel: "warning",
});
cpSync(join(srcRoot, "public"), join(out, "public"), { recursive: true });
writeFileSync(join(out, "index.html"), `<!doctype html><html lang="en" class="antialiased"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#0a0a0a"><link rel="icon" type="image/svg+xml" href="/favicon.svg"><link rel="stylesheet" href="/app.css"><title>Dolphn Radio Club</title></head><body><div id="root"></div><script type="module" src="/app.js"></script></body></html>`);
console.log("built", relative(here, out));

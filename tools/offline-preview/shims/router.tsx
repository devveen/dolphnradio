/**
 * Preview stand-in for @tanstack/react-router: file routes, loaders, search
 * params, Link with active state, navigate, invalidate, redirect and head().
 * Only what the Dolphn Radio pages use.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ReactNode,
} from "react";

type AnyOptions = {
  validateSearch?: (search: Record<string, unknown>) => Record<string, unknown>;
  loader?: (ctx: { params: Record<string, string> }) => unknown;
  head?: (ctx: { loaderData: unknown; params: Record<string, string> }) => HeadSpec;
  beforeLoad?: (ctx: { params: Record<string, string> }) => void;
  component?: () => ReactNode;
};
type HeadSpec = { meta?: Record<string, string>[]; links?: Record<string, string>[] };

export type RouteDef = {
  path: string;
  options: AnyOptions;
  useLoaderData: () => any;
  useSearch: () => any;
  useParams: () => any;
  useNavigate: () => Navigate;
};

export const registry: RouteDef[] = [];

type Match = {
  route: RouteDef;
  pathname: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
  loaderData: unknown;
};

type NavOpts = {
  to?: string;
  params?: Record<string, string>;
  search?: Record<string, unknown> | ((prev: Record<string, unknown>) => Record<string, unknown>);
  replace?: boolean;
  resetScroll?: boolean;
};
type Navigate = (opts: NavOpts) => Promise<void>;

type RouterApi = {
  match: Match | null;
  navigate: Navigate;
  invalidate: () => Promise<void>;
  pending: boolean;
};

const RouterCtx = createContext<RouterApi | null>(null);

function useApi() {
  const api = useContext(RouterCtx);
  if (!api) throw new Error("Router context missing");
  return api;
}

function makeRoute(path: string, options: AnyOptions): RouteDef {
  const route: RouteDef = {
    path,
    options,
    useLoaderData: () => useApi().match?.loaderData,
    useSearch: () => useApi().match?.search ?? {},
    useParams: () => useApi().match?.params ?? {},
    useNavigate: () => useApi().navigate,
  };
  registry.push(route);
  return route;
}

export function createFileRoute(path: string) {
  return (options: AnyOptions) => makeRoute(path, options);
}

export function createRootRoute(options: AnyOptions) {
  return { options };
}

export function redirect(opts: NavOpts) {
  return { __redirect: true, ...opts };
}

function patternOf(path: string) {
  // "/articles/$slug" -> /^\/articles\/([^/]+)$/ ; "/journal/" -> /journal
  const clean = path.length > 1 ? path.replace(/\/$/, "") : path;
  const names: string[] = [];
  const source = clean
    .split("/")
    .map((part) => {
      if (part.startsWith("$")) {
        names.push(part.slice(1));
        return "([^/]+)";
      }
      return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    })
    .join("/");
  return { regex: new RegExp(`^${source || "/"}$`), names };
}

function findRoute(pathname: string) {
  const clean = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  for (const route of registry) {
    const { regex, names } = patternOf(route.path);
    const hit = clean.match(regex);
    if (hit) {
      const params: Record<string, string> = {};
      names.forEach((name, i) => (params[name] = decodeURIComponent(hit[i + 1])));
      return { route, params };
    }
  }
  return null;
}

export function buildHref(to: string | undefined, params?: Record<string, string>, search?: Record<string, unknown>) {
  let path = to ?? window.location.pathname;
  for (const [key, value] of Object.entries(params ?? {})) {
    path = path.replace(`$${key}`, encodeURIComponent(value));
  }
  if (path.length > 1) path = path.replace(/\/$/, "");
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(search ?? {})) {
    if (value === undefined || value === null) continue;
    qs.set(key, typeof value === "string" ? value : JSON.stringify(value));
  }
  const q = qs.toString();
  return q ? `${path}?${q}` : path;
}

function readSearch(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  new URLSearchParams(window.location.search).forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

function applyHead(spec: HeadSpec | undefined) {
  const meta = spec?.meta ?? [];
  const title = meta.find((m) => "title" in m)?.title;
  document.title = title ?? "Dolphn Radio Club";
  const set = (name: string, content: string | undefined) => {
    let el = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
    if (!content) {
      el?.remove();
      return;
    }
    if (!el) {
      el = document.createElement("meta");
      el.name = name;
      document.head.appendChild(el);
    }
    el.content = content;
  };
  set("description", meta.find((m) => m.name === "description")?.content);
  set("robots", meta.find((m) => m.name === "robots")?.content);
  const canonical = spec?.links?.find((l) => l.rel === "canonical")?.href;
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) link?.remove();
  else {
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = canonical;
  }
}

export function RouterProvider({ children, notFound }: { children: ReactNode; notFound: () => ReactNode }) {
  const [match, setMatch] = useState<Match | null>(null);
  const [pending, setPending] = useState(true);
  const [missing, setMissing] = useState(false);
  const loadId = useRef(0);
  const matchRef = useRef<Match | null>(null);
  matchRef.current = match;

  const load = useCallback(async (opts: { scroll: boolean; force?: boolean }): Promise<void> => {
    const id = ++loadId.current;
    const found = findRoute(window.location.pathname);
    if (!found) {
      setMissing(true);
      setPending(false);
      setMatch(null);
      document.title = "Not found — Dolphn Radio Club";
      return;
    }
    setMissing(false);
    const { route, params } = found;
    try {
      route.options.beforeLoad?.({ params });
    } catch (thrown) {
      const r = thrown as NavOpts & { __redirect?: boolean };
      if (r && r.__redirect) {
        window.history.replaceState(null, "", buildHref(r.to, r.params, r.search as Record<string, unknown>));
        return load(opts);
      }
      throw thrown;
    }
    const raw = readSearch();
    const search = route.options.validateSearch ? route.options.validateSearch(raw) : raw;
    const sameRoute = matchRef.current?.pathname === window.location.pathname;
    let loaderData = sameRoute ? matchRef.current?.loaderData : undefined;
    if (!sameRoute || opts.force) {
      setPending(true);
      loaderData = route.options.loader ? await route.options.loader({ params }) : undefined;
    }
    if (id !== loadId.current) return;
    setMatch({ route, pathname: window.location.pathname, params, search, loaderData });
    setPending(false);
    applyHead(route.options.head?.({ loaderData, params }));
    if (opts.scroll) window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    void load({ scroll: false, force: true });
    const onPop = () => void load({ scroll: false });
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [load]);

  const navigate = useCallback<Navigate>(
    async (opts) => {
      const prevSearch = matchRef.current?.search ?? {};
      const search = typeof opts.search === "function" ? opts.search(prevSearch) : opts.search;
      const href = buildHref(opts.to, opts.params, search);
      const samePath = new URL(href, window.location.origin).pathname === window.location.pathname;
      if (opts.replace) window.history.replaceState(null, "", href);
      else window.history.pushState(null, "", href);
      await load({ scroll: opts.resetScroll !== false, force: !samePath });
    },
    [load],
  );

  const invalidate = useCallback(async () => {
    await load({ scroll: false, force: true });
  }, [load]);

  const api = useMemo(() => ({ match, navigate, invalidate, pending }), [match, navigate, invalidate, pending]);
  return (
    <RouterCtx.Provider value={api}>
      {missing ? notFound() : children}
    </RouterCtx.Provider>
  );
}

export function Outlet() {
  const { match } = useApi();
  if (!match?.route.options.component) return null;
  const Component = match.route.options.component as () => ReactNode;
  return <Component key={match.pathname} />;
}

export function useRouter() {
  const api = useApi();
  return { invalidate: api.invalidate, navigate: api.navigate };
}

export function useNavigate() {
  return useApi().navigate;
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  to?: string;
  params?: Record<string, string>;
  search?: Record<string, unknown>;
  activeOptions?: { exact?: boolean };
  children?: ReactNode;
};

export function Link({ to, params, search, activeOptions, onClick, children, ...rest }: LinkProps) {
  const api = useApi();
  const href = buildHref(to, params, search);
  const target = new URL(href, window.location.origin).pathname;
  const here = api.match?.pathname ?? window.location.pathname;
  const active = activeOptions?.exact
    ? here === target
    : target === "/"
      ? here === "/"
      : here === target || here.startsWith(`${target}/`);
  return (
    <a
      {...rest}
      href={href}
      data-status={active ? "active" : undefined}
      aria-current={active ? "page" : undefined}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || rest.target === "_blank") return;
        event.preventDefault();
        void api.navigate({ to, params, search });
      }}
    >
      {children}
    </a>
  );
}

export function HeadContent() {
  return null;
}
export function Scripts() {
  return null;
}

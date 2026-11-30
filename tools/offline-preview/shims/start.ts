/**
 * Preview stand-in for @tanstack/react-start server functions. The real
 * validator and handler code runs in the page; results go through a JSON round
 * trip like the wire, and thrown errors keep their message like the real
 * client does. A short delay keeps pending states visible.
 */
type Mw = { run: (context: Record<string, unknown>) => Promise<Record<string, unknown>> };

const calls: { name: string; ok: boolean }[] = [];
(globalThis as { __serverCalls?: typeof calls }).__serverCalls = calls;

function delay() {
  const ms = Number(globalThis.localStorage?.getItem("harness-latency") ?? 120);
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createServerFn(_opts?: { method?: string }) {
  let middlewares: Mw[] = [];
  let validate: ((input: unknown) => unknown) | null = null;
  const builder = {
    middleware(list: Mw[]) {
      middlewares = list;
      return builder;
    },
    validator(fn: (input: unknown) => unknown) {
      validate = fn;
      return builder;
    },
    inputValidator(fn: (input: unknown) => unknown) {
      validate = fn;
      return builder;
    },
    handler<T>(fn: (ctx: { data: any; context: any }) => Promise<T> | T) {
      const call = async (arg?: { data?: unknown }) => {
        await delay();
        try {
          // The wire: the client's input is serialised before the server sees it.
          const input = arg?.data === undefined ? undefined : JSON.parse(JSON.stringify(arg.data));
          let context: Record<string, unknown> = {};
          for (const mw of middlewares) context = await mw.run(context);
          const data = validate ? validate(input) : input;
          const result = await fn({ data, context });
          calls.push({ name: fn.name || "fn", ok: true });
          return result === undefined ? result : (JSON.parse(JSON.stringify(result)) as T);
        } catch (error) {
          calls.push({ name: fn.name || "fn", ok: false });
          throw new Error(error instanceof Error ? error.message : String(error));
        }
      };
      return call as (arg?: { data?: any }) => Promise<T>;
    },
  };
  return builder;
}

export function createMiddleware() {
  throw new Error("createMiddleware is replaced in the preview");
}

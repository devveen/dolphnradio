import { createMiddleware } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

/**
 * Server functions that only the club desk may call: reading member emails,
 * publishing, editing and removing articles. Builds on `authMiddleware` (signed
 * in, same-site) and then checks the caller's verified email against the admin
 * allowlist. Throws for anyone else.
 */
export const adminMiddleware = createMiddleware({ type: "function" })
  .middleware([authMiddleware])
  .server(async ({ next, context }) => {
    const { getSessionUser } = await import("./verify.server");
    const { isAdminEmail } = await import("./admin");
    const user = await getSessionUser((context as { bearerToken?: string }).bearerToken);
    if (!user || !isAdminEmail(user.email)) {
      throw new Error("Only the club desk can do that.");
    }
    return next({ context: { adminEmail: user.email } });
  });

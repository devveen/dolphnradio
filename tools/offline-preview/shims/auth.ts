/** Preview stand-ins for the sign-in pieces: a test session kept in localStorage. */
import { useSyncExternalStore } from "react";
import { isAdminEmail } from "@/lib/auth/admin";

const KEY = "harness-user";
const listeners = new Set<() => void>();

export type AppUser = {
  id: string;
  displayName: string | null;
  primaryEmail: string | null;
  profileImageUrl: string | null;
  isDevFallback: boolean;
};

let cached: { raw: string | null; user: AppUser | null } = { raw: null, user: null };
export function currentUser(): AppUser | null {
  const raw = localStorage.getItem(KEY);
  if (raw === cached.raw) return cached.user;
  let user: AppUser | null = null;
  if (raw) {
    const { email, name } = JSON.parse(raw) as { email: string; name?: string };
    user = { id: `user-${email}`, displayName: name ?? email, primaryEmail: email, profileImageUrl: null, isDevFallback: false };
  }
  cached = { raw, user };
  return user;
}

export function setUser(email: string | null, name?: string) {
  if (email) localStorage.setItem(KEY, JSON.stringify({ email, name }));
  else localStorage.removeItem(KEY);
  listeners.forEach((fn) => fn());
}

export function useCurrentUserState() {
  const user = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    currentUser,
    () => null,
  );
  return { user, isPending: false };
}
export function useCurrentUser() {
  return useCurrentUserState().user;
}
export const DEV_USER: AppUser = { id: "dev-user", displayName: "Dev User", primaryEmail: "dev@example.com", profileImageUrl: null, isDevFallback: true };

export const authEnabled = true;
export const GROK_PROVIDERS = [
  { providerId: "grok-google", idp: "google", label: "Google" },
  { providerId: "grok-x", idp: "twitter", label: "X" },
];
export const TEST_ADMIN = "desk@dolphnradio.test";

/** Sign-in in the preview: Google signs in the test admin, X a non-admin member. */
export async function signIn(providerId: string, opts?: { callbackURL?: string }) {
  await new Promise((r) => setTimeout(r, 150));
  if (providerId === "grok-google") setUser(TEST_ADMIN, "Desk test admin");
  else setUser("listener@dolphnradio.test", "Test listener");
  window.location.href = opts?.callbackURL ?? "/";
}
export async function signOut(redirectTo = "/") {
  await new Promise((r) => setTimeout(r, 150));
  setUser(null);
  window.location.href = redirectTo;
}
export function getBearerToken() {
  return null;
}

/** The admin check the real adminMiddleware makes on the server. */
export const adminMiddleware = {
  async run(context: Record<string, unknown>) {
    const user = currentUser();
    if (!user || !isAdminEmail(user.primaryEmail)) throw new Error("Only the club desk can do that.");
    return { ...context, adminEmail: user.primaryEmail };
  },
};
export const authMiddleware = {
  async run(context: Record<string, unknown>) {
    const user = currentUser();
    if (!user) throw new Error("Unauthorized");
    return { ...context, userId: user.id };
  },
};

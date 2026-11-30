/** Preview entry: the real route modules inside the real Shell, as __root renders them. */
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, Outlet } from "@tanstack/react-router";
import { Shell } from "@/components/shell";
import { jsonLd, site } from "@/lib/site";
import { harnessDb } from "./shims/db";
import { setUser, TEST_ADMIN } from "./shims/auth";
import { seed } from "./seed";
import { routes } from "virtual:routes";
(window as any).__routes = routes;
import NotFound from "virtual:not-found";

(window as any).__harness = {
  reset() {
    localStorage.removeItem(harnessDb.KEY);
    localStorage.removeItem("harness-user");
  },
  seed() {
    harnessDb.save(seed());
  },
  db: () => harnessDb.load(),
  signInAdmin: () => setUser(TEST_ADMIN, "Desk test admin"),
  signInMember: () => setUser("listener@dolphnradio.test", "Test listener"),
  signOut: () => setUser(null),
};

function App() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({ "@context": "https://schema.org", "@type": "Organization", name: site.name, url: site.url }),
        }}
      />
      <RouterProvider notFound={() => <Shell><NotFound /></Shell>}>
        <Shell>
          <Outlet />
        </Shell>
      </RouterProvider>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

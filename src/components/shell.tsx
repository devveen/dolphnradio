import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { isAdmin } from "@/lib/auth/admin";
import { signOut } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { site } from "@/lib/site";

const links = [
  { to: "/", label: "Club", exact: true },
  { to: "/portfolio", label: "Portfolio", exact: true },
  { to: "/articles", label: "Articles", exact: false },
  { to: "/sessions", label: "Session", exact: true },
  { to: "/downloads", label: "Files", exact: true },
] as const;

function AccountSlot() {
  const { user, isPending } = useCurrentUserState();
  const [signingOut, setSigningOut] = useState(false);
  if (isPending) return null;
  if (!user) {
    return (
      <Link to="/login" className="nav-link">
        Sign in
      </Link>
    );
  }
  return (
    <span className="flex items-center gap-3 sm:gap-4">
      {isAdmin(user) ? (
        <Link to="/desk" className="nav-link" activeOptions={{ exact: true }}>
          Desk
        </Link>
      ) : null}
      <button
        type="button"
        className="nav-link"
        disabled={signingOut}
        onClick={() => {
          setSigningOut(true);
          // When deployed, a sign-out the server did not confirm rejects;
          // the button comes back so the visitor can try again.
          void signOut()
            .catch(() => undefined)
            .finally(() => setSigningOut(false));
        }}
      >
        {signingOut ? "…" : "Sign out"}
      </button>
    </span>
  );
}

/** The section links: one scrolling line on a phone, inline from 640px up. */
function SectionNav() {
  const ref = useRef<HTMLElement>(null);

  // On a phone the active section may sit past the edge; bring it into view.
  useEffect(() => {
    const nav = ref.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active || nav.scrollWidth <= nav.clientWidth) return;
    nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
  });

  return (
    <nav ref={ref} className="site-nav" aria-label="Sections">
      {links.map((link) => (
        <Link key={link.to} to={link.to} activeOptions={{ exact: link.exact }} className="nav-link">
          {link.label}
        </Link>
      ))}
    </nav>
  );
}

function LagosClock() {
  const [label, setLabel] = useState("——:——:—— WAT");

  useEffect(() => {
    const format = () =>
      `${new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
        timeZone: "Africa/Lagos",
      }).format(new Date())} WAT`;

    setLabel(format());
    const id = window.setInterval(() => setLabel(format()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <time className="clock kicker" dateTime={label}>
      {label}
    </time>
  );
}

function Starlight() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    type Star = { x: number; y: number; r: number; a: number; phase: number; speed: number; drift: number };
    let stars: Star[] = [];
    let frame = 0;
    let running = true;
    let last = performance.now();

    function layout() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas!.width = Math.floor(w * dpr);
      canvas!.height = Math.floor(h * dpr);
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(900, Math.round((w * h) / 1700));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() < 0.06 ? 1.05 + Math.random() * 0.45 : 0.35 + Math.random() * 0.55,
        a: 0.18 + Math.random() * 0.75,
        phase: Math.random() * Math.PI * 2,
        speed: 0.25 + Math.random() * 0.7,
        drift: 2 + Math.random() * 5,
      }));
    }

    function draw(now: number) {
      if (!running) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx!.fillStyle = "#0a0a0a";
      ctx!.fillRect(0, 0, w, h);
      for (const star of stars) {
        if (!reduce) {
          star.y -= star.drift * dt;
          if (star.y < -2) {
            star.y = h + 2;
            star.x = Math.random() * w;
          }
        }
        const glow = reduce ? 1 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 0.001 * star.speed + star.phase));
        ctx!.globalAlpha = star.a * glow;
        ctx!.fillStyle = star.r > 1 ? "#fff6e4" : "#f7f4ee";
        ctx!.beginPath();
        ctx!.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx!.fill();
      }
      ctx!.globalAlpha = 1;
      if (!reduce) frame = requestAnimationFrame(draw);
    }

    layout();
    draw(performance.now());
    const onResize = () => {
      layout();
      if (reduce) draw(performance.now());
    };
    window.addEventListener("resize", onResize);
    return () => {
      running = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return <canvas ref={ref} className="starlight" aria-hidden="true" />;
}

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col">
      <Starlight />
      <div className="relative z-10 flex min-h-screen flex-col">
      <a
        href="#content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-fg focus:px-3 focus:py-2 focus:text-bg"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur-sm">
        <div className="site-bar mx-auto max-w-6xl px-5">
          <Link to="/" className="site-brand font-serif text-xl tracking-tight text-fg">
            Dolphn Radio
          </Link>
          <SectionNav />
          <div className="site-tools">
            <LagosClock />
            <AccountSlot />
            <Link to="/join" className="hard-btn hard-btn-solid header-join">
              Join
            </Link>
          </div>
        </div>
      </header>
      <main id="content" className="flex-1">
        {children}
      </main>
      <footer className="mt-16">
        <div className="mx-auto max-w-6xl px-5 pb-24">
          <div className="shelf" aria-hidden="true" />
          <div className="mt-6 grid gap-8 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div>
              <p className="max-w-sm font-serif text-lg leading-snug">
                Share something. Send a track, an article, or a file.
              </p>
              <Link to="/join" className="hard-btn hard-btn-solid mt-4 inline-flex">
                Join the club
              </Link>
            </div>
            <nav className="footer-links" aria-label="Club">
              <Link to="/rules" className="text-link">
                House rules
              </Link>
              <Link to="/sessions" className="text-link">
                This month's session
              </Link>
              {site.email ? (
                <a href={`mailto:${site.email}`} className="text-link">
                  {site.email}
                </a>
              ) : null}
              {site.community ? (
                <a href={site.community} className="text-link" target="_blank" rel="noreferrer">
                  {site.communityLabel}
                </a>
              ) : null}
              <a href={site.x} className="text-link" target="_blank" rel="noreferrer">
                @dolphnradio on X
              </a>
            </nav>
          </div>
          <p className="kicker mt-10">Dolphn Radio Club · Lagos</p>
        </div>
      </footer>
      </div>
    </div>
  );
}

export function PageIntro({
  kicker,
  title,
  lede,
}: {
  kicker: string;
  title: string;
  lede: string;
}) {
  return (
    <header>
      <p className="kicker">{kicker}</p>
      <h1 className="page-title mt-3">{title}</h1>
      <p className="mt-3 max-w-xl text-muted">{lede}</p>
    </header>
  );
}

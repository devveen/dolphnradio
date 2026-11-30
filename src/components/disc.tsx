import { useEffect, useRef, useState } from "react";
import { cueIdent, subscribeIdent } from "@/components/deck";

export function Disc() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const spinRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  playingRef.current = playing;

  useEffect(() => subscribeIdent(setPlaying), []);

  useEffect(() => {
    const el = spinRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let angle = 0;
    let velocity = 0;
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      const target = playingRef.current ? 1 : 0;
      velocity += (target - velocity) * (1 - Math.exp(-dt * 1.8));
      angle = (angle + velocity * dt * 48) % 360;
      el.style.transform = `rotate(${angle.toFixed(3)}deg)`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  function tilt(clientX: number, clientY: number) {
    const el = sceneRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width - 0.5;
    const y = (clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty("--tilt-z", `${(-16 + x * 14).toFixed(2)}deg`);
    el.style.setProperty("--tilt-x", `${(58 - y * 8).toFixed(2)}deg`);
  }

  return (
    <div className="disc-slot">
      <button
        type="button"
        className="disc-hit"
        onClick={cueIdent}
        aria-pressed={playing}
        aria-label={playing ? "Pause the on-air ident" : "Play the on-air ident"}
      >
        <div
          ref={sceneRef}
          className={playing ? "disc-scene is-on" : "disc-scene"}
          onPointerMove={(event) => tilt(event.clientX, event.clientY)}
          onPointerLeave={() => {
            const el = sceneRef.current;
            if (!el) return;
            el.style.removeProperty("--tilt-z");
            el.style.removeProperty("--tilt-x");
          }}
        >
          <div className="disc-floor" />
          <div className="disc-platter">
            <div className="disc-spin" ref={spinRef}>
              <div className="vinyl" />
              <div className="label">
                <img src="/seal.jpg" alt="" className="seal" />
              </div>
            </div>
            <div className="vinyl-sheen" aria-hidden="true" />
            <div className="tonearm" />
          </div>
        </div>
      </button>
    </div>
  );
}
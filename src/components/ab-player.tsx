import { useEffect, useId, useRef, useState, type SyntheticEvent } from "react";
import { claimPlayback, onPlaybackClaim } from "@/components/deck";
import { formatClock } from "@/lib/content";
import { cn } from "@/lib/utils";

type Side = "dry" | "room";

/**
 * Dry against the room: two takes of the same clip, switched at the same
 * position. Play state follows the audio elements' own events, so media keys,
 * another player taking over, or a blocked autoplay never leave it on "Pause".
 */
export function ABPlayer({
  a,
  b,
  title,
}: {
  a: string;
  b: string;
  title: string;
}) {
  const playerId = `ab-${useId()}`;
  const dry = useRef<HTMLAudioElement>(null);
  const room = useRef<HTMLAudioElement>(null);
  const [side, setSide] = useState<Side>("dry");
  const sideRef = useRef<Side>("dry");
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [durations, setDurations] = useState<Record<Side, number>>({ dry: 0, room: 0 });

  useEffect(() => {
    return onPlaybackClaim(playerId, () => {
      dry.current?.pause();
      room.current?.pause();
    });
  }, [playerId]);

  const audioOf = (which: Side) => (which === "dry" ? dry.current : room.current);
  const isActive = (el: HTMLAudioElement) => el === audioOf(sideRef.current);

  function start(audio: HTMLAudioElement) {
    claimPlayback(playerId);
    audio.play().catch(() => setPlaying(false));
  }

  function switchTo(next: Side) {
    if (next === sideRef.current) return;
    const from = audioOf(sideRef.current);
    const to = audioOf(next);
    const at = from?.currentTime ?? 0;
    const wasPlaying = from ? !from.paused : false;
    sideRef.current = next;
    setSide(next);
    from?.pause();
    if (!to) return;
    try {
      to.currentTime = at;
    } catch {
      // Metadata not loaded yet: the room take starts from the top.
    }
    if (wasPlaying) start(to);
  }

  function toggle() {
    const audio = audioOf(sideRef.current);
    if (!audio) return;
    if (audio.paused) start(audio);
    else audio.pause();
  }

  const total = durations[side] || durations.dry || 1.7;
  const tenths = total < 10;

  const events = {
    preload: "metadata" as const,
    onPlay: (event: SyntheticEvent<HTMLAudioElement>) => {
      if (isActive(event.currentTarget)) setPlaying(true);
    },
    onPause: (event: SyntheticEvent<HTMLAudioElement>) => {
      if (isActive(event.currentTarget)) setPlaying(false);
    },
    onTimeUpdate: (event: SyntheticEvent<HTMLAudioElement>) => {
      if (isActive(event.currentTarget)) setTime(event.currentTarget.currentTime);
    },
    onLoadedMetadata: (event: SyntheticEvent<HTMLAudioElement>) => {
      // Read both now: the updater runs after React has released the event.
      const which: Side = event.currentTarget === dry.current ? "dry" : "room";
      const length = event.currentTarget.duration;
      if (Number.isFinite(length)) setDurations((current) => ({ ...current, [which]: length }));
    },
    onEnded: (event: SyntheticEvent<HTMLAudioElement>) => {
      if (!isActive(event.currentTarget)) return;
      setPlaying(false);
      setTime(0);
      event.currentTarget.currentTime = 0;
    },
  };

  return (
    <div className="mt-8 border-t border-line pt-6">
      <p className="kicker">A/B</p>
      <p className="mt-2 font-serif text-xl">{title}</p>
      <p className="mt-1 max-w-xl text-sm text-ink-soft">Dry against the room. This is the desk ident, not the record.</p>
      <audio ref={dry} src={a} {...events} />
      <audio ref={room} src={b} {...events} />
      <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label={`${title}: compare dry and room`}>
        <button
          type="button"
          className="hard-btn"
          onClick={toggle}
          aria-label={playing ? `Pause ${title}` : `Play ${title}`}
        >
          {playing ? "Pause" : "Play"}
        </button>
        <span className="sr-only" aria-live="polite">
          Now on {side === "dry" ? "dry" : "room"}
        </span>
        <button
          type="button"
          className={cn("filter-chip", side === "dry" && "is-on")}
          aria-pressed={side === "dry"}
          onClick={() => switchTo("dry")}
        >
          Dry
        </button>
        <button
          type="button"
          className={cn("filter-chip", side === "room" && "is-on")}
          aria-pressed={side === "room"}
          onClick={() => switchTo("room")}
        >
          Room
        </button>
        <p className="ml-auto font-mono text-xs text-muted tabular-nums">
          <span className="sr-only">Elapsed </span>
          <span data-clock="elapsed">{formatClock(time, tenths)}</span>
          <span aria-hidden="true"> / </span>
          <span className="sr-only"> of </span>
          <span data-clock="total">{formatClock(total, tenths)}</span>
        </p>
      </div>
    </div>
  );
}

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatClock } from "@/lib/content";
import { cn } from "@/lib/utils";

const bus = new EventTarget();

export function claimPlayback(id: string) {
  bus.dispatchEvent(new CustomEvent("play", { detail: id }));
}

export function onPlaybackClaim(id: string, pause: () => void) {
  const onOther = (event: Event) => {
    if ((event as CustomEvent<string>).detail !== id) pause();
  };
  bus.addEventListener("play", onOther);
  return () => bus.removeEventListener("play", onOther);
}

export function cueIdent() {
  bus.dispatchEvent(new Event("ident-cue"));
}

export function subscribeIdent(onChange: (playing: boolean) => void) {
  const onState = (event: Event) => onChange((event as CustomEvent<boolean>).detail);
  bus.addEventListener("ident-state", onState);
  return () => bus.removeEventListener("ident-state", onState);
}

function useDeck(id: string) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const onOther = (event: Event) => {
      const next = (event as CustomEvent<string>).detail;
      if (next !== id) ref.current?.pause();
    };
    bus.addEventListener("play", onOther);
    return () => bus.removeEventListener("play", onOther);
  }, [id]);

  function toggle() {
    const audio = ref.current;
    if (!audio) return;
    if (audio.paused) {
      bus.dispatchEvent(new CustomEvent("play", { detail: id }));
      audio.play().catch(() => setPlaying(false));
    } else {
      audio.pause();
    }
  }

  return { ref, playing, setPlaying, time, setTime, duration, setDuration, toggle };
}

function Bars({ playing }: { playing: boolean }) {
  return (
    <span className={cn("bars", playing && "is-on")} aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => (
        <span key={index} />
      ))}
    </span>
  );
}

export function StationDeck() {
  const deck = useDeck("ident");
  const total = deck.duration || 1.7;

  const toggleRef = useRef(deck.toggle);
  toggleRef.current = deck.toggle;

  useEffect(() => {
    const onCue = () => toggleRef.current();
    bus.addEventListener("ident-cue", onCue);
    return () => bus.removeEventListener("ident-cue", onCue);
  }, []);

  useEffect(() => {
    bus.dispatchEvent(new CustomEvent("ident-state", { detail: deck.playing }));
  }, [deck.playing]);

  return (
    <section className="mt-8 border-y border-line py-4" aria-label="On air">
      <div className="flex items-center gap-4">
        <audio
          ref={deck.ref}
          src="/audio/ident.wav"
          preload="metadata"
          onPlay={() => deck.setPlaying(true)}
          onPause={() => deck.setPlaying(false)}
          onTimeUpdate={(event) => deck.setTime(event.currentTarget.currentTime)}
          onLoadedMetadata={(event) => deck.setDuration(event.currentTarget.duration)}
          onEnded={() => {
            deck.setPlaying(false);
            deck.setTime(0);
          }}
        />
        <button
          type="button"
          className="play-key"
          onClick={deck.toggle}
          aria-pressed={deck.playing}
          aria-label={deck.playing ? "Pause the on-air ident" : "Play the on-air ident"}
        >
          {deck.playing ? (
            <Pause className="size-5" strokeWidth={1.75} />
          ) : (
            <Play className="size-5 translate-x-px" strokeWidth={1.75} />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <p className="kicker">On air</p>
          <p className="truncate font-serif text-xl leading-tight">On-air ident</p>
          <p className="truncate text-sm text-muted">Two notes. No voice. Before a side.</p>
        </div>
        <p className="font-mono text-xs text-muted tabular-nums">
          <span className="sr-only">Elapsed </span>
          {formatClock(deck.time, total < 10)}
          <span aria-hidden="true"> / </span>
          <span className="sr-only"> of </span>
          {formatClock(total, total < 10)}
        </p>
        <span className="hidden md:inline-flex">
          <Bars playing={deck.playing} />
        </span>
      </div>
    </section>
  );
}

export function CueButton({
  id,
  src,
  label,
}: {
  id: string;
  src: string;
  label: string;
}) {
  const deck = useDeck(id);

  return (
    <>
      <audio
        ref={deck.ref}
        src={src}
        preload="metadata"
        onPlay={() => deck.setPlaying(true)}
        onPause={() => deck.setPlaying(false)}
        onEnded={() => deck.setPlaying(false)}
      />
      <button
        type="button"
        className="play-key"
        onClick={deck.toggle}
        aria-pressed={deck.playing}
        aria-label={deck.playing ? `Pause ${label}` : `Play ${label}`}
      >
        {deck.playing ? (
          <Pause className="size-5" strokeWidth={1.75} />
        ) : (
          <Play className="size-5 translate-x-px" strokeWidth={1.75} />
        )}
      </button>
    </>
  );
}

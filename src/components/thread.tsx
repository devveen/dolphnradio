import { Honeypot } from "@/components/honeypot";
import { useEffect, useRef, useState } from "react";
import { addNote, hideNote, listNotes, type ClubNote } from "@/lib/club";
import { isAdmin } from "@/lib/auth/admin";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { formatWat } from "@/lib/time";
import { cn } from "@/lib/utils";

const NAME_KEY = "dolphn-note-name";

function messageOf(reason: unknown) {
  return reason instanceof Error ? reason.message : "The desk missed that.";
}

/** The name a visitor last signed a note with, kept on this device only. */
function rememberedName() {
  try {
    return window.localStorage.getItem(NAME_KEY) ?? "";
  } catch {
    return "";
  }
}

function rememberName(name: string) {
  try {
    window.localStorage.setItem(NAME_KEY, name);
  } catch {
    // Private mode or storage off: the name just is not remembered.
  }
}

export function Thread({
  subject,
  heading,
  className,
}: {
  subject: string;
  heading: string;
  /** Defaults to a centred column; pass "mx-0" to sit under a left-aligned sheet. */
  className?: string;
}) {
  const [notes, setNotes] = useState<ClubNote[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [name, setName] = useState("");
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const { user } = useCurrentUserState();
  const admin = isAdmin(user);
  const headingId = `thread-${subject.replace(/[^a-z0-9]+/gi, "-")}`;

  useEffect(() => {
    setName(rememberedName());
  }, []);

  useEffect(() => {
    let live = true;
    setStatus("loading");
    setConfirming(null);
    listNotes({ data: { subject } })
      .then((rows) => {
        if (!live) return;
        setNotes(rows);
        setStatus("ready");
      })
      .catch(() => {
        if (live) setStatus("failed");
      });
    return () => {
      live = false;
    };
  }, [subject]);

  function takeDown(id: number) {
    if (confirming !== id) {
      setConfirming(id);
      return;
    }
    setError("");
    hideNote({ data: { id } })
      .then(() => {
        setNotes((rows) => rows.filter((row) => row.id !== id));
        setConfirming(null);
      })
      .catch((reason: unknown) => setError(messageOf(reason)));
  }

  return (
    <section className={cn("mx-auto mt-10 max-w-3xl", className)} aria-labelledby={headingId}>
      <h2 id={headingId} className="font-serif text-2xl tracking-tight">
        {heading}
        {notes.length > 0 ? (
          <span className="kicker ml-3 align-middle">
            {notes.length}
            <span className="sr-only">{notes.length === 1 ? " note" : " notes"}</span>
          </span>
        ) : null}
      </h2>
      {status === "loading" ? (
        <p className="mt-3 text-muted" role="status">
          Reading the notes…
        </p>
      ) : status === "failed" ? (
        <p className="mt-3 text-muted" role="alert">
          The notes did not load. Refresh to try again.
        </p>
      ) : notes.length === 0 ? (
        <p className="mt-3 text-muted">No notes yet. Say what you heard.</p>
      ) : (
        <ol className="mt-4 border-t border-line" aria-live="polite">
          {notes.map((note) => {
            const when = formatWat(note.at);
            return (
              <li key={note.id} className="border-b border-line py-4">
                <p className="kicker">
                  {note.name}
                  {when ? (
                    <time className="ml-3 opacity-70" dateTime={note.at.replace(" ", "T")}>
                      {when} WAT
                    </time>
                  ) : null}
                </p>
                <p className="mt-2 text-lg whitespace-pre-line break-words">{note.body}</p>
                {admin ? (
                  <span className="mt-2 flex flex-wrap gap-x-5">
                    <button
                      type="button"
                      className="text-link inline-flex min-h-11 items-center"
                      onClick={() => takeDown(note.id)}
                    >
                      {confirming === note.id ? "Yes, take it down" : "Take this note down"}
                    </button>
                    {confirming === note.id ? (
                      <button
                        type="button"
                        className="text-link inline-flex min-h-11 items-center text-muted"
                        onClick={() => setConfirming(null)}
                      >
                        Keep it
                      </button>
                    ) : null}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
      <form
        className="mt-6 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          const signed = String(data.get("name") ?? "");
          setPending(true);
          setError("");
          addNote({
            data: {
              website: String(data.get("website") ?? ""),
              subject,
              name: signed,
              body: String(data.get("body") ?? ""),
            },
          })
            .then(() => {
              rememberName(signed.trim());
              if (bodyRef.current) bodyRef.current.value = "";
              return listNotes({ data: { subject } });
            })
            .then((rows) => {
              setNotes(rows);
              setStatus("ready");
            })
            .catch((reason: unknown) => setError(messageOf(reason)))
            .finally(() => setPending(false));
        }}
      >
        <label className="grid gap-2">
          <span className="kicker">Name</span>
          <input
            className="desk-field"
            name="name"
            required
            maxLength={80}
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="grid gap-2">
          <span className="kicker">Note</span>
          <textarea
            ref={bodyRef}
            className="desk-field desk-body"
            name="body"
            required
            maxLength={600}
            placeholder="What you heard. Not whether you liked it."
          />
        </label>
        {error ? (
          <p className="text-sm text-muted" role="alert">
            {error}
          </p>
        ) : null}
        <Honeypot />
        <button className="hard-btn w-fit" type="submit" disabled={pending}>
          {pending ? "Sending" : "Leave a note"}
        </button>
      </form>
    </section>
  );
}

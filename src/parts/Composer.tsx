import { useState, type FormEvent } from "react";
import { LIMITS, type Kind } from "../../shared/types";
import { AutoText } from "./AutoText";
import { Icon } from "./Icon";

export interface Draft {
  kind: Kind;
  topic: string;
  mood: string;
  credits: string;
}

interface Props {
  draft: Draft;
  onChange: (patch: Partial<Draft>) => void;
  onSubmit: () => void;
  onStop: () => void;
  working: boolean;
  writingAll: boolean;
  compact: boolean;
  error: string;
  sample: boolean;
  left?: number;
}

/** Only worth mentioning when it is running out. */
const leftToday = (n?: number) => (n === undefined || n > 5 ? "" : n === 0 ? "That was your last one for today." : `You can ask ${n} more ${n === 1 ? "time" : "times"} today.`);

const COPY: Record<Kind, { ask: string; example: string; mood: string }> = {
  song: { ask: "What's the song about?", example: "Rain on the last train home", mood: "Slow synth-pop, lonely but warm" },
  film: { ask: "What's the film about?", example: "A keeper who forgot the sea", mood: "Quiet science fiction, dreamlike" },
};

export function KindSwitch({ kind, onChange, disabled }: { kind: Kind; onChange: (kind: Kind) => void; disabled: boolean }) {
  return (
    <div className="switch glass" role="radiogroup" aria-label="Type of video" data-kind={kind}>
      {(["song", "film"] as const).map((k) => (
        <label key={k}>
          <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => onChange(k)} disabled={disabled} />
          <span>{k === "song" ? "Song" : "Film"}</span>
        </label>
      ))}
    </div>
  );
}

export function Composer({ draft, onChange, onSubmit, onStop, working, writingAll, compact, error, sample, left }: Props) {
  const [open, setOpen] = useState(false);
  const copy = COPY[draft.kind];
  const ready = draft.topic.trim() !== "";
  const submit = () => ready && !working && onSubmit();

  return (
    <form
      className="composer glass"
      data-long={draft.topic.length > 70}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="ask">
        <label htmlFor="topic">{copy.ask}</label>
        <AutoText
          id="topic"
          className={compact ? "compact" : "large"}
          value={draft.topic}
          placeholder={`Like: ${copy.example.toLowerCase()}`}
          maxLength={LIMITS.topic}
          readOnly={working}
          autoFocus={!compact && window.matchMedia("(hover: hover)").matches}
          onChange={(e) => onChange({ topic: e.target.value.replace(/\n/g, " ") })}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
      </div>

      {open && (
        <div className="details">
          <label>
            Mood and genre
            <input type="text" value={draft.mood} maxLength={LIMITS.mood} placeholder={copy.mood} readOnly={working} onChange={(e) => onChange({ mood: e.target.value })} />
          </label>
          <label>
            Credits and links to include
            <AutoText value={draft.credits} maxLength={LIMITS.credits} placeholder="Sung by…, listen at…" readOnly={working} onChange={(e) => onChange({ credits: e.target.value })} />
          </label>
        </div>
      )}

      <div className="go">
        <button type="button" className="soft-button" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name={open ? "minus" : "plus"} />
          {open ? "Hide details" : "Add details"}
        </button>
        {working ? (
          <button type="button" className="primary" onClick={onStop}>
            Stop
          </button>
        ) : (
          <button type="submit" className="primary" disabled={!ready}>
            {compact ? "Get new ideas" : "Get ideas"}
          </button>
        )}
      </div>

      <p className="said" role="status">
        {writingAll ? "Writing your titles, description and hashtags…" : sample ? "Showing sample results. Add an AI key to write real ones." : leftToday(left)}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

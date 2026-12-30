import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Package, Section } from "../shared/types";
import { ApiError, generate, getSession, MESSAGES } from "./api";
import { Liquid, type LiquidHandle } from "./liquid/Liquid";
import { Composer, KindSwitch, type Draft } from "./parts/Composer";
import { Passcode, Recent } from "./parts/Dialogs";
import { Icon } from "./parts/Icon";
import { Results } from "./parts/Results";
import { ShowOrb } from "./parts/ShowOrb";
import { loadRecent, saveRecent, withIdea, type Idea } from "./recent";

const EMPTY: Package = { titles: [], description: "", hashtags: [] };
/** Roughly how much text a full set runs to. Only used to pace the glass. */
const EXPECTED = { all: 1900, titles: 520, description: 1100, hashtags: 190 };

/** Lets the form glide to its new place where the browser can do that. */
function glide(change: () => void) {
  if (!document.startViewTransition || document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) change();
  else document.startViewTransition(() => flushSync(change));
}

export function App() {
  const [draft, setDraft] = useState<Draft>({ kind: "song", topic: "", mood: "", credits: "" });
  const [pkg, setPkg] = useState<Package>(EMPTY);
  const [selected, setSelected] = useState(0);
  const [art, setArt] = useState("");
  const [thumb, setThumb] = useState("");
  const [busy, setBusy] = useState<Section | "all" | null>(null);
  const [progress, setProgress] = useState(1);
  const [error, setError] = useState("");
  const [sample, setSample] = useState(false);
  const [locked, setLocked] = useState<null | (() => void)>(null);
  const [showRecent, setShowRecent] = useState(false);
  const [recent, setRecent] = useState<Idea[]>(loadRecent);
  const ideaId = useRef("");
  /** What the results on screen were written from. The form may have moved on since. */
  const source = useRef<Draft>(draft);
  const running = useRef<AbortController | null>(null);
  const glass = useRef<LiquidHandle>(null);

  const hasResults = pkg.titles.length > 0;
  const view = hasResults ? "results" : "start";

  useEffect(() => {
    getSession().then(
      (s) => setSample(s.sample),
      (e) => e instanceof ApiError && e.code === "not_set_up" && setError(MESSAGES.not_set_up),
    );
  }, []);

  useEffect(() => {
    document.documentElement.dataset.kind = draft.kind;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", draft.kind === "song" ? "#17040f" : "#04202f");
  }, [draft.kind]);

  // Keep the saved copy in step with edits, once the writing has finished.
  useEffect(() => {
    if (busy || !hasResults || !ideaId.current) return;
    const id = setTimeout(() => {
      setRecent((all) => {
        const at = all.find((i) => i.id === ideaId.current)?.at ?? Date.now();
        const next = withIdea(all, { id: ideaId.current, at, ...source.current, selected, picture: art, thumb, pkg });
        saveRecent(next);
        return next;
      });
    }, 300);
    return () => clearTimeout(id);
  }, [busy, hasResults, pkg, selected, art, thumb]);

  const run = async (section?: Section) => {
    const stop = new AbortController();
    running.current = stop;
    const before = { pkg, selected, art };
    const scope = section ?? "all";
    setError("");
    setBusy(scope);
    setProgress(0.04);

    // While the AI is thinking there is no text yet, so creep forward a little.
    const creep = setInterval(() => setProgress((p) => (p < 0.16 ? p + (0.16 - p) * 0.12 : p)), 400);
    let started = false;
    try {
      const { sample } = await generate(
        { ...draft, section, current: section ? pkg : undefined },
        (soFar, chars) => {
          setProgress((p) => Math.max(p, Math.min(0.16 + (chars / EXPECTED[scope]) * 0.8, 0.97)));
          if (!section && !started) {
            if (!soFar.titles?.length) return;
            started = true;
            glide(() => {
              setSelected(0);
              setArt("");
              setPkg({ ...EMPTY, ...soFar });
            });
            window.scrollTo({ top: 0 });
            return;
          }
          if (section === "titles") setSelected(0);
          setPkg((now) => ({ ...(section ? now : EMPTY), ...soFar }));
        },
        stop.signal,
      );
      setSample(sample);
      source.current = draft;
      if (!section) {
        const id = crypto.randomUUID();
        ideaId.current = id;
        takePicture(id);
      }
    } catch (e) {
      // Half-written text is not worth keeping. Go back to what was there.
      setPkg(before.pkg);
      setSelected(before.selected);
      setArt(before.art);
      if (stop.signal.aborted) return;
      const code = e instanceof ApiError ? e.code : "unknown";
      if (code === "locked") setLocked(() => () => void run(section));
      else setError(MESSAGES[code]);
    } finally {
      clearInterval(creep);
      setBusy(null);
      setProgress(1);
    }
  };

  /** Waits for the drops and colours to settle, then keeps a picture of them. */
  const takePicture = (id: string) =>
    setTimeout(async () => {
      const picture = await glass.current?.picture();
      if (picture && ideaId.current === id) setArt(picture);
    }, 1300);

  const startOver = () => {
    ideaId.current = "";
    setError("");
    glide(() => {
      setPkg(EMPTY);
      setArt("");
      setThumb("");
      setDraft((d) => ({ ...d, topic: "", mood: "", credits: "" }));
    });
    window.scrollTo({ top: 0 });
  };
  const open = (idea: Idea) => {
    ideaId.current = idea.id;
    source.current = { kind: idea.kind, topic: idea.topic, mood: idea.mood, credits: idea.credits };
    setDraft(source.current);
    setPkg(idea.pkg);
    setSelected(idea.selected);
    setArt(idea.picture ?? "");
    setThumb(idea.thumb ?? "");
    if (!idea.picture) takePicture(idea.id);
    setError("");
    setShowRecent(false);
  };
  const remove = (id: string) => {
    if (id === ideaId.current) ideaId.current = "";
    const next = recent.filter((i) => i.id !== id);
    setRecent(next);
    saveRecent(next);
  };

  const restore = (idea: Idea, place: number) => {
    const next = recent.toSpliced(place, 0, idea);
    setRecent(next);
    saveRecent(next);
  };

  const change = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <div className="app" data-view={view}>
      <Liquid handle={glass} kind={draft.kind} topic={draft.topic} working={busy !== null} progress={progress} place={hasResults ? "side" : "centre"} />

      <header className="top">
        <h1>Idea Machine</h1>
        <KindSwitch kind={draft.kind} onChange={(kind) => change({ kind })} disabled={busy !== null} />
        <nav>
          {hasResults && (
            <button type="button" className="soft-button" onClick={startOver} disabled={busy !== null}>
              <Icon name="plus" />
              New idea
            </button>
          )}
          {recent.length > 0 && (
            <button type="button" className="soft-button" onClick={() => setShowRecent(true)} disabled={busy !== null}>
              <Icon name="clock" />
              Recent
            </button>
          )}
        </nav>
      </header>

      <main>
        {!hasResults && <ShowOrb kind={draft.kind} leaving={busy !== null} />}
        <Composer draft={draft} onChange={change} onSubmit={() => void run()} onStop={() => running.current?.abort()} working={busy !== null} writingAll={busy === "all"} compact={hasResults} error={error} sample={sample} />
        {hasResults && <Results thumb={thumb} onThumb={setThumb} pkg={pkg} selected={selected} busy={busy} onSelect={setSelected} onEdit={(patch) => setPkg((p) => ({ ...p, ...patch }))} onRedo={(s) => void run(s)} />}
      </main>

      {locked && (
        <Passcode
          onClose={() => setLocked(null)}
          onUnlocked={() => {
            const go = locked;
            setLocked(null);
            go();
          }}
        />
      )}
      {showRecent && <Recent ideas={recent} onOpen={open} onRemove={remove} onRestore={restore} onClose={() => setShowRecent(false)} />}
    </div>
  );
}

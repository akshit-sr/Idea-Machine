import { useRef, useState, type RefObject } from "react";
import { cleanHashtags, descriptionBox, findBlanks } from "../../shared/package";
import { LIMITS, type Package, type Section } from "../../shared/types";
import { AutoText } from "./AutoText";
import { CopyButton } from "./CopyButton";
import { Icon } from "./Icon";
import { YouTubePreview } from "./YouTubePreview";

interface Props {
  thumb: string;
  onThumb: (picture: string) => void;
  pkg: Package;
  selected: number;
  busy: Section | "all" | null;
  onSelect: (i: number) => void;
  onEdit: (patch: Partial<Package>) => void;
  onRedo: (section: Section) => void;
}

export function Results({ thumb, onThumb, pkg, selected, busy, onSelect, onEdit, onRedo }: Props) {
  const description = useRef<HTMLTextAreaElement>(null);
  const chosen = useRef<HTMLTextAreaElement>(null);
  const [tag, setTag] = useState("");
  const blanks = findBlanks(pkg.description);
  const title = pkg.titles[selected]?.text ?? "";
  const locked = busy !== null;

  const jumpTo = (blank: string) => {
    const el = description.current!;
    const start = el.value.indexOf(blank);
    el.focus();
    el.setSelectionRange(start, start + blank.length);
  };
  const addTag = () => {
    if (!tag.trim()) return;
    onEdit({ hashtags: cleanHashtags([...pkg.hashtags, ...tag.split(/,|(?=#)/)]) });
    setTag("");
  };
  const redo = (section: Section, label: string) => (
    <button type="button" className="soft-button" disabled={locked} onClick={() => onRedo(section)}>
      <Icon name="again" />
      {busy === section ? "Writing…" : label}
    </button>
  );

  return (
    <div className="results" aria-busy={locked}>
      <div className="sheet glass">
        <section aria-labelledby="titles-h" data-busy={busy === "titles"}>
          <header>
            <h2 id="titles-h">Pick a title</h2>
            {redo("titles", "New titles")}
          </header>
          <ul className="titles">
            {pkg.titles.map((t, i) => {
              const on = i === selected;
              return (
                <li key={i} data-on={on}>
                  {on ? (
                    <>
                      <AutoText boxRef={chosen} className="title-text" aria-label="Chosen title" value={t.text} readOnly={locked} onChange={(e) => onEdit({ titles: pkg.titles.map((x, n) => (n === i ? { ...x, text: e.target.value.replace(/\n/g, " ") } : x)) })} />
                      <div className="title-foot">
                        <span className="title-tag">
                          <i className="dot">
                            <Icon name="check" />
                          </i>
                          {t.angle}
                        </span>
                        <Count now={t.text.length} max={LIMITS.title} />
                        <EditButton box={chosen} disabled={locked} label="Edit title" />
                      </div>
                    </>
                  ) : (
                    <button type="button" onClick={() => onSelect(i)}>
                      <i className="dot" />
                      <span className="title-text">{t.text}</span>
                      <span className="title-foot">{t.angle}</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        {pkg.description && (
          <section aria-labelledby="desc-h" data-busy={busy === "description"}>
            <header>
              <h2 id="desc-h">Description</h2>
              {redo("description", "New description")}
            </header>
            <AutoText boxRef={description} className="description" aria-labelledby="desc-h" value={pkg.description} readOnly={locked} onChange={(e) => onEdit({ description: e.target.value })} />
            <div className="under">
              {!locked && blanks.length > 0 && (
                <p className="blanks">
                  Fill in{" "}
                  {blanks.map((b) => (
                    <button key={b} type="button" onClick={() => jumpTo(b)}>
                      {b.slice(1, -1)}
                    </button>
                  ))}
                </p>
              )}
              <Count now={descriptionBox(pkg).length} max={LIMITS.description} />
              <EditButton box={description} disabled={locked} label="Edit description" />
            </div>
          </section>
        )}

        {pkg.hashtags.length > 0 && (
          <section aria-labelledby="tags-h" data-busy={busy === "hashtags"}>
            <header>
              <h2 id="tags-h">Hashtags</h2>
              {redo("hashtags", "New hashtags")}
            </header>
            <ul className="tags">
              {pkg.hashtags.map((h) => (
                <li key={h}>
                  {h}
                  <button type="button" aria-label={`Remove ${h}`} disabled={locked} onClick={() => onEdit({ hashtags: pkg.hashtags.filter((x) => x !== h) })}>
                    <svg viewBox="0 0 12 12" aria-hidden="true">
                      <path d="M2.5 2.5l7 7m0-7l-7 7" />
                    </svg>
                  </button>
                </li>
              ))}
              <li className="tag-add">
                <input
                  type="text"
                  value={tag}
                  placeholder="Add your own"
                  aria-label="Add a hashtag"
                  disabled={locked}
                  onChange={(e) => setTag(e.target.value)}
                  onBlur={addTag}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                />
              </li>
            </ul>
            <p className="note">
              {pkg.hashtags.length > LIMITS.hashtags ? "YouTube ignores every hashtag when there are more than 60. Remove some." : "YouTube picks up to three of these to show above your title."}
            </p>
          </section>
        )}
      </div>

      <aside className="glass">
        {title && <YouTubePreview title={title} thumb={thumb} onThumb={onThumb} />}
        <div className="paste">
          <CopyButton text={title} className="primary" disabled={locked || !title}>
            Copy title
          </CopyButton>
          <CopyButton text={descriptionBox(pkg)} className="primary" disabled={locked || !pkg.description}>
            Copy description and tags
          </CopyButton>
        </div>
      </aside>
    </div>
  );
}

/** The text can be edited by tapping it, but nobody would guess that without a button. */
function EditButton({ box, disabled, label }: { box: RefObject<HTMLTextAreaElement | null>; disabled: boolean; label: string }) {
  return (
    <button
      type="button"
      className="edit"
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        const el = box.current!;
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }}
    >
      <Icon name="pencil" />
      Edit
    </button>
  );
}

function Count({ now, max }: { now: number; max: number }) {
  return (
    <span className="count" data-over={now > max}>
      {now > max ? (
        `${(now - max).toLocaleString("en")} over YouTube's limit of ${max.toLocaleString("en")}`
      ) : (
        <>
          {now.toLocaleString("en")} of {max.toLocaleString("en")}
          <span className="roomy"> characters</span>
        </>
      )}
    </span>
  );
}

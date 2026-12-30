import { useLayoutEffect, useRef, useState, type DragEvent } from "react";
import { readThumbnail } from "./thumbnail";

/** The real layouts change often. These widths and sizes are close, not exact. */
const PLACES = [
  { id: "phone", name: "On a phone" },
  { id: "next", name: "Beside a video" },
] as const;

interface Props {
  title: string;
  thumb: string;
  onThumb: (picture: string) => void;
}

export function YouTubePreview({ title, thumb, onThumb }: Props) {
  return (
    <section className="preview" aria-labelledby="preview-h">
      <h2 id="preview-h">How it looks on YouTube</h2>
      <Listing place={PLACES[0]} title={title}>
        <ThumbnailSlot thumb={thumb} onThumb={onThumb} />
      </Listing>
      <Listing place={PLACES[1]} title={title}>
        <div className="yt-thumb">{thumb ? <img src={thumb} alt="" /> : <PictureIcon />}</div>
      </Listing>
    </section>
  );
}

function ThumbnailSlot({ thumb, onThumb }: Omit<Props, "title">) {
  const [over, setOver] = useState(false);
  const [error, setError] = useState("");

  const use = async (file: File | undefined) => {
    if (!file) return;
    try {
      onThumb(await readThumbnail(file));
      setError("");
    } catch {
      setError("That file can't be opened as a picture. Try a JPG or PNG.");
    }
  };
  const drop = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setOver(false);
      void use(e.dataTransfer.files[0]);
    },
  };

  return (
    <div className="yt-thumb slot" data-over={over} data-filled={thumb !== ""} {...drop}>
      {thumb && <img src={thumb} alt="Your thumbnail" />}
      <label>
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            void use(e.target.files?.[0]);
            e.target.value = ""; // so the same file can be chosen again
          }}
        />
        {thumb ? (
          <span className="slot-button">Change</span>
        ) : (
          <>
            <PictureIcon />
            <strong>Your thumbnail goes here</strong>
            <span role={error ? "alert" : undefined}>{error || (window.matchMedia("(hover: none)").matches ? "Tap to add one" : "Click to add one, or drop it in")}</span>
          </>
        )}
      </label>
      {thumb && (
        <button type="button" className="slot-button" onClick={() => onThumb("")}>
          Remove
        </button>
      )}
      {thumb && error && (
        <p className="slot-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function PictureIcon() {
  return (
    <svg className="slot-icon" viewBox="0 0 32 26" aria-hidden="true">
      <rect x="1.5" y="1.5" width="29" height="23" rx="4" />
      <circle cx="10" cy="9.5" r="2.6" />
      <path d="M2 21l8-6.5 5.5 4.5 6-6.5 8.5 8" />
    </svg>
  );
}

function Listing({ place, title, children }: { place: (typeof PLACES)[number]; title: string; children: React.ReactNode }) {
  const box = useRef<HTMLParagraphElement>(null);
  const [cut, setCut] = useState(false);

  useLayoutEffect(() => {
    const el = box.current!;
    const check = () => setCut(el.scrollHeight > el.clientHeight + 2);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [title]);

  return (
    <figure className={`yt yt-${place.id}`}>
      <div className="yt-frame">
        {children}
        <div className="yt-text">
          {place.id === "phone" && <img className="yt-avatar" src="/drop.svg" alt="" />}
          <p className="yt-title" ref={box}>
            {title}
          </p>
          <p className="yt-meta">{place.id === "phone" ? "Your channel • No views • Just now" : "Your channel"}</p>
          {place.id === "next" && <p className="yt-meta">No views • Just now</p>}
          <svg className="yt-more" viewBox="0 0 4 16" aria-hidden="true">
            <circle cx="2" cy="2" r="1.6" />
            <circle cx="2" cy="8" r="1.6" />
            <circle cx="2" cy="14" r="1.6" />
          </svg>
        </div>
      </div>
      <figcaption>
        {place.name}
        <strong data-cut={cut}>{cut ? "Title gets cut off" : "Title fits"}</strong>
      </figcaption>
    </figure>
  );
}

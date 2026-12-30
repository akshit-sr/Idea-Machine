import { useEffect, useRef, useState } from "react";
import type { Idea } from "../recent";
import { Icon } from "./Icon";

function useModal(onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
  }, []);
  return {
    ref,
    onClose,
    onClick: (e: React.MouseEvent) => {
      if (e.target === ref.current) ref.current!.close();
    },
  };
}

export function Recent({ ideas, onOpen, onRemove, onRestore, onClose }: { ideas: Idea[]; onOpen: (idea: Idea) => void; onRemove: (id: string) => void; onRestore: (idea: Idea, place: number) => void; onClose: () => void }) {
  const modal = useModal(onClose);
  const [removed, setRemoved] = useState<{ idea: Idea; place: number } | null>(null);
  return (
    <dialog {...modal} className="recent" aria-labelledby="recent-h">
      <div>
        <header>
          <h2 id="recent-h">Recent ideas</h2>
          <button type="button" className="soft-button" onClick={() => modal.ref.current!.close()}>
            <Icon name="close" />
            Close
          </button>
        </header>
        {ideas.length === 0 && <p>Nothing here yet. Your last 20 ideas are kept in this browser.</p>}
        <ul>
          {ideas.map((idea, place) => (
            <li key={idea.id}>
              <button type="button" className="recent-open" onClick={() => onOpen(idea)}>
                <i aria-hidden="true">{idea.picture && <img src={idea.picture} alt="" />}</i>
                <span>
                  <span className="recent-topic">{idea.topic}</span>
                  <small>
                    {idea.kind === "song" ? "Song" : "Film"}, {new Date(idea.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                  </small>
                </span>
              </button>
              <button type="button" className="recent-remove" title="Remove" aria-label={`Remove ${idea.topic}`} onClick={() => {
                  setRemoved({ idea, place });
                  onRemove(idea.id);
                }}
              >
                <Icon name="bin" />
              </button>
            </li>
          ))}
        </ul>
        <div className="undo" role="status">
          {removed && (
            <>
              <span>Removed “{removed.idea.topic}”</span>
              <button
                type="button"
                className="soft-button"
                onClick={() => {
                  onRestore(removed.idea, removed.place);
                  setRemoved(null);
                }}
              >
                Undo
              </button>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}

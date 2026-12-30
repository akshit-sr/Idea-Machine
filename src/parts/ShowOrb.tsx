import { useEffect, useState } from "react";
import type { Kind } from "../../shared/types";
import { SWAP_SECONDS } from "../liquid/swap";

/** Made-up examples, so a first visit shows what comes out before anything is typed in. */
const EXAMPLES: Record<Kind, { topic: string; title: string; about: string; tags: string[] }[]> = {
  song: [
    { topic: "rain on the last train home", title: "Last Train Home", about: "The last train, the rain, and one message you still haven't sent.", tags: ["#LastTrainHome", "#RainyNight"] },
    { topic: "dancing alone at 2am", title: "Nobody Dances Like 2am", about: "For everyone who turns the volume down and dances anyway.", tags: ["#KitchenDance", "#LateNight"] },
    { topic: "a letter to my younger self", title: "Dear Seventeen", about: "Everything I wish somebody had told me, in three minutes.", tags: ["#DearSeventeen", "#NewMusic"] },
  ],
  film: [
    { topic: "a keeper who forgot the sea", title: "Every Night He Lights It for No One", about: "The sea left forty years ago. He still climbs the stairs.", tags: ["#TheKeeper", "#ShortFilm"] },
    { topic: "the last cinema on Mars", title: "One Ticket to Mars Cinema", about: "Everyone has left the planet. The projector is still running.", tags: ["#MarsCinema", "#SciFi"] },
    { topic: "two strangers stuck in a lift", title: "Between Floors Nine and Ten", about: "Forty minutes, one lift, and a secret neither meant to share.", tags: ["#BetweenFloors", "#Drama"] },
  ],
};
const EACH_MS = 7000;

/** A glass ball on the landing that shows, in a short loop, what the app does. */
export function ShowOrb({ kind, leaving }: { kind: Kind; leaving: boolean }) {
  const [turn, setTurn] = useState(0);
  /** The words change sides while they can't be seen, as the ball flies across. */
  const [shown, setShown] = useState(kind);
  useEffect(() => {
    if (kind === shown) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = setTimeout(() => setShown(kind), still ? 0 : SWAP_SECONDS * 700);
    return () => clearTimeout(id);
  }, [kind, shown]);
  useEffect(() => {
    setTurn(0);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setTurn((t) => t + 1), EACH_MS);
    return () => clearInterval(id);
  }, [shown]);
  const list = EXAMPLES[shown];
  const show = list[turn % list.length]!;

  return (
    <div className="show" data-kind={shown} data-leaving={leaving} data-flying={kind !== shown} role="img" aria-label="Example: a topic goes in, and a YouTube title, description and hashtags come out.">
      <div className="show-float">
        {/* Only its place. The ball itself is painted with the rest of the glass. */}
        <div className="show-ball" />
        {/* A new key replays the little story from the start. */}
        <div className="show-text" key={`${shown}${turn}`}>
          <p className="show-topic">
            <span>{show.topic}</span>
          </p>
          <strong>{show.title}</strong>
          <p className="show-about">{show.about}</p>
          <p className="show-tags">{show.tags.join(" ")}</p>
        </div>
      </div>
    </div>
  );
}

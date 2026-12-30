import type { GenerateRequest, Package, StreamEvent } from "../shared/types";

/** Fixed results for working on the interface without an API key. */
const SAMPLES: Record<GenerateRequest["kind"], Package> = {
  song: {
    titles: [
      { text: "Last Train Home: A Rainy Night Song", angle: "Searchable" },
      { text: "She Got Off One Stop Before the End", angle: "Story" },
      { text: "Play This When the City Goes Quiet", angle: "Feeling" },
      { text: "What Do You Text Someone From the Last Train?", angle: "Curiosity" },
      { text: "The Last Train Home Is Where Every Song About Leaving Somebody Behind Finally Starts to Make Sense", angle: "Bold" },
      { text: "Last Train Home", angle: "Simple" },
    ],
    description:
      "The carriage is almost empty, the windows are running with rain, and there is one message you still haven't sent.\n\n\"Last Train Home\" is a slow, late-night song about the hour when a city stops talking and you finally hear yourself think. Soft keys, a heartbeat of a drum, and a voice that sounds like it is sitting in the next seat.\n\nFor night drives, long commutes and anyone who has ever missed a stop on purpose.\n\nPerformed by [artist name]\nListen everywhere: [streaming link]\n\nWhere were you the last time a song made you stay on the train?",
    hashtags: ["#LastTrainHome", "#RainyNightMusic", "#LateNightSongs", "#SadSongs", "#NightDrive", "#IndieMusic", "#AIMusic", "#NewMusic"],
  },
  film: {
    titles: [
      { text: "The Lighthouse Keeper Who Forgot the Sea | Short Film", angle: "Searchable" },
      { text: "Every Night He Lights It for No One", angle: "Story" },
      { text: "What Is the Light Really For?", angle: "Curiosity" },
      { text: "A Film About Waiting Too Long", angle: "Feeling" },
      { text: "The Sea Left Forty Years Ago, and He Is Still Out There Every Single Night Keeping the Lamp Burning", angle: "Bold" },
      { text: "The Keeper", angle: "Simple" },
    ],
    description:
      "The sea dried up forty years ago. He still climbs the stairs every night and lights the lamp.\n\n\"The Keeper\" is a quiet science fiction short about duty, memory and the things we go on doing after the reason has gone. One man, one tower, and a horizon with nothing on it until tonight.\n\nFor anyone who likes their science fiction slow, strange and human.\n\nDirected by [director name]\nMusic by [composer name]\n\nWho do you think he was waiting for?",
    hashtags: ["#TheKeeper", "#SciFiShortFilm", "#ShortFilm", "#Lighthouse", "#AtmosphericFilm", "#IndieFilm", "#AIFilm", "#Cinema"],
  },
};

export async function* writeSample(req: GenerateRequest, signal: AbortSignal): AsyncGenerator<StreamEvent> {
  const full = SAMPLES[req.kind];
  const json = JSON.stringify(req.section ? { [req.section]: full[req.section] } : full);
  await wait(900);
  for (let i = 0; i < json.length; i += 14) {
    if (signal.aborted) return;
    yield { t: "delta", text: json.slice(i, i + 14) };
    await wait(28);
  }
  yield { t: "done", sample: true };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

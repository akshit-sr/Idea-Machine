# Idea Machine

Give it a song or film topic. Get YouTube titles, a description and hashtags, ready to paste.

![The landing in Song mode: golden notes play inside a glass ball, above an example topic, title, description and hashtags](docs/images/landing.jpg)
![Results in Song mode, with a YouTube preview beside the titles](docs/images/song.jpg)
![Film mode while it writes: film runs between two glass reels above the topic](docs/images/film-writing.jpg)

- **Six titles**, each with a different approach, previewed the way YouTube lists them so you can see what gets cut off
- **A description** that leaves blanks like `[artist name]` instead of inventing facts
- **Hashtags** you can add to or remove
- **A slot for your own thumbnail**, so you can judge the picture and the title together. It stays in your browser and is never uploaded
- **Its own artwork for every idea**, captured from the moving glass, so you can spot it in your recent ideas
- **A background that joins in:** press Get ideas and the glass becomes turning film reels, or a flowing music staff with notes
- Edit anything, rewrite one part without losing the rest, and copy straight into YouTube's two boxes
- Writes in the language you typed the topic in

Every interface choice, and why we made it, is in [docs/ui-ux-decisions.md](docs/ui-ux-decisions.md).

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

It starts with sample results, so you can try it without an AI key. There is no daily limit on your own computer. To get real writing, put a free API key from [Google AI Studio](https://aistudio.google.com) in the same file and restart.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app and its server locally |
| `npm test` | Runs the tests |
| `npm run preview` | Builds and runs the production version locally |
| `npm run deploy` | Builds and puts it live on Cloudflare |

## Put it live

```bash
npx wrangler login
npm run deploy
npx wrangler secret put GEMINI_API_KEY
```

The app writes nothing until the key is set, so it is safe to deploy first. Your `.env` file is never uploaded; the live site uses the secret above. **Anyone with the link can use the app**, so use a key from a Google project with no billing set up. Then it can never cost anything.

Each visitor gets 20 requests a day, and the whole site 200. To change that, edit `DAILY_PER_VISITOR` and `DAILY_TOTAL` in `wrangler.jsonc` and deploy again. Compare the total with your own limits in [Google AI Studio](https://aistudio.google.com/rate-limit).

---

# System design

## What it has to do

| Need | What that means for the design |
|---|---|
| Save the studio time | One screen, results appear as they are written, two copy buttons that match YouTube's two boxes |
| Keep the AI key and its free allowance safe on a public link | The key stays on the server, behind daily and per-minute limits |
| Cost nothing to run | Gemini's free tier, one small Cloudflare Worker, and one counter |
| Be easy to look after | One codebase, one deploy command, the AI provider in one file |

It is a small free tool that anyone with the link can use. That is why there are no user accounts.

## The parts

```mermaid
flowchart LR
  subgraph Browser
    UI["React interface"]
    Glass["Liquid glass (WebGL)"]
    Store[("Recent ideas<br/>localStorage")]
    UI -- "typing, progress" --> Glass
    Glass -- "artwork" --> UI
    UI <--> Store
  end

  subgraph Cloudflare
    Assets["Static files"]
    Worker["Worker: /api/*"]
    Limits["Limit per minute"]
    Daily[("Daily counter<br/>Durable Object")]
    Secrets[["Secret:<br/>AI key"]]
    Worker --> Limits
    Worker --> Daily
    Worker --> Secrets
  end

  AI["Gemini API<br/>(free tier)"]

  Browser -- "page load" --> Assets
  UI -- "topic (JSON)" --> Worker
  Worker -- "prompt + schema" --> AI
  AI -- "text as it is written" --> Worker
  Worker -- "events, one per line" --> UI
```

| Part | Where | Job |
|---|---|---|
| Interface | `src/` | Form, results, editing, copying, recent ideas |
| Living background | `src/liquid/` | Liquid glass on the landing (`shader.ts`), film reels and music once writing starts (`scenes.ts`, moved by `stage.ts`). The same scenes play inside the glass ball on the landing. `swap.ts` times the wave between Song and Film, and `gl.ts` prepares it all in the background. Song's colours are in `palette.ts`. Also the progress indicator, and the source of each idea's artwork |
| Server | `worker/index.ts` | Routes, checks, streaming |
| Daily limit | `worker/daily.ts` | Counts today's requests, for each visitor and for everyone |
| AI | `worker/ai.ts`, `worker/prompt.ts` | The only files that know which AI is used, and what it is told |
| Shared | `shared/` | Types, limits and text helpers used by both sides |

## What happens when you press "Get ideas"

```mermaid
sequenceDiagram
  actor You
  participant UI as Interface
  participant W as Worker
  participant AI as Gemini API

  You->>UI: Topic, then "Get ideas"
  UI->>W: POST /api/generate
  W->>W: Check limit per minute, input, daily limit
  alt Daily limit reached
    W-->>UI: 429 with the time it starts afresh
    UI->>You: "You can write more after 1:30 pm"
  end
  W->>AI: Prompt, output schema, stream on
  opt Busy, silent, or free limit reached
    W->>AI: Same request to the next free model
    W-->>UI: {"t":"restart"} if some text had already been sent
  end
  loop While it writes
    AI-->>W: Piece of JSON
    W-->>UI: {"t":"delta"}
    UI->>UI: Read the unfinished JSON, show what is ready, wind the film on or bring in more notes
  end
  AI-->>W: Why it stopped
  W-->>UI: {"t":"done"} or {"t":"error"}
  UI->>UI: Save to recent ideas
```

If you press Stop or close the page, the Worker cancels the AI request too, so it doesn't use up your free allowance.

## The API

| Route | Takes | Returns |
|---|---|---|
| `GET /api/session` | nothing | `{ sample }`, or `503` when there is no AI key |
| `POST /api/generate` | `{ kind, topic, mood, credits, section?, current? }` | A stream of JSON lines: `delta` (and `restart` if another model takes over), then `done` (with how many turns are `left` today) or `error`. `429` with `resetsAt` when a daily limit is reached |

`section` and `current` are sent when only one part is being rewritten. The AI then sees the rest of the draft and returns just that part.

## Decisions and trade-offs

**Streaming, with JSON.** The AI must return a fixed shape (enforced by a schema), and a fixed shape normally means waiting for all of it. `shared/partial-json.ts` reads JSON that isn't finished yet, so titles show up as they are written. The cost is about 100 lines of our own code, tested by cutting real output at every possible character.

**A daily limit, not a passcode or accounts.** Anyone can try the app straight away, and nobody can use up the free allowance alone. One Durable Object does all the counting, so the count is exact. Three details:

- The day starts at midnight in California, when Google's allowance starts afresh.
- If the AI fails, the turn is given back.
- Visitors are told apart by internet address, so people on the same Wi-Fi share one allowance. Addresses are erased when the day is over.

**Ideas live in the browser.** Nothing you write is stored on our server. The trade-off: ideas don't follow you to another device, and clearing the browser clears them. The last 20 are kept.

**One AI provider at a time.** `worker/ai.ts` is the only file that talks to the AI. To switch, rewrite `write()` so it yields the same JSON text. Supporting several at once would add settings nobody asked for.

**Gemini's free tier.** It costs nothing, which suits a small studio tool. There are two trade-offs:

- **Privacy:** Google uses what you send on the free tier to improve its products. Don't type in anything you need to keep secret, such as an unreleased title or a plot twist. Turning on billing for the key ends that, and starts charges.
- **Limits:** the free allowance is capped per minute and per day. Your own numbers are in [Google AI Studio](https://aistudio.google.com/rate-limit).

**Four models, in order.** Free models get overloaded, and sometimes don't answer at all. The app asks Gemini 3.8 Flash first, then 3.6 Flash. Each gets 6 seconds to start talking. After that come two Lite models, which write a little more plainly but usually answer. If one breaks off half way, the next starts again from the top. A struggling model is skipped for a minute, so the wait isn't repeated. The list is at the top of `worker/ai.ts`.

**The glass is drawn by hand, not with a 3D library, and built to stay smooth.** On a 120 Hz laptop with built-in Intel graphics, the first version managed 74 frames a second with 47% of them late. It now holds about 120 with almost none late, including while text streams in and while scrolling. Three changes did it:

- The drops are positioned once per frame on the CPU, instead of again for every step of every pixel.
- Pixels that can't show glass skip the expensive part.
- Panels no longer use the browser's live blur. The shader paints the glass out of focus behind them, which looks the same and costs almost nothing.

**Firefox needed one more.** Preparing one large shader froze the page for about five seconds. It is now four small ones, and the page never waits for them: it leaves a marker behind the work and checks each frame whether the marker has been passed. While they are being prepared, the page shows a still backdrop.

If frames still arrive unevenly, `src/liquid/pace.ts` draws fewer pixels, and tries the sharper picture again once things are calm. It ignores a steady slow rate, because that is just a 60 Hz screen or a battery saver.

## Security

| Risk | Protection |
|---|---|
| Someone takes the AI key | It is a Cloudflare secret, used only in the Worker. It is never sent to the browser, put in a web address or written to logs |
| A stranger uses up the free allowance | 20 requests a day and 12 a minute per visitor, and 200 a day for the whole site |
| Another website uses our server | Browsers only allow requests from our own page |
| A missed setup step | No AI key means every API route answers `503` |
| Text in the topic trying to redirect the AI | The topic is marked as material, the output shape is fixed, and it is only ever shown as plain text |
| Script injection | React escapes everything, and a strict Content-Security-Policy allows only our own files |

The limit per minute is approximate, but the daily ones are exact. Someone with many addresses could still use up the site's 200 for a day. With no billing on the Google project, the worst case is a used-up allowance, not a bill.

## When things go wrong

| What happens | What you see |
|---|---|
| A model is busy or has reached its limit | Nothing: the next model answers |
| All four have reached their limit | A message saying when to try again |
| You, or everyone together, reach the daily limit | A message with the time you can come back, in your own time zone |
| AI safety check declines a topic | You are asked to describe it differently |
| Writing stops half way | Another model starts again. If none can finish, your previous results come back |
| A bad AI key | A message that says exactly that |
| No WebGL on the device | A still colour backdrop. Everything else works the same |
| Browser storage blocked | Everything works, but ideas aren't kept |

## If it needs to grow

1. **Shared history across the team:** add Cloudflare D1 and store ideas on the server.
2. **Only for the team again:** put Cloudflare Access in front, which also tells you who did what.
3. **Better titles over time:** record which title gets picked and use those picks to improve the prompt.

## Built with

React, TypeScript, Vite, Cloudflare Workers, the Gemini API and hand-written WebGL. Type is [Host Grotesk](https://fonts.google.com/specimen/Host+Grotesk), served with the app under the SIL Open Font License.

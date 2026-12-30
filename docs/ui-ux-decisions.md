# UI/UX decisions

Every interface choice in Idea Machine, logged when it was made. Newest at the bottom.
Each entry says what we chose, why, and what we turned down.

There were two designs. The first was built around a spinning disc (entries 2, 3, 4, 6, 7, 8, 9 and 17) and was replaced on 30 December 2026. The one in use starts at entry 20. Those older entries stay, because knowing what didn't work is part of the record.

## 1. One screen, no accounts
**Chose:** topic in, results on the same page. Recent ideas are kept in the browser.
**Why:** the tool exists to save time, and every extra page or login costs some.
**Turned down:** a multi-step wizard, user accounts, a dashboard.

## 2. The centrepiece is a living optical disc (first design, replaced)
**Chose:** a large disc whose rainbow is calculated from real light diffraction, so it shifts as you move the pointer.
**Why:** the brief was "something so good you always want to look at it". A disc is the one object that carries both a song and a film, so it belongs to a music and film studio. Its colour never repeats exactly, which is what holds the eye.
**Turned down:** the first plan, flat labels like those on tapes and film cans. It was tidy but nothing you would stare at. Also stock gradients and particle backgrounds, which could belong to any product.

## 3. The disc shows what the app is doing (first design, replaced)
**Chose:** your topic prints around the label as you type. While the AI writes, the disc spins up and burns from the centre outward, the way a real disc is written.
**Why:** the beautiful thing is also the progress indicator, so the wait is worth watching.
**Turned down:** a spinner, a progress bar, skeleton boxes.

## 4. Song is lights up, Film is lights down (first design, replaced)
**Chose:** switching to Film dims the whole page like a cinema. Song brings the lights back.
**Why:** you can tell which mode you are in without reading anything.
**Turned down:** a separate dark-mode switch, which would be one more control to think about.

## 5. The topic is the headline
**Chose:** the largest type on the page is the words you are typing.
**Why:** your idea is the most important thing on screen, not our marketing line.
**Turned down:** a slogan above a small text box.

## 6. Colour comes from the disc (first design, replaced)
**Chose:** two quiet page colours, pale silver-blue for Song and deep violet for Film, with one label colour each: coral pink and amber. Everything else that is colourful is the disc.
**Why:** one spectacular thing reads better than five competing ones.
**Turned down:** coloured panels and gradients around the page.

## 7. One type family, in two widths (first design, replaced)
**Chose:** Special Gothic Expanded for headings, the topic and the chosen title. Special Gothic for everything else.
**Why:** wide, heavy lettering looks like the print on discs and hi-fi gear, and the two belong together.
**Turned down:** a serif for "creative" flavour, and the usual interface fonts.

## 8. You can touch the disc (first design, replaced)
**Chose:** drag or flick the disc and it spins, then settles. Each keystroke gives it a small nudge.
**Why:** things that respond to you are the ones you go back to.
**Turned down:** sound effects, which would clash with the music people are working on.

## 9. The chosen title takes the label colour (first design, replaced)
**Chose:** six titles in a plain list. The one you pick grows and sits on the label colour, and you can edit it right there.
**Why:** you compare titles by reading down a list. The big one is always the one you will copy.
**Turned down:** a grid of cards, which makes six short lines harder to compare.

## 10. See it as YouTube shows it
**Chose:** a live preview in two places, the phone home feed and the "up next" list, each marked "Fits" or "Gets cut off".
**Why:** a character count can't tell you what a viewer will see. The preview uses YouTube's plain look on purpose, so it isn't mistaken for ours. Sizes are close, not exact, because YouTube changes them.
**Turned down:** a score out of 100, which would be made up.

## 11. Two copy buttons, matching YouTube's two boxes
**Chose:** "Copy title" and "Copy description and tags".
**Why:** that is exactly how you paste into YouTube. On phones they stay fixed at the bottom of the screen.
**Turned down:** one "copy everything" button, which you would then have to split by hand. Our first version floated the buttons over the page on desktop too, but they covered the description, so we moved them under the preview.

## 12. Blanks, not made-up facts
**Chose:** missing facts appear as `[artist name]`, with shortcuts below the description that select each one for you to type over.
**Why:** a wrong credit published on YouTube costs more time than it saved.
**Turned down:** letting the AI fill the gaps.

## 13. Rewrite one part, and stop at any time
**Chose:** each section has its own "New…" button. Stop, or an error, brings back exactly what you had.
**Why:** people try more ideas when nothing can be lost.
**Turned down:** regenerating everything every time.

## 14. Ask for the passcode at the last moment (the passcode was removed in 48)
**Chose:** the app opens straight away. The passcode is asked for on the first "Get ideas", which then carries on by itself. It is remembered for 30 days.
**Why:** the first thing you see should be the app, not a lock.
**Turned down:** a login page.

## 15. Extra details stay folded away
**Chose:** mood, genre, credits and links sit behind "Add details".
**Why:** most ideas only need the topic. One question feels quick; four feel like a form.
**Turned down:** showing every field from the start.

## 16. Plain words
**Chose:** buttons say what they do, and errors say what happened and what to do next.
**Why:** nobody should have to decode the interface.
**Turned down:** "Generate", "Oops!", and disc jargon in the buttons.

## 17. Phones get their own layout (first design, replaced)
**Chose:** the disc rises like a sun at the bottom of the start screen, then shrinks to the top corner once there are results.
**Why:** the words need the space, but the disc should never disappear.
**Turned down:** hiding the disc on small screens.

## 18. Comfortable for everyone
**Chose:** full keyboard use, visible focus, labels for screen readers, and a still disc for anyone whose device asks for less motion.
**Why:** a striking design still has to work for the whole team.

## 19. Running out of free AI is not a dead end
**Chose:** the app runs on Gemini's free tier. If one model has reached its limit, the next answers without a word. Only when all of them are used up do you see a message, and it says when to come back.
**Why:** free tiers run out, and a tool you can't rely on gets abandoned.
**Turned down:** showing a model picker or a usage meter, which would make the limits your problem to manage.

# Second design: Liquid

## 20. Choose by looking, not by describing
**Chose:** three live, moving designs side by side: Projector (your words as beams of light), Session (a bright editing timeline) and Liquid (flowing glass on vivid colour). Liquid was picked.
**Why:** the disc wasn't the look we wanted, and a look is much easier to recognise than to put into words.
**Turned down:** polishing the disc, or guessing a second time.

## 21. Liquid glass is the centrepiece
**Chose:** drops of glass that merge, stretch and bend the light behind them. They follow your mouse, and no two moments look the same.
**Why:** it is something you want to keep watching, and it feels alive without distracting from the words.
**Turned down:** a stock 3D model or a looping video, which repeat and slow the page down.

## 22. The glass shows what the app is doing (changed in 35)
**Chose:** it ripples when you type. While the AI writes, it breaks into circling drops, which flow back together as your ideas arrive.
**Why:** the wait has something worth watching, and you can see it coming to an end.
**Turned down:** a spinner or a progress bar.

## 23. Every idea gets its own artwork
**Chose:** when the writing is done, the app keeps a picture of the glass at that moment. It becomes the picture beside that idea in Recent ideas. (It was also the thumbnail in the YouTube preview until entry 33.)
**Why:** a real-looking preview is easier to judge than a grey box, and you can find an old idea by its picture.
**Turned down:** a placeholder image shared by every idea.

## 24. Each mode has its own light (Song's colours changed in 38)
**Chose:** Song is electric blue, pink and orange, like gig lights. Film is deep teal and orange, the classic colour grade of cinema.
**Why:** you know which mode you are in at a glance, and each world feels like its subject.
**Turned down:** one palette with a different accent.

## 25. Glass panels, tinted for reading
**Chose:** frosted panels with a dark tint, white text, and solid white for the two things that matter most: the chosen title and the main buttons.
**Why:** clear glass looks lovely but makes text hard to read when something bright drifts behind it. In testing, the preview captions had exactly that problem until they got a panel of their own.
**Turned down:** fully clear glass, and a separate card for every section.

## 26. The form glides instead of the page changing
**Chose:** the topic box moves from the bottom of the start screen to the top of the results in one smooth motion.
**Why:** you never lose your place, and it feels like one screen rather than two.
**Turned down:** a hard jump, or everything fading in piece by piece.

## 27. Yellow means "look here"
**Chose:** one bright yellow, used only for things that need you: a title that gets cut off, a count over the limit, a blank to fill in.
**Why:** when one colour has one job, you learn it straight away.
**Turned down:** red warnings, which make a small fix feel like a mistake.

## 28. One typeface, Host Grotesk
**Chose:** one clean, slightly rounded family for everything, set large and tight for the topic and the chosen title.
**Why:** the glass has plenty of character already, so the type stays calm and easy to read.
**Turned down:** a second display face.

## 29. The same experience on a phone
**Chose:** the glass floats above, and the form sits within reach of your thumb. With results, the copy buttons stay fixed at the bottom.
**Why:** ideas often arrive away from the desk.
**Turned down:** hiding the glass on small screens.

## 30. No lock where nobody else can get in (the passcode was removed in 48)
**Chose:** the passcode is only asked for on the live site. On your own computer the app just works. The box now says why it exists and who to ask.
**Why:** it popped up in the middle of a first idea with no explanation, and the reaction was "the hell?". A lock should protect people, not surprise them.
**Turned down:** keeping it everywhere for consistency.

## 31. Smooth comes before fancy
**Chose:** the glass and panels were rebuilt to keep up with a 120 Hz screen. On the same laptop, late frames went from 47% to almost none.
**Why:** it visibly lagged. A beautiful animation that stutters feels broken, and an average frame rate had hidden the problem, so we now count late frames instead.
**Turned down:** the browser's built-in frosted blur, which re-blurs the page on every frame. The new version paints the same look directly.

## 32. A preview that looks like the real thing
**Chose:** the YouTube preview now has a channel picture, views, time and menu, like a video you have just uploaded. The artwork is drawn specially for it, so it is always whole and centred. The labels say "Title fits" or "Title gets cut off", and a line explains that the picture stands in for your own thumbnail.
**Why:** the old one showed a half-cropped blob, a grey circle and the word "Fits", and the reaction was "what is this?".
**Turned down:** made-up view counts, which would look impressive but mean nothing.

## 33. An empty slot, not a pretend thumbnail
**Chose:** the thumbnail space is now clearly empty: a dashed frame, a picture icon and "Your thumbnail goes here". You can click it or drop an image in to see your real thumbnail beside the title, at both sizes.
**Why:** the glass artwork looked like a finished thumbnail that had gone wrong. An example that looks real gets judged as real, so a placeholder has to look like a placeholder.
**Turned down:** explaining the artwork with a caption, which we tried first (entry 32). If a picture needs a caption to say it isn't broken, it's the wrong picture.

## 34. If you can tap it, it looks like a button
**Chose:** every action now has an edge, a fill and an icon: New idea, Recent, Add details, New titles and the rest. Titles have a circle to pick, with a tick on the chosen one, under the heading "Pick a title". Text you can change has an Edit button, and the topic sits in a visible box. On phones, the things you tap are about as big as a fingertip.
**Why:** "New idea" and "Recent" were plain white words. It didn't cross anyone's mind that they could be tapped, and a phone has no mouse-over to give it away.
**Turned down:** underlines, which read as web links, and a first-visit tour, which explains a problem instead of fixing it. Solid white stays reserved for the main action, so the order of importance is still clear.

## 35. The background becomes the subject
**Chose:** the landing keeps the liquid glass. Press Get ideas and it melts into a scene that loops for as long as you stay. **Film** is two glass reels with a strip of glowing frames running between them. **Song** is a music staff of five strings, with glass notes riding along and a plucked ripple running through.
**Why:** people who tried it loved the landing and wanted the page after it to feel just as alive, and to know whether it was a film or a song.
**Turned down:** a looping video, which is heavy, repeats and can't react. Also a spinning record for songs, because a disc was the design we had already moved on from.

## 36. The scene is still the progress bar
**Chose:** the film winds from the left reel to the right as your ideas arrive. In Song, more notes join the staff. The film and the notes also move faster while the AI is writing.
**Why:** something beautiful that also tells you "nearly there" makes the wait feel shorter.
**Turned down:** keeping the circling drops from the first version. They were pretty, but said nothing about film or music.

## 37. Lively at the edges, calm behind the words
**Chose:** with results on screen, the reels sit at the sides and the film arches over the top of the page. Behind the panels everything goes dim and out of focus. The header buttons get a more solid backing where film and notes pass behind them.
**Why:** the motion should reward a glance without fighting the text you came to read.
**Turned down:** the full scene at full strength behind the text. For anyone whose device asks for less motion, the scene holds still.

## 38. Song wears velvet and gold
**Chose:** near-black wine at the top, warming to crimson, with golden strings and notes. It replaces the bright blue, pink and orange. The icon and the buttons match.
**Why:** Film's deep, graded look was the favourite, and Song felt like a different app beside it. Now both have the same after-dark mood, each with its own colours: teal and orange for cinema, wine and gold for a music club. White text is also easier to read on it.
**Turned down:** two other schemes tried on the real screens. Neon night was black, hot pink and cyan. Ultraviolet was indigo and icy blue. Our own first version of velvet and gold was changed too: the glass on the landing came out salmon pink and looked like skin, so it was relit in gold.

## 39. Nothing crosses the name
**Chose:** film, strings and notes fade out around "Idea Machine" in the corner.
**Why:** a string passing behind the name looked like it had been crossed out.
**Turned down:** a box behind the name, which would make it look like one more button.

## 40. Recent ideas stay tidy, however long the topic
**Chose:** each topic takes two lines at most, then "…". The Remove button became a round bin that is still thumb-sized. The heading stays put while the list scrolls, and the panel is solid, so nothing shows through it. After a removal, an Undo bar appears.
**Why:** on a phone, long topics were squeezed to one word per line, and a single idea could fill the screen. Two lines are enough to recognise an idea, and opening it shows the rest.
**Turned down:** swiping to remove, which nobody would guess is there. Also an "Are you sure?" question, which slows down everyone to protect against a rare slip. Undo does that without getting in the way.

## 41. A phone that shows what the app does (the phone was replaced in 44)
**Chose:** a phone floats on the left of the landing and plays a short loop. A topic is typed in, then a title, description and hashtags arrive under a picture: a dancing golden note for Song, or a turning reel and film strip for Film. There are three examples for each. It slides away when the big scene begins.
**Why:** the landing was beautiful but didn't say what the app was for. Now you understand it in a few seconds without reading any instructions.
**Turned down:** a headline and a paragraph of explanation, and a "How it works" section. On small phones, or when the form needs the space, the showcase phone gives way, because the form matters more.

## 42. The phone, redesigned like a product shot (replaced in 44)
**Chose:** an upright phone with a brushed metal edge, slim black bezels, side buttons and a status bar. Its screen plays the app's own glass notes and film reels, drawn live, and fades softly into the title, description and hashtags.
**Why:** the first one was tilted, thick-framed and showed a clip-art note. Next to the real glass it looked like a sticker. Showing the real scenes also makes the phone an honest preview of what you get.
**Turned down:** a photo of a real phone model, which would date quickly and advertise somebody else's product.

## 43. Song on the left, Film on the right (the glide became liquid in 45)
**Chose:** switching modes glides the phone across the page, passing behind the form, while the notes on its screen turn into film reels. The glass drifts the other way to keep the balance.
**Why:** the two modes now feel like two sides of one stage, and the movement makes the switch satisfying.
**Turned down:** fading out on one side and in on the other, which loses the feeling that it's the same phone.

## 44. A glass ball instead of a phone
**Chose:** the example now plays inside a ball of glass. The notes and film reels bend and magnify as they pass through it, and the topic, title, description and hashtags float below. It still glides to the right for Film.
**Why:** two phone designs were turned down. The frame wasn't the problem. A phone is a hard, everyday object, and it didn't belong in a world made of liquid glass. The ball looks like one more drop of it.
**Turned down:** three other ideas, tried on the real page: the scene floating with no frame, a glass video card, and removing the example altogether.

## 45. Changing between Song and Film is liquid
**Chose:** a wave of liquid glass runs out from the switch, and the new colours flood in behind it. The page bends as it passes through the wave. Meanwhile the ball melts, flows through the big glass, pinches off on the other side and forms again with the other scene inside. On the results screen, the same wave turns notes into film reels. It takes 1.35 seconds, and pressing the switch again midway runs it backwards.
**Why:** before, the ball slid across like a card and the colours faded, which was the only moment the glass didn't behave like glass. Starting the wave at the switch shows that your press caused it.
**Turned down:** a plain cross-fade, and a hard-edged circle that wipes across the page. The two colours now run into each other under the wave. People who ask their device for less motion get an instant change.

## 46. Smooth in Firefox too
**Chose:** the glass is prepared in the background, while the page shows its own colours and the form is ready to use. The glass then fades in, usually two to three seconds into a first visit, and up to five on a busy computer. Later visits are quicker.
**Why:** Firefox used to freeze for about five seconds each time the page opened. A calm background with a working form is better than a beautiful page that doesn't respond.
**Turned down:** a loading spinner, since nothing you need is missing, and a simpler look for Firefox only.

## 47. Hints of the same length
**Chose:** Film's hint is now "a keeper who forgot the sea".
**Why:** the longer one needed two lines, so the form jumped taller on every change to Film.
**Turned down:** always keeping room for two lines, which leaves an empty gap in Song.

## 48. No passcode, a daily limit instead
**Chose:** anyone with the link can use the app at once. Each visitor gets 20 requests a day. The app only mentions it when five or fewer are left. When they run out, it says what time you can write more, in your own time zone. If the AI fails, the turn is given back.
**Why:** a passcode stops exactly the people you want to impress. A limit protects the free AI allowance just as well, and most people will never notice it.
**Turned down:** a counter that is always on screen, which makes people feel rationed. Also accounts, which are a lot to ask before someone has seen a single title.

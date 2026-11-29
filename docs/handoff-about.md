# Handoff: portfolio redesign, from the hero to the About section

Written 2026-11-30 at the end of the hero session. Read this whole file before
designing anything. `AGENTS.md` (Next.js notes + **Performance rules**) applies
to every change.

## Where things stand

- **Branch:** all redesign work is on `redesign`, pushed to `origin/redesign`.
  **Nothing goes to `main` until the whole redesign is complete.** Commits end
  with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Hero: finished** (last commit `47e6c41`). Files:
  `components/hero/MorphHero.tsx`, `MorphField.tsx`, `morph.module.css`.
  The old CRT hero files in `components/hero/` (CRT*, ChannelKnob, HeroSection,
  MobileGamepad, crtShader, hero-overlay, snake, useChannel) and
  `components/crt-concepts/` + `app/crt-concepts/` are unused concept code.
- **Next: the About section** (`components/about/`: `AboutSection.tsx`,
  `SkillTree.tsx`, `SkillsMarquee.tsx`). It still has the old look (Chakra
  Petch / mono HUD / CRT era) and must be redesigned to match the hero.
- After About: Projects, Experience, Contact, Footer, Nav, one at a time, same
  process.

## The hero, as built (the design system the rest should grow from)

- **Look:** near-black ground `#0b0c10`, off-white ink `#f2f1ec` / `rgb(236,232,220)`,
  muted `#8a887f`, body copy `#b9b8b0`. **No accent colour.** The lime/green
  theme (`#c8ff3d`) was removed from the entire site, icons and share card
  included; do not bring back a bright accent without asking.
- **Type:** the name in Archivo (`--font-ident`) at `font-stretch: 125%`,
  weight 800, huge; body in Geist. Plain, readable copy.
- **Layout:** one grid shared with the nav (gutters 16 / 24 / 40px, frame stops
  at 2200px). Landscape: words in a left column (~44%), the picture's stage to
  the right; portrait: stage on top, words underneath. The canvas measures
  where the words landed, so they can never disagree.
- **The ink:** one swarm of particles that draws the user's interests in turn:
  **F1 car, Games (a handheld console), DJing, Board games (Connect Four),
  Drums**. Each picture animates its own subject once formed. Between pictures
  the ink morphs across the page. A share of loose ink drifts everywhere on a
  flow field. Long fine **ink streams** (drops let out from a spring, riding
  the same flow field) wander the page.
- **Pointer:** moving the pointer sweeps ink along and parts it; swept picture
  ink rides the flow field and fans into fine curling strands, brightens to
  white, then heals. Same behaviour for every element (pictures, loose ink,
  streams).
- **Motion:** entrance is pure CSS (name rises, line fades) from the first
  paint; visible Pause button; reduced motion respected.
- **Performance:** quality adapts (weak devices / Save-Data start lighter; the
  first second of frames steps quality down if needed), pictures prepared
  lazily, no per-frame allocation. Measured on the production build: 60 fps on
  a 4× throttled phone, ~48 fps at 6×; name on screen 0.2s desktop, 2.2s at
  4× + slow 4G, 4.1s at 6× + 3G. **The intro loader was removed.**

## The plan for About (decided earlier with the user)

Use the **tree** idea from the reel the user loved (DegISK8Iyfj below), made
our own, not a copy: an organic tree that **grows in on scroll and stays alive
at rest**.
- trunk = the user; branches = **Frontend, Backend, Infra, Games**, plus an
  **after-hours branch for interests**;
- fruits = tools/skills, with hover (desktop) or tap (phone) details;
- it replaces the current game-style `SkillTree.tsx`.
It must belong to the hero's world: same ink, same off-white on near-black,
same pointer behaviour where it makes sense. Design it, show options, get the
user's choice before building it all.

User's interests (for the after-hours branch): Ferrari / F1, PS5 and gaming,
game development, DJing, drums, board games, cooking.
Content note: the site still says the user works at Finrep; they now work at
**rune.ai**. Don't change content until the design is final (ask first).

## Every inspiration reel the user shared

The user's own words are in quotes. None is to be copied; they are ideas.

| Reel | What it is / why it was shared |
|---|---|
| https://www.instagram.com/reel/DegISK8Iyfj/ | **The tree portfolio** — "This idea is crazy right." Hand-drawn tree, glowing fruit orbs with hover labels, drifting leaves piling up, a punny serif headline ("I design experiences that grow on people"). User: "Not for hero section, but we can use this for About me and to showcase tech stacks." **This is the About section's starting point.** |
| https://www.instagram.com/reel/DfqKKHiPPdr/ | sl.devspace: a portrait as a 3D dot sculpture that follows the cursor; a click dissolves the dots into the photo. Seed of the ink hero. |
| https://www.instagram.com/reel/Dfuax8ZIIOe/ | Folitox "Keystroke": portfolio built around a 3D mechanical keyboard. Idea reference only. |
| https://www.instagram.com/reel/DcoKnHuzThn/ | kevin.snippet: three libraries (Lenis smooth scroll, GSAP SplitText reveals, a UI library). |
| https://www.instagram.com/reel/Dc1ENsHzNSj/ | kevin.snippet: three sites (a shader/effects editor, daisyUI, a studio demo). Low relevance. |
| https://www.instagram.com/reel/DfSNfcsIAlG/ | mahadmateen.ai: a Claude Code design-skills stack. Tools, not design. |
| https://www.instagram.com/reel/DfuS64eP0Gk/ | sahni.ai: more design skills/MCPs. Tools, not design. |
| https://www.instagram.com/reel/DfsiQX9S5Jw/ | yellow.aiguru: general coding tools. Tools, not design. |
| https://www.instagram.com/reel/DeLXOK-ozyh/ | Shared with the two below: "These are all inspiration ideas we can use. Not needed to exactly copy but better to have inspiration as much as possible to create a great portfolio website which works best on phone and web." (Notes on what it shows weren't kept; look at it again.) |
| https://www.instagram.com/reel/DfSZZs8IjlB/ | "One more reel I found, can be taken for inspiration." (Look at it again.) |
| https://www.instagram.com/reel/Df5I1tmzJu6/ | "Only for inspiration, can check if this website has some examples and can help us design something in that side for us as well, not exact copy." (Look at it again.) |
| https://www.instagram.com/reel/Dewzoj7Pc7O/ | A "Contact" button covered in fur that parts where the cursor passes. "These types of button components can be also added, not compulsory." Use one signature button, likely Contact, adapted to the ink world. |
| https://www.instagram.com/reel/Df5jXz5Co0w/ | A gallery of crafted toggles (snow globe, mercury, eclipse...). "If we think to add a theme switcher, not compulsory." |
| https://www.instagram.com/reel/DdlYJZEzGhn/ | Skills to install (already done: Addy Osmani's agent-skills, Ponytail). Not design. |

Instagram needs a login to play reels; earlier sessions stepped through them
frame by frame in the browser. Also referenced: docs/ux-research.md (the
research on standout portfolios and the anti-template checklist).

## Corrections the user had to make — don't repeat these

**Process**
- **When the user shows a screenshot, find exactly what in the code produced
  it, then match it.** The user had to repeat "lines made of dots" three times
  because I kept guessing (dot trains, ribbons of strokes, single strokes). The
  thing they pointed at was the hero's own loose ink trail. If unsure what a
  reference is, say what you think it is and check before building.
- **Verify over time, not one frame.** A bug ("the lines only show for the first
  two pictures") only appeared after several cycles. Capture several cycles and
  sizes before saying it works.
- **Don't say "done" without screenshots at phone, tablet and desktop sizes.**
- **Never push to `main`.** Work on `redesign`.

**Design**
- **Design the page on one grid for every screen size.** The user rejected
  pictures "just added anywhere, not thought of the page spacing at all in
  different screen sizes". Every element belongs to the shared grid.
- **Use the space, deliberately.** Empty corners were called out (top-left,
  top-right), but the fix is a composed layout, not scattering things.
- **Everything must look like one system.** New effects must use the same
  material as the rest (the ink, its trails, its physics). A separately styled
  effect ("not going with the other transition") was rejected.
- **Interactions behave the same everywhere.** If the pointer sweeps ink in one
  place, it sweeps it the same way in all places.
- **No green/lime anywhere**, and no bright accent without asking.
- **No lists/indices of what's on screen** (a list of the hero's pictures was
  removed); no extra chrome the user didn't ask for.
- **Never resurface rejected ideas.** Rejected: chess, backgammon, pictures
  scattered across the page, the face/portrait picture and the code picture in
  the hero, the wide gamepad (the handheld is the Games picture), the intro
  loader, the old CRT / desk room / broadcast TV / terrain / platformer / work
  map / request trace / ecosystem / sky / control playground concepts.
- **The hero must not reuse project or work content**; sections each have their
  own job.
- **Content readable first:** text is real, server-rendered and visible on the
  first paint; never hidden behind a loader or a JS-dependent entrance.

**Performance** (full rules in `AGENTS.md`): build fast for slow networks and
old phones from the first commit, and measure the production build throttled
(4× / 6× CPU, slow 4G / 3G) before calling a section done.

## Dev setup notes

- Dev server runs in WSL from a mirror (`~/portfolio-wsl`, Node 22 via nvm);
  sync with `rsync -a --delete --exclude node_modules --exclude .next --exclude
  .git /mnt/e/Personal/Portfolio/ ~/portfolio-wsl/`, then
  `npx next dev -p 3000`. Git Bash on Windows has no node/python.
- Screenshots: playwright-core + a headless Chromium in WSL (`~/shots`,
  `shot2d.js <path> <outPrefix> <steps-json> <w> <h>`).
- If CSS changes don't show, the dev server's Turbopack cache is stale: stop
  it, move `.next` aside, restart.
- Checks: `npx tsc --noEmit -p . | grep -v app/concepts`, eslint on touched
  files (the 4 errors in `Loader.tsx` are gone with the loader; check for others).

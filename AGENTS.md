<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Performance rules (every section, from the first commit)

The site must load fast on slow networks and run smoothly on old, slow phones.
Build each section to these rules up front; don't leave performance for a
later pass.

**Loading**
- Real text (headings, copy) is server-rendered and readable on first paint.
  Never hide the main content behind a loader or an entrance that waits on
  JavaScript; animate it in from a state that is already painted.
- Anything heavy (three.js, big canvases, video, large images) loads only when
  its section is near the viewport (`next/dynamic` with `ssr: false` +
  IntersectionObserver), never on page load for below-the-fold sections.
- Respect `navigator.connection.saveData` / slow `effectiveType`: serve a still
  or lighter version instead of the heavy one.
- Images through `next/image` with real sizes; fonts: only the weights and
  subsets actually used, `display: swap`.
- Budget: no section adds more than ~60KB gzipped JS to the initial load.

**Running**
- Canvas / WebGL: cap the device pixel ratio (1 on low-end), scale particle or
  object counts to the device, and measure frame time for the first second,
  stepping quality down if frames run over ~22ms.
- No allocations inside animation loops (no `new` arrays/objects per frame).
- Heavy setup (sampling, geometry) is split up: build what is needed for the
  first frame now, the rest in idle time (`requestIdleCallback`).
- Pause all animation when the section is off screen (IntersectionObserver) or
  the tab is hidden; honour `prefers-reduced-motion`; animate only
  `transform` and `opacity` in CSS.

**Done means measured**
- Before a section is called done, measure the production build (`next build`
  + `next start`) at 1×, 4× and 6× CPU throttling with slow 4G / 3G, and
  report FCP, LCP, long-task time and frame rate. Targets: LCP < 2.5s on 4G,
  ≥ 45fps at 4×, still usable (≥ 24fps) at 6×.

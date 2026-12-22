# DisabledFuture

This is a static Astro site. Use Node 22.24 or a compatible newer release. Run `npm ci`, then `npm run dev`. The deployment workflow checks the TypeScript, builds the site and uploads `dist` to Cloudflare Pages.

## Content

The home screen uses the full-color GitHub avatar saved with the site. The Projects panel has three empty slots. The Notes panel is a scratchpad for the current visitor. Its text, motion preference, glass tint, intensity and clock format stay in the browser. No account or database is involved.

## Component sources

The starting point was the [Jimo catalog at 76ffb30](https://github.com/chengangrun-ai/jimo/tree/76ffb3009f897ddb3536324875cfe47b01fa9a8b/data/code/free). This site adapts the free [React Bits](https://github.com/DavidHDev/react-bits) components by David Haz for a static Astro page. See the [React Bits notice](public/react-bits-license.txt) and [Manrope notice](public/manrope-license.txt). Both ship with the production files.

| Component in Jimo | How it fits this page |
| --- | --- |
| [Magic Bento](https://reactbits.dev/c/components/magic-bento) | A shared pointer, cached panel positions, spring response and a click wave across adjacent panels. |
| [Glass Surface](https://reactbits.dev/c/components/glass-surface) | A single WebGL context bends live light at the glass edge, with a different displacement per color channel. |
| [Silk](https://reactbits.dev/c/backgrounds/silk) and [Gradient Blinds](https://reactbits.dev/c/backgrounds/gradient-blinds) | The first shader draws moving folds into a smaller texture. The second passes that light through vertical flutes and adds a pointer response. |
| [Specular Button](https://reactbits.dev/c/components/specular-button) | Perimeter math places the highlight along a capsule as the pointer travels over it. |
| [Profile Card](https://reactbits.dev/c/components/profile-card) | The avatar responds to movement at a different depth from the card. Its original colors are preserved. |
| [Pill Nav](https://reactbits.dev/c/components/pill-nav) | Two spring-driven edges stretch and compress the selected tab. Keyboard focus also moves it. |
| [Folder](https://reactbits.dev/c/components/folder) | The Projects folder uses the tabbed back, offset paper positions and hinged flap adapted to inline SVG and CSS. |
| [Counter](https://reactbits.dev/c/components/counter) | The local clock rolls changed digits by the shortest path. Tapping changes the hour format. |
| [Elastic Slider](https://reactbits.dev/c/components/elastic-slider) | The intensity control stretches at its ends while retaining native keyboard input. |

## Rendering

The glass effect stays inside the profile card. It uses two passes, a pixel budget, a lower idle rate and a quality adjustment on slower frames. Motion can be paused. Browsers without WebGL use CSS lighting. All runtime assets come from the same origin. There is no remote component loader or audio player.

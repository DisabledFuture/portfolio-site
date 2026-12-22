# DisabledFuture

This is a static Astro site. Use Node 22.24 or a compatible newer release. Run `npm ci`, then `npm run dev`. The deployment workflow checks the TypeScript, builds the site and uploads `dist` to Cloudflare Pages.

## Content

The home screen has a profile with the original full-color GitHub avatar and a Projects folder. Its three slots stay empty until real work is added. Links opens a panel with GitHub, the source repository and a copy-link action. Only the visitor’s motion preference is saved locally.

## Component sources

The starting point was the [Jimo catalog at 76ffb30](https://github.com/chengangrun-ai/jimo/tree/76ffb3009f897ddb3536324875cfe47b01fa9a8b/data/code/free). This site adapts the free [React Bits](https://github.com/DavidHDev/react-bits) components by David Haz for a static Astro page. See the [React Bits notice](public/react-bits-license.txt) and [Manrope notice](public/manrope-license.txt). Both ship with the production files.

| Component in Jimo | How it fits this page |
| --- | --- |
| [Magic Bento](https://reactbits.dev/c/components/magic-bento) | A shared pointer, cached panel positions, spring response and a click wave across adjacent panels. |
| [Glass Surface](https://reactbits.dev/c/components/glass-surface) | The refraction and RGB displacement idea informed a new fragment shader for both cards. Each color channel focuses at a slightly different depth in the curved edge. |
| [Specular Button](https://reactbits.dev/c/components/specular-button) | Perimeter math places the highlight along a capsule as the pointer travels over it. |
| [Profile Card](https://reactbits.dev/c/components/profile-card) | The avatar responds to movement at a different depth from the card. Its original colors are preserved. |
| [Pill Nav](https://reactbits.dev/c/components/pill-nav) | Two spring-driven edges stretch and compress the selected tab. Keyboard focus also moves it. |
| [Folder](https://reactbits.dev/c/components/folder) | The Projects folder uses the tabbed back, offset paper positions and hinged flap adapted to inline SVG and CSS. |

## Rendering

One transparent WebGL 2 canvas sits behind both cards. Each card has its own viewport, drawn in one pass. The shader computes a curved surface normal, bends and reflects virtual studio lighting and moves highlights with the pointer and tap waves. The colored caustics approximate light traveling through thick glass. No screen capture, rendered image sequence or environment map is required.

Where supported, an OffscreenCanvas worker renders at most 720,000 pixels. The renderer slows down when idle, reduces resolution during sustained slow frames and sleeps when the page is hidden. Reduced motion and the pause button both stop continuous rendering. The controls stay in HTML. Browsers without WebGL use CSS highlights and shadows. All runtime assets come from the same origin.

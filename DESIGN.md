# DisabledFuture

This is a static Astro site. Use Node 22.24 or a compatible newer release. Run `npm ci`, then `npm run dev`. The deployment workflow checks the TypeScript, builds the site and uploads `dist` to Cloudflare Pages.

## Content

The full-color GitHub avatar and name sit beside three overlapping sheets. A click, tap or sideways drag opens the stack into the three empty project slots. Links uses those same sheets for GitHub, the source repository and the copy action. Home, Escape and browser Back close the open list. The page follows the visitor’s system setting for reduced motion, including changes made while the page is open.

## Component sources

The component starting point was the [Jimo catalog at 76ffb30](https://github.com/chengangrun-ai/jimo/tree/76ffb3009f897ddb3536324875cfe47b01fa9a8b/data/code/free). This site adapts the free [React Bits](https://github.com/DavidHDev/react-bits) components by David Haz for a static Astro page. See the [React Bits notice](public/react-bits-license.txt) and [Manrope notice](public/manrope-license.txt). Both ship with the production files.

| Component in Jimo | How it fits this page |
| --- | --- |
| [Magic Bento](https://reactbits.dev/c/components/magic-bento) | A shared pointer, cached element bounds, spring response and a wave that travels across the glass when pressed. |
| [Glass Surface](https://reactbits.dev/c/components/glass-surface) | A new fragment shader samples the live backing surface at different offsets for each color channel along the curved rims. |
| [Specular Button](https://reactbits.dev/c/components/specular-button) | Perimeter math places the highlight along a capsule as the pointer travels over it. |
| [Profile Card](https://reactbits.dev/c/components/profile-card) | The portrait and glass stack respond to the pointer at different depths. The avatar retains its original colors. |
| [Pill Nav](https://reactbits.dev/c/components/pill-nav) | Two spring-driven edges stretch and compress the selected tab. Keyboard focus also moves it. |

## Rendering

The Android reference informed the polished edges and light inside the glass. [Apple’s Liquid Glass presentation](https://developer.apple.com/videos/play/wwdc2025/219/) informed how the controls pick up the surrounding color and change shape with input.

The [Prismatic Slats preview in Jimo](https://github.com/chengangrun-ai/jimo/blob/76ffb3009f897ddb3536324875cfe47b01fa9a8b/public/previews/components/prismatic-slats-dark.webp) and [the public React Bits controls](https://pro.reactbits.dev/docs/components/prismatic-slats) guided the background. The shaders here are original. Eight flutes at 28 degrees bend the light on desktop. Wider flutes keep the reflections visible in portrait orientation.

One WebGL 2 context handles the liquid, the flutes and the interface. [The liquid shader](src/art/liquid.frag.glsl) carries color from one frame to the next in two small textures. Pointer and touch strokes stir the color and leave a fading trail. [The slats shader](src/art/slats.frag.glsl) samples that texture at slightly different offsets for the red and blue light, with violet between them. The controls and cards refract the resulting image using their own geometry. On the stack, only the bounds of the rear sheets are copied back into the texture. The sheet on top can bend the edges of the sheets below. All text, links and controls are native HTML. The same spring positions drive the visible sheets and their hit areas.

Where available, an OffscreenCanvas worker draws the scene with a budget of approximately 1.48 million pixels. The renderer slows down when idle, scales down on sustained slow frames and stops when hidden. Reduced motion stops continuous rendering. CSS draws the diagonal glass while WebGL starts or when it is unavailable. The site loads all assets from its own origin.

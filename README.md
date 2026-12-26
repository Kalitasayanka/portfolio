# Sayanka Kalita portfolio

React, TypeScript, Vite and Three.js. The site runs on a static host at the domain root.

## Run locally

Use Node 22 or 24. Run `npm ci`, then `npm run dev`. Use `npm run build` for the type check and production bundle. Run `npm run preview` to inspect the build locally.

## Before publishing

- Edit `src/data/portfolio.ts`. Replace `PROFILE.emails` and `PROFILE.socials` with your own details. Remove unused social entries.
- Review the supplied projects, performance numbers, roles, dates and availability. Each project's `playUrl` and `repoUrl` takes a full URL. Empty strings hide the corresponding buttons.
- The contact form opens a draft in the visitor’s email app. Visitors can also copy the address. The site has no server, message storage or email delivery service.
- The default reel cycles through project art. To use gameplay footage, save a web-compatible video as `public/reel.mp4` and set `PROFILE.reelUrl` to `'/reel.mp4'`.
- Original JPEGs are kept in `artwork/`. Only the optimized WebP files in `public/images/` ship. When replacing project art, include both the full image and a smaller copy ending in `-sm.webp`.
- Rebuild after content changes. Publish the contents of `dist/` to a static host, or configure your host to build with `npm run build` and publish `dist`.

## Interactive logo study

The opening scene uses nine outlines from [Simple Icons](https://github.com/simple-icons/simple-icons). The source links and versions are in `src/data/marks.ts`. The brand marks are used as design subjects and belong to their respective owners. This display does not represent client work or endorsement. If you change the scene, update the three matching WebP previews in `public/images/` for devices without WebGL and visitors who prefer reduced motion.

## Interaction checks

Move the pointer to tilt the 3D logos, D-pads, thumbsticks and button shapes. Hold to draw them together and release to scatter them. The blue ribbon follows scrolling in either direction and adjusts when you filter the projects. On desktop, moving over project art activates a liquid lens. Scroll through the final tunnel and drag the stickers around the contact heading.

On the first scroll, the name in the introduction folds into the SK mark. A page seed drives the ribbon folds, project reveals, contour globe and tunnel geometry. Refresh to generate a new variation. Scrolling back reuses the current one. The original astronaut monologue and the orbital chapter labels share the copy for both the 3D flight and its static reading view in `src/components/FlightNotes.tsx`.

The scenes respond directly to input. Press and release the opening artwork, or focus it and use Space or Enter. Open the showreel from the large artwork or the menu. The header controls recede over interactive scenes. Keyboard navigation retains a skip link for the flight. The ribbon follows a path around the content. A damped wave simulation carries motion from scrolling and pointer or touch input along that path. WebGL shades the moving surface, with SVG as a fallback. Reduced motion keeps it still.\n\nThe menu's motion switch remembers the visitor's choice in local storage. The site follows the system setting initially. To preview either mode directly use `/?motion=on` or `/?motion=off`. Reduced motion skips both WebGL scenes. Without WebGL the opening scene uses a still image. Audio is opt-in. Escape closes panels and the left and right arrows navigate the project reel.

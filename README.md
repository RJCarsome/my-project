# Rebal's Test Architectural Programmer

Interactive architectural programme tool, with the *Land in Motion* project as a ready-made template. Keep many projects in your browser. Every room at true m², fitted into building frames across levels, with shapes, multi-floor rooms, a 3D view and the traced site plot.

**Live site:** https://rjcarsome.github.io/my-project/

The public site is `docs/`: `index.html` plus self-hosted libraries (`docs/vendor/`) and fonts (`docs/fonts/`), so visitors' browsers contact no third-party servers. Libraries are pinned with Subresource Integrity hashes and the page has a Content-Security-Policy.

## Features
- Rooms at true m², fitted into building frames across levels; shapes (hollow, L, U, round) keep their area
- Rooms over several floors; 3D view (buildings, site, or both)
- The real traced plot, synced with the buildings (Site ↔ Buildings)
- Site elements (parking, roads, paths, trees, utilities) and a rule-based Brief check
- Presentation PDF export, made in the browser (no AI, no server)
- Guided tutorial (Help button)

## Switching on the public link (one time)
1. Open https://github.com/RJCarsome/my-project/settings/pages
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Branch: **ccr-57efb6fc-i8hb9t**, folder: **/docs**, then **Save**.
4. Wait 1–2 minutes and open https://rjcarsome.github.io/my-project/

## How saving works on the public site
- **Save** keeps the layout in that visitor's own browser.
- **Export** downloads the project as a `.json` file (named after the project); send it to someone and they open it with **Import**, which adds it as a new project.

## Licence and credits
All rights reserved, see `LICENSE`. Third-party notices: `NOTICE.txt` and `docs/fonts/LICENSE-*.txt`.
Indicative design study, not for construction or professional advice.

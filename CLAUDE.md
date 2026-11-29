# Rebal's Test Architectural Programmer — working rules

A browser tool for programming architecture projects: rooms at true area, arranged on levels and on a site, viewed in 2D and 3D, exported to PDF. "Land in Motion" (the owner's A1 final project) is the default template, not the product.

## The owner
- Not a software engineer. Explain anything technical in plain words, shortest way possible, with a short explanation in brackets.
- Start substantial answers with a Summary / Bottom line. Use headings, bullets, tables.
- Ask brief targeted questions when a key decision is missing ("grill me" on design decisions). Do not guess silently.
- Challenge ideas only when there is a real flaw. State blockers upfront.

## Standing rules for every change
1. **Teach every feature.** Every new or changed feature must be reflected in the tutorial/help in `src/index.html`:
   - the short welcome tour (`STEPS`, `tourSample`) holds only the essentials to start;
   - everything else goes into the per-area help cards ("?" button, opens automatically the first time that area is opened).
   Update `tools/test/tour.js` so the tour test still walks every step.
2. **No emoji** in the UI. Use plain text or small inline SVG icons (`currentColor`).
3. **Subtle motion only** (genjutsu motion principles): 100–300 ms, transform/opacity, everything instant under `prefers-reduced-motion`.
4. **Plain, friendly UI text.** Works at 400 px width and in dark mode. All colours via CSS tokens (light + both dark blocks).
5. **Security ("so I don't get sued")**: escape every user string (`esc`), also inside attributes; no `eval`/`new Function`/inline `on…=` handlers; every new saved field goes through `sanitizePlan` with type checks and caps; images only as validated `data:image/(png|jpeg|webp)` ≤ 4 MB; no new network hosts, no AI calls, no server, no accounts; keep the disclaimer footer, About/credits/privacy dialog, `NOTICE.txt` and `LICENSE` (all rights reserved) up to date when adding third-party code.
6. **Regulations**: never invent legal rules. Lebanese terms: TER = FAR (total floor area ÷ plot area), SER = max ground footprint ÷ plot. Show "check local regulations" next to rule-based numbers.
7. Old saved plans must keep loading. Both hosts must work: claude.ai artifact and the public GitHub Pages site.
8. **Lean code (Ponytail, DietrichGebert/ponytail, MIT, level "full")**: the smallest complete change; reuse existing helpers; no abstractions, options or "for later" code nobody asked for; never cut security, validation, accessibility or tests.
9. **Design polish (unslop, heydamir/unslop, CC BY 4.0)**: when building or reviewing UI, run the `unslop` skill's checks (no glows, no emoji labels, quiet chrome, even spacing, plain copy) and keep the app's own architectural character.
10. **Design reviews (Elephant-Goldfish, google/elephant-goldfish-model, Apache-2.0, plugin `egm`)**: for a new feature plan or spec, use `/egm:review` (or `egm-review-loop`) to check the plan against the live code before building; use `egm-drift-report` after big changes to catch docs/tutorial drift.
11. Add things that clearly make sense for an architect's workflow, but say what was added and why.

## Layout
- `src/index.html` — the app (main script, ends with `<!--MODULES-->`).
- `src/modules/*.js` — add-ons via `window.LIM` (see `tools/README-api.md`).
- `tools/build.py` → `build/app.html` (artifact page, CDN libs).
- `tools/make-github.py build/app.html docs tools/vendor tools/fontsrc` → `docs/` (public site: self-hosted libs, SRI, CSP hashes). Re-run after every build; it is what goes live.
- Tests (Playwright): `tools/test/tour.js`, `tools/test/attack.js <html>` (must show 0 script executions), `tools/test/final.js` (PDF export), plus per-feature `tools/test/t*.js`.

## Publishing
- Branch `ccr-57efb6fc-i8hb9t`; GitHub Pages serves `docs/` from it, so pushing a changed `docs/` publishes the live site: https://rjcarsome.github.io/my-project/
- Push `docs/` only after all tests pass. Then republish the claude.ai artifact from `build/app.html` to the existing artifact URL.
- No pull requests unless asked. Never commit secrets or personal contact details.

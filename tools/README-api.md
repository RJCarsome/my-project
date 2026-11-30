# Plugin API and data model (for add-on modules in src/modules/)

## Plugin API: `window.LIM` (frozen object, available when modules run)
- Data: `LIM.plan` (live getter: `{levels:[{id,name,kind,below?}], items:[...], floorH}`), `LIM.items()`, `LIM.levels()`, `LIM.ui` (`level`, `view` "plan"|"stack", `sel`, `textScale`, `tour`).
- Item fields: `{id, kind:"piece"|"frame"|"label", name, prog, area (TOTAL m², never changes by reshaping), w, h, x, y (metres, top-left of bbox), level (id or null = tray), note, group, shape, t, rot, floors}`.
- Constants: `LIM.PROG` (mutable object `{code:{name,c}}` — modules MAY add new programme codes), `LIM.SITE` (live view of the current project's `plan.site`: `{outline,retained,internal,context,image}`; may be empty), `LIM.LINKS`, `LIM.SHAPES`, `LIM.STANDALONE`.
- Geometry/analysis: `geom(i)`, `outline(i)`, `net(i)`, `FL(i)` floors, `fpArea(i)` per-floor area, `spanLevels(i)`, `levelBounds(lv)`, `overlaps(lv)` → Set of ids, `frameFill(f)` → {sum,n}, `plotFill(lv)` → {sum,n}, `inside(p,f)`, `ptIn(x,y,poly)`, `rescale(i)`, `rotate(i)`, `byId`, `levelOf`.
- Helpers: `esc(str)` (HTML-escape — REQUIRED for any user text put into HTML/SVG strings), `fmt(n)`, `nid()`, `snap(v)`.
- Mutations: call `LIM.pushHist()` BEFORE changing data, then `LIM.touched()` AFTER (marks unsaved + re-renders). `LIM.schedule()` re-renders only.
- Files: `await LIM.saveFile(name, stringOrBlob, mime)` offers a download (works in both hosts) → true/false.
- UI: `LIM.openDlg(html, bindFn)` opens the app's `<dialog id="dlg">`; `LIM.closeDlg()`; `LIM.confirmBox(title, body, onYes)`; `LIM.setStatus(text, "ok"|"dirty"|"")`; `LIM.setView("plan"|"stack")`.
- Print: `LIM.printSVG(levelId, {pad, grid, site, maxPx})` → `{svg, w, h, ppm, bounds}` standalone light-theme SVG; `await LIM.svgToPng(result, scale)` → PNG data URL; `LIM.snapshot3D({site, w, h, az, el, spread})` → PNG data URL or null (3D unavailable); `LIM.lightTokens()`.
- Hooks (push functions into these arrays): `LIM.hooks.pieceDecor` `(item, ppm, {ghost, interactive, geom}) → svg string` drawn on top of each piece's fill (world units = metres; use `/ppm` for screen-constant strokes); `LIM.hooks.underlay` `(levelObj, bounds{x,y,w,h,ppm,print?}) → svg` drawn under the pieces; `LIM.hooks.overlay` same, drawn above; `LIM.hooks.afterRender` `()`; `LIM.hooks.inspector` `(selectedItemOrNull, inspectorEl)` — append DOM to the inspector panel. The hook gets `null` for a multi-selection too, so check `LIM.ui.selSet.length>1` before adding a "nothing selected" panel.
- Toolbar slot: append buttons to `document.getElementById("pluginBar")` (inline in the toolbar, before the spacer). Use the existing button styles (plain `<button>`; `class="primary"` for the main action).


Later additions: LIM.saveFile, linkedFrames, placeOnFootprint, syncReport, lightTokens, resolveVars, printSVG, svgToPng, snapshot3D, setView, closeDlg. Item extra fields: link (frame→footprint id), el (site element preset), plan.dismissed (Brief check). Security: every plan passes sanitizePlan() (in src/index.html) on load/import — add new fields there.

Projects (v7): `plan.name` (project name) and `plan.site` live in the plan. `LIM.openAsNewProject(planObj, name)` sanitises a plan object, stores it as a new project, opens it and returns its id (or null). Projects are kept in localStorage (`lim-projects` index, `lim-proj-<id>` per plan).

Site tools (v7): `LIM.SITE` also has `image` (`{src,x,y,w,h,opacity}`, metres), `setback` (`{street,neighbour,streetEdges:[edge indices]}`; edge i runs from outline[i] to outline[i+1]) and `rules` (`{ter,ser}`, null = not set).
- `LIM.siteArea()` plot area (m², shoelace on `SITE.outline`).
- `LIM.buildableInfo()` -> `{poly, area, warn}`: the plot moved inwards (street edges by `setback.street`, all other edges by `setback.neighbour`). `poly` is null when it cannot be drawn (or no plot); `warn` then holds a plain sentence.
- `LIM.buildablePolygon()` -> the polygon `[[x,y],...]` or null.
- `LIM.chargeableArea()` total built floor area counted for TER: each floor piece on every floor it occupies; site level and levels with `below===true` are skipped.
- `LIM.footprintArea()` ground footprint counted for SER: sum of `siteFootprints()`; with none, the biggest single floor.
- `LIM.siteFootprints()` Site-level pieces that count as building footprints (a frame links to them, or their programme is also used on a floor level).
- `LIM.openAsNewProject(planObj, name)` see Projects above.

- Levels: array order = tab order (Site first, then underground levels lowest first, then floors upward). `level.below===true` marks an underground level (sits at negative height in 3D, skipped by TER totals). Delete/Backspace removes the selected item; `+` / `=` opens Add a space.

Automatic sync (v7, Task 4): a frame on a floor with `link` = a site footprint id moves with that footprint, and moving it moves the footprint and the other linked frames (with the rooms inside them). Site pieces may carry `tol` (metres, 0–50, default 5): the dashed tolerance zone around a footprint.
- `LIM.followers(ids)` everything that must move with the items `ids` (not counting them), including loose floor rooms (in no frame) inside a footprint's tolerance zone. Every move path uses it.
- `LIM.shiftWithSync(ids, dx, dy)` move items plus followers (no history); `LIM.moveWithSync(ids, dx, dy)` same as one undo step; `LIM.rotateWithSync(item)` turn 90°, a footprint turns its buildings about its centre.
- `LIM.footOf(item)` the site footprint an item belongs to, or null. `LIM.tolOf(piece)` its tolerance in metres; `LIM.tolZone(piece)` the zone polygon.
- `LIM.unplacedRooms()` floor/basement rooms more than half outside every zone (empty when there are no footprints). `LIM.openUnplaced()` opens that list.
- `LIM.linkToFootprint(id)`, `LIM.linkAll()` link unlinked frames (never ones set to None, `link===""`) of the footprint's programme and line them up (the sync panel's Link buttons). `placeOnFootprint` / `placeAll` still exist.

3D (v7, Task 6): `LIM.gl` read-only getter for the live 3D state (`camera`, `controls.target`, `pickables`, `labels`, `clip` section-box planes, `sbHandles`), or null before the 3D view first opens. For tests only: modules must not change it. `LIM.ui.sb` is the section box `{x0,x1,y0,y1,z0,z1}` (metres) or null, and `LIM.ui.hiProg` is the programme code highlighted from the 3D legend, or null. Neither is saved in the plan.

AI import (v7, Task 8): File > "Make a project with your AI…" shows a prompt the user copies into their own AI (the app makes no AI calls) and imports the answer (format `"rtap-brief"`, or a normal layout export) as a new project. Saved field `plan.progs` = `{code:{name, c:"#rrggbb"}}` (at most 40): programmes a project made for itself. While that project is open they are merged into `LIM.PROG` (built-in codes are never replaced; they are removed again when another project opens), so modules see them like any other code.

Help tips (v7, Task 10): put `<button class="helpq" data-help="KEY" aria-label="Help: …">?</button>` in an area's header (a dialog `<h3>` or a panel). KEY must be an entry of `HELP` in src/index.html (title, 2–4 lines, optional `show` spotlight steps). The first time the button is on screen its tip opens by itself (inside the dialog when one is open); the button reopens it. Saved in localStorage `lim-help-seen` (`{KEY:1}`) and `lim-help-off` ("1" = no automatic tips).

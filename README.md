# Cleanroom Layout & Energy Decision Support System

[**Open the interactive demo**](https://loyuhsin000.github.io/Cleanroom-Final-Demo/)

A web app for preliminary cleanroom design. It estimates the number of fan filter units (FFUs) needed to meet a target air change rate, then generates one editable spaced 2D ceiling layout and evaluates its geometric distribution.

## STEP 01 — FAB geometry and structural configuration

The initial geometry models a semiconductor production level with perimeter-supported steel trusses. The 25–50 m truss span is a literature reference range, not a compliance threshold. Default member envelopes (0.30 × 0.30 m chords, 0.20 m webs), 1.50 m truss depth, 8 m target spacing and 2.50 m target panel length are illustrative assumptions; the 0.15 m upper deck is a user-selected assumption. Zero deck thickness removes that modeled layer. No structural, load, seismic, or vibration verification is included.

Room clear volume excludes the raised floor and overhead zone. The floor-to-floor datum is measured from the top of the lower structural floor to the top of the upper deck. The truss overall depth excludes the deck. Positions use X=length, Y=width and Z=vertical, with Z=0 at the lower structural datum. The tool assumes trusses at both ends of the run and equally spaces intermediate trusses. Changing any geometry input clears existing engineering results and plan edits; calculate again to generate updated plans. The 2D layout does not yet check structure or equipment clearance.

Reference: 栗正暐、黃宣諭（2019）。高科技半導體廠結構設計之關鍵考量。《土木水利》，46(6)，30–31 (reference pages). https://doi.org/10.6653/MoCICHE.201912_46(6).0006

## Try the demo

1. Enter the room length, width, **clear room height**, and target air changes per hour (ACH).
2. Select an FFU manufacturer and model. Enter daily operating hours and the electricity rate if you want to estimate energy costs.
3. Click **Calculate Performance** to see the required FFU count, estimated total airflow, and estimated ACH. Fan power, daily energy use, and monthly and annual electricity costs are available when the selected model has suitable power data.
4. In **2D Ceiling Layout**, use **Generate FFU layout** or **Reset layout**.
5. Click an occupied grid cell to remove its FFU, then click an empty cell that satisfies the spacing rule to place it elsewhere. Watch **Placed / required FFUs** update. The current layout retains edits until reset or recalculation.

## Example for the technical design review

| Input | Value |
| --- | --- |
| Room dimensions (length × width × clear height) | 40 × 25 × 4 m |
| Target air change rate | 25 ACH |
| FFU model | ACDT-01 |

The required airflow is **100,000 m³/h**. Using a preliminary design airflow of **510 m³/h per FFU**, the app rounds up to **197 FFUs**, giving an estimated total airflow of **100,470 m³/h** and **25.12 ACH**.

To test the layout editor, remove one FFU and restore it in the same cell. The placed count should decrease and recover by one.

## How it works

The front end uses HTML, CSS, and vanilla JavaScript and is hosted on GitHub Pages. On page load, it uses an HTTP GET request to retrieve a JSON catalog from a Google Apps Script endpoint backed by Google Sheets. The catalog contains 15 FFU models from three manufacturers. The browser performs the engineering estimates and renders the editable ceiling grid as SVG.

| Path | Role |
| --- | --- |
| [index.html](index.html) | Application interface |
| [css/style.css](css/style.css) | Interface and layout styles |
| [js/api.js](js/api.js) | Equipment catalog request |
| [js/app.js](js/app.js) | Equipment selection, calculations, and interface updates |
| [js/fab-geometry.js](js/fab-geometry.js) | FAB geometry, structural layout, validation, and previews |
| [js/ceiling-layout.js](js/ceiling-layout.js) | Layout generation, plan switching, and cell editing |
| [data/](data/) | Reference equipment catalog CSV |

## Design scope

- The airflow estimates use catalog values and a nominal ACH target. Detailed design requires checking actual equipment operating conditions and cleanroom performance.
- Energy and cost estimates cover the selected FFU fans.
- The 2D grid supports preliminary layout studies. A movable duct reservation, 3D visualization and clash checks, and 3D model export are planned features.

Developed by **Lo Yu Hsin** for **Development of APP in A/E/C Industries**.


### STEP 01-2 — Style B-Dark figure standard

All current and future application figures use a dark scientific-illustration visual language: #101c25 backgrounds, #7693a3 thin engineering outlines, #d8e7ed primary text, #9cb2bf secondary text, #9eb7c8 steel, #76d8c8 FFU/cleanroom, #e3b77e service/duct zones and #f08080 for future clash warnings. Use restrained gradients, unobtrusive dimension lines, readable bilingual annotations, consistent legends and actual data-driven coordinates. Preserve geometric proportions where applicable and explicitly label schematic components. The section vertical scale is proportional to input; horizontal scale is illustrative, and truss symbols represent all calculated panels (maximum 100). Plan perimeter support symbols and section floor pedestals are illustrative, not modeled structural dimensions. The ceiling plan retains its editable cells and keyboard navigation; the design change does not modify calculations, capacity or equipment placement. No airflow or collision is inferred from these figures. Future 3D and exported diagrams should reuse these conventions while prioritizing geometric and engineering accuracy.

#### STEP 01-3 — Parametric FAB vertical section

All geometry and both interface languages now use one SVG renderer in `js/fab-geometry.js`; no PNG/JPG asset is requested, including the default English case. The diagram is styled after the approved Style B-Dark reference: layered steel gradients, a warm service zone, teal cleanroom, schematic airflow arrows and raised-floor pedestals. White dimension values appear once on external dimension lines; adjacent colored boxes contain names only. Vertical layer boundaries, panel positions, and chord depth respond to the input; horizontal scale, post/pedestal symbols and perspective shading are schematic. For zero-thickness layers the layer disappears while its zero dimension remains labeled; invalid geometry hides the preview. The figure scrolls horizontally on narrow screens to keep labels legible. Airflow arrows do not indicate a simulated or verified flow pattern. The obsolete `assets/fab-vertical-section.png` may be removed; the SVG does not depend on it. Engineering calculations, API and ceiling layout logic are unchanged.


#### STEP 01-4 — Responsive geometry results layout

On wider screens, the calculated geometry metrics and truss plan sit side by side, with the ten metrics arranged in two columns. The parametric FAB vertical section remains full width below. At viewport widths of 900 px or less, the two panels stack; invalid geometry hides the figures while keeping the metric placeholders and validation message visible. This change affects HTML/CSS layout only; geometry, SVG generation, calculations, and equipment catalog requests are unchanged.


#### STEP 01-5 — Larger structural plan

The plan drawing now uses a 432 × 270 SVG-unit fitting area (formerly 380 × 192), a 520 × 410 viewBox, larger dimension and legend text, and a 760px maximum SVG display width. Room aspect ratio, calculated truss locations, and the responsive two-column layout are preserved. The vertical section, equipment and engineering calculations are unchanged.

## STEP 02 — Engineering Calculation & Placement Data Engine

The calculation engine now separates the airflow target, required-count estimate (rounded up to whole FFUs), and active layout estimate. `js/engineering.js` contains pure sizing and performance functions. Existing catalog midpoint selection in `app.js` is unchanged; power is unavailable when a valid consumption range is missing. Energy estimates cover FFU fans only, assuming a constant operating point, 30 days/month and 365 days/year. Nominal ACH is not a cleanliness certification or CFD result.

`ceiling-layout.js` exposes `getSnapshot(planKey)` with plan ID, counts, grid pitch, and a serializable list of FFU cell IDs, centre coordinates (metres from the room corner) and footprints. Plan A and B retain separate sets of occupied cells. A cell edit, plan switch, or reset triggers the live table; energy inputs recalculate costs without discarding the layout. Geometry, model or ACH changes invalidate the previous calculation. The placement algorithm itself is unchanged until STEP 03. No duct/3D or final scenario-comparison engine is introduced here.

### Reproducible check
Run `node --experimental-default-type=module tests/engineering.test.mjs` using Node 22. The test uses synthetic 510 m³/h and 140 W values to check 197 required FFUs, threshold behaviour, missing power, invalid energy inputs, and independent layout snapshots. For the bundled CSV's ACDT-01 record, the actual catalog midpoint is 510 m³/h and 70 W (65–75 W), not 140 W. At 40 × 25 × 4 m, target 25 ACH, 24 h/day and NT$3.5/kWh, 197 FFUs give 100,470 m³/h, 25.1175 ACH and 13.79 kW. Removing one gives 99,960 m³/h and 24.99 ACH (below target). Browser operation and live API must be verified separately.

## STEP 02 revision — course-based FAB geometry and system section

The user requested a 4.5 m clear FAB and approximately 4.6 m overhead MAU/service zone. This revision interprets 4.6 m as gross mezzanine height (ceiling to upper structural datum, including truss and deck), not duct diameter or unobstructed clearance. With the retained 0.9 m raised floor, 0.15 m deck and 1.5 m truss assumptions, the default local datum is 10.0 m; underside-of-deck clearance is 4.45 m and below-truss clearance is 2.95 m. These assumptions are editable via the existing geometry inputs. Clear volume is 4,500 m³. The 25 ACH example above is a historical regression case; at the new default volume and 25 ACH, the 510 m³/h example requires 221 FFUs. For a course-context 90 ACH case, it requires 795 FFUs; the existing grid can report a shortfall. No ISO class is certified.

The new SVG system overview shows the penthouse MAU, side return shafts, DCC, mezzanine, representative FFUs, FAB, raised floor and waffle slab, Clean Sub-FAB and Utility Sub-FAB, and separate process exhaust. Only the local FAB stack is dimension-linked; other levels, waffle slab and equipment symbols have no inferred dimensions. The MAU/FFU icons are schematic, not the project equipment count. The detailed local section is retained for future spatial coordination. No CFD, MAU sizing or routing is performed here.

Course sources (PDF page numbers): `CR-20261113 (1)(1).pdf`, pp.45, 47, 49 (airflow, FFU, construction section); `02-CleanRoom Concept-Jefferson -V3.2(1).pdf`, pp.9–13, 18–21, 34–36, 69–71 (ballroom, raised floor/waffle slab, recirculation and DCC). Page 10 gives the modern Class 100 design context of 25–30% coverage and 60–90 ACH; page 35 gives 0.45 m/s FFU velocity. The older table on p.39 is a different historical design reference. Neither is used as an automatic compliance threshold.

## STEP 03 — coverage-aware placement and process overlays
Default target ACH is now 75 (editable); course reference 60–90 ACH and 25–30% coverage, not ISO compliance. The previous STEP 02 HTML still defaulted to 25 despite the earlier delivery notes; corrected here. Equipment casing, filter outer area proxy and grid occupancy are separate. Effective media area is not supplied by the catalog; do not claim true active coverage. Rectangular module pitch per axis = ceil((casing dimension + 0.025 m)/0.05 m) × 0.05 m; assumed clearance/module, not a manufacturer's ceiling detail. The automatic count chooses the smallest integer meeting target–90 ACH at the catalog midpoint and 25–30% outer-filter coverage, if capacity permits; otherwise falls back to airflow sizing capped by capacity and warns. Required count remains the airflow-only baseline. Required airflow per current unit = V × ACH / N; required face velocity proxy = this airflow / (3600 × filter outer area). Catalog range check is not a validated operating point; nominal energy uses original catalog estimates. No fan speed or power curve is invented.

Plan A and Plan B use deterministic row-priority striping. The hypothetical process layout provides equipment centerlines and aisle centerlines; each ceiling row is ranked by its distance to the corresponding centerline set. In the initial striped revision, rows were filled continuously; this was superseded by the spaced-row revision below. If no tool rows fit, both strategies fall back to center-out rows. If priority bands are exhausted, the algorithm expands to other eligible spaced rows. No OHT or FOUP is drawn in the ceiling plan; FOUP remains in the system section. Tool projections are optional and do not intercept input. Rectangular pitches independently round each casing dimension plus 25 mm up to the next 50 mm; actual grid specifications must be verified. This is a geometric heuristic, not CFD or a verified optimal design. The earlier square-grid/farthest-point approach is superseded. Run `node --experimental-default-type=module --test tests/*.test.mjs`.

### STEP 03 revision — spaced rows
Automatic placement uses a two-axis alternating lattice (one empty cell and one empty row); ranks rows by aisle/tool distance, centers the partial row, and chooses a parity phase by capacity then proximity. Spaced capacity, not all grid cells, constrains automatic sizing. Manual additions enforce the same gap rule. The 40 × 25 m, 0.6 m grid has 693 spaced slots; 662 units at 75 ACH fit but their filter outer coverage is only 21.51%. The 25% target needs 770 units and cannot fit this lattice. No gap rule is claimed as a universal engineering standard.

## STEP 04 — single spaced layout and distribution assessment
The previous Plan A/B selector is retired because capacity-constrained layouts converged to similar results. One editable layout ranks rows by hypothetical aisle centerlines, retains the two-axis gap and uses the same nominal sizing and coverage warnings. Generate and Reset both restore the deterministic automatic layout for current calculated inputs. Scenario saving/comparison is deferred to STEP 08 and will compare independent design inputs and snapshots.
Geometric assessment samples uniformly spaced centers across the full room, computes Euclidean distance to nearest placed FFU center, then reports mean, nearest-rank P95, sampled maximum and occupied rows. Nominal spacing is at most 0.5 m, with a 10,000-point cap. Empty layouts return unavailable distances. These metrics are not CFD or cleanliness verification. Historical STEP 02–03 descriptions above document superseded versions.

### STEP 04 revision — complete rows and equipment comparison
Automatic placement completes the last selected spaced row instead of leaving a partial row. The minimum sizing count remains unchanged; actual placed count may exceed it, and actual ACH, coverage and energy are recomputed. For ACDT-01 at 40 × 25 × 4.5 m and 75 ACH: minimum 662, full rows 693, nominal ACH 78.54, filter outer coverage 22.51557%. The gap rule is maintained. The comparison button evaluates every loaded catalog record using the same room, target ACH, hours and tariff, each with its own automatic full-row layout; it does not compare manually saved scenarios. Missing power or dimensions remain unavailable. Changes to inputs invalidate the comparison.

### STEP 04 Final — staged workspace and custom equipment

The native JavaScript workspace shows one of six stages without reloading the document. Pages 1–3 are implemented; page 4 is a clearly marked placeholder accessible after selection confirmation, and pages 5–6 remain disabled until implemented. The existing in-memory room, selected equipment, engineering results and ceiling layout are shared across pages. Changing geometry or equipment invalidates old results. Applying a different comparison model asks before discarding manual edits, recalculates, and returns to the layout page.

Custom equipment is stored under `cleanroom.customFFU.v1` in browser LocalStorage, not written to Google Sheets. Catalog and local records are combined in the selection and comparison lists; local records have distinct IDs. A rated airflow or complete positive range is required; a rated airflow is used when entered, otherwise the range midpoint is used. Optional power must be operating electrical input, not motor nameplate capacity. Optional effective filter area is distinguished from outer-area proxies. Missing data remains unavailable. Custom records are editable and deletable; changes to the active record invalidate previous calculations. Local data is browser/origin-specific and is not synchronized. Project state itself is not persisted yet.

Comparison requires at least two checked models; Select all and Clear selection are available. All selected models use the same room, ACH, operating hours, electricity tariff and full-row spacing rule. Charts show counts, coverage, nominal ACH, annual energy and annual cost. Comparison uses automatic layouts rather than manually edited layouts. The values are estimates and not verified CFD or operating points.

Verification: `node --experimental-default-type=module --test tests/*.mjs` (Node 22) passes four test files including custom equipment validation, storage round-trip and effective area. HTML stage structure and JavaScript syntax checked. Browser end-to-end test could not load the local HTTP page in the test environment (`ERR_BLOCKED_BY_ADMINISTRATOR`); live API and browser UI require local acceptance testing.

### STEP 04 Final revision — full-width editable ceiling plan

PAGE 02 uses a single-column layout for the editable SVG ceiling plan. The drawing fills the available panel width, preserves its viewBox aspect ratio, and no longer has a viewport-height cap. Metrics and warnings follow below; metric groups use a responsive grid. Narrow screens retain local drawing-frame scrolling. No engineering calculations, placement rules, equipment data or JavaScript behavior are changed.

### STEP 04 Final revision — mandatory comparison baseline
The active project equipment is always included automatically and displayed first, with a checked, disabled checkbox. The user selects at least one other model. Clear selection removes optional candidates only; Select all includes all available models. Comparison uses the active model's automatic layout (not manual edits), as for other models. The baseline follows equipment changes and cannot be duplicated.

## STEP 05 — Spatial coordination

PAGE 04 builds a metre-based world model from the current FAB geometry and the actual editable ceiling snapshot. FFU centres are converted to casing envelopes with the bottom at ceiling Z. Catalog casing height is used when available; otherwise 0.35 m is an explicitly indicated placeholder. Process tools, EFEM, FOUP and waffle ribs are schematic assumptions. The Canvas 2D renderer projects 3D coordinates using an orthographic yaw/pitch transform and depth-sorts faces and member lines; it is not a CAD solid renderer. The X/Y section intersects the same axis-aligned box geometry at the selected coordinate, with approximate member cuts. Layer visibility affects drawings only. No ducts or clash validation are included at this stage. Re-entering PAGE 04 regenerates from current project data. Run `node --test tests/*.test.mjs` with Node 22 or newer.

## STEP 05 revision — full FAB context and floor/ceiling construction

PAGE 04 uses a shared coordinate model with three visibility presets: full FAB, FAB detail, and MEP coordination preparation. Both the Canvas model and section are full width. Each unoccupied ceiling-grid cell generates a metal panel; FFU cells instead contain the selected equipment envelope. Raised floor tiles and support legs, illustrative slotted bands, and open waffle ribs are independently represented. The raised-floor sampling module may grow for large rooms to limit rendering work. The open slots are schematic, not a validated free-area ratio. Penthouse (5 m), Clean Sub-FAB (4.5 m), and Utility Sub-FAB (6 m) heights are editable context assumptions; they do not change the FFU room volume or engineering results. MAU/AHU/DCC and utility equipment are illustrative envelopes, not calculated quantities. Side return shafts are contextual. The model uses a simplified Canvas painter's algorithm, not a BIM solid engine; occlusion may be approximate. References: user-provided HVAC/BIM views and building section; no geometry or dimensions were extracted from the proprietary NWD. Pipe routing and collision detection are deferred to STEP 06–07.

### STEP 05 revision 2 — depth-buffer rendering
The 3D viewport now uses native WebGL opaque meshes and per-fragment depth testing instead of Canvas face-average sorting. All six faces of each box are rendered; structural and grid members are rendered as square-section prisms. Layer visibility still controls which objects enter the mesh; the section canvas remains a separate 2D schematic. The amber cut-plane outline is an intentional overlay. Geometry and FFU counts are unchanged. WebGL is required for the 3D viewport; the section remains usable if initialization fails. Geometry tests and JavaScript syntax checks passed; browser verification of all viewing angles is pending.

### STEP 05 Revision 3 — Camera depth and ceiling isolation
Corrected the orthographic WebGL camera depth vector to be perpendicular to both screen axes. Near objects now have smaller clip depth in the elevated orbit. Added Ceiling & FFU only view preset (metal panels, grid and actual FFUs) with a closer framing and no cut guide in the 3D canvas. The section view and the underlying model remain unchanged. Solid objects can still occlude other objects in the full model; use the isolated preset or layer switches. Camera basis tests check orthogonality, handedness and depth order across azimuths and elevations; actual browser rendering still requires visual verification.

### STEP 05 Revision 4 — Uniform material colors and schematic equipment disclosure
All six faces of each solid use the same fixed material RGB value, independent of orientation. The WebGL depth buffer and corrected camera basis are retained; ordinary physical occlusion remains. Face shading is intentionally removed, trading some depth cues for consistent color. The full-model equipment note reports generated illustrative counts: one MAU, one AHU, two DCC envelopes, three vacuum pumps and three scrubbers for the default geometry. These are not calculated capacities, actual equipment schedules or redundancy requirements. The count is derived from generated envelopes, not a separate engineering calculation. FFU quantities alone are linked to the current ceiling layout. No MAU sizing is performed; exhaust, leakage, outdoor air requirements and unit capacity would be required. No change to existing FFU engineering calculations or model geometry.

## STEP 06 – MEP routing and spatial coordination
Six illustrative systems use user-defined dimensions and XYZ endpoints in metres. Orthogonal XY/YX routing generates horizontal legs and a final vertical leg, storing centreline length, segment envelopes, bend envelopes and requested clearance. Straight round pipes are rendered as cylinders; section and bend geometry are conservative boxes. The demo routes are illustrative, not actual factory infrastructure. Routes can be edited/deleted and are held in session memory; changing spatial dimensions resets them. No flow sizing, automatic obstacle avoidance, connectivity verification or collision detection is implemented yet. Clearance is recorded but not validated until STEP 07. Run `node --test tests/*.test.mjs` to check numerical logic.

## STEP 06 revision — underside inspection and MAU outlet

- Camera elevation now spans approximately −89° to +89°; the orthographic fit uses absolute projected height terms for both upward and downward views.
- Sub-FAB piping only preset hides upper geometry and defaults to an underside view. The existing component switches remain available. Full-system view retains physical occlusion.
- The demonstration MAU route and MAU editor defaults derive the outlet from the generated illustrative MAU casing, then run to the near-side return shaft and descend to its upper region. The route ends at an open discharge, not an individual FFU. The modeled shaft is included in routing bounds. Other demo routes remain independent schematic geometry.
- Outlet position and duct size are assumptions, not equipment specifications. Arbitrary user-edited endpoints are not validated for connectivity; collision/clearance checks and automatic obstacle avoidance are not yet implemented. A route may require adjustment. No MAU airflow or equipment sizing is performed.
- Tests cover 504 camera orientations including negative elevation, and the generated MAU route's casing-face anchor and shaft terminal. Browser visual verification remains pending.

## STEP 06 revision 2 — editable chases, equipment and routing
Two side return chases default to 3 m each outside the net FAB footprint; adjustable from 0.5 to 10 m. The chase floor and outer/end walls are independent layers (walls off by default); open space is not modeled as a solid obstacle. DCC envelopes are near the chase/plenum interface. Width is an editable assumption, not a dimension extracted from reference drawings.
PAGE 04 allows adding, duplicating, updating and deleting schematic MAU/AHU/DCC boxes with XYZ bottom-corner coordinates, dimensions, quarter-turn rotation and local outlet direction. Rotation swaps footprint dimensions and rotates outlet direction; no equipment sizing. Free-coordinate routes retain XY/YX routing, or accept up to 100 intermediate XYZ nodes, one coordinate change per segment. An optional equipment start anchor derives the outlet coordinate and ensures the first segment exits outward. Automatic anchored routes reroute from the outlet; manual waypoints remain fixed and invalid routes are flagged/hidden until edited. Deleting an equipment removes attached routes. Changing spatial dimensions resets custom equipment and routes. Six systems have 16 illustrative paths; the second MAU path begins at the first discharge coordinate (not a verified fitting). Neither flow capacity nor clash freedom is validated. Equipment and routes are session-only. Voxel/collision and automatic obstacle avoidance are deferred.

## STEP 06 Revision 3 — Floor-specific MEP demonstration
AHU is omitted from the CR-HVAC scope (model, equipment editor and current count). Earlier development notes above describe historical revisions. The lecture Clean Room Temperature Control identifies 12°C and 5°C MAU chilled-water coils, 35°C reheat water and 12°C DCC chilled water. These are the basis for illustrative separate water circuits. Floor-specific demonstration routes include overhead air/water/fire/tray services, Clean Sub-FAB PCW/UPW/gas/vacuum/exhaust/drain/tray distribution, representative tool takeoffs (when tools exist), and lower utility headers, risers and pump/scrubber connections. Port positions and all dimensions remain assumptions. MAU and DCC water-side anchors follow equipment geometry; these are schematic ports, not vendor-certified connections. Tool/utility takeoffs are coordinate-based examples, not a complete connected network. No hydraulic sizing, verified flow direction, automatic obstacle avoidance or clash checking. Demo routes may intersect existing geometry and are not construction-ready. Existing manual/automatic editing and layer controls remain available.

## STEP 06 Revision 4 — MAU routing and interactive legend

- The illustrative MAU and its local support platform are above the left return chase. The default outlet is on its bottom face (-Z), with a schematic platform opening sized for the default duct. The default demo route is a single vertical drop into the mixing zone; the former longitudinal MAU header has been removed (38 demo routes without tool takeoffs, 47 with three representative tools).
- Equipment ports support ±X, ±Y and ±Z. Rotation about Z does not change vertical port direction. A moved MAU keeps its attached route start anchored; additional orthogonal segments are generated if needed. Existing route endpoints are preserved. The default platform opening does not move with custom equipment and is not a verified structural penetration.
- The interactive legend below the 3D view replaces the previous uncolored layer checkbox list. Structure/equipment and MEP groups read the same palette and labels as the 3D and section renderers. Existing visibility state and view presets remain in use; unchecked layers are dimmed. View modes also restrict displayed elevations.
- These are illustrative geometries, not verified MAU sizing, duct design, or penetration design. Automatic routing does not avoid obstacles. Collision analysis is reserved for STEP 07.

### STEP 06 Revision 5
Centered illustrative MAU with downward outlet, short drop through schematic platform/deck opening, transverse duct to right return chase, then downward discharge. Geometry only; clashes and structural openings not engineered. Legend disables/unchecks layers without geometry in the current view; visibility preferences remain intact.

### STEP 06 Revision 6 — L-shaped MAU supply
Centered MAU uses a +Y side outlet and a horizontal run to the right return chase followed by a vertical drop to the upper mixing zone. The default route contains two straight segments and one elbow. The former downward platform/deck openings are removed. Custom equipment and routing remain editable. Geometry only, not verified sizing or clash-free design.

## STEP 06 Revision 7 — Free manual FFU layout editing
Automatic spaced placement is unchanged. Manual edits allow any eligible ceiling module, including adjacent modules and rows. Toggle edits one cell; Add and Remove support pointer painting with interpolated grid cells. A drag is one history action; engineering summaries update at release. Undo/redo retain up to 50 previous operations; Clear all and automatic reset are reversible. A new room/equipment layout clears history. The spaced capacity is an automatic-layout reference, not a manual limit. ACH, coverage, and energy remain estimates; the spatial view rebuilds from the current snapshot on entry. Collision analysis is not yet implemented.

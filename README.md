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

## STEP 02 revision — FAB geometry and system section

The user requested a 4.5 m clear FAB and approximately 4.6 m overhead MAU/service zone. This revision interprets 4.6 m as gross mezzanine height (ceiling to upper structural datum, including truss and deck), not duct diameter or unobstructed clearance. With the retained 0.9 m raised floor, 0.15 m deck and 1.5 m truss assumptions, the default local datum is 10.0 m; underside-of-deck clearance is 4.45 m and below-truss clearance is 2.95 m. These assumptions are editable via the existing geometry inputs. Clear volume is 4,500 m³. The 25 ACH example above is a historical regression case; at the new default volume and 25 ACH, the 510 m³/h example requires 221 FFUs. For a 90 ACH case, it requires 795 FFUs; the existing grid can report a shortfall. No ISO class is certified.

The new SVG system overview shows the penthouse MAU, side return shafts, DCC, mezzanine, representative FFUs, FAB, raised floor and waffle slab, Clean Sub-FAB and Utility Sub-FAB, and separate process exhaust. Only the local FAB stack is dimension-linked; other levels, waffle slab and equipment symbols have no inferred dimensions. The MAU/FFU icons are schematic, not the project equipment count. The detailed local section is retained for future spatial coordination. No CFD, MAU sizing or routing is performed here.

Design reference ranges: 25–30% filter coverage, 60–90 ACH and 0.45 m/s FFU face velocity. They are used as guidance in the app, not as automatic compliance thresholds.

## STEP 03 — coverage-aware placement and process overlays
Default target ACH is now 75 (editable); reference range 60–90 ACH and 25–30% coverage, not ISO compliance. The previous STEP 02 HTML still defaulted to 25 despite the earlier delivery notes; corrected here. Equipment casing, filter outer area proxy and grid occupancy are separate. Effective media area is not supplied by the catalog; do not claim true active coverage. Rectangular module pitch per axis = ceil((casing dimension + 0.025 m)/0.05 m) × 0.05 m; assumed clearance/module, not a manufacturer's ceiling detail. The automatic count chooses the smallest integer meeting target–90 ACH at the catalog midpoint and 25–30% outer-filter coverage, if capacity permits; otherwise falls back to airflow sizing capped by capacity and warns. Required count remains the airflow-only baseline. Required airflow per current unit = V × ACH / N; required face velocity proxy = this airflow / (3600 × filter outer area). Catalog range check is not a validated operating point; nominal energy uses original catalog estimates. No fan speed or power curve is invented.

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

## STEP 07 — Voxel-based MEP clash detection

PAGE 04 now includes a bilingual **Voxel & clash analysis** panel. Load the floor-specific demo routes (or create your own), then run detection. The default voxel side is 0.25 m; available resolutions are 0.10, 0.25, 0.50 and 1.00 m. The default FFU top service reserve is 0.30 m, editable from 0 to 2 m. It is a schematic modeling assumption, not a manufacturer requirement. Existing route clearance values are retained. Hidden model layers still participate in detection.

### Algorithm and classification

1. Broad phase: map expanded route envelopes to sparse integer voxel keys `(floor(x/s), floor(y/s), floor(z/s))`, where `s` is the voxel size. A map stores only indexed route cells. Query the same index using obstacle and route envelopes; deduplicate candidate pairs. Shared cells are candidates, not confirmed collisions.
2. Narrow phase: check positive overlap along all three axes. For truss members, use a separating-axis test (SAT) against the modeled oriented rectangular member. For a straight circular pipe against an axis-aligned rectangular box, use a circular cross-section versus rectangle test. Circular-to-circular and bend geometry remain conservative proxies. Axis-aligned clearance envelopes use the maximum of the two specified route clearances, not their sum; the FFU service reserve is a separate schematic box above each FFU.
3. Classify as envelope clash, clearance conflict, junction for review, or accepted connection. Adjacent segments and their own bend fittings are skipped as intentional joints (backtracking overlap is not exempt). The anchored equipment's first segment may contact its equipment face without being counted as a clash. Intersecting perpendicular same-system segments with an endpoint on the other centerline require explicit user confirmation; unrelated crossings and different systems remain clashes. Confirmation applies only to that component pair, not the whole network. This does not validate fittings, flow continuity, or equipment port sizing.
4. Select a result to locate it in the full 3D model and X-section. The colored wireframe and crosshair are intentional X-ray overlays, not physical geometry. Selected-overlap view is limited to 300 grid cells; local occupancy shows at most 343 cells, color-coded for route, other envelope, FFU reserve, route clearance and shared envelope. Counts represent component pairs, not distinct incidents. The result table includes type filters, pagination, and direct route editing. Update the route and run detection again. Geometry/route/clearance changes invalidate old results and approvals; visibility changes do not.

### Validation and limits

`node --test tests/*.test.mjs` runs numerical regression tests, including nonintersecting objects sharing voxels, hard overlaps, clearance, reserved FFU volume, accepted and unaccepted branches, unrelated crossing, own elbows, route backtracking, round pipe/box corners, and diagonal member tests. A 40 × 25 × 4.5 m test case with 693 FFUs and 47 demo routes produces identical classifications at all four resolutions. This tests the implemented geometric algorithm, not the accuracy of the underlying factory design. Test cases are based on schematic model data. No automatic obstacle avoidance, approved opening recognition, hydraulic/airflow sizing, full solid BIM collision validation, or full connectivity certification is implemented. Route-to-object and route-to-route checks only; arbitrary non-MEP component-to-component collisions are not tested. Computational limits abort with an explicit warning instead of presenting incomplete results. Browser interaction and visual rendering require local acceptance testing.

## STEP 07 revision — camera navigation and local voxel repair

- Mouse wheel zoom, right/middle or Shift drag pan, explicit pan mode, and locate-to-focus (8×); reset restores the original overview.
- Resolve opens a local transverse voxel-offset selector for straight-segment hard/clearance conflicts. The slice shows the selected obstacle envelope, not all obstacles, and uses a local coordinate grid centered on the original route. Each selectable offset is a multiple of the analysis voxel size.
- Manual selection and automatic search rebuild the affected interior segment as an orthogonal detour, keeping the original route endpoints, system and section. Auto evaluates up to 16 single-axis candidates within four voxels in each transverse direction, using the existing full collision engine. It ranks by affected-route unresolved pair count, then added length. No changes are applied until confirmed. New issue groups or increased group counts are rejected; this is a pair-count heuristic, not an exhaustive spatial proof. Junction approvals are not carried into the trial analysis. Applying the route invalidates prior results and rechecks.
- Bends, short segments, conflicts near endpoints and blocked search spaces may need manual waypoint editing. No global pathfinding, fitting sizing, hydraulic validation or automatic structural openings. The proposed path is evaluated numerically in the dialog; the 3D view updates after applying. Browser interaction still requires acceptance testing.

## STEP 07 Revision 2 — Interactive local 3D voxel editor

The repair dialog uses a 9×9×9 local sampling lattice centered on the selected segment at the clash location. Native WebGL renders occupied cells and candidate cubes, with sparse empty-cell markers. Orthographic ray–box picking selects visible transverse offset candidates; orbit, pan, zoom and X/Y/Z slice controls expose the interior. The keyboard-accessible candidate selector remains available. A clipped preview of the rebuilt route is colored green for an accepted improvement or orange otherwise. The local display represents the selected pair's envelopes, not every nearby obstruction; the existing full-model analysis validates candidates. Automatic search presents up to three accepted candidates ranked by issue count and added length; this is bounded local detour search, not global routing. The MEP table initially shows ten routes and can expand/collapse; clash pagination uses ten results. No geometry is committed until Apply & Recheck.

### STEP 07 Revision 3 — Voxel repair confirmation and cube outlines
- The local WebGL editor draws empty cells as wireframe cubes and occupied cells as solid cubes with edges; the empty grid and original route can be toggled. Candidate cells use blue outlines, with the selected offset outlined in white. Axis colors: X red, Y green, Z blue. Slice controls remain available.
- A two-column dialog separates the geometry preview from the model-wide hard/clearance counts and affected-route issue counts and lengths. The bottom action row remains visible while the dialog body scrolls.
- Selecting a candidate changes only the preview. Apply is enabled only when the existing detour assessment accepts the proposal. Apply replaces the route and runs a fresh clash analysis; the main clash panel reports the result. Reset preview and cancel do not change the route. One-level undo restores the previous route and rechecks; unrelated model changes invalidate undo.
- Junction approvals are reset on model changes. For a consistent candidate comparison, previews use an unapproved baseline when previous approvals exist.
- The editor still represents the selected component envelopes, not all nearby geometry. Local offset search, not global A* routing; bend clashes may require waypoint editing. Counts are envelope pair counts, not certified physical clashes.
- Validation: all ten existing Node test files passed after overlaying this update on the local project test tree. Browser navigation was blocked by the execution environment, so visual/pointer and dialog interaction tests remain pending.

## STEP 07 Revision 4 — Editable clash resolution

- Select either involved MEP route (when both objects are routes). The local voxel view is reoriented to the selected route. A structural obstacle itself is not editable here.
- Preview a whole-route diameter or rectangular width/height change; the optional area lock preserves the original rectangular cross-sectional area. A manually picked detour may be combined with these dimensions. The automatic search uses the original dimensions and remains conservative.
- Manual previews that are geometrically valid can be applied even if clash counts increase, after explicit confirmation. Invalid dimensions, out-of-bounds routes and invalid anchored departures still fail validation. The preview is invalidated when dimensions change. Apply updates the route and runs analysis again; undo restores the previous route. Counts are envelope pairs, not unique physical incidents.
- Vertical penetrations of modeled raised-floor panels are flagged for opening review but remain hard clashes until geometry establishes clearance; no opening is created or assumed. A same-system segment endpoint exactly at an elbow centre is classified as a junction requiring review, not automatically accepted. Arbitrary crossings are not exempted.
- Resizing is a geometric edit of the entire route, not a hydraulic redesign or a localized reducer/fitting operation. Flow, pressure drop, velocities and fittings require separate engineering verification. Existing equipment anchor geometry and endpoints are preserved; the app does not guarantee network-wide hydraulic continuity. Structural openings and moving structural/equipment obstacles are outside this editor.
- Verification: all ten Node test files and JavaScript syntax checks passed, including new resize, invalid geometry, route selection, floor-opening review and elbow endpoint tests. The browser test was blocked by the execution environment (ERR_BLOCKED_BY_ADMINISTRATOR on local HTTP); full UI acceptance remains outstanding.

### STEP 07 Revision 5 — DCC banks and repeat repair
- Default DCC envelopes span 90% of FAB length on both sides (5% end margins). This is a schematic bank per side, not a coil count or capacity calculation.
- Empty voxel wires default off. Original route remains visible.
- Raised-floor penetration review offers a reversible opening-request flag in the current analysis session. No panel is cut and the clash remains counted; flags reset on geometry changes. Actual opening design requires separate coordination.
- Reopened dialogs discard previous previews; late close events cannot clear a newly opened dialog. No-op previews show an explicit message. Manual waypoint preview allows further changes when repeated detours or elbows cannot be offset. Endpoint and route-boundary validation still apply.
- Browser interaction remains to be verified.

## STEP 07 Revision 6 — Guided clash resolution
- Load demo routes for the coordinated teaching case (35 routes, all 17 system types); use the separate dense test button for the original 47-route case. Several redundant representative equipment takeoffs are omitted and MAU water stubs are shortened; this is not a complete network or engineering design. No collision thresholds changed.
- For the 40 × 25 × 4.5 m, 693-FFU, 0.25 m voxel, 0.30 m FFU reserve regression case, hard + clearance = 8 pair results (4 + 4). Junction review and accepted connections are separate. Other equipment/geometry choices can produce different counts.
- The repair dialog now includes a diagnosis, a four-stage progress strip, a persistent apply-status explanation, localized common geometry errors and a next-remaining-clash action. A failed selection or preview does not silently modify geometry. Short straight segments can be offset as a whole if endpoint and port constraints permit.
- Raised-floor opening preview removes a rectangular footprint from intersecting raised-floor panel boxes only, with clearance plus 5 mm tolerance. The new geometry is analyzed before application, rendered in the local preview, and applied to both the full model and section after confirmation. Supports/structure are not removed. One-step undo restores prior panel geometry. The openings are session-only and reset with geometry changes. This is illustrative, not fabrication, load, fire-sealing or structural approval.
- Verification: Node v22 automated regression tests and JavaScript syntax checks. Chromium HTTP harness navigation was blocked by environment policy; browser interaction is not verified.

## STEP 07 Revision 7 — Clash management workflow
Revision 6 removed a clash from the list once it disappeared, but kept no record, so a user could not tell whether the clash just handled was solved or the view had simply moved on. Revision 7 turns clash detection into a clash management workflow: which issue was solved, how it was solved, and what is still open.

- **Tracked items.** Results are grouped into items of one route × one component (one route pair for route-to-route clashes), so an item keeps its identity across reruns even though pair keys change. Raised-floor panel cuts (`-cut-n`) keep the original panel identity. The four existing counters still count envelope pairs; the new counters and progress use items. New module: [js/clash-log.js](js/clash-log.js) (pure functions, no DOM).
- **Statuses.** Open, Deferred, Engineering coordination, Resolved. Open/Deferred/Coordination are set by the user (row selector or dialog footer). *Resolved is never set by hand*: an item is resolved only when a fresh analysis no longer finds it. Deferred and coordination items remain unresolved.
- **Repair-complete dialog** (replaces the notice-only result). It shows the item, Resolved ✓ or Still present (remaining pairs), the repair method, envelope/clearance pair counts before → after, items resolved in this check, clashes created by the change and reappeared items, plus overall progress.
- **No automatic jump.** The former "Resolve next remaining clash" button opened the first issue automatically. It is replaced by a user-selected list (open → coordination → deferred) in the panel and in the completion dialog.
- **Resolved clash list** with the method recorded at that moment (adjust elevation Z ±, lateral detour X/Y ±, resize section, edit waypoints, raised-floor panel opening). Items that disappeared because of another change are marked *Indirect*.
- **Repair history** of every analysis, repair, undo, status change and request, with check number and time; exportable as UTF-8 CSV (`clash-history.csv`, Excel-compatible). *Reset record* starts a new baseline without changing the model.
- **Progress bar**: resolved ÷ (initial + created during repair). Clashes created by a repair are listed separately and added to the total, so progress is not inflated by counting only the original items. A clash created by a change and removed again by Undo is excluded (reverted), not counted as resolved. Items of deleted routes are excluded.
- **Structural opening requests.** For a vertical route crossing a structural slab (`floor`, `deck`, `context` layers), the repair dialog offers *Preview structural opening request*. The app never cuts a structural slab. The request records slab component, centre XY, required footprint (route envelope + route clearance + 0.05 m tolerance per side, rounded up to 0.05 m) and slab Z range, and sets the item to Engineering coordination. The clash remains counted until the model is updated after approval. Requests can be withdrawn (item returns to Open) and close automatically when the clash disappears. Raised-floor (nonstructural) panel openings remain a separate, directly applicable repair.
- **Kept:** before/after model comparison, manual and automatic voxel repair, raised-floor opening, one-level undo.
- **Limits:** the record is session-only (not saved with the project). Tolerance and rounding are schematic assumptions, not sleeve or structural design values. Item grouping is a bookkeeping rule, not a determination of distinct physical incidents.
- **Verification:** `node --test tests/*.test.mjs` (12 files) including the new `tests/clash-log.test.mjs` (grouping, method attribution, structural request, manual statuses, reappearance after undo, created and reverted items, deleted routes, CSV). Browser workflow tested in headless Chrome on the coordinated demo case: baseline 8 items → structural request SO-01 for vacuum riser × clean-base → raised-floor opening (25%, 2/8) → manual detour that created a new clash (22%, 2/9) → deferral → undo (back to 25%, 2/8), English and Chinese UI, no console errors. The FFU catalog request was answered from `data/FFU_Equipment_Database_V1.1.csv` in the test browser because the Apps Script endpoint was not reachable from the test environment.
- **Revision 7 fix — clickable candidates and uniform cards.** In the local 3D voxel editor, an offset candidate whose cell lies inside the obstacle (for example a structural slab layer) or inside the route's own envelope (wide ducts) was drawn as an obstacle/route cube and could not be picked, so some clashes had nothing to click. Candidates now always take priority: free candidates are blue; candidates still overlapping an obstacle are amber and remain clickable for testing. Picking prefers a selectable candidate over a nearer non-selectable cube. The editor explains bend clashes (no offset candidates; use waypoint editing) and slab penetrations (lateral offsets usually still clash; use the structural opening request). The six clash counter cards no longer use colored left borders, matching the other metric cards. Verified in headless Chrome by click-scanning the canvas for the vacuum riser × slab, exhaust riser × slab and pump clearance cases.

## STEP 08 — Scenario Comparison
Page 5 compares whole design scenarios inside the app (page 3 still compares FFU models for one room). A scenario is a frozen snapshot of the design: FAB geometry inputs, target ACH, energy inputs and FFU model, plus the evaluated results — required and placed FFUs, layout ACH and margin, filter coverage, airflow, fan power, annual energy and cost, energy intensity, MEP route count and, when clash detection has run, envelope/clearance pairs, unresolved items and the share of clash items resolved (STEP 07 record).

- **Save** from page 2, 3 or 4 (*Save as scenario*) or on page 5; up to four scenarios (A–D). Names are editable; one scenario is the **baseline**. Scenarios are stored in this browser (`localStorage`, key `cleanroom.scenarios.v1`); corrupted or foreign data is ignored.
- **Comparison table:** every metric with Δ from the baseline (absolute and %; percentage metrics change in percentage points). ★ marks the best value among scenarios where the direction is clear: lower FFU count, power, energy, cost and unresolved clashes; more clash items resolved; values inside the reference range. Ties are not marked.
- **Reference ranges:** FFU coverage 25–30 %, 60–90 air changes per hour. Each value shows ✓ in range / ✗ outside.
- **Charts:** small-multiple horizontal bars (annual energy, annual cost, coverage and layout ACH with the reference band shaded, unresolved clashes). Scenario names label each bar; muted colors (slate blue, terracotta, green, ochre) validated for the dark surface; names are always direct labels; hover shows values.
- **Weighted score (decision support):** four criteria scored 0–100 — annual energy (min–max across scenarios), ACH meets target without oversizing (100 up to 10 % margin, 0 at 35 % oversizing or below target), coverage (−10 per percentage point outside 25–30 %), clash items resolved. Weights are adjustable. A criterion is scored **only when every scenario has data for it**, so scores remain comparable; excluded criteria and the scenarios lacking data are listed. The score ranks saved options only and is not a design approval.
- **Load inputs (restore level A):** restores geometry, target ACH, energy inputs and FFU model, then recalculates and regenerates the automatic layout. Manual FFU edits, MEP routes and floor openings are *not* restored (planned: level B). Scenarios whose model is no longer in the catalog (e.g. deleted custom equipment) cannot be loaded and say why.
- **New files:** [js/scenario.js](js/scenario.js) (pure snapshot, comparison, scoring, persistence), [js/scenario-ui.js](js/scenario-ui.js) (page 5), [tests/scenario.test.mjs](tests/scenario.test.mjs). Small hooks: geometry `getInputs/setInputs`, layout `edited` flag, `getClashRecord` on the 3D view.
- **Verification:** 13 test files pass. Headless Chrome: saved A (ACDT), B (KLC) and C (ACDT with MEP demo and clash detection), compared, changed weights, renamed, set baseline, reloaded (scenarios and baseline persisted), loaded A (inputs and model restored, page 2 recalculated), English and Chinese, no console errors. Energy and coverage are unavailable for catalog models without power or filter data; such criteria are excluded from scoring.

## STEP 09 — Results & Export (page 6)
- **Design summary:** room size, FFU model, placed/required FFUs, layout ACH, coverage, annual energy and cost, MEP routes, unresolved clash items and saved scenarios. **Print / save as PDF** prints this summary only.
- **Export package (ZIP):** `cleanroom-export-YYYYMMDD-HHMM.zip`, built in the browser (no server). Each file can be unticked or downloaded on its own; files that are not ready yet show the reason (for example, open page 4 first).

| File | Content |
|---|---|
| `project.json` | Complete project data (format `cleanroom-design-project`, version 1); can be imported back |
| `scenarios.csv` | STEP 08 scenario comparison |
| `ffu-layout.csv` | Every FFU: grid cell, centre x/y/z, size |
| `mep-routes.csv` | MEP routes: system, shape, size, length, nodes |
| `clash-history.csv` | STEP 07 clash management history |
| `model.ifc` | IFC2x3 3D model, Z up, metres. Revit: Open IFC or Link IFC (reference geometry). Navisworks: open directly. SketchUp Pro: File > Import, file type IFC. MEP runs are grouped as `IfcSystem` with `Pset_CleanroomApp_Route`; unresolved clashes are red marker cubes |
| `model.obj` + `model.mtl` | OBJ fallback, Y up (OBJ x, y, z = model x, z, −y) |
| `ceiling-layout.png` | 2D ceiling FFU layout, 2400 px wide |
| `3d-view.png` | 3D view at the current camera (after page 4 has been opened) |
| `README.txt` | File guide, coordinates and limits |

- `.rvt`, `.nwd` and `.nwc` are proprietary Autodesk formats and cannot be written by a browser app; IFC is the exchange format. The IFC file was checked with IfcOpenShell 0.9 (schema IFC2X3, no validation issues, all geometry builds); opening in Revit/Navisworks must be confirmed on a machine with those programs.
- **Import (restore level A):** a `project.json` from this app restores room geometry, target ACH, energy inputs, the FFU model and saved scenarios, then recalculates. Manual FFU cell edits, MEP routes and openings are stored in the file but not restored in this version (planned level B). Files from other apps, other versions or with invalid values are rejected with a reason; an FFU model missing from the current catalog must be added as custom equipment first.
- Tests: `node tests/export.test.mjs` (ZIP structure and CRC, IFC references and GUIDs, OBJ indices, CSV escaping, project round trip, import rejection).

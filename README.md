# Cleanroom Layout & Energy Decision Support System

[**Open the interactive demo**](https://loyuhsin000.github.io/Cleanroom-Final-Demo/)

A browser-based decision-support tool for the preliminary design of a semiconductor cleanroom (FAB). From room geometry, a target air change rate and an FFU (fan filter unit) catalog, it sizes and lays out the FFUs and estimates their energy and cost. It then builds a 3D coordination model with MEP routes, detects and manages clashes, compares design scenarios and exports the result as CSV, IFC/OBJ 3D models and images.

Developed by **Lo Yu Hsin** for **Development of APP in A/E/C Industries**.

## Workflow

The app is one page with six stages. The pages share one design state; later pages unlock once the earlier steps are done. The interface switches between English and Traditional Chinese.

| Page | Stage | What you do |
|---|---|---|
| 01 | Project Configuration | Enter FAB geometry (room size, clear height, raised floor, trusses, deck), target ACH, FFU model, operating hours and electricity rate. A structural plan and a vertical section update live. |
| 02 | FFU Layout & Performance | Read the required FFU count, airflow, ACH, fan power and energy cost. Edit the generated 2D ceiling layout (add, remove, paint, undo/redo) and check coverage and distribution. |
| 03 | Equipment Comparison & Selection | Compare catalog and custom FFU models for the same room and confirm the equipment. |
| 04 | 3D Spatial Coordination | View the FAB in 3D (WebGL) with a section. Add or edit equipment and MEP routes, run voxel clash detection and resolve clashes with the guided repair tools. |
| 05 | Scenario Comparison | Save up to four design scenarios, compare them against a baseline and rank them with a weighted score. |
| 06 | Results & Export | Download the export package (ZIP), save or import the project file and print a summary report. |

Page 04 opens after the equipment is confirmed on page 03. After a recalculation, the equipment is confirmed again and MEP routes and clash results on page 04 should be checked again.

## Quick start

**Online:** open the demo link above. The FFU catalog loads automatically (status shown at the top right).

**Locally:** the app uses JavaScript modules, so it must be served over HTTP; opening `index.html` directly from the file system does not work.

- VS Code: install the **Live Server** extension, open the project folder, right-click `index.html` → **Open with Live Server**.
- Or, in a terminal in the project folder: `python -m http.server 8000`, then open `http://localhost:8000`.

An internet connection is needed for the FFU catalog. Saved scenarios and custom equipment are stored per browser and per address, so the local and online versions do not share them.

### Example run

Default geometry (40 × 25 m, 4.5 m clear height), target 75 ACH, ACDT SD420S, 24 h/day, NT$3.5/kWh:

| Result | Value |
|---|---|
| Required / placed FFUs | 322 / 323 |
| Layout ACH | 75.4 |
| Filter outer coverage | 21.5 % (below the 25–30 % reference range) |
| Annual FFU energy | 288,607 kWh |
| Annual FFU electricity cost | NT$ 1,010,124 |

Values come from the catalog midpoint airflow and power of that model; they change if the catalog data changes.

## How it works

### Sizing and energy (pages 01–02)
- Required airflow = clear room volume × target ACH. The FFU design airflow is the catalog rated value or the midpoint of the catalog range; the count is rounded up to whole units.
- The automatic layout places FFUs on a ceiling grid sized from the casing dimensions, using a spaced lattice (one empty cell and one empty row) and completing the last row. Rows near hypothetical process-tool and aisle centerlines are filled first. Manual edits may use any ceiling cell.
- Layout ACH, filter coverage (filter outer area ÷ floor area) and a distance-based distribution check are recalculated from the actual layout.
- Energy covers FFU fans only: fan power × operating hours, 30 days/month, 365 days/year.

### Equipment (page 03)
- Catalog models come from a Google Sheets database served by Google Apps Script (15 models, three manufacturers; a copy is in `data/`).
- Custom FFU models can be added; they are stored in the browser (`localStorage`).
- The comparison uses the same room, target, hours and tariff for every model, each with its own automatic layout.

### 3D coordination and MEP (page 04)
- A metre-based world model is built from the geometry and the actual ceiling layout: FFUs, ceiling panels, trusses, deck, raised floor, waffle slab, return chases, sub-FAB levels and schematic MAU, DCC, pumps, scrubbers and process tools.
- WebGL rendering with a depth buffer, orbit, pan, zoom, view presets, a layer legend and an X/Y section.
- MEP routes for 17 system types (air, chilled and hot water, PCW, UPW, gases, vacuum, exhaust, drains, fire, cable trays) can be drawn with orthogonal routing, anchored to equipment ports or set by waypoints. A coordinated demo set (35 routes) is included.

### Clash detection and management (page 04)
- Broad phase: route envelopes are indexed in a sparse voxel grid (0.10–1.00 m). Narrow phase: exact box overlap, separating-axis test for truss members and a circle-versus-rectangle test for round pipes.
- Results are classified as hard clash, clearance conflict, junction for review or accepted connection. An FFU top service reserve is checked as well.
- Guided repair in a local 3D voxel editor: elevation or lateral detours, section resizing, waypoint editing and raised-floor panel openings, each previewed and re-analysed before it is applied, with one-step undo.
- Clash items have statuses (open, deferred, engineering coordination, resolved). Resolved is set only when a fresh analysis no longer finds the item. Structural slab penetrations create opening requests instead of cutting the slab. Progress, a resolved list with methods and a full history (CSV) are kept.

### Scenario comparison (page 05)
- A scenario is a frozen snapshot of inputs and results, stored in the browser (up to four).
- The comparison table shows differences from the baseline (percentage metrics in percentage points), marks the best value and flags values outside the reference ranges (coverage 25–30 %, 60–90 ACH).
- Charts compare annual energy, cost, coverage, ACH and unresolved clashes.
- A weighted score (energy, ACH margin, coverage, clash resolution; adjustable weights) uses only the criteria that every scenario has data for.
- Loading a scenario restores its inputs and FFU model and recalculates.

### Results and export (page 06)

The export package `cleanroom-export-YYYYMMDD-HHMM.zip` is built in the browser. Each file can be left out or downloaded on its own.

| File | Content |
|---|---|
| `project.json` | Complete project data; can be imported back |
| `scenarios.csv` | Scenario comparison |
| `ffu-layout.csv` | Every FFU: grid cell, centre x/y/z, size |
| `mep-routes.csv` | MEP routes: system, shape, size, length, nodes |
| `clash-history.csv` | Clash management history |
| `model.ifc` | IFC2x3 3D model (metres, Z up) |
| `model.obj` + `model.mtl` | OBJ 3D model (Y up) |
| `ceiling-layout.png` | 2D ceiling FFU layout, as shown in the app |
| `3d-view.png` | 3D view at the current camera |
| `README.txt` | File guide, coordinates and limits |

Opening the 3D model in other software:

| Software | How |
|---|---|
| Revit | Open IFC, or Insert → Link IFC (reference geometry) |
| Navisworks | Open or append `model.ifc` directly |
| SketchUp Pro | File → Import, file type IFC |

In the IFC file, MEP routes are grouped as `IfcSystem` with route properties (`Pset_CleanroomApp_Route`), and unresolved clashes are exported as red marker cubes. CSV files are UTF-8 with BOM for Excel.

**Project import** restores room geometry, target ACH, energy inputs, the FFU model and saved scenarios, then recalculates. Manual FFU edits, MEP routes and openings are stored in the file but are not restored. Files from other programs or other versions are rejected with a reason.

## Project structure

| Path | Role |
|---|---|
| [index.html](index.html) | Interface |
| [css/style.css](css/style.css) | Styles, including print styles |
| [js/app.js](js/app.js) | Page flow, inputs, calculation and page connections |
| [js/workspace-copy.js](js/workspace-copy.js) | Interface text (English / Chinese) |
| [js/api.js](js/api.js) | FFU catalog request |
| [js/engineering.js](js/engineering.js) | Sizing, airflow and energy functions |
| [js/fab-geometry.js](js/fab-geometry.js) | FAB geometry, validation, plan and section drawings |
| [js/placement-engine.js](js/placement-engine.js) | Automatic FFU placement |
| [js/ceiling-layout.js](js/ceiling-layout.js) | 2D ceiling layout and editing |
| [js/custom-equipment.js](js/custom-equipment.js) | Custom FFU models |
| [js/model-3d.js](js/model-3d.js) | 3D world model and page 04 |
| [js/spatial-renderer.js](js/spatial-renderer.js) | WebGL renderer |
| [js/equipment-editor.js](js/equipment-editor.js) | Schematic equipment editing |
| [js/mep-routing.js](js/mep-routing.js), [js/mep-ui.js](js/mep-ui.js) | MEP systems, routing and editor |
| [js/clash-engine.js](js/clash-engine.js) | Voxel clash detection |
| [js/clash-repair.js](js/clash-repair.js), [js/floor-opening.js](js/floor-opening.js) | Repair proposals and raised-floor openings |
| [js/clash-log.js](js/clash-log.js), [js/clash-ui.js](js/clash-ui.js) | Clash management record and interface |
| [js/scenario.js](js/scenario.js), [js/scenario-ui.js](js/scenario-ui.js) | Scenarios, comparison and scoring |
| [js/project-file.js](js/project-file.js) | Project file and CSV writers, import validation |
| [js/model-export.js](js/model-export.js) | IFC and OBJ writers |
| [js/zip.js](js/zip.js) | ZIP writer |
| [js/export-ui.js](js/export-ui.js) | Page 06 |
| [data/](data/) | FFU catalog (CSV copy) |
| [tests/](tests/) | Automated tests |

No build step and no external JavaScript libraries are used.

## Testing

**Automated tests** (Node.js 22 or newer), from the project folder:

```
node --test tests/*.mjs
```

14 test files cover sizing and energy, geometry, placement, manual layout, custom equipment, the 3D model and camera, MEP routing, clash detection, repair, floor openings, the clash record, scenarios and export (ZIP structure and checksums, IFC references, OBJ indices, CSV escaping, project file round trip and import rejection).

**Browser tests** (headless Chrome, final version, 53 checks, all passed):
- Full workflow in English and Chinese: calculation → layout → equipment comparison → 3D model → MEP demo → clash detection → two scenarios → export → import into an empty session. No "NaN" or "undefined" on any page and no console errors.
- Export package: all 11 files present, archive checksums valid, unticked files excluded. The IFC file was checked with IfcOpenShell (schema IFC2X3, no validation issues, all geometry builds).
- Invalid input: zero, negative, empty or oversized dimensions and a non-positive target ACH disable the calculation with a message. Invalid energy inputs leave the sizing available and mark the costs unavailable.
- Invalid project files (not JSON, empty, other programs, other versions, unknown FFU model) are rejected with a reason.
- FFU catalog server error or no connection: the status shows a connection error and the app keeps working.
- Phone width (390 px): all six pages fit without horizontal scrolling.

Opening `model.ifc` in Revit, Navisworks and SketchUp has to be checked on a computer with that software.

## Assumptions and limits

- Results are preliminary estimates from catalog data. They are not CFD, cleanliness certification, ISO classification, hydraulic, structural or code verification.
- Reference ranges (25–30 % filter coverage, 60–90 ACH, 0.45 m/s FFU face velocity) are guidance, not compliance thresholds. Coverage uses the filter outer dimensions, because the catalog does not give the effective media area.
- Energy and cost cover FFU fans only, not MAU, DCC, chillers, pumps or other loads.
- Structural members, process tools, MAU/DCC, utility equipment and MEP routes are schematic. Equipment counts and positions are illustrative, not calculated capacities.
- Clash counts are envelope pairs and tracked items, not certified physical incidents. Opening sizes and tolerances are schematic.
- Saved scenarios and custom equipment are stored in this browser only. The clash record is kept for the current session and exported in the ZIP.

## Reference

栗正暐、黃宣諭（2019）。高科技半導體廠結構設計之關鍵考量。《土木水利》，46(6)，30–31。https://doi.org/10.6653/MoCICHE.201912_46(6).0006

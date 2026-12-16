# Cleanroom Layout & Energy Decision Support System

[**Open the interactive demo**](https://loyuhsin000.github.io/Cleanroom-Final-Demo/)

A browser-based decision-support tool for the preliminary design of a semiconductor cleanroom (FAB). From room geometry, a target air change rate and an FFU (fan filter unit) catalog, it sizes and lays out the FFUs and estimates their energy and cost. It then builds a 3D coordination model with MEP routes, detects and manages clashes, compares design scenarios and exports the result as CSV, IFC/OBJ 3D models and images.

Developed by **Lo Yu Hsin** for **Development of APP in A/E/C Industries**.

## Problem and context

In a semiconductor FAB, the cleanroom is supplied through fan filter units (FFUs) that cover a large share of the ceiling. Their number sets the air change rate (ACH), the fan energy and how much ceiling is left, while the space above the ceiling is shared by steel trusses, make-up air units, dry cooling coils, ducts and process piping. These decisions depend on each other, but in practice they are checked in separate tools:

1. FFU count in a spreadsheet (volume × ACH)
2. Ceiling grid drawn in CAD
3. Structure and MEP re-modelled in Revit
4. Clash detection in Navisworks, late in the process

Data is typed again at each step, energy is not compared alongside the layout, and a clash found at step 4 sends the design back to steps 1–2.

**Proposed intervention:** one browser app that keeps sizing, layout, energy, 3D coordination and clash management in a single design state, moves clash checking into the schematic stage, compares design scenarios and hands the result to BIM tools as IFC.

## Target user

Architecture and MEP designers, and design students, in the early (schematic) design stage of a semiconductor cleanroom, before a full BIM model exists.

## Task: input, processing, output

> **Given** a FAB geometry, a target air change rate and an FFU catalog, **the system** sizes and lays out the FFUs, builds a 3D coordination model with MEP routes, detects and tracks clashes and compares design scenarios, **and produces** energy estimates, a clash record, a scenario ranking and an export package (JSON, CSV, IFC, OBJ, PNG).

| Input | Processing | Output |
|---|---|---|
| FAB geometry (room size, clear height, raised floor, trusses, deck) | FFU sizing and energy | FFU count, ACH, filter coverage, fan power, annual kWh and NT$ |
| Target ACH | Automatic and manual ceiling layout | Editable 2D ceiling layout |
| FFU catalog (Google Sheets via Apps Script) or custom models | Equipment comparison | Model comparison table |
| Operating hours, electricity rate | 3D model generation from the layout | 3D coordination model and section |
| MEP routes (17 system types, demo set or drawn) | Voxel clash detection, guided repair, re-check | Clash list, statuses, progress, history, opening requests |
| Saved project file (JSON) | Scenario comparison and weighted score | Scenario table, charts, ranking; ZIP export; printed summary |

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

### Workflow diagram (as built)

```mermaid
flowchart LR
  P1["01 Project configuration<br/>geometry, ACH, FFU, tariff"] --> P2["02 FFU layout & performance<br/>count, energy, 2D plan"]
  P2 --> P3["03 Equipment comparison<br/>compare, confirm"]
  P3 --> P4["04 3D coordination<br/>model, MEP, clashes"]
  P4 -->|run → repair → re-check| P4
  P4 --> P5["05 Scenario comparison"]
  P5 --> P6["06 Results & export"]
  P6 -. import project.json .-> P1
  P1 -. "invalid size or ACH ≤ 0" .-> E1["Calculate disabled<br/>with a message"]
  API["FFU catalog request"] -. "HTTP error / offline" .-> E2["Connection Error status;<br/>custom FFUs still work"]
  P1 -. "inputs changed" .-> E3["Page 04 locked until the<br/>equipment is confirmed again"]
  P6 -. "invalid / other-version file" .-> E4["Import rejected<br/>with one reason"]
```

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
| Filter outer coverage | 21.5 % (within the 20–30 % reference range) |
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
- The comparison table shows differences from the baseline (percentage metrics in percentage points), marks the best value and flags values outside the reference ranges (coverage 20–30 %, 60–90 ACH).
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

## Architecture

The app is a static client-side application. All processing runs in the browser; the only external service is the FFU catalog.

```mermaid
flowchart LR
  subgraph Client["Client: browser (GitHub Pages)"]
    UI["Interface & page flow<br/>index.html, style.css, app.js, workspace-copy.js"]
    ENG["Engineering<br/>engineering, fab-geometry, placement-engine,<br/>ceiling-layout, custom-equipment"]
    M3D["3D model & MEP<br/>model-3d, spatial-renderer (WebGL),<br/>equipment-editor, mep-routing, mep-ui"]
    CL["Clash management<br/>clash-engine, clash-repair, floor-opening,<br/>clash-log, clash-ui"]
    OUT["Decision & output<br/>scenario, scenario-ui, project-file,<br/>model-export, zip, export-ui"]
    LS[("localStorage<br/>scenarios, custom FFUs")]
    API["api.js"]
  end
  GAS["Google Apps Script<br/>REST endpoint (JSON)"]
  GS[("Google Sheets<br/>FFU database, 15 models")]
  FILES["ZIP: JSON, CSV, IFC, OBJ, PNG<br/>→ Revit, Navisworks, SketchUp, Excel"]
  API -->|HTTP GET| GAS --> GS
  OUT --> FILES
  OUT <--> LS
```

### Data flow

Each stage passes one data object to the next. Repairs and project imports loop back.

```mermaid
flowchart LR
  IN["Inputs<br/>geometry, targetACH, energy, FFU record"] --> SZ["Sizing result<br/>count, airflow, ACH, power, kWh, NT$"]
  SZ --> LY["Layout snapshot<br/>grid, FFU cells, centres (m)"]
  LY --> WM["World model<br/>boxes + members (m)"]
  WM --> RT["MEP routes<br/>segments, bends, clearance"]
  RT --> CR["Clash report<br/>hard, clearance, junction, accepted"]
  CR --> LOG["Clash log<br/>items, status, method, progress, history"]
  LOG --> SC["Scenario snapshot<br/>frozen inputs + 16 metrics"]
  SC --> EX["Exporters<br/>project.json, CSV, IFC, OBJ, PNG → ZIP"]
  CR -. "repair applied → re-run" .-> RT
  EX -. "import project.json → recalculate" .-> IN
```

### Runtime sequence: clash detection, repair and re-check

```mermaid
sequenceDiagram
  actor U as User
  participant UI as clash-ui
  participant E as clash-engine
  participant R as clash-repair
  participant L as clash-log
  U->>UI: Run clash detection
  UI->>E: analyze(model, routes, voxel size, FFU reserve)
  Note over E: sparse voxel index → exact tests → classify
  E-->>UI: clash report
  UI->>L: reconcile(report) → baseline items
  U->>UI: Resolve item
  UI->>R: candidate detours
  R->>E: trial analysis per candidate
  R-->>UI: ranked candidates → local 3D preview
  alt no candidate (bend)
    U->>UI: edit waypoints
  else repair adds clashes
    UI->>U: confirmation required
  end
  U->>UI: Apply
  UI->>E: re-run analysis with updated route
  E-->>L: reconcile: resolved only if not found again; new clashes counted as created
  L-->>U: completion dialog (before → after, progress)
```

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Front end | HTML, CSS, vanilla JavaScript ES modules | No build step or framework; runs as-is on GitHub Pages |
| 3D viewer | Own WebGL renderer with depth buffer | No external library; correct occlusion (the earlier Canvas version sorted faces wrongly) |
| Data service | Google Sheets + Google Apps Script (REST, JSON) | Catalog editable without code; no server to run; no secret key in the client |
| Clash engine | Sparse voxel broad phase + exact narrow phase | Voxels keep the search fast; exact box, separating-axis and circle tests remove false positives |
| Persistence | localStorage + project.json | No account needed; the JSON file is the complete, re-importable record |
| BIM exchange | IFC2x3 + OBJ, ZIP written in the browser | .rvt / .nwd are closed formats; IFC2x3 opens in Revit, Navisworks and SketchUp Pro |
| Testing | Node.js test runner, headless Chrome, IfcOpenShell | Automated checks without extra packages; IFC validated independently |
| Version control | Git: branch `Final-Development`, tag `v0.2-technical-review`, merged to `main` | Development kept separate from the published site until release |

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

## Known limitations

- Results are preliminary estimates from catalog data. They are not CFD, cleanliness certification, ISO classification, hydraulic, structural or code verification.
- Reference ranges (20–30 % filter coverage, 60–90 ACH, 0.45 m/s FFU face velocity) are guidance, not compliance thresholds. Coverage uses the filter outer dimensions, because the catalog does not give the effective media area.
- Energy and cost cover FFU fans only, not MAU, DCC, chillers, pumps or other loads.
- Structural members, process tools, MAU/DCC, utility equipment and MEP routes are schematic. Equipment counts and positions are illustrative, not calculated capacities.
- Clash counts are envelope pairs and tracked items, not certified physical incidents. Opening sizes and tolerances are schematic.
- Saved scenarios and custom equipment are stored in this browser only. The clash record is kept for the current session and exported in the ZIP.

- Import restores level A only: room geometry, target ACH, energy inputs, FFU model and scenarios. Manual FFU edits, MEP routes and openings are stored in project.json but not restored.
- MEP routes are not routed around obstacles automatically, and ducts and pipes are not sized.
- `model.ifc` is validated with IfcOpenShell; opening it in Revit, Navisworks and SketchUp has to be confirmed on a computer with that software.

## Future development

- Restore level B: manual FFU edits, MEP routes and openings from project.json
- Automatic obstacle-avoiding routing (A* search on the voxel grid)
- Duct and pipe sizing from airflow and pressure drop
- IFC4 export and a tested Revit / Navisworks round trip
- Shared projects on a server for team use

## AI / agent development

**AI tools used**

| Tool | Used for |
|---|---|
| ChatGPT | Stage 3 plan, six-stage specification, step list (STEP 00–11), Git branch and tag procedure, STEP 01 structural research |
| Claude (agent) | Code for STEP 01–10, unit and browser tests, debugging, IFC/OBJ writers, README, diagrams and the final presentation |

**Division of work.** I set the scope and the order of the steps and made the design decisions: a FAB-level steel-truss model, restore level A before B, adding IFC and OBJ export, and the visual changes (card style, softer scenario colours, wording). AI wrote the implementation, the algorithms (voxel clash detection, IFC encoding, ZIP), the tests and first drafts of text. Every step followed the same loop: agree the specification → AI writes code → I test in VS Code Live Server → report problems with screenshots → fix → I commit and push → verify on GitHub Pages. Problems I found in my own testing included 3D repair candidates that could not be clicked, an exported 2D image that did not match the app, and colours that were too bright.

**Significant AI error: beam sizing (STEP 01)**

- *What the AI proposed:* ChatGPT generated an RC beam-and-column grid for the whole cleanroom: 8 m column spacing, beam depth = span / 10, beam width = depth / 2 and a 15 cm slab (40 × 80 cm beams), presented as an automatic estimate.
- *How it was found:* I asked whether these numbers apply to a high-tech semiconductor fab, where the production level should not have columns every 8 m.
- *How it was verified:* Taiwan's concrete structure design code (建築物混凝土結構設計規範), table 9.3.1.1, gives minimum beam depths of L/16, L/18.5, L/21 and L/8, so L/10 is not a code value. 栗正暐 & 黃宣諭 (2019) describe fabs with long-span steel trusses of 25–50 m above the production level and RC waffle slabs below.
- *How it was fixed:* the app was restricted to the FAB level and rebuilt on a long-span steel-truss model with editable member sizes. The L/10 formula was removed, and every structural value is labelled an assumption, not a structural design.

**Further AI errors caught during development**

| AI error | How it was found | Fix |
|---|---|---|
| Clash progress counted a clash removed by Undo as "resolved" (33 %) | Browser test of repair → undo, checked against the item list | "Reverted" items are excluded from progress; unit test added |
| A model with no power or coverage data scored 100 and ranked first | Comparing scenarios with a KLC model, score recomputed by hand | Only criteria that every scenario has are scored; excluded ones are listed |
| The exported ceiling PNG did not look like the app | I compared the PNG with the screen | Line-width and layer-visibility styles copied into the export; checked side by side |
| AI reported a bug in the energy-input message that did not exist | Re-reading the code: the test had left ACH at −10 | Report withdrawn; each test case isolated |

## Reference

栗正暐、黃宣諭（2019）。高科技半導體廠結構設計之關鍵考量。《土木水利》，46(6)，30–31。https://doi.org/10.6653/MoCICHE.201912_46(6).0006

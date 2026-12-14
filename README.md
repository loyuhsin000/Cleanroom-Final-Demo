# Cleanroom Layout & Energy Decision Support System

[**Open the interactive demo**](https://loyuhsin000.github.io/Cleanroom-Final-Demo/)

A web app for preliminary cleanroom design. It estimates the number of fan filter units (FFUs) needed to meet a target air change rate, then generates two editable 2D ceiling layouts for the same requirement.

## STEP 01 — FAB geometry and structural configuration

The initial geometry models a semiconductor production level with perimeter-supported steel trusses. The 25–50 m truss span is a literature reference range, not a compliance threshold. Default member envelopes (0.30 × 0.30 m chords, 0.20 m webs), 1.50 m truss depth, 8 m target spacing and 2.50 m target panel length are illustrative assumptions; the 0.15 m upper deck is a user-selected assumption. Zero deck thickness removes that modeled layer. No structural, load, seismic, or vibration verification is included.

Room clear volume excludes the raised floor and overhead zone. The floor-to-floor datum is measured from the top of the lower structural floor to the top of the upper deck. The truss overall depth excludes the deck. Positions use X=length, Y=width and Z=vertical, with Z=0 at the lower structural datum. The tool assumes trusses at both ends of the run and equally spaces intermediate trusses. Changing any geometry input clears existing engineering results and plan edits; calculate again to generate updated plans. The 2D layout does not yet check structure or equipment clearance.

Reference: 栗正暐、黃宣諭（2019）。高科技半導體廠結構設計之關鍵考量。《土木水利》，46(6)，30–31 (reference pages). https://doi.org/10.6653/MoCICHE.201912_46(6).0006

## Try the demo

1. Enter the room length, width, **clear room height**, and target air changes per hour (ACH).
2. Select an FFU manufacturer and model. Enter daily operating hours and the electricity rate if you want to estimate energy costs.
3. Click **Calculate Performance** to see the required FFU count, estimated total airflow, and estimated ACH. Fan power, daily energy use, and monthly and annual electricity costs are available when the selected model has suitable power data.
4. In **2D Ceiling Layout**, switch between **Plan A** (distributed FFUs) and **Plan B** (a reserved duct corridor where the grid allows it).
5. Click an occupied grid cell to remove its FFU, then click an available empty cell to place it elsewhere. Watch **Placed / required FFUs** update. Each plan retains its own edits during the current session.

## Example for the technical design review

| Input | Value |
| --- | --- |
| Room dimensions (length × width × clear height) | 40 × 25 × 4 m |
| Target air change rate | 25 ACH |
| FFU model | ACDT-01 |

The required airflow is **100,000 m³/h**. Using a preliminary design airflow of **510 m³/h per FFU**, the app rounds up to **197 FFUs**, giving an estimated total airflow of **100,470 m³/h** and **25.12 ACH**.

To test the layout editor, start on Plan A, remove one FFU, and place one in a different available cell. The displayed placed count should go **197 → 196 → 197**.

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

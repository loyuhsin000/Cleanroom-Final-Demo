# Cleanroom Layout & Energy Decision Support System

[**Open the interactive demo**](https://loyuhsin000.github.io/Cleanroom-Final-Demo/)

A web app for preliminary cleanroom design. It estimates the number of fan filter units (FFUs) needed to meet a target air change rate, then generates two editable 2D ceiling layouts for the same requirement.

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
| [js/ceiling-layout.js](js/ceiling-layout.js) | Layout generation, plan switching, and cell editing |
| [data/](data/) | Reference equipment catalog CSV |

## Design scope

- The airflow estimates use catalog values and a nominal ACH target. Detailed design requires checking actual equipment operating conditions and cleanroom performance.
- Energy and cost estimates cover the selected FFU fans.
- The 2D grid supports preliminary layout studies. A movable duct reservation, 3D visualization and clash checks, and 3D model export are planned features.

Developed by **Lo Yu Hsin** for **Development of APP in A/E/C Industries**.


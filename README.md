# Hollow Knight Interactive Map (Chinese Localization)

[简体中文](./README_CN.md) | English

An open-source, Chinese-localized interactive map for *Hollow Knight*'s Hallownest region, built from the marker data published on [MapGenie](https://mapgenie.io/hollow-knight/maps/hallownest).

**Live demo:** https://enderiose.github.io/hollow-knight-maps/

## Features

- **979 markers** across 38 categories in 8 groups (NPCs, benches, charms, bosses, grubs, bosses, achievements…)
- **Chinese / English toggle** — every title and description is translated
- **Category filters** grouped by section, with per-category counts
- **Instant search** across Chinese and English titles
- **Detail panel** with localized description, item icon and screenshots
- **Base map switch** — clean map or map with area titles
- **Region boundary overlay** (43 regions)
- **Deep links** — `?locationIds=<id>` focuses a marker (internal description links work too)

## Data Source & Credits

| Item | Source |
| --- | --- |
| Marker data (coordinates, names, descriptions) | [MapGenie — Hollow Knight Hallownest](https://mapgenie.io/hollow-knight/maps/hallownest) |
| Base map tiles, icon atlas | Loaded directly from MapGenie's CDN (`tiles.mapgenie.io`, `media.mapgenie.io`) — **not redistributed** in this repository |
| Game & artwork | © Team Cherry |
| Chinese translation | Community translation maintained in this repository |

This is a **non-commercial fan project** and is not affiliated with Team Cherry or MapGenie. All game assets and map data remain the property of their respective owners. If the original authors object to this usage, the repository will be taken down on request.

## Project Structure

```
.
├── index.html              # Map page
├── app.js                  # Front-end logic (MapLibre GL JS)
├── style.css               # Styles
├── data/
│   ├── map.json            # Built data consumed by the site
│   ├── raw/                # Raw data fetched from MapGenie
│   └── i18n/               # Chinese translation tables
└── scripts/
    └── build-data.js       # Merge raw data + translations → data/map.json
```

## Local Development

```bash
# serve the repository root (any static server works)
python -m http.server 8123
# open http://127.0.0.1:8123/
```

## Rebuild Data

```bash
node scripts/build-data.js
```

The build merges `data/raw/*` with `data/i18n/*` and writes `data/map.json`.

## Translation

- `data/i18n/titles.json` — marker title translations
- `data/i18n/descriptions.json` — marker description translations (links are stored as `§n§` placeholders and restored by the build script)
- `data/i18n/static.json` — group / category / region names
- `data/i18n/linktexts.json` — link texts used inside descriptions

Translations follow the official Simplified Chinese terminology of *Hollow Knight* where available. Corrections are welcome via issues / pull requests.

## License

- Code in this repository: [MIT](./LICENSE)
- Map data, tiles, icons and game assets: © Team Cherry / MapGenie — all rights reserved by their respective owners.

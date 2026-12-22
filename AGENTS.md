# AGENTS.md – ha-house-room-card

Dashboard card of one row, as high as a tile card: the room's temperature
with its set temperature (orange while the room is heating) and its CO₂.
Distributed through HACS as a **Dashboard** (plugin) repository. Sister
project of ha-house-waste-card, ha-house-lights-card and
ha-house-climate-card; same rules. The look follows the two top corners of
ha-mitsubishi-climate-card; keep the CO₂ steps of both the same.

## Working agreement

- Work on a feature branch. Commit locally, never push. Push, tags on remotes
  and GitHub releases only on explicit request.
- Commit as the agent with the attribution trailers the session provides.
- Release = two commits: the change, then `vX.Y.Z -- <summary>` that bumps
  `VERSION` in `dist/house-room-card.js` and moves the CHANGELOG entry from
  *Unreleased* to the new version. Annotated tag `vX.Y.Z` locally.
  The release workflow refuses a tag that does not match `VERSION`.
- Semver: feature = minor, fix = patch.
- TDD: every bug gets a regression test that fails on the old code (check it).
- Never claim "tested in Home Assistant" when only the node tests and a
  mocked browser ran.
- Never put entity IDs or addresses of a household into this repo.

## Project structure

```
dist/house-room-card.js    the card (single file, no build step, no deps)
tests/card.test.mjs        node tests (vm + minimal DOM stub)
hacs.json                  HACS metadata (filename, min. HA version)
.github/workflows/         validate.yml (HACS, syntax, tests), release.yml
docs/                      preview.html + render-previews.sh -> README images
README.md, CHANGELOG.md, LICENSE
```

## Card rules

- Whole file in `(function () { … })();`, syntax ≤ ES2019 (no `?.`, `??`,
  logical assignment, `.at()`, `replaceAll`, `replaceChildren`, `#private`,
  regex lookbehind).
- No `color-mix()` without a plain fallback directly before it; no flex/grid
  `gap`, no `inset`. Transparent colours as `rgba()`: the Shelly wall
  displays drop the alpha of 8-digit hex.
- Registration guarded (`customElements.get`, `window.customCards` by type).
- Render errors are caught and shown in the card (`_safeUpdate`).
- The card only shows and opens more-info. It never calls a service.
- The DOM is built once (`_build`) and painted in place (`_render`):
  replacing a pressed button would swallow the tap. It is rebuilt only when
  the set of sides (heating, CO₂) changes.
- The card is exactly one row (56 px) high; nothing may wrap or grow it.
- "Heating" is decided in `model`: valve opening ≥ `heating_from`
  (default 10 %); without a `valve_position` attribute the thermostat's
  `hvac_action`. A thermostat that is `off` or unavailable never heats.
- All logic (`model`) is DOM-free and exported through the test hook.
- Colours are `--rc-*` variables in `STYLE`, with darker ones for a light
  theme (`hass.themes.darkMode === false`).
- The editor is `getConfigForm` (HA builds the form); no own editor element.

## Tests

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Visual Studio Code.app/Contents/MacOS/Code" --test tests/*.mjs
```

Visual check: `docs/preview.html` with a mocked `ha-card`, dark and light
(launch entry `house-room-preview`, port 8801).

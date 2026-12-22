<p align="center">
  <a href="https://my.home-assistant.io/redirect/marketplace_repository/?owner=yannick80&repository=ha-house-room-card&category=plugin">
    <img alt="Open in the Home Assistant Marketplace" src="https://my.home-assistant.io/badges/marketplace_repository.svg"/>
  </a>
</p>
<p align="center">
  <a href="https://github.com/yannick80/ha-house-room-card/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/yannick80/ha-house-room-card?label=release"/></a>
  <a href="https://www.home-assistant.io"><img alt="HA 2024.12+" src="https://img.shields.io/badge/HA-2024.12%2B-blue.svg"/></a>
  <a href="https://github.com/yannick80/ha-house-room-card/actions/workflows/validate.yml"><img alt="Validate" src="https://img.shields.io/github/actions/workflow/status/yannick80/ha-house-room-card/validate.yml?branch=main&label=validate"/></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/yannick80/ha-house-room-card.svg"/></a>
</p>

# House Room Card

A Home Assistant dashboard card of a single row, as high as a tile card: the room's temperature with its set temperature on the left, its CO₂ on the right. The temperature turns orange while the radiator is really heating. Made for a small wall panel in a room.

<img alt="The card in six states, dark theme" src="docs/preview.png" width="492"/>

## What the card shows

**Left, the heating** (a `climate` entity):

- the current temperature, large, and the set temperature next to it;
- in **orange** with *Heating 23 %* while the valve is open by at least 10 % (adjustable). A valve that is open only a crack does not count: many thermostats keep it there for hours without heating the room;
- *Window open* when the thermostat reports an open window, *Off* when it is switched off.

**Right, the CO₂** (a `sensor` in ppm):

| CO₂ | Shown as |
|---|---|
| below 1000 ppm | green |
| 1000 to 1399 ppm | yellow |
| 1400 to 1999 ppm | filled amber, *Air room* |
| from 2000 ppm | filled red, *Air room* |

1000 and 2000 ppm are the guide values of the German Environment Agency. The field is filled only from 1400 ppm, so that the warning stays rare.

A tap on either side opens the entity's own dialog. The card itself never switches anything.

Both sides are optional: with only `heating` or only `co2` the card shows that one.

<img alt="The card in a light theme" src="docs/preview-light.png" width="492"/>

Deutsch:

<img alt="Die Karte auf Deutsch" src="docs/preview-de.png" width="492"/>

## Before you start

- Home Assistant 2024.12 or newer.
- For the orange colour the thermostat's `climate` entity needs an attribute `valve_position` (in %). Without it the card uses the entity's `hvac_action` (`heating`).
- For *Window open* it needs an attribute `window_state` with the value `OPEN`.

<!-- ha-marketplace:exclude-start -->
## Installation

### Home Assistant 2026.11 and newer (Marketplace)

[![Open Marketplace repository on My Home Assistant](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=yannick80&repository=ha-house-room-card&category=plugin)

Or go to **Settings** > **Marketplace** > **Add from link**, enter `https://github.com/yannick80/ha-house-room-card` (type **Dashboard**), install, and reload the browser.

### Home Assistant 2026.10 and older (HACS)

[![Open in HACS on My Home Assistant](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=yannick80&repository=ha-house-room-card&category=plugin)

In HACS, add `https://github.com/yannick80/ha-house-room-card` as a custom repository of type **Dashboard**, download it, and reload the browser.

### Manual installation

1. Copy `house-room-card.js` to `config/www/`.
2. Under **Settings** > **Dashboards** > three dots > **Resources**, add `/local/house-room-card.js?v=0.1.0` as **JavaScript module**.
3. Reload the browser. Raise the `?v=` number after each update.
<!-- ha-marketplace:exclude-end -->

## Add the card

Edit the dashboard, **Add card**, search for "House Room", and pick the thermostat and the CO₂ sensor. Or as YAML:

```yaml
type: custom:house-room-card
heating: climate.office
co2: sensor.office_co2
```

## Options

| Option | Default | Meaning |
|---|---|---|
| `heating` | none | `climate` entity of the room's heating (left side) |
| `co2` | none | CO₂ `sensor` in ppm (right side) |
| `heating_from` | `10` | Valve opening in %, from which the room counts as heating |

To find a good `heating_from`, look at the history of the valve position over a few days: the value should lie above the openings at which the radiator stays lukewarm.

## Troubleshooting & FAQ

**The temperature never turns orange.** Check under **Developer tools** > **States** whether the `climate` entity has a `valve_position`. If it has, lower `heating_from`; if not, the card depends on `hvac_action`, which some thermostats never set to `heating`.

**The card is orange almost all day.** Raise `heating_from`.

**"–" instead of a value.** The entity is unavailable or does not exist (*Offline*).

**The card shows the old version.** Reload with the cache cleared. The browser console shows `house-room-card x.y.z`.

## For developers

One plain JavaScript file, `dist/house-room-card.js`, no build step or dependencies. Tests need only Node.js 22: `node --test tests/*.mjs`. Preview images: `sh docs/render-previews.sh` (Google Chrome and Python 3). See [AGENTS.md](AGENTS.md) and [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)

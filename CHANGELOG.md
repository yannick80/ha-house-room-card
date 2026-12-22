# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versions follow
[Semantic Versioning](https://semver.org/).

## Unreleased

## 0.1.0 - 2026-12-22

### Added

- House room card (`custom:house-room-card`): one row as high as a tile
  card. On the left the room temperature with the set temperature, on the
  right the CO₂ value.
- The temperature turns orange and shows the valve opening while the room
  is heating: from a valve opening of 10 % (`heating_from`), or from the
  thermostat's own `hvac_action` when it reports no valve position.
- *Window open* when the thermostat reports an open window.
- CO₂ in green below 1000 ppm, yellow from 1000, filled amber with
  *Air room* from 1400 and filled red from 2000 ppm.
- A tap on either side opens the entity's more-info dialog. The card never
  calls a service.
- Visual editor, German and English interface.

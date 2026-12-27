# Deer on the High Street

A 3D browser game set on Egham High Street in Surrey, England.

- **Hunt:** twenty deer have escaped from Windsor Great Park. You have a scoped rifle and five minutes. Hit three people and it is over.
- **Be a deer:** wander the town, find 16 landmarks and eat the flower tubs.

## Run it

It needs a web server, because the page loads its map with `fetch`:

```
python -m http.server 8766
```

Then open http://localhost:8766. There is no build step. Three.js loads from a CDN, so you need to be online.

## Controls

| | Hunt | Deer |
|---|---|---|
| Move | W A S D, Shift to run | W A S D, Shift to gallop |
| Jump | Space | Space |
| Mouse | Aim, left click to fire, right click for the scope | Drag to look, scroll to zoom |
| Other keys | R reload, C scope | E eat, Q bark, T time of day |

Touch controls appear on phones.

## The map

`egham.json` is generated from an Overpass API export of OpenStreetMap:

```
node tools/build-map.mjs overpass.json egham.json
```

Streets, building footprints and shop names are real. Most brickwork, windows and roofs are approximations, and the ground is flat.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). `egham.json` is a derived database under the same licence.

This is a fan project. It is not affiliated with any business or place shown in it.

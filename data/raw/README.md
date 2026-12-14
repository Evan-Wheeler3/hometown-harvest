# Raw OSM cache

`npm run map:fetch -- <region>` writes `<region>.json` (Overpass-style JSON) here.
These files are large and are not committed; the processed maps in
`public/maps/` are.

Manual fallback: export the region's bbox from https://www.openstreetmap.org/export
(or JOSM) and save it as `<region>.osm`. `npm run map:build` reads either file.

Map data © OpenStreetMap contributors, ODbL.

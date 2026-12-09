import type { Map as MapLibreMap } from "maplibre-gl";

// Free vector map (OpenFreeMap, OpenStreetMap data, no key) recoloured like the GTA phone map:
// grey-blue city, blue-grey blocks, cream roads, blue water, green parks, few labels.
export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

const C = {
  land: "#c8cede",
  block: "#a7b1cd",
  road: "#f2eedd",
  roadCasing: "#b7bfd6",
  highway: "#efe3b8",
  water: "#4a9bd1",
  park: "#93c483",
  label: "#2b2f52",
  labelHalo: "#e8ebf3",
};

const PARKS = /park|grass|wood|forest|garden|pitch|golf|cemetery|meadow|scrub/;

export function applyGtaColors(map: MapLibreMap) {
  for (const layer of map.getStyle().layers) {
    const id = layer.id;
    const src = "source-layer" in layer ? (layer["source-layer"] ?? "") : "";
    const hide = () => map.setLayoutProperty(id, "visibility", "none");

    if (layer.type === "background") map.setPaintProperty(id, "background-color", C.land);
    else if (layer.type === "raster") hide();
    else if (layer.type === "fill-extrusion") {
      // Close-up buildings: keep them, but flat blue-grey blocks like the game.
      map.setPaintProperty(id, "fill-extrusion-color", C.block);
      map.setPaintProperty(id, "fill-extrusion-height", 0);
      map.setPaintProperty(id, "fill-extrusion-base", 0);
      map.setPaintProperty(id, "fill-extrusion-opacity", 1);
    }
    else if (layer.type === "fill") {
      if (map.getPaintProperty(id, "fill-pattern")) hide(); // textured fills (wetland, rock…)
      else if (src === "water") map.setPaintProperty(id, "fill-color", C.water);
      else if (src === "building") map.setPaintProperty(id, "fill-color", C.block);
      else if (src === "park" || PARKS.test(id)) {
        map.setPaintProperty(id, "fill-color", C.park);
        map.setPaintProperty(id, "fill-opacity", 1);
      }
      else map.setPaintProperty(id, "fill-color", C.land);
    } else if (layer.type === "line") {
      if (src === "waterway") map.setPaintProperty(id, "line-color", C.water);
      else if (src === "transportation" && /rail/.test(id)) hide();
      else if (src === "transportation") {
        const color = id.includes("casing") ? C.roadCasing : /motorway|trunk|primary/.test(id) ? C.highway : C.road;
        map.setPaintProperty(id, "line-color", color);
      } else if (src !== "boundary") hide();
    } else if (layer.type === "symbol") {
      // Keep street and neighbourhood names, drop shop/POI icons.
      if (src === "poi" || src === "aerodrome_label" || src === "mountain_peak") hide();
      else {
        map.setPaintProperty(id, "text-color", C.label);
        map.setPaintProperty(id, "text-halo-color", C.labelHalo);
      }
    }
  }
}

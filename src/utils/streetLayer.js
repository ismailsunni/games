import VectorTileLayer from 'ol/layer/VectorTile'
import { applyBackground, applyStyle } from 'ol-mapbox-style'

// OpenFreeMap (free OSM vector tiles, no key) with all label/icon layers removed
let streetStyle
const loadStreetStyle = () => (streetStyle ??= fetch('https://tiles.openfreemap.org/styles/liberty')
  .then((r) => r.json())
  .then((s) => ({ ...s, layers: s.layers.filter((l) => l.type === 'background' || (l.source === 'openmaptiles' && l.type !== 'symbol')) })))

export function streetLayer() {
  const layer = new VectorTileLayer({ declutter: false })
  loadStreetStyle().then((style) => {
    applyStyle(layer, style, 'openmaptiles')
    applyBackground(layer, style)
  })
  return layer
}

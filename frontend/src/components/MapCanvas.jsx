import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { BASEMAPS, LAYER_CONFIG, normalizeWardNumber } from "../data/dataConfig";
import { computeGeoJsonAreaSqKm, getFeatureCentroid } from "../utils/spatialEngine";

const COLOR_MAP = Object.fromEntries(LAYER_CONFIG.map((l) => [l.category, l.color]));

function densityColor(density) {
  if (density > 900) return "#991b1b";
  if (density > 650) return "#c2410c";
  if (density > 450) return "#a16207";
  return "#15803d";
}

export default function MapCanvas({
  center,
  analysisCenter,
  zoomResetKey,
  focusTarget,
  basemap,
  boundaryGeoJson,
  wardsGeoJson,
  roadsGeoJson,
  facilities,
  showBoundary,
  showWards,
  showRoads,
  showPopDensity,
  analysisMode,
  radiusKm,
  selectedWard,
  distancePoints,
  shortestRoute,
  nearestResult,
  onMapClickPoint,
  onSelectWard,
  onSelectFeature,
  onCursorMove,
}) {
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const overlayGroupRef = useRef(null);

  const onMapClickPointRef = useRef(onMapClickPoint);
  const onSelectWardRef = useRef(onSelectWard);
  const onSelectFeatureRef = useRef(onSelectFeature);
  const onCursorMoveRef = useRef(onCursorMove);
  const analysisModeRef = useRef(analysisMode);

  useEffect(() => {
    onMapClickPointRef.current = onMapClickPoint;
  }, [onMapClickPoint]);

  useEffect(() => {
    onSelectWardRef.current = onSelectWard;
  }, [onSelectWard]);

  useEffect(() => {
    onSelectFeatureRef.current = onSelectFeature;
  }, [onSelectFeature]);

  useEffect(() => {
    onCursorMoveRef.current = onCursorMove;
  }, [onCursorMove]);

  useEffect(() => {
    analysisModeRef.current = analysisMode;
  }, [analysisMode]);

  useEffect(() => {
    if (mapRef.current || !mapContainerRef.current) return;
    const map = L.map(mapContainerRef.current, {
      zoomControl: false,
      preferCanvas: false,
    }).setView(center, 13);

    L.control.zoom({ position: "topleft" }).addTo(map);
    overlayGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    setTimeout(() => {
      map.invalidateSize();
    }, 100);

    const handleResize = () => map.invalidateSize();
    window.addEventListener("resize", handleResize);

    map.on("mousemove", (e) => {
      onCursorMoveRef.current && onCursorMoveRef.current([e.latlng.lat, e.latlng.lng]);
    });

    map.on("click", (e) => {
      onMapClickPointRef.current && onMapClickPointRef.current([e.latlng.lat, e.latlng.lng]);
    });

    return () => {
      window.removeEventListener("resize", handleResize);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const bm = BASEMAPS[basemap] || BASEMAPS.satellite;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    tileRef.current = L.tileLayer(bm.url, {
      attribution: bm.attribution,
      maxZoom: 19,
    }).addTo(map);
  }, [basemap]);

  useEffect(() => {
    if (mapRef.current && zoomResetKey > 0) {
      mapRef.current.setView(center, 13);
    }
  }, [zoomResetKey, center]);

  useEffect(() => {
    if (mapRef.current && focusTarget) {
      mapRef.current.flyTo([focusTarget.lat, focusTarget.lng], 16, { duration: 0.6 });
    }
  }, [focusTarget]);

  useEffect(() => {
    const map = mapRef.current;
    const group = overlayGroupRef.current;
    if (!map || !group) return;

    map.invalidateSize();
    group.clearLayers();

    if (showBoundary && boundaryGeoJson) {
      L.geoJSON(boundaryGeoJson, {
        interactive: false,
        style: { color: "#38bdf8", weight: 2.5, fillOpacity: 0.03 },
      }).addTo(group);
    }

    if (showWards && wardsGeoJson?.features) {
      L.geoJSON(wardsGeoJson, {
        interactive: true,
        style: (feature) => {
          const props = feature.properties || {};
          const wNum = normalizeWardNumber(props);
          const area = Number(props.area_sqkm) || computeGeoJsonAreaSqKm(feature.geometry) || 4.5;
          const pop = Number(props.population) || 2800;
          const density = pop / Math.max(area, 0.1);
          const isSelected = selectedWard && selectedWard.ward === wNum;

          return {
            color: isSelected ? "#facc15" : "#38bdf8",
            weight: isSelected ? 3 : 1.5,
            fillColor: showPopDensity ? densityColor(density) : "#0ea5e9",
            fillOpacity: showPopDensity ? 0.52 : isSelected ? 0.25 : 0.12,
          };
        },
        onEachFeature: (feature, layer) => {
          const props = feature.properties || {};
          const wNum = normalizeWardNumber(props);
          const label = props.name || (wNum ? `Dhulikhel-${String(wNum).padStart(2, "0")}` : "Ward");
          const area = Number(props.area_sqkm) || computeGeoJsonAreaSqKm(feature.geometry);
          const pop = Number(props.population) || null;

          layer.bindTooltip(label, {
            permanent: true,
            direction: "center",
            className: "ward-label-tooltip",
            interactive: false,
          });

          layer.on("click", (e) => {
            L.DomEvent.stopPropagation(e);
            const clickedPt = [e.latlng.lat, e.latlng.lng];
            if (analysisModeRef.current === "distance") {
              onMapClickPointRef.current && onMapClickPointRef.current(clickedPt);
              return;
            }
            if (analysisModeRef.current === "buffer" || analysisModeRef.current === "nearest") {
              onMapClickPointRef.current && onMapClickPointRef.current(clickedPt);
            }
            const centroid = getFeatureCentroid(feature.geometry) || clickedPt;
            onSelectWardRef.current &&
              onSelectWardRef.current({
                ward: wNum,
                name: label,
                areaSqKm: area,
                areaHa: area * 100,
                population: pop,
                geometry: feature.geometry,
                centroid,
              });
          });
        },
      }).addTo(group);
    }

    if (showRoads && roadsGeoJson) {
      L.geoJSON(roadsGeoJson, {
        interactive: false,
        style: { color: "#facc15", weight: 2.3, opacity: 0.85 },
      }).addTo(group);
    }

    if (analysisMode === "buffer") {
      L.circle(analysisCenter, {
        radius: radiusKm * 1000,
        color: "#22c55e",
        fillColor: "#22c55e",
        fillOpacity: 0.14,
        weight: 2,
        interactive: false,
      }).addTo(group);

      L.circleMarker(analysisCenter, {
        radius: 6,
        color: "#ffffff",
        fillColor: "#22c55e",
        fillOpacity: 1,
        weight: 2,
        interactive: false,
      }).addTo(group);
    }

    if (analysisMode === "distance" && distancePoints.length > 0) {
      distancePoints.forEach((pt, i) => {
        const pinIcon = L.divIcon({
          className: "dist-pin-wrapper",
          html: `<div class="dist-pin ${i === 0 ? "p1" : "p2"}">P${i + 1}</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        });
        L.marker(pt, { icon: pinIcon, interactive: false }).addTo(group);
        L.circleMarker(pt, {
          radius: 7,
          color: "#ffffff",
          fillColor: i === 0 ? "#22c55e" : "#f59e0b",
          fillOpacity: 1,
          weight: 2.5,
          interactive: false,
        }).addTo(group);
      });
      if (distancePoints.length === 2) {
        if (shortestRoute?.coords?.length > 1) {
          L.polyline(distancePoints, {
            color: "#94a3b8",
            weight: 2,
            dashArray: "4, 6",
            opacity: 0.75,
            interactive: false,
          }).addTo(group);
          L.polyline(shortestRoute.coords, {
            color: "#38bdf8",
            weight: 4,
            opacity: 0.95,
            interactive: false,
          }).addTo(group);
        } else {
          L.polyline(distancePoints, {
            color: "#22c55e",
            weight: 3,
            dashArray: "6, 6",
            interactive: false,
          }).addTo(group);
        }
      }
    }

    if (analysisMode === "nearest" && nearestResult?.facility) {
      const targetPt = [nearestResult.facility.lat, nearestResult.facility.lng];
      const refPin = L.divIcon({
        className: "dist-pin-wrapper",
        html: `<div class="dist-pin p1">R</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      L.marker(nearestResult.origin, { icon: refPin, interactive: false }).addTo(group);
      L.circleMarker(nearestResult.origin, {
        radius: 6,
        color: "#ffffff",
        fillColor: "#22c55e",
        fillOpacity: 1,
        weight: 2,
        interactive: false,
      }).addTo(group);
      L.polyline([nearestResult.origin, targetPt], {
        color: "#38bdf8",
        weight: 3,
        interactive: false,
      }).addTo(group);
    }

    facilities.forEach((f) => {
      const color = COLOR_MAP[f.category] || "#38bdf8";
      const isFocused = focusTarget && focusTarget.id === f.id;
      const marker = L.circleMarker([f.lat, f.lng], {
        radius: isFocused ? 10 : 7,
        fillColor: color,
        color: isFocused ? "#facc15" : "#ffffff",
        weight: isFocused ? 2.5 : 1.5,
        fillOpacity: 0.94,
      });
      marker.bindPopup(`<b>${f.name}</b><br/>Ward ${f.ward ?? "—"}`);
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        if (analysisModeRef.current === "distance") {
          onMapClickPointRef.current && onMapClickPointRef.current([f.lat, f.lng]);
          return;
        }
        onSelectFeatureRef.current && onSelectFeatureRef.current(f);
      });
      marker.addTo(group);
    });
  }, [
    analysisCenter,
    focusTarget,
    boundaryGeoJson,
    wardsGeoJson,
    roadsGeoJson,
    facilities,
    showBoundary,
    showWards,
    showRoads,
    showPopDensity,
    analysisMode,
    radiusKm,
    selectedWard,
    distancePoints,
    shortestRoute,
    nearestResult,
  ]);

  return <div ref={mapContainerRef} className="map-canvas" />;
}

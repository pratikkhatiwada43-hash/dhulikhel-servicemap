import React, { useEffect, useMemo, useState } from "react";
import {
  API_BASE_URL,
  DEFAULT_TOTAL_POPULATION,
  DHULIKHEL_CENTER,
  extractFacilityName,
  LAYER_CONFIG,
  normalizeWardNumber,
} from "./data/dataConfig";
import {
  computeBufferCoverage,
  computeNearestByCategory,
  getFeatureCentroid,
  computeShortestRoadRoute,
  haversineDistanceKm,
} from "./utils/spatialEngine";
import TopBar from "./components/TopBar";
import LayerPanel from "./components/LayerPanel";
import MapCanvas from "./components/MapCanvas";
import SideDrawer from "./components/SideDrawer";
import AnalysisDock from "./components/AnalysisDock";

function extractPointFacilities(geojson, category) {
  if (!geojson?.features) return [];
  return geojson.features
    .map((f, idx) => {
      const centroid = getFeatureCentroid(f.geometry);
      if (!centroid) return null;
      const [lat, lng] = centroid;
      const props = f.properties || {};
      return {
        id: `${category}-${idx}`,
        name: extractFacilityName(props, `Unnamed ${category}`),
        category,
        ward: normalizeWardNumber(props),
        lat,
        lng,
      };
    })
    .filter(Boolean);
}

export default function App() {
  const [searchQuery, setSearchQuery] = useState("");
  const [basemap, setBasemap] = useState("satellite");
  const [showBoundary, setShowBoundary] = useState(true);
  const [showWards, setShowWards] = useState(true);
  const [showRoads, setShowRoads] = useState(false);
  const [showPopDensity, setShowPopDensity] = useState(true);

  const [visibleCategories, setVisibleCategories] = useState({
    hospital: true,
    school: true,
    gov: true,
    park: true,
  });

  const [analysisMode, setAnalysisMode] = useState("area");
  const [targetCategory, setTargetCategory] = useState("all");
  const [radiusKm, setRadiusKm] = useState(2.0);
  const [analysisCenter, setAnalysisCenter] = useState(DHULIKHEL_CENTER);
  const [selectedWard, setSelectedWard] = useState({
    ward: 2,
    name: "Dhulikhel-02",
    areaSqKm: 6.21,
    areaHa: 620.7,
    population: 2640,
    geometry: null,
    centroid: DHULIKHEL_CENTER,
  });
  const [distancePoints, setDistancePoints] = useState([]);
  const [cursorCoords, setCursorCoords] = useState([27.68506, 85.3054]);
  const [focusTarget, setFocusTarget] = useState(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedFeature, setSelectedFeature] = useState(null);
  const [zoomResetKey, setZoomResetKey] = useState(0);
  const [apiStatus, setApiStatus] = useState("Connecting to FastAPI backend...");

  const [boundaryGeoJson, setBoundaryGeoJson] = useState(null);
  const [wardsGeoJson, setWardsGeoJson] = useState(null);
  const [roadsGeoJson, setRoadsGeoJson] = useState(null);
  const [allFacilities, setAllFacilities] = useState([]);

  useEffect(() => {
    let active = true;
    async function loadLayers() {
      try {
        const [bRes, wRes, rRes, ...catResults] = await Promise.all([
          fetch(`${API_BASE_URL}/layers/boundary`).then((r) => (r.ok ? r.json() : null)),
          fetch(`${API_BASE_URL}/layers/wards`).then((r) => (r.ok ? r.json() : null)),
          fetch(`${API_BASE_URL}/layers/roads`).then((r) => (r.ok ? r.json() : null)),
          ...LAYER_CONFIG.map((cfg) =>
            fetch(`${API_BASE_URL}/layers/${cfg.key}`)
              .then((r) => (r.ok ? r.json() : null))
              .then((data) => ({ category: cfg.category, data }))
          ),
        ]);

        if (!active) return;
        setBoundaryGeoJson(bRes);
        setWardsGeoJson(wRes);
        setRoadsGeoJson(rRes);

        const combined = catResults.flatMap(({ category, data }) =>
          extractPointFacilities(data, category)
        );
        setAllFacilities(combined);
        setApiStatus(`Connected • ${combined.length} facilities loaded.`);
      } catch {
        if (!active) return;
        setApiStatus("Backend API offline — run uvicorn main:app --reload --port 8000");
      }
    }
    loadLayers();
    return () => {
      active = false;
    };
  }, []);

  const counts = useMemo(() => {
    const map = {
      boundary: boundaryGeoJson?.features?.length ? 2 : 2,
      wards: wardsGeoJson?.features?.length ?? 12,
      roads: roadsGeoJson?.features?.length ?? 0,
      school: 0,
      hospital: 0,
      park: 0,
      gov: 0,
    };
    allFacilities.forEach((f) => {
      map[f.category] = (map[f.category] || 0) + 1;
    });
    return map;
  }, [allFacilities, boundaryGeoJson, wardsGeoJson, roadsGeoJson]);

  const totalPopulation = useMemo(() => {
    if (!wardsGeoJson?.features) return DEFAULT_TOTAL_POPULATION;
    const sum = wardsGeoJson.features.reduce(
      (acc, feat) => acc + (Number(feat.properties?.population) || 0),
      0
    );
    return sum > 0 ? sum : DEFAULT_TOTAL_POPULATION;
  }, [wardsGeoJson]);

  const filteredFacilities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allFacilities.filter((f) => {
      if (!visibleCategories[f.category]) return false;
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        (f.ward && `ward ${f.ward}`.includes(q)) ||
        (f.ward && `dhulikhel-${String(f.ward).padStart(2, "0")}`.includes(q))
      );
    });
  }, [allFacilities, visibleCategories, searchQuery]);

  const coverage = useMemo(() => {
    const res = computeBufferCoverage(
      filteredFacilities,
      analysisCenter,
      targetCategory,
      radiusKm
    );
    return { ...res, allFacilities };
  }, [filteredFacilities, analysisCenter, targetCategory, radiusKm, allFacilities]);

  const nearestByCategory = useMemo(
    () => computeNearestByCategory(allFacilities, analysisCenter),
    [allFacilities, analysisCenter]
  );

  const nearestResult = useMemo(() => {
    const pool =
      targetCategory === "all"
        ? allFacilities
        : allFacilities.filter((f) => f.category === targetCategory);
    if (!pool.length) return { origin: analysisCenter, facility: null };
    const sorted = pool
      .map((f) => ({
        ...f,
        distanceKm: haversineDistanceKm(analysisCenter[0], analysisCenter[1], f.lat, f.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
    return { origin: analysisCenter, facility: sorted[0] };
  }, [allFacilities, analysisCenter, targetCategory]);

  const distanceKm = useMemo(() => {
    if (distancePoints.length < 2) return null;
    return haversineDistanceKm(
      distancePoints[0][0],
      distancePoints[0][1],
      distancePoints[1][0],
      distancePoints[1][1]
    );
  }, [distancePoints]);

  const shortestRoute = useMemo(() => {
    if (distancePoints.length < 2) return null;
    return computeShortestRoadRoute(roadsGeoJson, distancePoints[0], distancePoints[1]);
  }, [roadsGeoJson, distancePoints]);

  const handleMapClickPoint = (latlng) => {
    if (!latlng || latlng.length < 2) return;
    const pt = [Number(latlng[0]), Number(latlng[1])];
    if (Number.isNaN(pt[0]) || Number.isNaN(pt[1])) return;
    if (analysisMode === "distance") {
      setDistancePoints((prev) => (prev.length >= 2 ? [pt] : [...prev, pt]));
    } else {
      setAnalysisCenter(pt);
    }
  };

  const handleToggleCategory = (cat) => {
    setVisibleCategories((prev) => ({ ...prev, [cat]: !prev[cat] }));
  };

  const handleResetView = () => {
    setSearchQuery("");
    setTargetCategory("all");
    setRadiusKm(2.0);
    setAnalysisCenter(DHULIKHEL_CENTER);
    setDistancePoints([]);
    setFocusTarget(null);
    setZoomResetKey((k) => k + 1);
  };

  const handleFocusFacility = (facility) => {
    setFocusTarget({ ...facility, _ts: Date.now() });
    setSelectedFeature(facility);
  };

  const topRightBadgeText = selectedWard
    ? `${selectedWard.name} • ${selectedWard.areaSqKm.toFixed(2)} km²`
    : `Dhulikhel-02 • 6.21 km²`;

  return (
    <div className="app-shell">
      <TopBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onResetView={handleResetView}
        onToggleGuide={() => setDrawerOpen((o) => !o)}
      />

      <div className="workspace">
        <MapCanvas
          center={DHULIKHEL_CENTER}
          analysisCenter={analysisCenter}
          zoomResetKey={zoomResetKey}
          focusTarget={focusTarget}
          basemap={basemap}
          boundaryGeoJson={boundaryGeoJson}
          wardsGeoJson={wardsGeoJson}
          roadsGeoJson={roadsGeoJson}
          facilities={filteredFacilities}
          showBoundary={showBoundary}
          showWards={showWards}
          showRoads={showRoads}
          showPopDensity={showPopDensity}
          analysisMode={analysisMode}
          radiusKm={radiusKm}
          selectedWard={selectedWard}
          distancePoints={distancePoints}
          shortestRoute={shortestRoute}
          nearestResult={nearestResult}
          onMapClickPoint={handleMapClickPoint}
          onSelectWard={setSelectedWard}
          onSelectFeature={(feat) => {
            setSelectedFeature(feat);
            setDrawerOpen(true);
          }}
          onCursorMove={setCursorCoords}
        />

        <LayerPanel
          showBoundary={showBoundary}
          onToggleBoundary={() => setShowBoundary((v) => !v)}
          showWards={showWards}
          onToggleWards={() => setShowWards((v) => !v)}
          showRoads={showRoads}
          onToggleRoads={() => setShowRoads((v) => !v)}
          showPopDensity={showPopDensity}
          onTogglePopDensity={() => setShowPopDensity((v) => !v)}
          visibleCategories={visibleCategories}
          onToggleCategory={handleToggleCategory}
          counts={counts}
          basemap={basemap}
          onChangeBasemap={setBasemap}
        />

        <div className="top-right-ward-pill">
          <span className="pill-dot" />
          <span>{topRightBadgeText}</span>
        </div>

        <div className="coords-pill">
          {cursorCoords[0].toFixed(5)}° N, {cursorCoords[1].toFixed(5)}° E
        </div>

        <SideDrawer
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          selectedFeature={selectedFeature}
          selectedWard={selectedWard}
          apiStatus={apiStatus}
        />
      </div>

      <AnalysisDock
        counts={counts}
        totalPopulation={totalPopulation}
        analysisMode={analysisMode}
        onChangeAnalysisMode={(mode) => {
          setAnalysisMode(mode);
          if (mode === "distance") {
            setDistancePoints([]);
          }
        }}
        targetCategory={targetCategory}
        onChangeTargetCategory={setTargetCategory}
        radiusKm={radiusKm}
        onChangeRadiusKm={setRadiusKm}
        coverage={coverage}
        analysisCenter={analysisCenter}
        selectedWard={selectedWard}
        distancePoints={distancePoints}
        distanceKm={distanceKm}
        shortestRoute={shortestRoute}
        onClearDistance={() => setDistancePoints([])}
        nearestResult={nearestResult}
        nearestByCategory={nearestByCategory}
        onFocusFacility={handleFocusFacility}
      />
    </div>
  );
}

import React, { useState } from "react";
import { DEFAULT_TOTAL_POPULATION, LAYER_CONFIG, TOTAL_WARDS } from "../data/dataConfig";
import { computeServiceGapStatus, isPointInGeometry } from "../utils/spatialEngine";

const MODES = [
  { key: "buffer", label: "Buffer" },
  { key: "distance", label: "Distance" },
  { key: "nearest", label: "Nearest" },
  { key: "area", label: "Area" },
];

const INSIGHT_TABS = [
  { key: "breakdown", label: "Breakdown" },
  { key: "nearest", label: "Nearest" },
  { key: "list", label: "List" },
  { key: "gaps", label: "Gaps" },
];

const CAT_META = Object.fromEntries(LAYER_CONFIG.map((l) => [l.category, l]));

function getFacilitiesInWard(allFacilities, wardObj) {
  if (!wardObj) return [];
  return allFacilities.filter((f) => {
    if (wardObj.ward && f.ward === wardObj.ward) return true;
    if (wardObj.geometry) {
      return isPointInGeometry([f.lat, f.lng], wardObj.geometry);
    }
    return false;
  });
}

export default function AnalysisDock({
  counts,
  totalPopulation,
  analysisMode,
  onChangeAnalysisMode,
  targetCategory,
  onChangeTargetCategory,
  radiusKm,
  onChangeRadiusKm,
  coverage,
  analysisCenter,
  selectedWard,
  distancePoints,
  distanceKm,
  shortestRoute,
  onClearDistance,
  nearestResult,
  nearestByCategory,
  onFocusFacility,
}) {
  const [insightTab, setInsightTab] = useState("breakdown");
  const popDisplay = totalPopulation > 0 ? totalPopulation : DEFAULT_TOTAL_POPULATION;

  const isWardScope = analysisMode === "area" && Boolean(selectedWard);
  const activeScopeFacilities = isWardScope
    ? getFacilitiesInWard(coverage.allFacilities, selectedWard)
    : coverage.items;

  const scopeLabel = isWardScope
    ? `${selectedWard.name} (${activeScopeFacilities.length})`
    : `${radiusKm.toFixed(1)} km Buffer (${coverage.items.length})`;

  const wardDensity =
    selectedWard && selectedWard.population && selectedWard.areaSqKm > 0
      ? Math.round(selectedWard.population / selectedWard.areaSqKm)
      : null;

  const gapStatus = computeServiceGapStatus(activeScopeFacilities);

  return (
    <section className="bottom-dock">
      {/* Left Card: Municipal Overview (matches original) */}
      <div className="dock-card">
        <div>
          <div className="dock-header">
            <span className="dock-title">Municipal Overview</span>
            <span className="dock-sub">{TOTAL_WARDS} Wards</span>
          </div>
          <div className="kpi-grid">
            <div className="kpi-box">
              <div className="kpi-val">{counts.school ?? 0}</div>
              <div className="kpi-lbl">Schools</div>
            </div>
            <div className="kpi-box">
              <div className="kpi-val">{counts.hospital ?? 0}</div>
              <div className="kpi-lbl">Hospitals</div>
            </div>
            <div className="kpi-box">
              <div className="kpi-val">{counts.park ?? 0}</div>
              <div className="kpi-lbl">Parks</div>
            </div>
            <div className="kpi-box">
              <div className="kpi-val">{counts.gov ?? 0}</div>
              <div className="kpi-lbl">Gov. Off</div>
            </div>
          </div>
        </div>
        <div className="dock-footer-row">
          <span>Total Population</span>
          <strong>{popDisplay.toLocaleString()}</strong>
        </div>
      </div>

      {/* Center Card: Spatial Analysis (matches original) */}
      <div className="dock-card">
        <div className="dock-header">
          <span className="dock-title">Spatial Analysis</span>
          <div className="mode-tabs">
            {MODES.map((m) => (
              <button
                key={m.key}
                type="button"
                className={`mode-btn ${analysisMode === m.key ? "active" : ""}`}
                onClick={() => onChangeAnalysisMode(m.key)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {analysisMode === "buffer" && (
          <div className="analysis-split">
            <div className="controls-stack">
              <select
                value={targetCategory}
                onChange={(e) => onChangeTargetCategory(e.target.value)}
              >
                <option value="all">All Public Facilities</option>
                <option value="gov">Government Offices</option>
                <option value="hospital">Hospitals &amp; Health</option>
                <option value="school">Schools &amp; Colleges</option>
                <option value="park">Parks &amp; Public</option>
              </select>
              <div className="radius-row">
                <span className="dock-sub">Radius (km)</span>
                <input
                  type="number"
                  min="0.5"
                  max="15"
                  step="0.5"
                  value={radiusKm}
                  onChange={(e) =>
                    onChangeRadiusKm(Math.max(0.5, parseFloat(e.target.value) || 1.0))
                  }
                />
              </div>
            </div>
            <div className="highlight-box">
              <div className="highlight-label">BUFFER COVERAGE</div>
              <div className="highlight-val">{coverage.matchedCount} facilities</div>
              <div className="dock-sub">
                Within {radiusKm.toFixed(1)} km ({analysisCenter[0].toFixed(4)}° N,{" "}
                {analysisCenter[1].toFixed(4)}° E)
              </div>
            </div>
          </div>
        )}

        {analysisMode === "distance" && (
          <div className="analysis-split">
            <div className="dock-sub">
              {distancePoints.length === 0 && "Click map to place Point 1 (P1)."}
              {distancePoints.length === 1 && "P1 placed. Click map to place Point 2 (P2)."}
              {distancePoints.length >= 2 && "P1 & P2 selected. Click again to start new pair."}
              <div style={{ marginTop: "5px", display: "flex", gap: "6px", alignItems: "center" }}>
                <button type="button" className="btn" onClick={onClearDistance}>
                  Clear
                </button>
                <span>Selected: {Math.min(distancePoints.length, 2)}/2</span>
              </div>
            </div>
            <div className="highlight-box">
              <div className="highlight-label">
                {shortestRoute ? "SHORTEST ROUTE + DIRECT" : "STRAIGHT-LINE DISTANCE"}
              </div>
              <div className="highlight-val">
                {shortestRoute
                  ? `${shortestRoute.distanceKm.toFixed(2)} km`
                  : distanceKm !== null
                  ? `${distanceKm.toFixed(2)} km`
                  : `Point ${Math.min(distancePoints.length + 1, 2)} of 2`}
              </div>
              <div className="dock-sub">
                {shortestRoute
                  ? `Road route (${Math.round(shortestRoute.distanceKm * 1000)} m) • Direct: ${distanceKm.toFixed(2)} km`
                  : distanceKm !== null
                  ? `Direct: ${Math.round(distanceKm * 1000)} m (No road path)`
                  : "P1 (green) → P2 (amber)"}
              </div>
            </div>
          </div>
        )}

        {analysisMode === "nearest" && (
          <div className="analysis-split">
            <div className="controls-stack">
              <select
                value={targetCategory}
                onChange={(e) => onChangeTargetCategory(e.target.value)}
              >
                <option value="all">All Public Facilities</option>
                <option value="hospital">Hospitals &amp; Health</option>
                <option value="school">Schools &amp; Colleges</option>
                <option value="gov">Government Offices</option>
                <option value="park">Parks &amp; Public</option>
              </select>
              <span className="dock-sub">Click map to set reference point</span>
            </div>
            <div className="highlight-box">
              <div className="highlight-label">NEAREST FACILITY</div>
              <div className="highlight-val">
                {nearestResult?.facility ? `${nearestResult.facility.distanceKm.toFixed(2)} km` : "—"}
              </div>
              <div className="dock-sub">
                {nearestResult?.facility ? nearestResult.facility.name : "No facility found"}
              </div>
            </div>
          </div>
        )}

        {analysisMode === "area" && (
          <div className="analysis-split">
            <div className="dock-sub">
              Click any Ward polygon on map to view exact area
            </div>
            <div className="highlight-box">
              <div className="highlight-label">WARD POLYGON AREA</div>
              <div className="highlight-val">
                {selectedWard ? `${selectedWard.areaSqKm.toFixed(2)} sq. km` : "6.21 sq. km"}
              </div>
              <div className="dock-sub">
                {selectedWard
                  ? `${selectedWard.name} (${selectedWard.areaHa.toFixed(1)} ha)`
                  : "Dhulikhel-02 (620.7 ha)"}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right Card: Shifted from Chart to Spatial Insights (no other changes) */}
      <div className="dock-card">
        <div className="dock-header">
          <span className="dock-title">Spatial Insights</span>
          <div className="mode-tabs">
            {INSIGHT_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`mode-btn insight-tab ${insightTab === t.key ? "active" : ""}`}
                onClick={() => setInsightTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {insightTab === "breakdown" && (
          <>
            {isWardScope ? (
              <>
                <div className="summary-metrics three-col">
                  <div className="metric-pill">
                    <div className="m-val">{selectedWard.areaSqKm.toFixed(2)} km²</div>
                    <div className="m-lbl">{selectedWard.areaHa.toFixed(0)} ha</div>
                  </div>
                  <div className="metric-pill">
                    <div className="m-val">
                      {selectedWard.population ? selectedWard.population.toLocaleString() : "—"}
                    </div>
                    <div className="m-lbl">Population</div>
                  </div>
                  <div className="metric-pill">
                    <div className="m-val">{wardDensity ? `${wardDensity}` : "—"}</div>
                    <div className="m-lbl">Pop / km²</div>
                  </div>
                </div>
                <div className="dock-footer-row">
                  <span>{selectedWard.name} Facilities</span>
                  <strong>{activeScopeFacilities.length} inside ward</strong>
                </div>
              </>
            ) : analysisMode === "distance" ? (
              <>
                <div className="summary-metrics">
                  <div className="metric-pill">
                    <div className="m-val">
                      {distanceKm !== null ? `${distanceKm.toFixed(2)} km` : "—"}
                    </div>
                    <div className="m-lbl">Direct Distance</div>
                  </div>
                  <div className="metric-pill">
                    <div className="m-val">
                      {shortestRoute ? `${shortestRoute.distanceKm.toFixed(2)} km` : distanceKm !== null ? "N/A" : "—"}
                    </div>
                    <div className="m-lbl">
                      {shortestRoute ? "Shortest Road Route" : "Road Route Status"}
                    </div>
                  </div>
                </div>
                <div className="dock-footer-row">
                  <span>{shortestRoute ? "Road Network Route Plotted" : "Haversine Geodesic"}</span>
                  <strong>
                    {shortestRoute
                      ? `~${Math.round((shortestRoute.distanceKm / 25) * 60)} min drive`
                      : distanceKm !== null
                      ? `~${Math.round((distanceKm / 4.5) * 60)} min walk`
                      : "Select 2 pts"}
                  </strong>
                </div>
              </>
            ) : (
              <>
                <div className="summary-metrics">
                  <div className="metric-pill">
                    <div className="m-val">
                      {coverage.nearestFacility
                        ? `${coverage.nearestFacility.distanceKm.toFixed(2)} km`
                        : "—"}
                    </div>
                    <div className="m-lbl">
                      {coverage.nearestFacility
                        ? coverage.nearestFacility.name
                        : "Nearest Facility"}
                    </div>
                  </div>
                  <div className="metric-pill">
                    <div className="m-val">
                      {coverage.coveredWards} / {TOTAL_WARDS}
                    </div>
                    <div className="m-lbl">Wards in {radiusKm.toFixed(1)} km</div>
                  </div>
                </div>
                <div className="dock-footer-row">
                  <span>Coverage Share</span>
                  <strong>
                    {coverage.matchedCount}/{coverage.totalPool} ({coverage.coverageSharePct}%)
                  </strong>
                </div>
              </>
            )}
          </>
        )}

        {insightTab === "nearest" && (
          <div className="nearest-mini-grid">
            {["hospital", "school", "gov", "park"].map((cat) => {
              const item = nearestByCategory[cat];
              const meta = CAT_META[cat];
              return (
                <div
                  key={cat}
                  className="mini-stat clickable"
                  title={item ? `${item.name} (${item.distanceKm.toFixed(2)} km)` : "None"}
                  onClick={() => item && onFocusFacility && onFocusFacility(item)}
                >
                  <div className="mini-top">
                    <span className="dot" style={{ background: meta.color }} />
                    <span className="mini-lbl">{meta.shortLabel}</span>
                    <strong>{item ? `${item.distanceKm.toFixed(2)} km` : "—"}</strong>
                  </div>
                  <div className="mini-name">{item ? item.name : "Not found"}</div>
                </div>
              );
            })}
          </div>
        )}

        {insightTab === "list" && (
          <div className="facility-scroll-list">
            <div className="list-scope-bar">
              <span>{scopeLabel}</span>
              <span>Click to zoom</span>
            </div>
            {activeScopeFacilities.length === 0 ? (
              <div className="empty-mini">
                No facilities in {isWardScope ? "selected ward" : "buffer"}.
              </div>
            ) : (
              activeScopeFacilities.map((f) => {
                const meta = CAT_META[f.category] || { shortLabel: f.category, color: "#38bdf8" };
                return (
                  <div
                    key={f.id}
                    className="facility-list-item"
                    onClick={() => onFocusFacility && onFocusFacility(f)}
                  >
                    <div className="fli-left">
                      <span className="dot" style={{ background: meta.color }} />
                      <span className="fli-name">{f.name}</span>
                    </div>
                    <span className="fli-meta">
                      {typeof f.distanceKm === "number"
                        ? `${f.distanceKm.toFixed(2)} km`
                        : f.ward
                        ? `W-${f.ward}`
                        : meta.shortLabel}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        )}

        {insightTab === "gaps" && (
          <div className="gap-wrap">
            <div className="gap-badges">
              {["hospital", "school", "gov", "park"].map((cat) => {
                const meta = CAT_META[cat];
                const count = gapStatus.counts[cat] || 0;
                const isPresent = count > 0;
                return (
                  <div
                    key={cat}
                    className={`gap-badge ${isPresent ? "present" : "missing"}`}
                  >
                    <span>{meta.shortLabel}</span>
                    <strong>{isPresent ? `✓ ${count}` : "Missing"}</strong>
                  </div>
                );
              })}
            </div>
            <div className="dock-footer-row">
              <span>{scopeLabel}</span>
              <strong>
                {gapStatus.present.length}/4 ({gapStatus.scorePct}%)
              </strong>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

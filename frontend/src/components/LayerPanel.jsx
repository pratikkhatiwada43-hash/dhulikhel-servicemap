import React, { useState } from "react";
import { BASEMAPS, LAYER_CONFIG } from "../data/dataConfig";

export default function LayerPanel({
  showBoundary,
  onToggleBoundary,
  showWards,
  onToggleWards,
  showRoads,
  onToggleRoads,
  showPopDensity,
  onTogglePopDensity,
  visibleCategories,
  onToggleCategory,
  counts,
  basemap,
  onChangeBasemap,
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside className="layer-panel">
      <div className="panel-header-row">
        <span className="panel-header-tag">LAYERS</span>
        <button
          type="button"
          className="collapse-btn"
          onClick={() => setCollapsed((c) => !c)}
          title="Toggle Layer Panel"
        >
          {collapsed ? "+" : "−"}
        </button>
      </div>

      {!collapsed && (
        <>
          <div className="section-title">ADMINISTRATIVE BOUNDARIES</div>
          <div className="layer-row">
            <label className="layer-left">
              <input type="checkbox" checked={showBoundary} onChange={onToggleBoundary} />
              Municipality Boundary
            </label>
            <span className="count">{counts.boundary ?? 2}</span>
          </div>
          <div className="layer-row">
            <label className="layer-left">
              <input type="checkbox" checked={showWards} onChange={onToggleWards} />
              Ward Boundaries
            </label>
            <span className="count">{counts.wards ?? 12}</span>
          </div>

          <div className="section-title">PUBLIC FACILITIES</div>
          {LAYER_CONFIG.map((layer) => (
            <div className="layer-row" key={layer.key}>
              <label className="layer-left">
                <input
                  type="checkbox"
                  checked={Boolean(visibleCategories[layer.category])}
                  onChange={() => onToggleCategory(layer.category)}
                />
                <span className="dot" style={{ background: layer.color }} />
                {layer.label}
              </label>
              <span className="count">{counts[layer.category] ?? 0}</span>
            </div>
          ))}

          <div className="section-title">ROADS &amp; DEMOGRAPHY</div>
          <div className="layer-row">
            <label className="layer-left">
              <input type="checkbox" checked={showRoads} onChange={onToggleRoads} />
              Road Network
            </label>
            <span className="count">{counts.roads ?? 0}</span>
          </div>
          <div className="layer-row">
            <label className="layer-left">
              <input type="checkbox" checked={showPopDensity} onChange={onTogglePopDensity} />
              Population Density
            </label>
          </div>
          {showPopDensity && (
            <div className="density-legend">
              <div className="density-bar" />
              <div className="density-labels">
                <span>Low</span>
                <span>Medium</span>
                <span>High</span>
              </div>
            </div>
          )}

          <div className="section-title">BASEMAP</div>
          <div className="basemap-grid">
            {Object.entries(BASEMAPS).map(([key, bm]) => (
              <button
                key={key}
                type="button"
                className={`bm-btn ${basemap === key ? "active" : ""}`}
                onClick={() => onChangeBasemap(key)}
              >
                {bm.label}
              </button>
            ))}
          </div>
        </>
      )}
    </aside>
  );
}

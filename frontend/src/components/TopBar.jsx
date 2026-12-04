import React from "react";

export default function TopBar({
  searchQuery,
  onSearchChange,
  onResetView,
  onToggleGuide,
}) {
  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-badge">D</div>
        <div>
          <div className="brand-title-row">
            <span className="brand-title">Dhulikhel ServiceMap</span>
            <span className="brand-pill">Kavrepalanchok • Interactive WebGIS</span>
          </div>
          <div className="brand-sub">
            Municipal Boundary, Wards, Public Services &amp; Spatial Analysis
          </div>
        </div>
      </div>

      <input
        type="text"
        className="search-box"
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Search hospitals, schools, gov. offices, parks, ward..."
      />

      <div className="top-actions">
        <button className="btn" onClick={onResetView}>
          Reset View
        </button>
        <button className="btn" onClick={onToggleGuide}>
          Guide
        </button>
      </div>
    </header>
  );
}

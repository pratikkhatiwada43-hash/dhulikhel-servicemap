import React from "react";

export default function SideDrawer({ open, onClose, selectedFeature, selectedWard, apiStatus }) {
  if (!open) return null;

  return (
    <aside className="side-drawer">
      <div className="drawer-header">
        <strong>WebGIS Guide &amp; Inspector</strong>
        <button type="button" className="btn" onClick={onClose}>Close</button>
      </div>

      <div className="drawer-section">
        <div className="section-title">How to Use</div>
        <p className="muted-text">
          • Switch layers &amp; basemaps in the left panel.<br/>
          • Use Buffer, Distance, Nearest, or Area in Spatial Analysis.<br/>
          • Inspect Breakdown, Nearest, List, and Gaps in Spatial Insights.
        </p>
      </div>

      <div className="drawer-section">
        <div className="section-title">Backend Status</div>
        <p className="muted-text">{apiStatus}</p>
      </div>

      {selectedWard && (
        <div className="drawer-section">
          <div className="section-title">Selected Ward</div>
          <div className="inspector-card">
            <div><strong>{selectedWard.name}</strong></div>
            <div className="muted-text">
              Area: {selectedWard.areaSqKm.toFixed(2)} sq. km ({selectedWard.areaHa.toFixed(1)} ha)
            </div>
            {selectedWard.population && (
              <div className="muted-text">
                Population: {selectedWard.population.toLocaleString()}
              </div>
            )}
          </div>
        </div>
      )}

      {selectedFeature && (
        <div className="drawer-section">
          <div className="section-title">Selected Facility</div>
          <div className="inspector-card">
            <div><strong>{selectedFeature.name}</strong></div>
            <div className="muted-text">Category: {selectedFeature.category}</div>
            <div className="muted-text">Ward: {selectedFeature.ward ?? "—"}</div>
          </div>
        </div>
      )}
    </aside>
  );
}

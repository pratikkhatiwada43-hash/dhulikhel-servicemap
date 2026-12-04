export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "https://dhulikhel-servicemap-api.onrender.com";

export const DHULIKHEL_CENTER = [27.6189, 85.5529];
export const TOTAL_WARDS = 12;
export const DEFAULT_TOTAL_POPULATION = 33726;

export const LAYER_CONFIG = [
  { key: "hospitals", label: "Hospitals & Health", shortLabel: "Hospital", category: "hospital", color: "#ef4444" },
  { key: "schools", label: "Schools & Colleges", shortLabel: "School", category: "school", color: "#38bdf8" },
  { key: "gov_offices", label: "Government Offices", shortLabel: "Gov. Off", category: "gov", color: "#f59e0b" },
  { key: "parks", label: "Parks & Public", shortLabel: "Park", category: "park", color: "#22c55e" },
];

export const BASEMAPS = {
  satellite: {
    label: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Esri World Imagery",
  },
  osm: {
    label: "OSM",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "© OpenStreetMap contributors",
  },
  terrain: {
    label: "Terrain",
    url: "https://tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution: "© OpenTopoMap",
  },
};

export function normalizeWardNumber(props = {}) {
  const raw = props.ward ?? props.WARD ?? props.Ward_No ?? props.WARD_NO ?? props.name ?? "";
  const match = String(raw).match(/(\d+)/);
  return match ? parseInt(match[1], 10) : null;
}

export function extractFacilityName(props = {}, fallback = "Unnamed Facility") {
  return (
    props.name ||
    props.NAME ||
    props.Name ||
    props.facility_name ||
    props.title ||
    fallback
  );
}

export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function ringAreaSqKm(ring) {
  if (!Array.isArray(ring) || ring.length < 3) return 0;
  const R = 6378.137;
  let total = 0;
  for (let i = 0; i < ring.length; i++) {
    const [lon1, lat1] = ring[i];
    const [lon2, lat2] = ring[(i + 1) % ring.length];
    const phi1 = (lat1 * Math.PI) / 180;
    const phi2 = (lat2 * Math.PI) / 180;
    const dLambda = ((lon2 - lon1) * Math.PI) / 180;
    total += dLambda * (2 + Math.sin(phi1) + Math.sin(phi2));
  }
  return Math.abs((total * R * R) / 2);
}

export function computeGeoJsonAreaSqKm(geometry) {
  if (!geometry) return 0;
  if (geometry.type === "Polygon") {
    const outer = ringAreaSqKm(geometry.coordinates[0] || []);
    const holes = (geometry.coordinates.slice(1) || []).reduce(
      (acc, h) => acc + ringAreaSqKm(h),
      0
    );
    return Math.max(0, outer - holes);
  }
  if (geometry.type === "MultiPolygon") {
    return (geometry.coordinates || []).reduce((sum, poly) => {
      const outer = ringAreaSqKm(poly[0] || []);
      const holes = (poly.slice(1) || []).reduce((acc, h) => acc + ringAreaSqKm(h), 0);
      return sum + Math.max(0, outer - holes);
    }, 0);
  }
  return 0;
}

export function getFeatureCentroid(geometry) {
  if (!geometry) return null;
  if (geometry.type === "Point" && Array.isArray(geometry.coordinates)) {
    return [geometry.coordinates[1], geometry.coordinates[0]];
  }
  let coords = [];
  if (geometry.type === "Polygon") {
    coords = geometry.coordinates[0] || [];
  } else if (geometry.type === "MultiPolygon") {
    coords = geometry.coordinates[0]?.[0] || [];
  } else if (geometry.type === "LineString") {
    coords = geometry.coordinates || [];
  }
  if (!coords.length) return null;
  const sum = coords.reduce(
    (acc, c) => [acc[0] + c[1], acc[1] + c[0]],
    [0, 0]
  );
  return [sum[0] / coords.length, sum[1] / coords.length];
}

export function isPointInGeometry(latlng, geometry) {
  if (!geometry || !Array.isArray(latlng)) return false;
  const [lat, lng] = latlng;

  const pointInRing = (ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      const intersect =
        yi > lat !== yj > lat &&
        lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-15) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  };

  if (geometry.type === "Polygon") {
    const outer = geometry.coordinates[0];
    if (!outer || !pointInRing(outer)) return false;
    const holes = geometry.coordinates.slice(1) || [];
    return !holes.some((h) => pointInRing(h));
  }

  if (geometry.type === "MultiPolygon") {
    return (geometry.coordinates || []).some((poly) => {
      const outer = poly[0];
      if (!outer || !pointInRing(outer)) return false;
      const holes = poly.slice(1) || [];
      return !holes.some((h) => pointInRing(h));
    });
  }

  return false;
}

export function computeBufferCoverage(facilities, center, targetCategory, radiusKm) {
  const pool =
    targetCategory === "all"
      ? facilities
      : facilities.filter((f) => f.category === targetCategory);

  const enriched = pool.map((f) => ({
    ...f,
    distanceKm: haversineDistanceKm(center[0], center[1], f.lat, f.lng),
  }));

  const withinRadius = enriched
    .filter((f) => f.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const nearestFacility =
    enriched.length > 0
      ? [...enriched].sort((a, b) => a.distanceKm - b.distanceKm)[0]
      : null;

  const coveredWards = new Set(
    withinRadius.map((f) => f.ward).filter((w) => Number.isFinite(w))
  ).size;

  const coverageSharePct =
    pool.length > 0 ? Math.round((withinRadius.length / pool.length) * 100) : 0;

  return {
    totalPool: pool.length,
    matchedCount: withinRadius.length,
    nearestFacility,
    coveredWards,
    coverageSharePct,
    items: withinRadius,
  };
}

export function computeNearestByCategory(facilities, refPoint) {
  const categories = ["hospital", "school", "gov", "park"];
  const result = {};
  categories.forEach((cat) => {
    const list = facilities
      .filter((f) => f.category === cat)
      .map((f) => ({
        ...f,
        distanceKm: haversineDistanceKm(refPoint[0], refPoint[1], f.lat, f.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
    result[cat] = list[0] || null;
  });
  return result;
}

export function computeServiceGapStatus(facilitiesList) {
  const categories = ["hospital", "school", "gov", "park"];
  const counts = { hospital: 0, school: 0, gov: 0, park: 0 };
  facilitiesList.forEach((f) => {
    if (counts[f.category] !== undefined) counts[f.category] += 1;
  });
  const present = categories.filter((c) => counts[c] > 0);
  const missing = categories.filter((c) => counts[c] === 0);
  return {
    counts,
    present,
    missing,
    scorePct: Math.round((present.length / categories.length) * 100),
  };
}


function coordKey(lat, lng) {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

function extractLineStrings(geometry) {
  if (!geometry) return [];
  if (geometry.type === "LineString") {
    return [geometry.coordinates || []];
  }
  if (geometry.type === "MultiLineString") {
    return geometry.coordinates || [];
  }
  if (geometry.type === "GeometryCollection") {
    return (geometry.geometries || []).flatMap(extractLineStrings);
  }
  return [];
}

/**
 * Computes shortest path along roadsGeoJson between two [lat, lng] points using Dijkstra.
 * Returns { coords: [[lat, lng], ...], distanceKm: number, snappedToRoads: boolean } or null.
 */
export function computeShortestRoadRoute(roadsGeoJson, startPt, endPt) {
  if (!startPt || !endPt || !roadsGeoJson?.features?.length) return null;

  const nodes = new Map(); // key -> { id, lat, lng, edges: [{ to, weight }] }

  const ensureNode = (lat, lng) => {
    const id = coordKey(lat, lng);
    if (!nodes.has(id)) {
      nodes.set(id, { id, lat, lng, edges: [] });
    }
    return nodes.get(id);
  };

  const addUndirectedEdge = (a, b) => {
    if (a.id === b.id) return;
    const d = haversineDistanceKm(a.lat, a.lng, b.lat, b.lng);
    a.edges.push({ to: b.id, weight: d });
    b.edges.push({ to: a.id, weight: d });
  };

  roadsGeoJson.features.forEach((feat) => {
    const lines = extractLineStrings(feat?.geometry);
    lines.forEach((line) => {
      for (let i = 0; i < line.length - 1; i++) {
        const c1 = line[i];
        const c2 = line[i + 1];
        if (!Array.isArray(c1) || !Array.isArray(c2) || c1.length < 2 || c2.length < 2) continue;
        const n1 = ensureNode(Number(c1[1]), Number(c1[0]));
        const n2 = ensureNode(Number(c2[1]), Number(c2[0]));
        addUndirectedEdge(n1, n2);
      }
    });
  });

  if (nodes.size < 2) return null;

  const findNearestNode = (pt) => {
    let best = null;
    let bestDist = Infinity;
    for (const node of nodes.values()) {
      const d = haversineDistanceKm(pt[0], pt[1], node.lat, node.lng);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return { node: best, distKm: bestDist };
  };

  const startMatch = findNearestNode(startPt);
  const endMatch = findNearestNode(endPt);
  if (!startMatch.node || !endMatch.node) return null;

  // Reasonable snap threshold (e.g., within 5 km of road network)
  if (startMatch.distKm > 5 || endMatch.distKm > 5) return null;

  const dist = new Map();
  const prev = new Map();
  const visited = new Set();

  for (const id of nodes.keys()) {
    dist.set(id, Infinity);
  }
  dist.set(startMatch.node.id, 0);

  while (visited.size < nodes.size) {
    let currId = null;
    let currDist = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < currDist) {
        currDist = d;
        currId = id;
      }
    }
    if (currId === null || currId === endMatch.node.id || currDist === Infinity) break;
    visited.add(currId);

    const currNode = nodes.get(currId);
    for (const edge of currNode.edges) {
      if (visited.has(edge.to)) continue;
      const alt = currDist + edge.weight;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, currId);
      }
    }
  }

  if (!Number.isFinite(dist.get(endMatch.node.id))) return null;

  const pathIds = [];
  let trace = endMatch.node.id;
  while (trace) {
    pathIds.push(trace);
    trace = prev.get(trace);
  }
  pathIds.reverse();

  const roadCoords = pathIds.map((id) => {
    const n = nodes.get(id);
    return [n.lat, n.lng];
  });

  const fullCoords = [
    [startPt[0], startPt[1]],
    ...roadCoords,
    [endPt[0], endPt[1]],
  ];

  let totalKm = 0;
  for (let i = 0; i < fullCoords.length - 1; i++) {
    totalKm += haversineDistanceKm(
      fullCoords[i][0],
      fullCoords[i][1],
      fullCoords[i + 1][0],
      fullCoords[i + 1][1]
    );
  }

  return {
    coords: fullCoords,
    distanceKm: totalKm,
    snappedToRoads: true,
  };
}

"use client";

import { useEffect, useRef, useCallback } from "react";
import { Map as MapLibreMap } from "maplibre-gl";
import { MapCanvas } from "@/components/shared/map-canvas";
import { useCCStore } from "../store/cc-store";
import { DEMO_STATIONS } from "@/infrastructure/mock/fixtures/stations";

const AGENCY_COLORS: Record<string, string> = {
  DISHUB: "#60a5fa",
  POLRI: "#fb7185",
  KAI: "#34d399",
  MRT: "#fbbf24",
};

export function CCIncidentMap({
  onMapReady,
  onIncidentClick,
}: {
  onMapReady: (map: MapLibreMap) => void;
  onIncidentClick: (incidentId: string) => void;
}) {
  const mapRef = useRef<MapLibreMap | null>(null);
  const incidents = useCCStore((s) => s.incidents);
  const wardens = useCCStore((s) => s.wardens);
  const selectedIncidentId = useCCStore((s) => s.selectedIncidentId);

  const renderLayers = useCallback((map: MapLibreMap) => {
    // 1. Stations
    if (!map.getSource("cc-stations-source")) {
      map.addSource("cc-stations-source", {
        type: "geojson",
        data: DEMO_STATIONS as any,
      });
      map.addLayer({
        id: "cc-stations-outline",
        type: "circle",
        source: "cc-stations-source",
        paint: {
          "circle-radius": 7,
          "circle-color": "#ffffff",
        },
      });
      map.addLayer({
        id: "cc-stations-layer",
        type: "circle",
        source: "cc-stations-source",
        paint: {
          "circle-radius": 5,
          "circle-color": "#64748b",
        },
      });
    }

    // 2. Wardens
    const wardensGeoJSON = {
      type: "FeatureCollection",
      features: wardens.map((w) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: w.position },
        properties: { ...w, color: AGENCY_COLORS[w.agency] ?? "#94a3b8" },
      })),
    };
    if (!map.getSource("cc-wardens-source")) {
      map.addSource("cc-wardens-source", {
        type: "geojson",
        data: wardensGeoJSON as any,
      });
      map.addLayer({
        id: "cc-wardens-outline",
        type: "circle",
        source: "cc-wardens-source",
        paint: {
          "circle-radius": 9,
          "circle-color": "#ffffff",
        },
      });
      map.addLayer({
        id: "cc-wardens-layer",
        type: "circle",
        source: "cc-wardens-source",
        paint: {
          "circle-radius": 6,
          "circle-color": ["get", "color"],
        },
      });
    } else {
      (map.getSource("cc-wardens-source") as any).setData(wardensGeoJSON);
    }

    // 3. Incidents
    const activeIncidents = incidents.filter(i => !i.resolved);
    const incidentsGeoJSON = {
      type: "FeatureCollection",
      features: activeIncidents.map((inc) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: inc.position },
        properties: { 
          ...inc, 
          color: inc.severity === "CRITICAL" ? "#f43f5e" : "#f59e0b",
          selected: inc.id === selectedIncidentId
        },
      })),
    };
    if (!map.getSource("cc-incidents-source")) {
      map.addSource("cc-incidents-source", {
        type: "geojson",
        data: incidentsGeoJSON as any,
      });
      map.addLayer({
        id: "cc-incidents-outline",
        type: "circle",
        source: "cc-incidents-source",
        paint: {
          "circle-radius": ["case", ["get", "selected"], 12, 9],
          "circle-color": "#ffffff",
        },
      });
      map.addLayer({
        id: "cc-incidents-layer",
        type: "circle",
        source: "cc-incidents-source",
        paint: {
          "circle-radius": ["case", ["get", "selected"], 9, 6],
          "circle-color": ["get", "color"],
        },
      });

      map.on("click", "cc-incidents-layer", (e) => {
        if (!e.features?.length) return;
        const id = e.features[0].properties?.id;
        if (id) onIncidentClick(id);
      });
      map.on("mouseenter", "cc-incidents-layer", () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", "cc-incidents-layer", () => {
        map.getCanvas().style.cursor = "";
      });
    } else {
      (map.getSource("cc-incidents-source") as any).setData(incidentsGeoJSON);
    }
  }, [wardens, incidents, selectedIncidentId, onIncidentClick]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    renderLayers(map);
  }, [renderLayers]);

  const handleReady = (map: MapLibreMap) => {
    mapRef.current = map;
    
    map.on("styledata", () => {
      if (map.isStyleLoaded()) {
        renderLayers(map);
      }
    });

    onMapReady(map);
  };

  return <MapCanvas onMapReady={handleReady} />;
}

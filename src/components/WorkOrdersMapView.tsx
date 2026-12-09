"use client";

import React, { useEffect, useRef, useState, useMemo } from "react";
import type { WorkOrder, Site, Technician, Customer } from "@fieldops/shared";
import { useToast } from "./ToastProvider";

export interface WorkOrdersMapViewProps {
  workOrders: WorkOrder[];
  sites: Site[];
  technicians: Technician[];
  customers?: Customer[];
  selectedWoId?: string | null;
  onSelectWorkOrder: (wo: WorkOrder) => void;
  activeOrgId?: string;
}

interface GeoCoordinates {
  latitude: number;
  longitude: number;
  approximate?: boolean;
}

const geocodeCache = new Map<string, GeoCoordinates | null>();
let geocodeQueue: Promise<void> = Promise.resolve();
let lastGeocodeRequestAt = 0;

function geocodeSiteAddress(query: string): Promise<GeoCoordinates | null> {
  const cacheKey = query.trim().toLocaleLowerCase();
  if (geocodeCache.has(cacheKey)) {
    return Promise.resolve(geocodeCache.get(cacheKey) ?? null);
  }

  try {
    const stored = localStorage.getItem(`fieldops-geocode:${cacheKey}`);
    if (stored) {
      const parsed = JSON.parse(stored) as {
        expiresAt: number;
        result: GeoCoordinates | null;
      };
      if (parsed.expiresAt > Date.now()) {
        geocodeCache.set(cacheKey, parsed.result);
        return Promise.resolve(parsed.result);
      }
    }
  } catch {
    // The lookup can still proceed if browser storage is unavailable.
  }

  const lookup = async (): Promise<GeoCoordinates | null> => {
    const waitMs = Math.max(0, 1100 - (Date.now() - lastGeocodeRequestAt));
    if (waitMs) await new Promise((resolve) => setTimeout(resolve, waitMs));
    lastGeocodeRequestAt = Date.now();

    try {
      const url = new URL("https://nominatim.openstreetmap.org/search");
      url.searchParams.set("format", "jsonv2");
      url.searchParams.set("limit", "1");
      url.searchParams.set("countrycodes", "ng");
      url.searchParams.set("q", query);
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        referrerPolicy: "strict-origin-when-cross-origin",
      });
      if (!response.ok) return null;
      const results = (await response.json()) as Array<{
        lat: string;
        lon: string;
      }>;
      const first = results[0];
      const result = first
        ? { latitude: Number(first.lat), longitude: Number(first.lon) }
        : null;
      if (
        result &&
        (!Number.isFinite(result.latitude) ||
          !Number.isFinite(result.longitude))
      ) {
        return null;
      }
      geocodeCache.set(cacheKey, result);
      try {
        localStorage.setItem(
          `fieldops-geocode:${cacheKey}`,
          JSON.stringify({
            expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
            result,
          }),
        );
      } catch {
        // Retain the in-memory result if persistent storage is unavailable.
      }
      return result;
    } catch {
      return null;
    }
  };

  const queued = geocodeQueue.then(lookup, lookup);
  geocodeQueue = queued.then(
    () => undefined,
    () => undefined,
  );
  return queued;
}

interface SiteGroup {
  site: Site;
  workOrders: WorkOrder[];
  approximate: boolean;
  hasBlocked: boolean;
  hasUrgent: boolean;
}

export function WorkOrdersMapView({
  workOrders,
  sites,
  technicians,
  customers = [],
  selectedWoId,
  onSelectWorkOrder,
}: WorkOrdersMapViewProps) {
  const toast = useToast();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  const [leafletReady, setLeafletReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeSiteId, setActiveSiteId] = useState<string | null>(null);
  const [resolvedCoordinates, setResolvedCoordinates] = useState<
    Record<string, GeoCoordinates>
  >({});
  const [isResolvingLocations, setIsResolvingLocations] = useState(false);
  const [locationLookupFailed, setLocationLookupFailed] = useState(false);

  const locationSignature = useMemo(() => {
    const usedSiteIds = new Set(workOrders.map((wo) => wo.siteId));
    return JSON.stringify(
      sites
        .filter((site) => usedSiteIds.has(site.id))
        .map((site) => ({
          id: site.id,
          name: site.name,
          address: site.address,
          latitude: site.latitude,
          longitude: site.longitude,
        })),
    );
  }, [sites, workOrders]);

  useEffect(() => {
    let cancelled = false;
    const targets = JSON.parse(locationSignature) as Array<{
      id: string;
      name: string;
      address: string;
      latitude?: number;
      longitude?: number;
    }>;
    const missing = targets.filter(
      (site) =>
        !(
          typeof site.latitude === "number" &&
          typeof site.longitude === "number"
        ),
    );
    if (!missing.length) {
      setIsResolvingLocations(false);
      setLocationLookupFailed(false);
      return;
    }

    setIsResolvingLocations(true);
    setLocationLookupFailed(false);
    void (async () => {
      for (const site of missing) {
        const addressParts = site.address
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean);
        const areaQueries = [
          addressParts.slice(-3, -1).join(", "),
          addressParts.slice(-2).join(", "),
        ];
        const preciseQueries = [
          site.address,
          site.address && `${site.address}, Nigeria`,
          [site.name, site.address, "Nigeria"].filter(Boolean).join(", "),
        ];
        const queries = Array.from(
          new Set(
            [...preciseQueries, ...areaQueries.map((area) => `${area}, Nigeria`)]
              .filter((query): query is string => Boolean(query?.trim()))
              .filter((query) => !query.startsWith(",")),
          ),
        );
        let coordinates: GeoCoordinates | null = null;
        for (const [index, query] of queries.entries()) {
          coordinates = await geocodeSiteAddress(query);
          if (cancelled) return;
          if (coordinates) {
            if (index >= preciseQueries.filter(Boolean).length) {
              coordinates = { ...coordinates, approximate: true };
            }
            break;
          }
        }
        if (coordinates) {
          setResolvedCoordinates((current) => ({
            ...current,
            [site.id]: coordinates!,
          }));
        } else {
          setLocationLookupFailed(true);
        }
      }
      if (!cancelled) setIsResolvingLocations(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [locationSignature]);

  useEffect(() => {
    if (loadError) toast.error(loadError);
  }, [loadError, toast]);

  // Group work orders by site with valid coordinates
  const { geocodedSites, unmappedWorkOrders } = useMemo(() => {
    const siteMap = new Map<string, SiteGroup>();
    const unmapped: WorkOrder[] = [];

    workOrders.forEach((wo) => {
      const site = sites.find((s) => s.id === wo.siteId);
      const hasCoords =
        site &&
        typeof site.latitude === "number" &&
        typeof site.longitude === "number" &&
        !isNaN(site.latitude) &&
        !isNaN(site.longitude);

      const resolved = site ? resolvedCoordinates[site.id] : undefined;
      const locatedSite = site && resolved ? { ...site, ...resolved } : site;
      const hasResolvedCoords =
        locatedSite &&
        typeof locatedSite.latitude === "number" &&
        typeof locatedSite.longitude === "number" &&
        Number.isFinite(locatedSite.latitude) &&
        Number.isFinite(locatedSite.longitude);

      if (locatedSite && (hasCoords || hasResolvedCoords)) {
        let group = siteMap.get(locatedSite.id);
        if (!group) {
          group = {
            site: locatedSite,
            workOrders: [],
            approximate: Boolean(resolved?.approximate),
            hasBlocked: false,
            hasUrgent: false,
          };
          siteMap.set(locatedSite.id, group);
        }
        group.workOrders.push(wo);
        if (wo.blockedState?.isBlocked) group.hasBlocked = true;
        if (wo.priority === "urgent") group.hasUrgent = true;
      } else {
        unmapped.push(wo);
      }
    });

    return {
      geocodedSites: Array.from(siteMap.values()),
      unmappedWorkOrders: unmapped,
    };
  }, [workOrders, sites, resolvedCoordinates]);

  // Dynamically load Leaflet assets via CDN
  useEffect(() => {
    if (typeof window === "undefined") return;

    if ((window as any).L) {
      setLeafletReady(true);
      return;
    }

    const cssId = "leaflet-cdn-css";
    if (!document.getElementById(cssId)) {
      const link = document.createElement("link");
      link.id = cssId;
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }

    const scriptId = "leaflet-cdn-js";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
      script.async = true;
      script.onload = () => setLeafletReady(true);
      script.onerror = () =>
        setLoadError(
          "Failed to load map library. Please check network connectivity.",
        );
      document.body.appendChild(script);
    } else {
      const existing = document.getElementById(scriptId) as HTMLScriptElement;
      existing.addEventListener("load", () => setLeafletReady(true));
    }
  }, []);

  // Initialize and update the Leaflet map
  useEffect(() => {
    if (!leafletReady || !mapContainerRef.current) return;
    const L = (window as any).L;
    if (!L) return;

    // Initialize map if not yet created
    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        zoomControl: true,
        attributionControl: true,
      });

      // Esri Light Gray Canvas tiles with OSM fallback
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ",
          maxZoom: 18,
        },
      ).addTo(map);

      // Add reference layer for labels
      L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
        {
          attribution: "",
          maxZoom: 18,
          opacity: 0.9,
        },
      ).addTo(map);

      mapInstanceRef.current = map;
    }

    const map = mapInstanceRef.current;

    // Clear previous markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (geocodedSites.length === 0) {
      // Default center: Lagos, Nigeria
      map.setView([6.5244, 3.3792], 11);
      return;
    }

    const bounds = L.latLngBounds([]);

    geocodedSites.forEach((group) => {
      const lat = group.site.latitude!;
      const lng = group.site.longitude!;
      const count = group.workOrders.length;
      bounds.extend([lat, lng]);

      // Styling: Red if blocked, Amber if urgent, Technical Cobalt otherwise
      const markerBg = group.hasBlocked
        ? "#b91c1c"
        : group.hasUrgent
          ? "#d97706"
          : "#1d4ed8";

      const customIcon = L.divIcon({
        className: "fieldops-map-marker",
        html: `
          <div style="
            position: relative;
            width: 38px;
            height: 38px;
            border-radius: 50%;
            background-color: ${markerBg};
            color: #ffffff;
            border: 3px solid #ffffff;
            box-shadow: 0 4px 10px rgba(15, 23, 42, 0.35);
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 700;
            font-size: 13px;
            cursor: pointer;
            transition: transform 120ms ease;
          ">
            <span>${count}</span>
            <div style="
              position: absolute;
              bottom: -6px;
              left: 50%;
              transform: translateX(-50%);
              width: 0;
              height: 0;
              border-left: 6px solid transparent;
              border-right: 6px solid transparent;
              border-top: 6px solid ${markerBg};
            "></div>
          </div>
        `,
        iconSize: [38, 44],
        iconAnchor: [19, 44],
        popupAnchor: [0, -44],
      });

      const marker = L.marker([lat, lng], { icon: customIcon }).addTo(map);

      // Popup Content showing work orders at this site
      const popupHtml = `
        <div style="font-family: inherit; font-size: 13px; min-width: 240px; max-width: 300px; padding: 4px;">
          <div style="font-weight: 700; color: #0f172a; font-size: 14px; margin-bottom: 2px;">
            ${group.site.name}
          </div>
          <div style="color: #64748b; font-size: 11px; margin-bottom: 8px;">
            ${group.site.address}
          </div>
          <div style="border-top: 1px solid #e2e8f0; padding-top: 8px;">
            <div style="font-size: 11px; font-weight: 700; color: #475569; text-transform: uppercase; margin-bottom: 6px;">
              Work Orders (${count})
            </div>
            ${group.workOrders
              .map(
                (wo) => `
                <div style="
                  padding: 6px 8px;
                  background-color: #f8fafc;
                  border: 1px solid #e2e8f0;
                  border-radius: 4px;
                  margin-bottom: 6px;
                ">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 3px;">
                    <strong style="color: #1d4ed8; font-size: 12px;">${wo.reference}</strong>
                    <span style="
                      font-size: 10px;
                      font-weight: 600;
                      padding: 1px 5px;
                      border-radius: 3px;
                      background-color: ${
                        wo.blockedState?.isBlocked
                          ? "#fee2e2"
                          : wo.status === "On site"
                            ? "#dbeafe"
                            : wo.status === "Accepted" ||
                                wo.status === "En route"
                              ? "#fef3c7"
                              : "#f1f5f9"
                      };
                      color: ${
                        wo.blockedState?.isBlocked
                          ? "#991b1b"
                          : wo.status === "On site"
                            ? "#1e40af"
                            : wo.status === "Accepted" ||
                                wo.status === "En route"
                              ? "#92400e"
                              : "#475569"
                      };
                    ">
                      ${wo.blockedState?.isBlocked ? "BLOCKED" : wo.status}
                    </span>
                  </div>
                  <div style="font-size: 11px; color: #0f172a; margin-bottom: 4px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                    ${wo.title}
                  </div>
                  <button
                    data-inspect-wo="${wo.id}"
                    style="
                      width: 100%;
                      padding: 4px 6px;
                      font-size: 11px;
                      font-weight: 600;
                      color: #1d4ed8;
                      background-color: #ffffff;
                      border: 1px solid #bfdbfe;
                      border-radius: 3px;
                      cursor: pointer;
                    "
                  >
                    Open in Inspector →
                  </button>
                </div>
              `,
              )
              .join("")}
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);

      // Event delegation for inspect buttons inside the popup
      marker.on("popupopen", () => {
        setActiveSiteId(group.site.id);
        const popupElement = document.querySelector(".leaflet-popup");
        if (popupElement) {
          group.workOrders.forEach((wo) => {
            const btn = popupElement.querySelector(
              `[data-inspect-wo="${wo.id}"]`,
            );
            if (btn) {
              btn.addEventListener("click", () => {
                onSelectWorkOrder(wo);
              });
            }
          });
        }
      });

      markersRef.current.push(marker);
    });

    const firstSite = geocodedSites[0];
    if (geocodedSites.length === 1 && firstSite) {
      map.setView([firstSite.site.latitude!, firstSite.site.longitude!], 13);
    } else {
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    }
  }, [leafletReady, geocodedSites, onSelectWorkOrder]);

  const handleSelectSiteFromList = (siteId: string) => {
    setActiveSiteId(siteId);
    const siteGroup = geocodedSites.find((g) => g.site.id === siteId);
    if (!siteGroup || !mapInstanceRef.current) return;
    const map = mapInstanceRef.current;
    map.flyTo([siteGroup.site.latitude!, siteGroup.site.longitude!], 14, {
      duration: 0.8,
    });

    // Find and open marker popup
    const marker = markersRef.current.find((m) => {
      const pos = m.getLatLng();
      return (
        Math.abs(pos.lat - siteGroup.site.latitude!) < 0.0001 &&
        Math.abs(pos.lng - siteGroup.site.longitude!) < 0.0001
      );
    });
    if (marker) {
      marker.openPopup();
    }
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "12px",
        backgroundColor: "#ffffff",
        border: "1px solid #e2e8f0",
        borderRadius: "8px",
        overflow: "hidden",
        boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
      }}
    >
      {/* Map Header Status Bar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          padding: "10px 16px",
          backgroundColor: "#f8fafc",
          borderBottom: "1px solid #e2e8f0",
          fontSize: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span
            style={{
              fontWeight: 600,
              color: "#0f172a",
            }}
          >
            🗺️ Active Geographic Board
          </span>
          <span style={{ color: "#94a3b8" }}>•</span>
          <span style={{ color: "#475569" }}>
            {geocodedSites.length}{" "}
            {geocodedSites.length === 1 ? "Site" : "Sites"} mapped (
            {workOrders.length - unmappedWorkOrders.length} work orders)
          </span>
          {unmappedWorkOrders.length > 0 && (
            <span
              style={{
                color: "#b45309",
                backgroundColor: "#fef3c7",
                padding: "2px 6px",
                borderRadius: "4px",
                fontSize: "11px",
                fontWeight: 500,
              }}
              title="Work orders whose site has no valid latitude/longitude coordinates"
            >
              {unmappedWorkOrders.length} unmapped (no site coordinates)
            </span>
          )}
        </div>

        {/* Status Legend */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <span
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                backgroundColor: "#1d4ed8",
              }}
            />
            <span style={{ color: "#64748b", fontSize: "11px" }}>Standard</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <span
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                backgroundColor: "#d97706",
              }}
            />
            <span style={{ color: "#64748b", fontSize: "11px" }}>
              Urgent Priority
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
            <span
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                backgroundColor: "#b91c1c",
              }}
            />
            <span style={{ color: "#64748b", fontSize: "11px" }}>Blocked</span>
          </div>
        </div>
      </div>

      {/* Main View Split: Site Cards List + Map View */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(280px, 320px) 1fr",
            minHeight: "560px",
            height: "calc(100vh - 320px)",
            maxHeight: "750px",
          }}
        >
          {/* Left Panel: Site Groupings & Job Summaries */}
          <div
            style={{
              borderRight: "1px solid #e2e8f0",
              overflowY: "auto",
              backgroundColor: "#f8fafc",
              padding: "12px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div
              style={{
                fontSize: "11px",
                fontWeight: 700,
                textTransform: "uppercase",
                color: "#64748b",
                padding: "2px 4px",
              }}
            >
              Mapped Facilities ({geocodedSites.length})
            </div>

            {geocodedSites.length === 0 && (
              <div role="status" style={{ padding: "12px", border: "1px solid #e2e8f0", borderRadius: "6px", background: "#ffffff", color: "#475569", fontSize: "12px", lineHeight: 1.45 }}>
                <strong style={{ color: "#0f172a" }}>
                  {isResolvingLocations ? "Locating sites…" : workOrders.length ? "Sites need a map location" : "No work orders in this view"}
                </strong>
                <p style={{ margin: "6px 0 0" }}>
                  {isResolvingLocations
                    ? "Matching site addresses to the map. The map stays available while locations load."
                    : locationLookupFailed
                      ? "Address lookup did not return coordinates. Check the site address or network connection."
                      : workOrders.length
                        ? "These orders remain listed below while their sites are located."
                        : "Change the active filters to see work order locations."}
                </p>
              </div>
            )}

            {unmappedWorkOrders.map((wo) => {
              const site = sites.find((item) => item.id === wo.siteId);
              return (
                <div key={`unmapped-${wo.id}`} style={{ padding: "10px 12px", border: "1px solid #e2e8f0", borderRadius: "6px", background: "#ffffff", fontSize: "12px" }}>
                  <strong style={{ color: "#1d4ed8" }}>{wo.reference}</strong>
                  <div style={{ marginTop: "3px", color: "#0f172a" }}>{site?.name ?? "Site unavailable"}</div>
                  <div style={{ marginTop: "2px", color: "#64748b" }}>{site?.address ?? "No site address available"}</div>
                </div>
              );
            })}

            {geocodedSites.map((group) => {
              const isActive = activeSiteId === group.site.id;
              const customer = customers.find(
                (c) => c.id === group.site.customerId,
              );

              return (
                <div
                  key={group.site.id}
                  onClick={() => handleSelectSiteFromList(group.site.id)}
                  style={{
                    backgroundColor: isActive ? "#eff6ff" : "#ffffff",
                    border: `1px solid ${isActive ? "#93c5fd" : "#e2e8f0"}`,
                    borderRadius: "6px",
                    padding: "12px",
                    cursor: "pointer",
                    boxShadow: isActive
                      ? "0 2px 4px rgba(29, 78, 216, 0.08)"
                      : "0 1px 2px rgba(15, 23, 42, 0.02)",
                    transition: "all 120ms ease",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      marginBottom: "4px",
                    }}
                  >
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: "13px",
                        color: "#0f172a",
                      }}
                    >
                      {group.site.name}
                      {group.approximate && (
                        <span style={{ marginLeft: "6px", color: "#a16207", fontSize: "10px" }}>
                          Approximate area
                        </span>
                      )}
                    </div>
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        padding: "1px 6px",
                        borderRadius: "9999px",
                        backgroundColor: group.hasBlocked
                          ? "#fee2e2"
                          : "#eff6ff",
                        color: group.hasBlocked ? "#991b1b" : "#1d4ed8",
                        border: `1px solid ${group.hasBlocked ? "#fecaca" : "#bfdbfe"}`,
                      }}
                    >
                      {group.workOrders.length}{" "}
                      {group.workOrders.length === 1 ? "job" : "jobs"}
                    </span>
                  </div>

                  <div
                    style={{
                      fontSize: "11px",
                      color: "#64748b",
                      marginBottom: "8px",
                      lineHeight: 1.35,
                    }}
                  >
                    {customer ? `${customer.name} • ` : ""}
                    {group.site.address}
                  </div>

                  {/* List of work order chips */}
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                      paddingTop: "6px",
                      borderTop: "1px solid #f1f5f9",
                    }}
                  >
                    {group.workOrders.map((wo) => {
                      const isWoSelected = selectedWoId === wo.id;
                      const tech = technicians.find(
                        (t) => t.id === wo.assignedTechnicianId,
                      );

                      return (
                        <div
                          key={wo.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectWorkOrder(wo);
                          }}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "6px 8px",
                            backgroundColor: isWoSelected
                              ? "#dbeafe"
                              : "#f8fafc",
                            border: `1px solid ${isWoSelected ? "#93c5fd" : "#e2e8f0"}`,
                            borderRadius: "4px",
                            fontSize: "12px",
                            cursor: "pointer",
                          }}
                        >
                          <div style={{ overflow: "hidden" }}>
                            <div
                              style={{
                                display: "flex",
                                gap: "6px",
                                alignItems: "center",
                              }}
                            >
                              <strong
                                style={{ color: "#1d4ed8", fontSize: "11px" }}
                              >
                                {wo.reference}
                              </strong>
                              {wo.blockedState?.isBlocked && (
                                <span
                                  style={{
                                    fontSize: "9px",
                                    fontWeight: 700,
                                    backgroundColor: "#fee2e2",
                                    color: "#991b1b",
                                    padding: "0 4px",
                                    borderRadius: "2px",
                                  }}
                                >
                                  BLOCKED
                                </span>
                              )}
                            </div>
                            <div
                              style={{
                                color: "#334155",
                                fontSize: "11px",
                                textOverflow: "ellipsis",
                                overflow: "hidden",
                                whiteSpace: "nowrap",
                                maxWidth: "180px",
                              }}
                            >
                              {wo.title}
                            </div>
                          </div>

                          <div
                            style={{
                              textAlign: "right",
                              fontSize: "10px",
                              color: "#64748b",
                            }}
                          >
                            <div>{wo.status}</div>
                            <div>
                              {tech ? tech.name.split(" ")[0] : "Unassigned"}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Panel: Interactive Leaflet Map Container */}
          <div
            ref={mapContainerRef}
            data-testid="map-view"
            aria-label="Work order map"
            style={{
              width: "100%",
              height: "100%",
              backgroundColor: "#e5e7eb",
              position: "relative",
              zIndex: 1,
            }}
          >
            {!leafletReady && (
              <div
                role={loadError ? "alert" : "status"}
                style={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 1000,
                  display: "grid",
                  placeContent: "center",
                  gap: "8px",
                  padding: "24px",
                  textAlign: "center",
                  color: "#334155",
                  background: "rgba(248, 250, 252, 0.96)",
                  fontSize: "13px",
                }}
              >
                <strong>
                  {loadError ? "Map unavailable" : "Loading map…"}
                </strong>
                <span>
                  {loadError ||
                    "Map tiles and work order locations will appear here."}
                </span>
              </div>
            )}
          </div>
      </div>
    </div>
  );
}

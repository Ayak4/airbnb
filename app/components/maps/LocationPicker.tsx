"use client";

import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, useMapEvents } from "react-leaflet";
import { IoLocationSharp } from "react-icons/io5";

interface LocationPickerProps {
  latitude: number;
  longitude: number;
  query?: string;
  onChange: (latitude: number, longitude: number) => void;
}

const mapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

function DragReporter({
  onChange,
}: {
  onChange: (latitude: number, longitude: number) => void;
}) {
  useMapEvents({
    moveend(event) {
      const center = event.target.getCenter();
      onChange(Number(center.lat.toFixed(6)), Number(center.lng.toFixed(6)));
    },
  });
  return null;
}

function LeafletPinPicker({ latitude, longitude, onChange }: LocationPickerProps) {
  const [start] = useState({ latitude, longitude });

  return (
    <div className="relative h-[35vh] overflow-hidden rounded-lg">
      <MapContainer
        center={[start.latitude, start.longitude]}
        zoom={15}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <DragReporter onChange={onChange} />
      </MapContainer>
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-full">
        <IoLocationSharp size={42} className="text-rose-600 drop-shadow-md" />
      </div>
    </div>
  );
}

function GooglePinPicker({ latitude, longitude, query, onChange }: LocationPickerProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    let map: {
      addListener: (event: string, handler: () => void) => void;
      getCenter: () => { lat: () => number; lng: () => number } | undefined;
    } | undefined;
    let cancelled = false;

    const ready = window.google?.maps
      ? Promise.resolve()
      : new Promise<void>((resolve, reject) => {
          const existing = document.querySelector<HTMLScriptElement>("script[data-google-maps]");
          if (existing) {
            existing.addEventListener("load", () => resolve(), { once: true });
            existing.addEventListener("error", () => reject(), { once: true });
            return;
          }
          const script = document.createElement("script");
          script.dataset.googleMaps = "true";
          script.src = `https://maps.googleapis.com/maps/api/js?key=${mapsApiKey}&language=vi&region=VN`;
          script.async = true;
          script.onload = () => resolve();
          script.onerror = () => reject();
          document.head.appendChild(script);
        });

    ready
      .then(() => {
        if (cancelled || !mapRef.current || !window.google?.maps) return;

        const initializeMap = (center: { lat: number; lng: number }) => {
          if (cancelled || !mapRef.current || !window.google?.maps) return;
          map = new window.google.maps.Map(mapRef.current, {
            center,
            zoom: 15,
            gestureHandling: "greedy",
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
          });
          map.addListener("idle", () => {
            const mapCenter = map?.getCenter?.();
            if (!mapCenter) return;
            onChangeRef.current(
              Number(mapCenter.lat().toFixed(6)),
              Number(mapCenter.lng().toFixed(6)),
            );
          });
        };

        if (query && window.google.maps.Geocoder) {
          new window.google.maps.Geocoder().geocode(
            { address: query },
            (results, status) => {
              const center = results?.[0]?.geometry.location;
              if (status === "OK" && center) {
                initializeMap({ lat: center.lat(), lng: center.lng() });
                return;
              }
              initializeMap({ lat: latitude, lng: longitude });
            },
          );
          return;
        }

        initializeMap({ lat: latitude, lng: longitude });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
    // The picker remounts when the ward changes. Dragging must not recreate the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (failed) {
    return <LeafletPinPicker latitude={latitude} longitude={longitude} onChange={onChange} />;
  }

  return (
    <div className="relative h-[35vh] overflow-hidden rounded-lg">
      <div ref={mapRef} className="h-full w-full" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-full">
        <IoLocationSharp size={42} className="text-rose-600 drop-shadow-md" />
      </div>
    </div>
  );
}

const LocationPicker = (props: LocationPickerProps) =>
  mapsApiKey ? <GooglePinPicker {...props} /> : <LeafletPinPicker {...props} />;

export default LocationPicker;

declare global {
  interface Window {
    google?: {
      maps: {
        Geocoder?: new () => {
          geocode: (
            request: { address: string },
            callback: (
              results: Array<{
                geometry: {
                  location: { lat: () => number; lng: () => number };
                };
              }> | null,
              status: string,
            ) => void,
          ) => void;
        };
        Map: new (
          element: HTMLElement,
          options: Record<string, unknown>,
        ) => {
          addListener: (event: string, handler: () => void) => void;
          getCenter: () => { lat: () => number; lng: () => number } | undefined;
        };
      };
    };
  }
}

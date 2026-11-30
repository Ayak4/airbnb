"use client";

import { IoNavigateOutline } from "react-icons/io5";
import {
  googleMapsDirectionsUrl,
  googleMapsEmbedUrl,
  googleMapsSearchUrl,
} from "@/app/libs/googleMaps";

interface ListingMapProps {
  latitude: number;
  longitude: number;
}

const ListingMap = ({ latitude, longitude }: ListingMapProps) => {
  return (
    <div className="flex flex-col gap-3">
      <iframe
        title="Vị trí trên Google Maps"
        src={googleMapsEmbedUrl(latitude, longitude)}
        className="h-[35vh] w-full rounded-lg border-0"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
      />
      <div className="flex flex-wrap gap-2">
        <a
          href={googleMapsDirectionsUrl(latitude, longitude)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-full bg-emerald-900 px-4 py-2 text-sm font-semibold text-white"
        >
          <IoNavigateOutline size={18} />
          Chỉ đường
        </a>
        <a
          href={googleMapsSearchUrl(latitude, longitude)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-neutral-300 px-4 py-2 text-sm font-semibold"
        >
          Mở Google Maps
        </a>
      </div>
    </div>
  );
};

export default ListingMap;

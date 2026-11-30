"use client";

import { useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MdApartment, MdOutlineTravelExplore } from "react-icons/md";
import {
  parseSearchMode,
  SEARCH_MODE,
  SearchMode,
} from "@/app/constants/listing";

const modes: {
  id: SearchMode;
  label: string;
  icon: typeof MdApartment;
}[] = [
  { id: SEARCH_MODE.RENTAL, label: "Tìm trọ", icon: MdApartment },
  { id: SEARCH_MODE.TRAVEL, label: "Du lịch", icon: MdOutlineTravelExplore },
];

const SearchModeToggle = () => {
  const router = useRouter();
  const params = useSearchParams();
  const activeMode = parseSearchMode(params?.get("mode"));

  const onSelect = useCallback(
    (mode: SearchMode) => {
      const nextQuery = new URLSearchParams(params?.toString());
      nextQuery.set("mode", mode);
      nextQuery.delete("category");
      nextQuery.delete("minPrice");
      nextQuery.delete("maxPrice");

      if (mode === SEARCH_MODE.RENTAL) {
        nextQuery.delete("startDate");
        nextQuery.delete("endDate");
        nextQuery.delete("guestCount");
      }

      const queryString = nextQuery.toString();
      router.push(queryString ? `/?${queryString}` : "/");
    },
    [params, router]
  );

  return (
    <div className="flex flex-row items-center justify-center gap-2 mb-3">
      {modes.map((item) => {
        const Icon = item.icon;
        const selected = activeMode === item.id;

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            className={`
              flex flex-row items-center gap-2 px-4 py-2 text-sm font-semibold
              rounded-full transition border
              ${
                selected
                  ? "bg-emerald-900 text-white border-emerald-900"
                  : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400"
              }
            `}
          >
            <Icon size={18} />
            {item.label}
          </button>
        );
      })}
    </div>
  );
};

export default SearchModeToggle;

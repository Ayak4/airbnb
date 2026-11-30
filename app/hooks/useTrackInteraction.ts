import { useCallback } from "react";

export function useTrackInteraction() {
  const track = useCallback(
    async (listingId: string, type: "view" | "favorite" | "booking") => {
      try {
        await fetch("/api/interactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ listingId, type }),
        });
      } catch (err) {
        // Không block UI nếu track lỗi
        console.error("Track interaction failed:", err);
      }
    },
    []
  );

  return track;
}
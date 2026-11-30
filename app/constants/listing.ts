export const LISTING_TYPE = {
  RENTAL_ROOM: "rental_room",
  HOMESTAY: "homestay",
  HOTEL: "hotel",
} as const;

export type ListingType = (typeof LISTING_TYPE)[keyof typeof LISTING_TYPE];

export const SEARCH_MODE = {
  RENTAL: "rental",
  TRAVEL: "travel",
} as const;

export type SearchMode = (typeof SEARCH_MODE)[keyof typeof SEARCH_MODE];

export const LISTING_TYPE_OPTIONS: {
  value: ListingType;
  label: string;
  description: string;
  searchMode: SearchMode;
  priceUnit: "month" | "night";
}[] = [
  {
    value: LISTING_TYPE.RENTAL_ROOM,
    label: "Phòng trọ",
    description: "Cho thuê dài hạn, giá theo tháng, điện nước riêng.",
    searchMode: SEARCH_MODE.RENTAL,
    priceUnit: "month",
  },
  {
    value: LISTING_TYPE.HOMESTAY,
    label: "Homestay",
    description: "Nghỉ dưỡng ngắn ngày, giá theo đêm.",
    searchMode: SEARCH_MODE.TRAVEL,
    priceUnit: "night",
  },
  {
    value: LISTING_TYPE.HOTEL,
    label: "Khách sạn",
    description: "Phòng khách sạn, giá theo đêm, có chính sách huỷ.",
    searchMode: SEARCH_MODE.TRAVEL,
    priceUnit: "night",
  },
];

export const CANCELLATION_POLICIES = [
  {
    value: "flexible",
    label: "Linh hoạt",
    description: "Hoàn tiền đầy đủ nếu huỷ trước 24 giờ nhận phòng.",
  },
  {
    value: "moderate",
    label: "Trung bình",
    description: "Hoàn tiền đầy đủ nếu huỷ trước 5 ngày.",
  },
  {
    value: "strict",
    label: "Nghiêm ngặt",
    description: "Hoàn 50% nếu huỷ trước 7 ngày. Sau đó không hoàn.",
  },
] as const;

export function parseSearchMode(mode?: string | null): SearchMode {
  return mode === SEARCH_MODE.RENTAL ? SEARCH_MODE.RENTAL : SEARCH_MODE.TRAVEL;
}

export function normalizeListingType(type?: string | null): ListingType {
  if (
    type === LISTING_TYPE.RENTAL_ROOM ||
    type === LISTING_TYPE.HOMESTAY ||
    type === LISTING_TYPE.HOTEL
  ) {
    return type;
  }
  return LISTING_TYPE.HOMESTAY;
}

export function isRentalType(type?: string | null) {
  return normalizeListingType(type) === LISTING_TYPE.RENTAL_ROOM;
}

export function listingTypesForMode(mode: SearchMode): ListingType[] {
  return mode === SEARCH_MODE.RENTAL
    ? [LISTING_TYPE.RENTAL_ROOM]
    : [LISTING_TYPE.HOMESTAY, LISTING_TYPE.HOTEL];
}

export function priceUnitForType(type?: string | null): "month" | "night" {
  return isRentalType(type) ? "month" : "night";
}

export function priceSuffix(type?: string | null) {
  return isRentalType(type) ? "/ tháng" : "/ đêm";
}

export function listingTypeLabel(type?: string | null) {
  const normalized = normalizeListingType(type);
  return (
    LISTING_TYPE_OPTIONS.find((option) => option.value === normalized)?.label ??
    "Homestay"
  );
}

export function cancellationLabel(policy?: string | null) {
  return (
    CANCELLATION_POLICIES.find((item) => item.value === policy)?.label ??
    "Trung bình"
  );
}

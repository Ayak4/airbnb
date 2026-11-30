export const ROOM_BED_TYPES = [
  { value: "single", label: "Giường đơn" },
  { value: "double", label: "Giường đôi" },
  { value: "queen", label: "Giường Queen" },
  { value: "king", label: "Giường King" },
] as const;

export const MAX_ROOM_TYPE_INVENTORY = 10000;

export type RoomBedType = (typeof ROOM_BED_TYPES)[number]["value"];

export function isRoomBedType(value: unknown): value is RoomBedType {
  return ROOM_BED_TYPES.some((bedType) => bedType.value === value);
}

export function roomBedTypeLabel(value?: string | null) {
  return ROOM_BED_TYPES.find((bedType) => bedType.value === value)?.label;
}

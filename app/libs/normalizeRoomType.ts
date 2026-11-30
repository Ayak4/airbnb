import {
  isRoomBedType,
  MAX_ROOM_TYPE_INVENTORY,
} from "@/app/constants/roomType";
import { parseVndToNumber } from "@/app/libs/formatVnd";

export interface NormalizedRoomType {
  id?: string;
  name: string;
  description: string;
  price: number;
  imageSrcs: string[];
  bedType: string;
  bedCount: number;
  bathroomCount: number;
  totalRooms: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeRoomType(value: unknown): NormalizedRoomType | null {
  if (!isRecord(value)) {
    return null;
  }

  const roomType = value;
  const name = typeof roomType.name === "string" ? roomType.name.trim() : "";
  const description =
    typeof roomType.description === "string" ? roomType.description.trim() : "";
  const price = parseVndToNumber(roomType.price);
  const imageSrcs = Array.isArray(roomType.imageSrcs)
    ? roomType.imageSrcs.filter(
        (imageSrc): imageSrc is string =>
          typeof imageSrc === "string" && imageSrc.trim().length > 0,
      )
    : [];
  const bedType = roomType.bedType ?? "double";
  const bedCount = Number(roomType.bedCount ?? 1);
  const bathroomCount = Number(roomType.bathroomCount ?? 1);
  const totalRooms = Number(roomType.totalRooms ?? 1);
  const id = roomType.id;

  if (
    !name ||
    !description ||
    price <= 0 ||
    imageSrcs.length === 0 ||
    !isRoomBedType(bedType) ||
    !Number.isInteger(bedCount) ||
    bedCount < 1 ||
    bedCount > 10 ||
    !Number.isInteger(bathroomCount) ||
    bathroomCount < 0 ||
    bathroomCount > 10 ||
    !Number.isInteger(totalRooms) ||
    totalRooms < 1 ||
    totalRooms > MAX_ROOM_TYPE_INVENTORY ||
    (id !== undefined && (typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)))
  ) {
    return null;
  }

  return {
    ...(typeof id === "string" ? { id } : {}),
    name,
    description,
    price,
    imageSrcs,
    bedType,
    bedCount,
    bathroomCount,
    totalRooms,
  };
}

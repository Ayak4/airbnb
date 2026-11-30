import { Listing } from "@prisma/client";
import {
  normalizeListingType,
  priceUnitForType,
} from "@/app/constants/listing";

export function serializeListing<T extends Listing>(listing: T) {
  const listingType = normalizeListingType(listing.listingType);
  const reviewCount = listing.reviewCount ?? 0;
  const ratingSum = listing.ratingSum ?? 0;

  return {
    ...listing,
    createdAt: listing.createdAt.toISOString(),
    imageSrcs: listing.imageSrcs ?? [listing.imageSrc],
    isAvailable: listing.isAvailable ?? true,
    listingType,
    priceUnit: listing.priceUnit ?? priceUnitForType(listingType),
    embedding: listing.embedding ?? [],
    electricityPrice: listing.electricityPrice ?? null,
    waterPrice: listing.waterPrice ?? null,
    deposit: listing.deposit ?? null,
    cancellationPolicy: listing.cancellationPolicy ?? null,
    ratingAverage:
      reviewCount > 0 && ratingSum > 0 ? ratingSum / reviewCount : null,
    reviewCount,
    roomTypes: "roomTypes" in listing && Array.isArray(listing.roomTypes)
      ? listing.roomTypes.map((roomType) => ({
          ...roomType,
          totalRooms: roomType.totalRooms ?? listing.roomCount ?? 1,
          createdAt: roomType.createdAt.toISOString(),
        }))
      : [],
  };
}

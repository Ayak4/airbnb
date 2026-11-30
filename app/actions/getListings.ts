import { Prisma, Listing } from "@prisma/client";
import prisma from "@/app/libs/prismadb";
import {
  listingTypesForMode,
  parseSearchMode,
  SEARCH_MODE,
} from "@/app/constants/listing";
import { serializeListing } from "@/app/libs/serializeListing";

export interface IListingsParams {
  userId?: string;
  guestCount?: number;
  roomCount?: number;
  bathroomCount?: number;
  minPrice?: string;
  maxPrice?: string;
  startDate?: string;
  endDate?: string;
  locationValue?: string;
  province?: string;
  district?: string;
  ward?: string;
  lat?: number;
  lng?: number;
  radius?: number;
  category?: string;
  mode?: string;
  listingType?: string;
}

export default async function getListings(params: IListingsParams) {
  try {
    const {
      userId,
      roomCount,
      guestCount,
      bathroomCount,
      minPrice,
      maxPrice,
      locationValue,
      province,
      district,
      ward,
      lat,
      lng,
      radius,
      category,
      startDate,
      endDate,
      mode,
      listingType,
    } = params;

    const searchMode = parseSearchMode(mode);
    const query: Prisma.ListingWhereInput = {};

    if (userId) {
      query.userId = userId;
    } else if (listingType) {
      query.listingType = listingType;
    } else if (searchMode === SEARCH_MODE.RENTAL) {
      query.listingType = { in: listingTypesForMode(searchMode) };
    } else {
      query.AND = [
        {
          OR: [
            { listingType: { in: listingTypesForMode(searchMode) } },
            { listingType: { isSet: false } },
          ],
        },
      ];
    }

    if (!userId) {
      const existingFilters = Array.isArray(query.AND)
        ? query.AND
        : query.AND
          ? [query.AND]
          : [];
      query.AND = [
        { status: "approved" },
        ...existingFilters,
      ];
    }

    if (category) {
      query.category = {
        has: category,
      };
    }

    if (roomCount) {
      query.roomCount = {
        gte: +roomCount,
      };
    }
    if (guestCount) {
      query.guestCount = {
        gte: +guestCount,
      };
    }
    if (bathroomCount) {
      query.bathroomCount = {
        gte: +bathroomCount,
      };
    }
    const minimumPrice = Number(minPrice);
    const maximumPrice = Number(maxPrice);
    const hasMinimumPrice = Number.isSafeInteger(minimumPrice) && minimumPrice >= 0;
    const hasMaximumPrice = Number.isSafeInteger(maximumPrice) && maximumPrice >= 0;
    if (hasMinimumPrice || hasMaximumPrice) {
      query.price = {
        ...(hasMinimumPrice ? { gte: minimumPrice } : {}),
        ...(hasMaximumPrice ? { lte: maximumPrice } : {}),
      };
    }
    if (province || locationValue) {
      query.province = province || locationValue;
    }
    if (district) {
      query.district = district;
    }
    if (ward) {
      query.ward = ward;
    }

    if (startDate && endDate && searchMode === SEARCH_MODE.TRAVEL) {
      query.NOT = {
        reservations: {
          some: {
            OR: [
              {
                endDate: { gte: startDate },
                startDate: { lte: startDate },
              },
              {
                startDate: { lte: endDate },
                endDate: { gte: endDate },
              },
            ],
          },
        },
      };
    }

    const latitude = Number(lat);
    const longitude = Number(lng);
    const radiusKm = Math.min(Math.max(Number(radius) || 10, 0.1), 500);
    const hasGeoSearch = Number.isFinite(latitude) && Number.isFinite(longitude);

    if (hasGeoSearch) {
      const geoQuery: Record<string, Prisma.InputJsonValue> = {};
      if (province || locationValue) geoQuery.province = province || locationValue || "";
      if (district) geoQuery.district = district;
      if (ward) geoQuery.ward = ward;
      if (listingType) geoQuery.listingType = listingType;
      geoQuery.$or = [
        { status: "approved" },
        { status: { $exists: false } },
      ];
      if (category) geoQuery.category = { $in: [category] };
      if (roomCount) geoQuery.roomCount = { $gte: Number(roomCount) };
      if (guestCount) geoQuery.guestCount = { $gte: Number(guestCount) };
      if (bathroomCount) geoQuery.bathroomCount = { $gte: Number(bathroomCount) };
      if (hasMinimumPrice || hasMaximumPrice) {
        geoQuery.price = {
          ...(hasMinimumPrice ? { $gte: minimumPrice } : {}),
          ...(hasMaximumPrice ? { $lte: maximumPrice } : {}),
        };
      }

      const commandResult = await prisma.$runCommandRaw({
        aggregate: process.env.MONGO_LISTING_COLLECTION || "Listing",
        pipeline: [
          {
            $geoNear: {
              near: {
                type: "Point",
                coordinates: [longitude, latitude],
              },
              key: "location",
              distanceField: "distanceMeters",
              maxDistance: radiusKm * 1000,
              spherical: true,
              query: geoQuery,
            },
          },
          { $sort: { createdAt: -1 } },
        ],
        cursor: {},
      });

      const rawListings = (commandResult as {
        cursor?: { firstBatch?: Array<Record<string, unknown>> };
      }).cursor?.firstBatch || [];
      const listings = rawListings.map((listing) => ({
        ...listing,
        id: typeof listing._id === "string" ? listing._id : String(listing._id),
        createdAt: new Date(String(listing.createdAt)),
      }));

      return listings.map((listing) =>
        serializeListing(listing as unknown as Listing)
      );
    }

    const listings = await prisma.listing.findMany({
      where: query,
      include: {
        roomTypes: {
          select: {
            id: true,
            name: true,
            price: true,
            imageSrcs: true,
            description: true,
            bedType: true,
            bedCount: true,
            bathroomCount: true,
            totalRooms: true,
            listingId: true,
            createdAt: true,
          },
          orderBy: { price: "asc" },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return listings.map(serializeListing);
  } catch (error: unknown) {
    throw new Error(error instanceof Error ? error.message : String(error));
  }
}

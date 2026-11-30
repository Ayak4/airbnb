import prisma from "@/app/libs/prismadb";
import { serializeListing } from "@/app/libs/serializeListing";

interface IParams {
  listingId?: string;
}

export default async function getListingById(params: IParams) {
  try {
    const { listingId } = params;

    const listing = await prisma.listing.findFirst({
      where: {
        id: listingId,
      },
      include: {
        user: true,
        roomTypes: {
          orderBy: { price: "asc" },
        },
        reviews: {
          take: 10,
          orderBy: { createdAt: "desc" },
          include: {
            user: {
              select: { name: true, image: true },
            },
          },
        },
      },
    });

    if (!listing) {
      return null;
    }

    const { user, ...listingData } = listing;
    const { hashedPassword: _hashedPassword, ...publicUser } = user;
    const serializedRoomTypes = listingData.roomTypes.map((roomType) => ({
      ...roomType,
      createdAt: roomType.createdAt.toISOString(),
    }));
    const serializedReviews = listingData.reviews.map(
      ({ user: reviewer, ...review }) => ({
        ...review,
        createdAt: review.createdAt.toISOString(),
        reviewer,
      }),
    );

    return {
      ...serializeListing(listingData),
      roomTypes: serializedRoomTypes,
      reviews: serializedReviews,
      user: {
        ...publicUser,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
        emailVerified: user.emailVerified?.toISOString() || null,
      },
    };
  } catch (error: unknown) {
    throw new Error(error instanceof Error ? error.message : String(error));
  }
}

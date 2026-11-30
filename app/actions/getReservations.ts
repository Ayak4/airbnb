import { Prisma } from "@prisma/client";
import prisma from "@/app/libs/prismadb";
import { serializeListing } from "@/app/libs/serializeListing";

interface IParams {
  listingId?: string;
  userId?: string;
  authorId?: string;
}

export default async function getReservations(params: IParams) {
  try {
    const { listingId, userId, authorId } = params;

    const query: Prisma.ReservationWhereInput = {
      ...(listingId ? { listingId } : {}),
      ...(userId ? { userId } : {}),
      ...(authorId ? { listing: { userId: authorId } } : {}),
    };
    const reservations = await prisma.reservation.findMany({
      where: query,
      include: {
        listing: true,
        review: true,
        user: {
          select: {
            name: true,
            phone: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return reservations.map((reservation) => ({
      ...reservation,
      createdAt: reservation.createdAt.toISOString(),
      startDate: reservation.startDate.toISOString(),
      endDate: reservation.endDate.toISOString(),
      checkedInAt: reservation.checkedInAt?.toISOString() ?? null,
      review: reservation.review
        ? {
            ...reservation.review,
            createdAt: reservation.review.createdAt.toISOString(),
          }
        : null,
      ...(authorId
        ? { guest: { name: reservation.user.name, phone: reservation.user.phone } }
        : {}),
      listing: serializeListing(reservation.listing),
    }));
  } catch (error: unknown) {
    throw new Error(error instanceof Error ? error.message : String(error));
  }
}

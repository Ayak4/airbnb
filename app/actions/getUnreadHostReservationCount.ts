import prisma from "@/app/libs/prismadb";

export default async function getUnreadHostReservationCount(hostId: string) {
  return prisma.reservation.count({
    where: {
      listing: { userId: hostId },
      OR: [
        { hostViewedAt: null },
        { hostViewedAt: { isSet: false } },
      ],
    },
  });
}

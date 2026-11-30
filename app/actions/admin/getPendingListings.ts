import prisma from "@/app/libs/prismadb";

export default async function getPendingListings() {
  return prisma.listing.findMany({
    where: { status: "pending" },
    orderBy: { createdAt: "desc" },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
  });
}

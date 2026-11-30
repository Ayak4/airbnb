const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const collection = process.env.MONGO_LISTING_COLLECTION || "Listing";

async function main() {
  await prisma.$runCommandRaw({
    createIndexes: collection,
    indexes: [
      {
        key: { location: "2dsphere" },
        name: "listing_location_2dsphere",
      },
    ],
  });

  console.log(`Created 2dsphere index on ${collection}.location`);

  await prisma.$runCommandRaw({
    createIndexes: "Review",
    indexes: [
      {
        key: { reservationId: 1 },
        name: "Review_reservationId_key",
        unique: true,
      },
      {
        key: { listingId: 1, createdAt: 1 },
        name: "Review_listingId_createdAt_idx",
      },
    ],
  });

  console.log("Created review uniqueness and listing lookup indexes");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
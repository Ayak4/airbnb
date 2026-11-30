const fs = require("node:fs");
const path = require("node:path");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const collection = process.env.MONGO_LISTING_COLLECTION || "Listing";
const mappingPath = process.env.LISTING_LOCATION_MAPPING
  ? path.resolve(process.env.LISTING_LOCATION_MAPPING)
  : path.join(__dirname, "seed-listing-locations.json");
const mappings = JSON.parse(fs.readFileSync(mappingPath, "utf8"));
const fallback = {
  province: "Thành phố Hà Nội",
  district: "Quận Hoàn Kiếm",
  ward: "Phường Hàng Bạc",
  latitude: 21.0341,
  longitude: 105.8516,
};

function locationDocument(location) {
  return {
    province: location.province,
    district: location.district,
    ward: location.ward,
    latitude: location.latitude,
    longitude: location.longitude,
    location: {
      type: "Point",
      coordinates: [location.longitude, location.latitude],
    },
  };
}

async function updateByLegacyValue(legacyValue, location) {
  const result = await prisma.$runCommandRaw({
    update: collection,
    updates: [
      {
        q: {
          locationValue: legacyValue,
          $or: [
            { location: { $exists: false } },
            { location: null },
          ],
        },
        u: { $set: locationDocument(location) },
        multi: true,
      },
    ],
  });
  return result;
}

async function main() {
  for (const [legacyValue, location] of Object.entries(mappings)) {
    await updateByLegacyValue(legacyValue, location);
  }

  const fallbackResult = await prisma.$runCommandRaw({
    update: collection,
    updates: [
      {
        q: {
          $or: [
            { location: { $exists: false } },
            { location: null },
          ],
        },
        u: { $set: locationDocument(fallback) },
        multi: true,
      },
    ],
  });

  console.log(`Seeded listing locations in ${collection}.`);
  console.log("Unmapped listings use the Hanoi test fallback:", fallbackResult);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

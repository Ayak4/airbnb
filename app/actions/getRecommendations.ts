import prisma from "@/app/libs/prismadb";
import getCurrentUser from "./getCurrentUser";
import {
  listingTypesForMode,
  normalizeListingType,
  parseSearchMode,
} from "@/app/constants/listing";
import { serializeListing } from "@/app/libs/serializeListing";

export default async function getRecommendations(mode?: string) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) return [];

    const searchMode = parseSearchMode(mode);
    const allowedTypes = listingTypesForMode(searchMode);

    const allListings = await prisma.listing.findMany({
      include: { reputationScore: true },
    });

    const scopedListings = allListings.filter((listing) =>
      allowedTypes.includes(normalizeListingType(listing.listingType))
    );

    if (!scopedListings.length) return [];

    const allInteractions = await prisma.userInteraction.findMany({
      select: { userId: true, listingId: true, type: true },
    });

    const reputationScores: Record<string, number> = {};
    scopedListings.forEach((listing) => {
      reputationScores[listing.id] = listing.reputationScore?.overallScore ?? 0.5;
    });

    const ML_URL = process.env.ML_SERVICE_URL ?? "http://localhost:8000";

    const mlResponse = await fetch(`${ML_URL}/recommend/hybrid`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: currentUser.id,
        listings: scopedListings.map((listing) => ({
          id: listing.id,
          price: listing.price,
          capacity: listing.guestCount,
          bedrooms: listing.roomCount,
          bathrooms: listing.bathroomCount,
          listingType: normalizeListingType(listing.listingType),
          amenities: listing.category ?? [],
        })),
        interactions: allInteractions,
        reputationScores,
        topK: 10,
      }),
    });

    if (!mlResponse.ok) {
      console.error("ML service responded with:", mlResponse.status);
      return [];
    }

    const { recommendations } = (await mlResponse.json()) as {
      recommendations: { listingId: string; score: number }[];
    };

    if (!recommendations?.length) return [];

    const recommendedIds = recommendations.map((r) => r.listingId);

    const recommendedListings = await prisma.listing.findMany({
      where: { id: { in: recommendedIds } },
    });

    const scoreMap = Object.fromEntries(
      recommendations.map((r) => [r.listingId, r.score])
    );

    return recommendedListings
      .sort((a, b) => (scoreMap[b.id] ?? 0) - (scoreMap[a.id] ?? 0))
      .map(serializeListing);
  } catch (error) {
    console.error("ML_RECOMMENDATION_ERROR", error);
    return [];
  }
}

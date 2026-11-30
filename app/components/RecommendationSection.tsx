import getRecommendations from "@/app/actions/getRecommendations";
import getCurrentUser from "@/app/actions/getCurrentUser";
import RecommendationCarousel from "./RecommendationCarousel";

interface RecommendationSectionProps {
  mode?: string;
}

export default async function RecommendationSection({
  mode,
}: RecommendationSectionProps) {
  const currentUser = await getCurrentUser();
  if (!currentUser) return null;

  const recommendations = await getRecommendations(mode);
  if (!recommendations.length) return null;

  return (
    <div className="mt-10 mb-8">
      <h2 className="mb-4 text-2xl font-semibold">Gợi ý cho bạn</h2>

      <RecommendationCarousel
        recommendations={recommendations}
        currentUser={currentUser}
      />
    </div>
  );
}

import ClientOnly from "./components/ClientOnly";
import Container from "./components/Container";
import EmptyState from "./components/EmptyState";
import getListings, { IListingsParams } from "./actions/getListings";
import ListingCard from "./components/listings/ListingCard";
import getCurrentUser from "./actions/getCurrentUser";
import RecommendationSection from "./components/RecommendationSection";
import { parseSearchMode, SEARCH_MODE } from "./constants/listing";

interface HomeProps {
  searchParams: IListingsParams;
}

const Home = async ({ searchParams }: HomeProps) => {
  const params = await searchParams;
  const listings = await getListings(params);
  const currentUser = await getCurrentUser();
  const mode = parseSearchMode(params.mode);

  if (listings.length === 0) {
    return (
      <ClientOnly>
        <Container>
          <RecommendationSection mode={params.mode} />
        </Container>
        <EmptyState showReset />
      </ClientOnly>
    );
  }

  return (
    <ClientOnly>
      <Container>
        <div>
          <RecommendationSection mode={params.mode} />

          <div className="mt-10 mb-4">
            <h2 className="text-2xl font-semibold">
              {mode === SEARCH_MODE.RENTAL
                ? "Phòng trọ đang cho thuê"
                : "Khám phá homestay & khách sạn"}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {listings.map((listing) => {
              return (
                <ListingCard
                  currentUser={currentUser}
                  key={listing.id}
                  data={listing}
                />
              );
            })}
          </div>
        </div>
      </Container>
    </ClientOnly>
  );
};

export default Home;

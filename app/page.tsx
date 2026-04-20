import ClientOnly from "./components/ClientOnly";
import Container from "./components/Container";
import EmptyState from "./components/EmptyState";
import getListings, { IListingsParams } from "./actions/getListings";
import ListingCard from "./components/listings/ListingCard";
import getCurrentUser from "./actions/getCurrentUser";



interface HomeProps {
  searchParams: IListingsParams;
}
  const Home = async ( { searchParams }: HomeProps) => {
  const params = await searchParams; // Await searchParams
  const listings = await getListings(params);
  const currentUser = await getCurrentUser();
  if (listings.length === 0) {
    return (
      <ClientOnly>
        <EmptyState showReset />
      </ClientOnly>
    );
  }
  return (
<ClientOnly>
  <Container>
    <div className="grid grid-cols-1 gap-8 pt-24 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 ">
     {listings.map((listing) =>  {
      return (
        <ListingCard
        currentUser={currentUser}
        key={listing.id}
        data={listing}
        />
      )
     })}
    </div>
  </Container>
</ClientOnly>
  );
}

export default Home;

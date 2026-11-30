import EmptyState from "@/app/components/EmptyState";
import ClientOnly from "@/app/components/ClientOnly";
import getCurrentUser from "@/app/actions/getCurrentUser";
import getFavoriteListings from "@/app/actions/getFavoriteListings";
import FavoritesClient from "./FavoritesClient";

const ListingsPage = async () => {
    const currentUser = await getCurrentUser();
    const listings = await getFavoriteListings();
    if (listings.length === 0) {
        return (
            <ClientOnly>
                <EmptyState
                    title="Chưa có chỗ yêu thích"
                    subtitle="Bấm trái tim trên tin đăng để lưu lại."
                />
            </ClientOnly>
        )
    }
    return (
        <ClientOnly>
            <FavoritesClient
                listings={listings}
                currentUser={currentUser}
            />
        </ClientOnly>
    )
    
}
export default ListingsPage;
import EmptyState from "../components/EmptyState";

import ClientOnly from "../components/ClientOnly";
import PropertiesClient from "./PropertiesClient";
import getCurrentUser from "../actions/getCurrentUser";
import getListings from "../actions/getListings";
import getUnreadHostReservationCount from "../actions/getUnreadHostReservationCount";
import { isHostRole } from "../constants/account";

const PropertiesPage = async () => {
    
    const currentUser = await getCurrentUser();

    if (!currentUser) {
        return (
            <ClientOnly>
                <EmptyState
                    title="Bạn chưa đăng nhập"
                    subtitle="Đăng nhập bằng tài khoản Người cho thuê để xem tin của bạn."
                />
            </ClientOnly>
        )
    }

    if (!isHostRole(currentUser.role)) {
        return (
            <ClientOnly>
                <EmptyState
                    title="Trang dành cho người cho thuê"
                    subtitle="Dùng tài khoản Người cho thuê để quản lý tin đăng và đặt chỗ từ khách."
                />
            </ClientOnly>
        )
    }

    const [listings, unreadBookingCount] = await Promise.all([
        getListings({ userId: currentUser.id }),
        getUnreadHostReservationCount(currentUser.id),
    ]);

    return (
        <ClientOnly>
            <PropertiesClient
                listings={listings}
                unreadBookingCount={unreadBookingCount}
            />
        </ClientOnly>
    )
}

export default PropertiesPage;
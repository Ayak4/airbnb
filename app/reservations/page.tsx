import EmptyState from "../components/EmptyState";
import ClientOnly from "../components/ClientOnly";
import getCurrentUser from "../actions/getCurrentUser";
import getReservations from "../actions/getReservations";
import ReservationsClient from "./ReservationsClient";
import { isHostRole } from "../constants/account";

const ReservationsPage = async () => {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
        return (
            <ClientOnly>
                <EmptyState
                    title="Bạn chưa đăng nhập"
                    subtitle="Đăng nhập để xem đặt chỗ từ khách."
                />
            </ClientOnly>
        )
    }

    if (!isHostRole(currentUser.role)) {
        return (
            <ClientOnly>
                <EmptyState
                    title="Trang dành cho người cho thuê"
                    subtitle="Chỉ chủ nhà mới xem được các lượt đặt trên tin của mình."
                />
            </ClientOnly>
        )
    }

    const reservations = await getReservations({
        authorId: currentUser.id
    });

    if (reservations.length === 0) {
        return (
            <ClientOnly>
                <EmptyState
                    title="Chưa có đặt chỗ"
                    subtitle="Khi khách đặt tin của bạn, danh sách sẽ hiện ở đây."
                />
            </ClientOnly>
        )
    }

    return (
        <ClientOnly>
            <ReservationsClient
                reservations={reservations}
            />
               
        </ClientOnly>
    )
}

export default ReservationsPage;
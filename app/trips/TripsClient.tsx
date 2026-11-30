"use client";

import { SafeReservation, SafeUser } from "@/app/types";
import Container from "../components/Container";
import Heading from "../components/Heading";
import { useRouter } from "next/navigation";
import { useState, useCallback } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import ListingCard from "../components/listings/ListingCard";
import { isBefore, startOfDay } from "date-fns";
import { IoStar } from "react-icons/io5";

interface StayReviewFormProps {
    reservationId: string;
    router: ReturnType<typeof useRouter>;
}

const StayReviewForm: React.FC<StayReviewFormProps> = ({
    reservationId,
    router,
}) => {
    const [rating, setRating] = useState(0);
    const [comment, setComment] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const onSubmit = async () => {
        if (rating < 1 || isSubmitting) {
            return;
        }

        setIsSubmitting(true);
        try {
            await axios.post("/api/reviews", { reservationId, rating, comment });
            toast.success("Cảm ơn bạn đã đánh giá chỗ ở.");
            router.refresh();
        } catch (error: unknown) {
            const message = axios.isAxiosError(error)
                ? error.response?.data?.error
                : null;
            toast.error(typeof message === "string" ? message : "Không gửi được đánh giá.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="rounded-xl border border-neutral-200 p-4">
            <p className="font-semibold">Đánh giá chỗ ở</p>
            <p className="mt-1 text-sm text-neutral-500">
                Chọn số sao; bình luận là tùy chọn.
            </p>
            <div className="mt-3 flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                    <button
                        key={star}
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => setRating(star)}
                        aria-label={`Đánh giá ${star} sao`}
                        aria-pressed={rating === star}
                        className="rounded p-1 transition hover:scale-110 disabled:opacity-50"
                    >
                        <IoStar
                            size={26}
                            className={star <= rating ? "text-amber-500" : "text-neutral-300"}
                        />
                    </button>
                ))}
            </div>
            <textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                maxLength={1000}
                placeholder="Chia sẻ trải nghiệm của bạn (không bắt buộc)"
                className="mt-3 min-h-20 w-full rounded-lg border border-neutral-300 p-3 text-sm outline-none focus:border-black"
                disabled={isSubmitting}
            />
            <button
                type="button"
                onClick={onSubmit}
                disabled={rating < 1 || isSubmitting}
                className="mt-3 w-full rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
            >
                {isSubmitting ? "Đang gửi..." : "Gửi đánh giá"}
            </button>
        </div>
    );
};

interface TripsClientProps {
    reservations: SafeReservation[],
    currentUser?: SafeUser | null;   
}

const TripsClient: React.FC<TripsClientProps> = ({
    reservations,
    currentUser
}) => {
    const router = useRouter();
    const [deletingId, setDeletingId] = useState('');

    const onCancel = useCallback((id: string) => {
        setDeletingId(id);

        axios.delete(`/api/reservations/${id}`)
        .then(() => {
            toast.success("Đã hủy đặt chỗ.");
            router.refresh();
        })
        .catch((error) => {
            toast.error(error?.response?.data?.error);
        })
        .finally(() => {
            setDeletingId('');
        })
        
    },[router]);

    return ( 
        <Container>
            <Heading
            title="Chuyến đi"
            subtitle="Những chỗ bạn đã đặt và sắp ở"
            />
            <div
            className="grid grid-cols-1 gap-8 mt-10 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"

            >
            {reservations.map((reservation) => (
                <div key={reservation.id} className="flex flex-col gap-3">
                    <ListingCard
                    data={reservation.listing}
                    reservation={reservation}
                    actionId={reservation.id}
                    onAction={onCancel}
                    disabled={deletingId === reservation.id}
                    actionLabel="Hủy đặt chỗ"
                    currentUser={currentUser}
                    />
                    {reservation.bookingCode && (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                            <p className="text-xs text-emerald-800">Mã vé đặt chỗ</p>
                            <p className="mt-1 break-all font-bold tracking-wide text-emerald-950">
                                {reservation.bookingCode}
                            </p>
                        </div>
                    )}
                    <p className={`rounded-lg px-3 py-2 text-sm font-medium ${
                        reservation.status === "pending"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-emerald-50 text-emerald-800"
                    }`}>
                        {reservation.status === "pending"
                            ? "Đang chờ chủ nhà xác nhận"
                            : reservation.checkedInAt
                                ? "Đã nhận phòng"
                                : "Chủ nhà đã xác nhận đặt phòng"}
                    </p>
                    {reservation.review ? (
                        <div className="rounded-xl border border-neutral-200 p-4">
                            <p className="font-semibold">Bạn đã đánh giá</p>
                            <div className="mt-2 flex items-center gap-1 text-amber-500">
                                <IoStar />
                                <span className="font-semibold">{reservation.review.rating}/5</span>
                            </div>
                            {reservation.review.comment && (
                                <p className="mt-2 text-sm text-neutral-600">
                                    {reservation.review.comment}
                                </p>
                            )}
                        </div>
                    ) : reservation.status !== "pending" && reservation.checkedInAt &&
                      isBefore(
                          startOfDay(new Date(reservation.endDate)),
                          startOfDay(new Date()),
                      ) ? (
                        <StayReviewForm reservationId={reservation.id} router={router} />
                    ) : reservation.status !== "pending" && isBefore(
                            startOfDay(new Date(reservation.endDate)),
                            startOfDay(new Date()),
                        ) ? (
                            <p className="rounded-xl border border-neutral-200 p-4 text-sm text-neutral-500">
                                Chỉ có thể đánh giá sau khi chủ nhà xác nhận bạn đã nhận phòng.
                            </p>
                        ) : null}
                </div>
            ))}
            </div>
        </Container>
     );
}
 
export default TripsClient;
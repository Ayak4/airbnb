"use client";

import { SafeListing } from "@/app/types";
import Container from "../components/Container";
import Heading from "../components/Heading";
import { useRouter } from "next/navigation";
import { useState, useCallback } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import Image from "next/image";
import Link from "next/link";
import Button from "../components/Button";
import useRentModal from "../hooks/useRentModal";
import { listingTypeLabel, priceSuffix } from "../constants/listing";
import { formatVndAmount } from "../libs/formatVnd";

interface PropertiesClientProps {
    listings: SafeListing[];
    unreadBookingCount: number;
}

const PropertiesClient: React.FC<PropertiesClientProps> = ({
    listings,
    unreadBookingCount,
}) => {
    const router = useRouter();
    const [deletingId, setDeletingId] = useState('');
    const [availabilityUpdatingId, setAvailabilityUpdatingId] = useState('');
    const rentModal = useRentModal();

    const onCancel = useCallback((id: string) => {
        setDeletingId(id);

        axios.delete(`/api/listings/${id}`)
        .then(() => {
            toast.success("Đã xóa tin đăng.");
            router.refresh();
        })
        .catch((error) => {
            toast.error(error?.response?.data?.error);
        })
        .finally(() => {
            setDeletingId('');
        })
        
    },[router]);

    const onToggleAvailability = useCallback(async (id: string, isAvailable: boolean) => {
        setAvailabilityUpdatingId(id);
        try {
            await axios.patch(`/api/listings/${id}`, { isAvailable: !isAvailable });
            toast.success(isAvailable ? "Đã đánh dấu hết phòng." : "Đã mở lại phòng.");
            router.refresh();
        } catch (error: unknown) {
            const message = axios.isAxiosError(error)
                ? error.response?.data?.error
                : null;
            toast.error(typeof message === "string" ? message : "Không cập nhật được trạng thái phòng.");
        } finally {
            setAvailabilityUpdatingId('');
        }
    }, [router]);

    return ( 
        <Container>
            <Heading
            title="Quản lý chỗ ở"
            subtitle="Theo dõi tin đăng, tình trạng nhận khách và các lượt đặt phòng."
            />
            <div className="mt-8 flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="font-semibold text-neutral-900">Đặt chỗ từ khách</p>
                    <p className="mt-1 text-sm text-neutral-500">
                        {unreadBookingCount > 0
                            ? `${unreadBookingCount} lượt đặt mới chưa xem`
                            : "Xem và quản lý các lượt khách đã đặt chỗ ở của bạn."}
                    </p>
                </div>
                <Link
                    href="/reservations"
                    className="inline-flex items-center justify-center rounded-lg bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800"
                >
                    Mở danh sách đặt chỗ
                    {unreadBookingCount > 0 && (
                        <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-xs text-emerald-900">
                            {unreadBookingCount}
                        </span>
                    )}
                </Link>
            </div>
            {listings.length === 0 ? (
                <div className="flex min-h-[45vh] flex-col items-center justify-center gap-4 text-center">
                    <p className="text-neutral-500">
                        Bạn chưa đăng tin nào.
                    </p>
                    <Button label="Đăng chỗ ở đầu tiên" onClick={() => rentModal.onOpen()} />
                </div>
            ) : (
                <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
                    {listings.map((listing) => (
                        <article
                            key={listing.id}
                            className="overflow-hidden rounded-xl border border-neutral-200 bg-white"
                        >
                            <div className="flex flex-col sm:flex-row">
                                <div className="relative h-52 shrink-0 sm:h-auto sm:w-52">
                                    <Image
                                        src={listing.imageSrc}
                                        alt={listing.title}
                                        fill
                                        className="object-cover"
                                    />
                                </div>
                                <div className="flex min-w-0 flex-1 flex-col gap-3 p-5">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <h2 className="line-clamp-2 text-lg font-semibold text-neutral-900">
                                                {listing.title}
                                            </h2>
                                            <p className="mt-1 text-sm text-neutral-500">
                                                {listingTypeLabel(listing.listingType)} · {listing.district}, {listing.province ?? "Chưa cập nhật"}
                                            </p>
                                        </div>
                                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                            listing.status === "approved"
                                                ? "bg-emerald-50 text-emerald-800"
                                                : listing.status === "rejected"
                                                    ? "bg-red-50 text-red-700"
                                                    : "bg-amber-50 text-amber-800"
                                        }`}>
                                            {listing.status === "approved"
                                                ? "Đã duyệt"
                                                : listing.status === "rejected"
                                                    ? "Cần chỉnh sửa"
                                                    : "Chờ duyệt"}
                                        </span>
                                    </div>
                                    <p className="text-sm font-semibold text-neutral-900">
                                        {formatVndAmount(listing.price)} {priceSuffix(listing.listingType)}
                                    </p>
                                    <p className={`text-sm font-medium ${listing.isAvailable ? "text-emerald-700" : "text-neutral-500"}`}>
                                        {listing.isAvailable ? "Đang nhận đặt chỗ" : "Đã tạm ngừng nhận khách"}
                                    </p>
                                    <div className="mt-auto flex flex-wrap gap-2 pt-2">
                                        <button
                                            type="button"
                                            onClick={() => rentModal.onOpen(listing)}
                                            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-semibold transition hover:bg-neutral-50"
                                        >
                                            Chỉnh sửa
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => router.push(`/listings/${listing.id}`)}
                                            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-semibold transition hover:bg-neutral-50"
                                        >
                                            Xem tin
                                        </button>
                                        <button
                                            type="button"
                                            disabled={availabilityUpdatingId === listing.id}
                                            onClick={() => onToggleAvailability(listing.id, listing.isAvailable)}
                                            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-semibold transition hover:bg-neutral-50 disabled:opacity-50"
                                        >
                                            {availabilityUpdatingId === listing.id
                                                ? "Đang cập nhật..."
                                                : listing.isAvailable
                                                    ? "Tạm ngừng nhận khách"
                                                    : "Mở nhận đặt chỗ"}
                                        </button>
                                        <button
                                            type="button"
                                            disabled={deletingId === listing.id}
                                            onClick={() => onCancel(listing.id)}
                                            className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                                        >
                                            {deletingId === listing.id ? "Đang xóa..." : "Xóa tin"}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            )}
        </Container>
     );
}
 
export default PropertiesClient;
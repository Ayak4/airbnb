"use client";

import {toast} from "react-hot-toast";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { SafeReservation } from "@/app/types";
import Heading from "@/app/components/Heading";
import Container from "@/app/components/Container";
import Image from "next/image";
import Link from "next/link";
import { isBefore, startOfDay } from "date-fns";
import { formatVndAmount } from "@/app/libs/formatVnd";
import { format } from "date-fns";

const isCheckInWindowOpen = (reservation: SafeReservation) => {
    const today = startOfDay(new Date());
    const start = startOfDay(new Date(reservation.startDate));
    const end = startOfDay(new Date(reservation.endDate));
    return !isBefore(today, start) && isBefore(today, end);
};

const isCheckInWindowClosed = (reservation: SafeReservation) =>
    !isBefore(
        startOfDay(new Date()),
        startOfDay(new Date(reservation.endDate)),
    );

interface ReservationsClientProps {
    reservations: SafeReservation[];
}

const ReservationsClient: React.FC<ReservationsClientProps> = ({
    reservations
}) => {

    const router = useRouter();
    const [deletingId, setDeletingId] = useState('');
    const [confirmingId, setConfirmingId] = useState('');
    const [checkingInId, setCheckingInId] = useState('');

    useEffect(() => {
        let mounted = true;
        fetch("/api/reservations/notifications", { method: "POST" })
            .then((response) => {
                if (!response.ok) {
                    throw new Error("Không thể cập nhật trạng thái thông báo đặt chỗ.");
                }
                if (mounted) {
                    window.dispatchEvent(new Event("host-booking-notifications-read"));
                }
            })
            .catch((error: unknown) => {
                console.error("Failed to mark host booking notifications as read", error);
                toast.error("Không cập nhật được thông báo đặt chỗ.");
            });

        return () => {
            mounted = false;
        };
    }, []);
    
    const onCancel = useCallback((id: string) => {
        setDeletingId(id);
    
        axios.delete(`/api/reservations/${id}`)
        .then(() => {
            toast.success("Đã hủy đặt chỗ của khách.");
            router.refresh();
        })
        .catch(() => {
            toast.error("Không hủy được. Bạn thử lại nhé.");
        })
        .finally(() => {
            setDeletingId('');
        })
            
        },[router]);

        const onConfirm = useCallback(async (reservationId: string) => {
            setConfirmingId(reservationId);
            try {
                const response = await axios.post<{
                    emailConfigured?: boolean;
                    emailSent?: boolean;
                }>(`/api/reservations/${reservationId}/confirm`);
                toast.success("Đã xác nhận đặt phòng.");
                if (response.data.emailSent) {
                    toast.success("Đã gửi email xác nhận cho khách.");
                } else if (response.data.emailConfigured === false) {
                    toast.error("Gmail chưa được cấu hình; khách chưa nhận email.");
                } else {
                    toast.error("Không gửi được email xác nhận cho khách.");
                }
                router.refresh();
            } catch (error: unknown) {
                const message = axios.isAxiosError(error)
                    ? error.response?.data?.error
                    : null;
                toast.error(typeof message === "string" ? message : "Không xác nhận được đặt phòng.");
            } finally {
                setConfirmingId('');
            }
        }, [router]);

        const onCheckIn = useCallback(async (reservationId: string) => {
            setCheckingInId(reservationId);
            try {
                await axios.post(`/api/reservations/${reservationId}/check-in`);
                toast.success("Đã xác nhận khách nhận phòng.");
                router.refresh();
            } catch (error: unknown) {
                const message = axios.isAxiosError(error)
                    ? error.response?.data?.error
                    : null;
                toast.error(typeof message === "string" ? message : "Không xác nhận được check-in.");
            } finally {
                setCheckingInId('');
            }
        }, [router]);

    return ( 
    <Container>
        <Heading 
        title="Đặt chỗ từ khách"
        subtitle="Thông tin khách, lịch lưu trú và thao tác quản lý từng lượt đặt."
        />
        <div
        className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2"
        >
        {reservations.map((reservation) => (
            <article key={reservation.id} className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
                <div className="flex flex-col sm:flex-row">
                    <div className="relative h-48 shrink-0 sm:h-auto sm:w-44">
                        <Image
                            src={reservation.listing.imageSrc}
                            alt={reservation.listing.title}
                            fill
                            className="object-cover"
                        />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-3 p-5">
                        <div>
                            <h2 className="font-semibold text-neutral-900">{reservation.listing.title}</h2>
                            <p className="mt-1 text-sm text-neutral-500">
                                Khách: {reservation.guest?.name || "Người thuê"}
                            </p>
                            {reservation.guest?.phone && (
                                <a
                                    href={`tel:${reservation.guest.phone}`}
                                    className="mt-1 inline-block text-sm font-medium text-emerald-800 hover:underline"
                                >
                                    {reservation.guest.phone}
                                </a>
                            )}
                        </div>
                        <div className="space-y-1 text-sm text-neutral-700">
                            <p>
                                Lưu trú: {format(new Date(reservation.startDate), "dd/MM/yyyy")} –{" "}
                                {format(new Date(reservation.endDate), "dd/MM/yyyy")}
                            </p>
                            {reservation.roomTypeName && <p>Loại phòng: {reservation.roomTypeName}</p>}
                            <p className="font-semibold">Tổng tiền: {formatVndAmount(reservation.totalPrice)}</p>
                        </div>
                        <p className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${
                            reservation.status === "pending"
                                ? "bg-amber-50 text-amber-800"
                                : "bg-emerald-50 text-emerald-800"
                        }`}>
                            {reservation.status === "pending" ? "Chờ xác nhận" : "Đã xác nhận"}
                        </p>
                        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                            <Link
                                href={`/listings/${reservation.listing.id}`}
                                className="rounded-lg border border-neutral-300 px-3 py-2 text-sm font-semibold transition hover:bg-neutral-50"
                            >
                                Xem tin
                            </Link>
                            <button
                                type="button"
                                onClick={() => onCancel(reservation.id)}
                                disabled={deletingId === reservation.id || Boolean(reservation.checkedInAt)}
                                className="rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {deletingId === reservation.id ? "Đang hủy..." : "Hủy đặt chỗ"}
                            </button>
                        </div>
                        {reservation.status === "pending" ? (
                            <button
                                type="button"
                                onClick={() => onConfirm(reservation.id)}
                                disabled={confirmingId === reservation.id}
                                className="w-full rounded-lg bg-black px-3 py-2 text-sm font-semibold text-white transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {confirmingId === reservation.id ? "Đang xác nhận..." : "Xác nhận đặt phòng"}
                            </button>
                        ) : (
                            reservation.checkedInAt ? (
                                <p className="rounded-lg bg-emerald-50 px-3 py-2 text-center text-sm font-medium text-emerald-800">
                                    Khách đã nhận phòng
                                </p>
                            ) : isCheckInWindowOpen(reservation) ? (
                                <button
                                    type="button"
                                    onClick={() => onCheckIn(reservation.id)}
                                    disabled={checkingInId === reservation.id}
                                    className="w-full rounded-lg border border-emerald-700 px-3 py-2 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-50 disabled:opacity-50"
                                >
                                    {checkingInId === reservation.id
                                        ? "Đang xác nhận..."
                                        : "Xác nhận khách đã nhận phòng"}
                                </button>
                            ) : isCheckInWindowClosed(reservation) ? (
                                <p className="rounded-lg border border-neutral-200 px-3 py-2 text-center text-sm text-neutral-500">
                                    Đã qua thời gian nhận phòng mà chưa xác nhận check-in.
                                </p>
                            ) : (
                                <p className="rounded-lg border border-neutral-200 px-3 py-2 text-center text-sm text-neutral-500">
                                    Có thể xác nhận check-in từ ngày nhận phòng.
                                </p>
                            )
                        )}
                    </div>
                </div>
            </article>
        ))}

        </div>
    </Container> 
    );
}
 
export default ReservationsClient;
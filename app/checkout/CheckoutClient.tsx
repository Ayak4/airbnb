"use client";

import axios from "axios";
import { differenceInCalendarDays, format } from "date-fns";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { toast } from "react-hot-toast";
import { SafeListing, SafeRoomType, SafeUser } from "@/app/types";
import Container from "@/app/components/Container";
import Heading from "@/app/components/Heading";
import { CANCELLATION_POLICIES, priceSuffix } from "@/app/constants/listing";
import { formatVndAmount } from "@/app/libs/formatVnd";

interface BookingResult {
  bookingCode: string;
  emailConfigured: boolean;
  emailSent: boolean;
}

interface CheckoutClientProps {
  listing: SafeListing & { user: SafeUser };
  currentUser: SafeUser;
  startDate: string;
  endDate: string;
  roomType: SafeRoomType | null;
  isRental: boolean;
}

const CheckoutClient: React.FC<CheckoutClientProps> = ({
  listing,
  currentUser,
  startDate,
  endDate,
  roomType,
  isRental,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);
  const start = new Date(startDate);
  const end = new Date(endDate);
  const nights = differenceInCalendarDays(end, start);
  const unitPrice = roomType?.price ?? listing.price;
  const totalPrice = isRental ? listing.price : unitPrice * nights;
  const cancellationPolicy = CANCELLATION_POLICIES.find(
    (policy) => policy.value === listing.cancellationPolicy,
  );

  const onConfirm = async () => {
    if (isSubmitting) return;

    setIsSubmitting(true);
    try {
      const response = await axios.post<BookingResult>("/api/reservations", {
        listingId: listing.id,
        startDate,
        endDate,
        roomTypeId: roomType?.id,
      });
      setBookingResult(response.data);
      toast.success("Đã gửi yêu cầu đặt chỗ.");
    } catch (error: unknown) {
      const message = axios.isAxiosError(error)
        ? error.response?.data?.error
        : null;
      toast.error(
        typeof message === "string"
          ? message
          : "Không gửi được yêu cầu đặt chỗ. Vui lòng thử lại.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (bookingResult) {
    return (
      <Container>
        <div className="mx-auto max-w-2xl rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-800">
              ✓
            </div>
            <h1 className="mt-4 text-2xl font-semibold">
              Đã gửi yêu cầu đặt chỗ
            </h1>
            <p className="mt-2 text-sm text-neutral-600">
              Yêu cầu đang chờ chủ nhà xác nhận. Đây chưa phải xác nhận thanh toán.
            </p>
          </div>

          <div className="mt-6 rounded-xl bg-emerald-50 p-5 text-center">
            <p className="text-sm text-emerald-900">Mã vé đặt chỗ</p>
            <p className="mt-1 break-all text-2xl font-bold tracking-wider text-emerald-950">
              {bookingResult.bookingCode}
            </p>
          </div>

          <p className="mt-4 text-center text-sm text-neutral-600">
            {bookingResult.emailSent
              ? `Đã gửi vé đến ${currentUser.email}.`
              : bookingResult.emailConfigured
                ? "Chưa gửi được email. Mã vé vẫn được lưu trong Chuyến đi."
                : "Email chưa được cấu hình; mã vé vẫn được lưu trong Chuyến đi."}
          </p>

          <Link
            href="/trips"
            className="mt-6 flex h-11 w-full items-center justify-center rounded-lg bg-emerald-900 text-sm font-semibold text-white transition hover:bg-emerald-800"
          >
            Xem chuyến đi
          </Link>
        </div>
      </Container>
    );
  }

  return (
    <Container>
      <div className="mx-auto max-w-4xl">
        <Heading
          title="Xem lại đặt chỗ"
          subtitle="Kiểm tra thông tin và chi phí trước khi gửi yêu cầu cho chủ nhà."
        />
        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-[1.2fr_0.8fr]">
          <section className="rounded-2xl border border-neutral-200 bg-white p-5">
            <div className="flex gap-4">
              <div className="relative h-28 w-32 shrink-0 overflow-hidden rounded-xl">
                <Image
                  src={listing.imageSrc}
                  alt={listing.title}
                  fill
                  sizes="128px"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0">
                <h2 className="font-semibold">{listing.title}</h2>
                <p className="mt-1 text-sm text-neutral-500">
                  {listing.district}, {listing.province ?? "Chưa cập nhật"}
                </p>
                {roomType && (
                  <p className="mt-2 text-sm text-neutral-700">
                    Loại phòng: {roomType.name}
                  </p>
                )}
              </div>
            </div>

            <hr className="my-5" />
            <h3 className="font-semibold">Thời gian lưu trú</h3>
            <div className="mt-3 flex justify-between gap-4 text-sm">
              <span>Nhận phòng</span>
              <span className="font-medium">{format(start, "dd/MM/yyyy")}</span>
            </div>
            <div className="mt-2 flex justify-between gap-4 text-sm">
              <span>Trả phòng</span>
              <span className="font-medium">{format(end, "dd/MM/yyyy")}</span>
            </div>
            {!isRental && (
              <p className="mt-2 text-sm text-neutral-500">
                {nights} đêm
              </p>
            )}

            <hr className="my-5" />
            <h3 className="font-semibold">Thông tin người đặt</h3>
            <p className="mt-2 text-sm text-neutral-700">
              {currentUser.name || "Người thuê"}
            </p>
            <p className="text-sm text-neutral-500">{currentUser.email}</p>
            <p className="text-sm text-neutral-500">
              Vé đặt chỗ sẽ được gửi đến email tài khoản này.
            </p>
          </section>

          <aside className="h-fit rounded-2xl border border-neutral-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Chi tiết giá</h2>
            <div className="mt-4 flex justify-between gap-4 text-sm">
              <span>
                {formatVndAmount(unitPrice)} {priceSuffix(listing.listingType)}
                {!isRental && ` × ${nights} đêm`}
              </span>
              <span>{formatVndAmount(totalPrice)}</span>
            </div>
            {isRental && listing.deposit != null && (
              <p className="mt-2 text-sm text-neutral-500">
                Tiền cọc {formatVndAmount(listing.deposit)} chưa bao gồm trong
                tiền thuê tháng đầu.
              </p>
            )}
            <hr className="my-4" />
            <div className="flex justify-between gap-4 font-semibold">
              <span>{isRental ? "Tiền thuê tháng đầu" : "Tổng cộng"}</span>
              <span>{formatVndAmount(totalPrice)}</span>
            </div>

            <div className="mt-5 rounded-lg bg-neutral-50 p-3 text-sm">
              <p className="font-semibold">Chính sách hủy</p>
              <p className="mt-1 text-neutral-600">
                {cancellationPolicy
                  ? `${cancellationPolicy.label}: ${cancellationPolicy.description}`
                  : "Chủ nhà chưa cung cấp chính sách hủy riêng."}
              </p>
            </div>

            <p className="mt-4 text-xs text-neutral-500">
              Chưa thu tiền tại bước này. Yêu cầu cần được chủ nhà xác nhận.
            </p>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isSubmitting}
              className="mt-4 h-11 w-full rounded-lg bg-emerald-900 px-4 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? "Đang gửi yêu cầu..." : "Xác nhận đặt chỗ"}
            </button>
            <Link
              href={`/listings/${listing.id}`}
              className="mt-3 flex h-10 w-full items-center justify-center rounded-lg border border-neutral-300 text-sm font-semibold transition hover:bg-neutral-50"
            >
              Quay lại chỗ ở
            </Link>
          </aside>
        </div>
      </div>
    </Container>
  );
};

export default CheckoutClient;

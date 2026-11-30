"use client";

import { SafeUser, SafeListing, SafeReservation } from "@/app/types";
import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import { format } from "date-fns";
import Image from "next/image";
import HeartButton from "../HeartButton";
import Button from "../Button";
import { useTrackInteraction } from "@/app/hooks/useTrackInteraction";
import {
  listingTypeLabel,
  priceSuffix,
} from "@/app/constants/listing";
import { formatVndAmount, formatVndRange } from "@/app/libs/formatVnd";
import { IoStar } from "react-icons/io5";

interface ListingCardProps {
  data: SafeListing;
  reservation?: SafeReservation;
  onAction?: (id: string) => void;
  disabled?: boolean;
  actionLabel?: string;
  actionId?: string;
  currentUser?: SafeUser | null;
  showStatus?: boolean;
  onToggleAvailability?: (id: string, isAvailable: boolean) => void;
  availabilityDisabled?: boolean;
  onEdit?: (listing: SafeListing) => void;
}

const ListingCard: React.FC<ListingCardProps> = ({
  data,
  reservation,
  onAction,
  disabled,
  actionLabel,
  actionId = "",
  currentUser,
  showStatus = false,
  onToggleAvailability,
  availabilityDisabled = false,
  onEdit,
}) => {
  const router = useRouter();
  const handleCancel = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();

      if (disabled) {
        return;
      }
      onAction?.(actionId!);
    },
    [onAction, actionId, disabled]
  );

  const handleToggleAvailability = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      if (!availabilityDisabled) {
        onToggleAvailability?.(actionId, data.isAvailable);
      }
    },
    [actionId, availabilityDisabled, data.isAvailable, onToggleAvailability]
  );

  const handleEdit = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      onEdit?.(data);
    },
    [data, onEdit],
  );

  const price = useMemo(() => {
    if (reservation) {
      return reservation.totalPrice;
    }
    return data.price;
  }, [reservation, data.price]);

  const priceLabel = useMemo(() => {
    if (!data.roomTypes?.length || reservation) {
      return formatVndAmount(price);
    }

    const prices = data.roomTypes.map((roomType) => roomType.price);
    return formatVndRange(Math.min(...prices), Math.max(...prices));
  }, [data.roomTypes, price, reservation]);
  const hasReviews = data.reviewCount > 0 && data.ratingAverage != null;

  const reservationDate = useMemo(() => {
    if (!reservation) {
      return null;
    }

    const start = new Date(reservation.startDate);
    const end = new Date(reservation.endDate);

    return `${format(start, "PP")} - ${format(end, "PP")}`;
  }, [reservation]);

  const track = useTrackInteraction();

  return (
    <div
      onClick={() => {
        track(data.id, "view");
        router.push(`/listings/${data.id}`);
      }}
      className="col-span-1 cursor-pointer group"
    >
      <div className="flex flex-col w-full gap-2 ">
        <div className="relative w-full overflow-hidden aspect-square rounded-xl">
          <Image
            fill
            alt="Listing"
            src={data.imageSrc}
            className="object-cover w-full h-full transition group-hover:scale-110"
          />
          <div className="absolute px-2 py-1 text-xs font-semibold bg-white rounded-full top-3 left-3">
            {listingTypeLabel(data.listingType)}
          </div>
          <div className="absolute bottom-3 left-3 flex flex-wrap gap-2">
            <div
              className={`rounded-full px-2 py-1 text-xs font-semibold ${
                data.isAvailable
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-red-100 text-red-800"
              }`}
            >
              {data.isAvailable ? "Còn phòng" : "Hết phòng"}
            </div>
            {showStatus && (
              <div className="rounded-full bg-white px-2 py-1 text-xs font-semibold">
                {data.status === "approved"
                  ? "Đã duyệt"
                  : data.status === "rejected"
                    ? "Cần chỉnh sửa"
                    : "Đang chờ duyệt"}
              </div>
            )}
          </div>
          <div className="absolute top-3 right-3">
            <HeartButton listingId={data.id} currentUser={currentUser} />
          </div>
        </div>
        <div className="text-lg font-semibold">
          {data.district}, {data.province ?? "Chưa cập nhật"}
        </div>
        <div className="font-light text-neutral-500">
          {reservationDate ||
            (Array.isArray(data.category)
              ? data.category.join(" | ")
              : data.category)}
        </div>
        <div className="flex items-center gap-1 text-sm">
          <IoStar className={hasReviews ? "text-amber-500" : "text-neutral-400"} />
          {hasReviews ? (
            <>
              <span className="font-semibold">{data.ratingAverage?.toFixed(1)}</span>
              <span className="text-neutral-500">
                ({data.reviewCount} đánh giá)
              </span>
            </>
          ) : (
            <span className="text-neutral-500">Chưa có đánh giá</span>
          )}
        </div>
        <div className="flex flex-row items-center gap-1">
          <div className="font-semibold">{priceLabel}</div>
          {!reservation && (
            <div className="font-light">{priceSuffix(data.listingType)}</div>
          )}
        </div>

        {onToggleAvailability && (
          <button
            type="button"
            disabled={availabilityDisabled}
            onClick={handleToggleAvailability}
            className={`w-full rounded-lg border px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
              data.isAvailable
                ? "border-red-200 text-red-700 hover:bg-red-50"
                : "border-emerald-200 text-emerald-800 hover:bg-emerald-50"
            }`}
          >
            {availabilityDisabled
              ? "Đang cập nhật..."
              : data.isAvailable
                ? "Đánh dấu hết phòng"
                : "Mở lại phòng"}
          </button>
        )}

        {onEdit && (
          <button
            type="button"
            onClick={handleEdit}
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-semibold transition hover:bg-neutral-50"
          >
            Chỉnh sửa tin
          </button>
        )}

        {onAction && actionLabel && (
          <Button
            disabled={disabled}
            small
            label={actionLabel}
            onClick={handleCancel}
          />
        )}
      </div>
    </div>
  );
};

export default ListingCard;

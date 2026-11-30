"use client";

import { SafeUser, SafeListing, SafeReservation, SafeRoomType } from "@/app/types";
import { Range } from "react-date-range";
import {
  rentalCategories,
  travelCategories,
} from "@/app/components/navbar/Categories";
import Container from "@/app/components/Container";
import ListingHead from "@/app/components/listings/ListingHead";
import ListingInfo from "@/app/components/listings/ListingInfo";
import useLoginModal from "@/app/hooks/useLoginModal";
import { useRouter } from "next/navigation";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  differenceInCalendarDays,
  format,
  startOfDay,
} from "date-fns";
import { useState, useCallback, useMemo, useEffect } from "react";
import Image from "next/image";
import { toast } from "react-hot-toast";
import ListingReservation from "@/app/components/listings/ListingReservation";
import ListingReviews from "@/app/components/listings/ListingReviews";
import { isRentalType } from "@/app/constants/listing";
import { isHostRole } from "@/app/constants/account";
import { formatVndAmount } from "@/app/libs/formatVnd";
import { IoCallOutline, IoChatbubbleEllipsesOutline, IoNavigateOutline } from "react-icons/io5";
import { googleMapsDirectionsUrl } from "@/app/libs/googleMaps";
import { roomBedTypeLabel } from "@/app/constants/roomType";
import ReportActions from "@/app/components/ReportActions";

const initialDateRange = {
  startDate: new Date(),
  endDate: new Date(),
  key: "selection",
};

interface ListenClientProps {
  reservations?: SafeReservation[];
  listing: SafeListing & {
    user: SafeUser;
  };
  currentUser?: SafeUser | null;
}

interface RoomTypeSelectorProps {
  roomTypes: SafeRoomType[];
  selectedRoomTypeId?: string;
  onSelect: (roomTypeId: string) => void;
}

const RoomTypeSelector: React.FC<RoomTypeSelectorProps> = ({
  roomTypes,
  selectedRoomTypeId,
  onSelect,
}) => (
  <section className="flex flex-col gap-4">
    <div>
      <h2 className="text-xl font-semibold">Chọn loại phòng</h2>
      <p className="text-sm text-neutral-500">
        Giá hiển thị theo từng phòng, tính trên mỗi đêm.
      </p>
    </div>
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      {roomTypes.map((roomType) => (
        <button
          type="button"
          key={roomType.id}
          onClick={() => onSelect(roomType.id)}
          className={`flex gap-4 rounded-xl border p-3 text-left transition ${
            selectedRoomTypeId === roomType.id
              ? "border-black"
              : "border-neutral-200"
          }`}
        >
          {roomType.imageSrcs[0] && (
            <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-lg">
              <Image
                fill
                src={roomType.imageSrcs[0]}
                alt={roomType.name}
                className="object-cover"
              />
            </div>
          )}
          <div className="min-w-0">
            <div className="font-semibold">{roomType.name}</div>
            <div className="mt-1 text-xs font-medium text-neutral-600">
              Tổng {roomType.totalRooms ?? 1} phòng hạng này
            </div>
            {(roomType.bedType || roomType.bathroomCount != null) && (
              <div className="mt-1 text-xs font-medium text-neutral-600">
                {roomType.bedType && roomType.bedCount != null && (
                  <span>
                    {roomType.bedCount} {roomBedTypeLabel(roomType.bedType)?.toLowerCase()}
                  </span>
                )}
                {roomType.bedType && roomType.bathroomCount != null && " · "}
                {roomType.bathroomCount != null &&
                  (roomType.bathroomCount === 0
                    ? "WC dùng chung"
                    : `${roomType.bathroomCount} WC riêng`)}
              </div>
            )}
            <div className="mt-1 line-clamp-2 text-sm text-neutral-500">
              {roomType.description}
            </div>
            <div className="mt-2 font-semibold">{formatVndAmount(roomType.price)} / đêm</div>
          </div>
        </button>
      ))}
    </div>
  </section>
);

const ListenClient: React.FC<ListenClientProps> = ({
  reservations = [],
  listing,
  currentUser,
}) => {
  const loginModal = useLoginModal();
  const router = useRouter();
  const rental = isRentalType(listing.listingType);
  const canBook = currentUser?.id !== listing.user.id && !isHostRole(currentUser?.role);
  const [isLoading, setIsLoading] = useState(false);
  const roomTypes = listing.roomTypes ?? [];
  const [selectedRoomTypeId, setSelectedRoomTypeId] = useState<string | undefined>(
    roomTypes[0]?.id
  );
  const selectedRoomType = roomTypes.find(
    (roomType) => roomType.id === selectedRoomTypeId
  );
  const roomTypeInventory = Math.max(
    1,
    selectedRoomType?.totalRooms ?? listing.roomCount ?? 1,
  );
  const disabledDates = useMemo(() => {
    const occupancyByDate = new Map<string, { date: Date; count: number }>();
    const relevantReservations = selectedRoomTypeId
      ? reservations.filter(
          (reservation) =>
            reservation.roomTypeId === selectedRoomTypeId ||
            reservation.roomTypeId == null,
        )
      : reservations;

    relevantReservations.forEach((reservation) => {
      const start = startOfDay(new Date(reservation.startDate));
      const end = addDays(startOfDay(new Date(reservation.endDate)), -1);
      if (end < start) {
        return;
      }

      eachDayOfInterval({ start, end }).forEach((date) => {
        const key = format(date, "yyyy-MM-dd");
        const occupancy = occupancyByDate.get(key);
        occupancyByDate.set(key, {
          date,
          count: (occupancy?.count ?? 0) + 1,
        });
      });
    });

    return Array.from(occupancyByDate.values())
      .filter((occupancy) =>
        selectedRoomTypeId ? occupancy.count >= roomTypeInventory : true,
      )
      .map((occupancy) => occupancy.date);
  }, [reservations, roomTypeInventory, selectedRoomTypeId]);

  const selectedPrice = selectedRoomType?.price ?? listing.price;
  const [totalPrice, setTotalPrice] = useState(selectedPrice);
  const [dateRange, setDateRange] = useState<Range>(initialDateRange);
  const [isOpeningConversation, setIsOpeningConversation] = useState(false);

  const onMessageHost = useCallback(async () => {
    if (!currentUser) {
      loginModal.onOpen();
      return;
    }
    if (isHostRole(currentUser.role)) {
      toast.error("Tài khoản Người cho thuê không nhắn với tư cách khách. Hãy dùng tài khoản Người thuê.");
      return;
    }
    if (currentUser.id === listing.user.id || isOpeningConversation) {
      return;
    }

    setIsOpeningConversation(true);
    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId: listing.id }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Không thể mở cuộc trò chuyện.");
      }
      router.push(`/messages?conversationId=${result.conversationId}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Không thể mở cuộc trò chuyện."
      );
    } finally {
      setIsOpeningConversation(false);
    }
  }, [currentUser, isOpeningConversation, listing.id, listing.user.id, loginModal, router]);

  const onCreateReservation = useCallback(() => {
    if (!listing.isAvailable) {
      toast.error("Chỗ ở hiện đã hết phòng.");
      return;
    }

    if (!currentUser) {
      return loginModal.onOpen();
    }

    const startDate = dateRange.startDate ?? new Date();
    const endDate = rental
      ? addMonths(startDate, 1)
      : dateRange.endDate ?? startDate;
    if (!rental && differenceInCalendarDays(endDate, startDate) < 1) {
      toast.error("Vui lòng chọn ngày nhận phòng và trả phòng.");
      return;
    }

    const query = new URLSearchParams({
      listingId: listing.id,
      startDate: startDate.toISOString(),
      endDate: endDate.toISOString(),
    });
    if (selectedRoomType?.id) {
      query.set("roomTypeId", selectedRoomType.id);
    }

    setIsLoading(true);
    router.push(`/checkout?${query.toString()}`);
  }, [dateRange, listing.id, listing.isAvailable, router, currentUser, loginModal, rental, selectedRoomType]);

  useEffect(() => {
    if (rental) {
      setTotalPrice(listing.price);
      return;
    }

    if (dateRange.startDate && dateRange.endDate) {
      const dayCount = differenceInCalendarDays(
        dateRange.endDate,
        dateRange.startDate
      );

      if (dayCount && selectedPrice) {
        setTotalPrice(dayCount * selectedPrice);
      } else {
        setTotalPrice(selectedPrice);
      }
    }
  }, [dateRange, listing.price, rental, selectedPrice]);

  const category = useMemo(() => {
    const pool = rental ? rentalCategories : travelCategories;
    return pool.find((item) => listing.category.includes(item.label));
  }, [listing.category, rental]);

  return (
    <Container>
      <div className="max-w-screen-lg mx-auto">
        <div className="flex flex-col gap-6">
          <ListingHead
            title={listing.title}
            imageSrc={listing.imageSrc}
            imageSrcs={listing.imageSrcs}
            province={listing.province ?? "Chưa cập nhật"}
            district={listing.district}
            id={listing.id}
            listingType={listing.listingType}
            currentUser={currentUser}
            ratingAverage={listing.ratingAverage}
            reviewCount={listing.reviewCount}
          />
          {currentUser?.id !== listing.user.id && (
            <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold">Liên hệ chỗ cho thuê</p>
                <p className="text-sm text-neutral-500">
                  Nhắn tin hoặc gọi {listing.user.name || "chủ nhà"}.
                  {listing.user.phone ? ` ${listing.user.phone}` : " Chủ nhà chưa để số điện thoại."}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onMessageHost}
                  disabled={isOpeningConversation || isHostRole(currentUser?.role)}
                  aria-label="Nhắn tin cho chủ nhà"
                  title="Nhắn tin"
                  className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-neutral-300 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <IoChatbubbleEllipsesOutline size={22} />
                </button>
                <a
                  href={googleMapsDirectionsUrl(listing.latitude, listing.longitude)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Chỉ đường tới chỗ ở"
                  title="Chỉ đường"
                  className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-neutral-300 transition hover:bg-neutral-50"
                >
                  <IoNavigateOutline size={22} />
                </a>
                {listing.user.phone ? (
                  <a
                    href={`tel:${listing.user.phone}`}
                    aria-label="Gọi chủ nhà"
                    title="Gọi"
                    className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-900 text-white transition hover:opacity-90"
                  >
                    <IoCallOutline size={22} />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    aria-label="Chủ nhà chưa có số điện thoại"
                    title="Chưa có số điện thoại"
                    className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-neutral-200 text-neutral-300"
                  >
                    <IoCallOutline size={22} />
                  </button>
                )}
              </div>
            </div>
          )}
          {currentUser?.id !== listing.user.id && (
            <ReportActions
              listingId={listing.id}
              hostId={listing.user.id}
              currentUser={currentUser}
            />
          )}
          {!rental && roomTypes.length > 0 && (
            <RoomTypeSelector
              roomTypes={roomTypes}
              selectedRoomTypeId={selectedRoomTypeId}
              onSelect={setSelectedRoomTypeId}
            />
          )}
          <ListingReviews reviews={listing.reviews ?? []} />
          <div className="grid grid-cols-1 mt-6 md:grid-cols-7 md:gap-10">
            <ListingInfo
              user={listing.user}
              category={category}
              description={listing.description}
              roomCount={listing.roomCount}
              guestCount={listing.guestCount}
              bathroomCount={listing.bathroomCount}
              latitude={listing.latitude}
              longitude={listing.longitude}
              listingType={listing.listingType}
              electricityPrice={listing.electricityPrice}
              waterPrice={listing.waterPrice}
              deposit={listing.deposit}
              cancellationPolicy={listing.cancellationPolicy}
            />
            {canBook && (
            <div className="order-first mb-10 md:order-last md:col-span-3">
              <ListingReservation
                price={selectedPrice}
                totalPrice={totalPrice}
                onChangeDate={(value) => setDateRange(value)}
                dateRange={dateRange}
                onSubmit={onCreateReservation}
                disabled={isLoading}
                disabledDates={disabledDates}
                listingType={listing.listingType}
                deposit={listing.deposit}
                isAvailable={listing.isAvailable}
              />
            </div>
            )}
          </div>
        </div>
      </div>
    </Container>
  );
};

export default ListenClient;

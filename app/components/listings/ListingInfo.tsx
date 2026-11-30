"use client";
import { SafeUser } from "@/app/types";

import Avatar from "../Avatar";

import ListingCategory from "./ListingCategory";
import { IconType } from "react-icons";
import dynamic from "next/dynamic";
import {
  cancellationLabel,
  isRentalType,
} from "@/app/constants/listing";
import { formatVnd, formatVndAmount } from "@/app/libs/formatVnd";

const ListingMap = dynamic(() => import("../maps/ListingMap"), {
  ssr: false,
});

interface ListingInfoProps {
  user: SafeUser;
  description: string;
  roomCount: number;
  guestCount: number;
  bathroomCount: number;
  category:
    | {
        icon: IconType;
        label: string;
        description: string;
      }
    | undefined;
  latitude: number;
  longitude: number;
  listingType?: string | null;
  electricityPrice?: number | null;
  waterPrice?: number | null;
  deposit?: number | null;
  cancellationPolicy?: string | null;
}

const ListingInfo: React.FC<ListingInfoProps> = ({
  user,
  description,
  roomCount,
  guestCount,
  bathroomCount,
  category,
  latitude,
  longitude,
  listingType,
  electricityPrice,
  waterPrice,
  deposit,
  cancellationPolicy,
}) => {
  const rental = isRentalType(listingType);

  return (
    <div className="flex flex-col col-span-4 gap-8">
      <div className="flex flex-col gap-2">
        <div className="flex flex-row items-center gap-2 text-xl font-semibold">
          <div>
            {rental ? "Chủ trọ" : "Chủ nhà"} {user?.name}
          </div>
          <Avatar src={user?.image} />
        </div>
        <div className="flex flex-row items-center gap-4 font-light text-neutral-500">
          <div>
            {guestCount} {rental ? "người ở" : "khách"}
          </div>
          <div>
            {roomCount} phòng ngủ
          </div>
          <div>
            {bathroomCount} nhà vệ sinh
          </div>
        </div>
      </div>
      <hr />
      {category && (
        <ListingCategory
          icon={category.icon}
          label={category.label}
          description={category.description}
        />
      )}
      <hr />
      <div className="flex flex-col gap-2 text-lg font-light text-neutral-500">
        {rental ? (
          <>
            {deposit != null && <div>Tiền cọc: {formatVndAmount(deposit)}</div>}
            {electricityPrice != null && (
              <div>Giá điện: {formatVnd(electricityPrice)} đ / kWh</div>
            )}
            {waterPrice != null && (
              <div>Giá nước: {formatVnd(waterPrice)} đ / m³</div>
            )}
          </>
        ) : (
          <div>
            Chính sách huỷ: {cancellationLabel(cancellationPolicy)}
          </div>
        )}
      </div>
      <hr />
      <div className="text-lg font-light text-neutral-500">{description}</div>
      <hr />
      <ListingMap latitude={latitude} longitude={longitude} />
    </div>
  );
};

export default ListingInfo;

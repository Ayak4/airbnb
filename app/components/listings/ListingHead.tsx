"use client";

import { SafeUser } from "@/app/types";
import Heading from "../Heading";
import Image from "next/image";
import HeartButton from "../HeartButton";
import { listingTypeLabel } from "@/app/constants/listing";
import { IoStar } from "react-icons/io5";

interface ListingHeadProps {
  title: string;
  province: string;
  district: string;
  imageSrc: string;
  imageSrcs?: string[];
  id: string;
  listingType?: string | null;
  currentUser?: SafeUser | null;
  ratingAverage?: number | null;
  reviewCount?: number;
}

const ListingHead: React.FC<ListingHeadProps> = ({
  title,
  province,
  district,
  imageSrc,
  imageSrcs = [],
  id,
  listingType,
  currentUser,
  ratingAverage,
  reviewCount = 0,
}) => {
  return (
    <>
      <Heading
        title={title}
        subtitle={`${listingTypeLabel(listingType)} · ${district}, ${province}`}
      />
      <div className="mb-3 flex items-center gap-1 text-sm">
        <IoStar
          className={
            ratingAverage != null && reviewCount > 0
              ? "text-amber-500"
              : "text-neutral-400"
          }
        />
        {ratingAverage != null && reviewCount > 0 ? (
          <>
            <span className="font-semibold">{ratingAverage.toFixed(1)}</span>
            <span className="text-neutral-500">({reviewCount} đánh giá)</span>
          </>
        ) : (
          <span className="text-neutral-500">Chưa có đánh giá</span>
        )}
      </div>
      <div
        className={`grid w-full gap-2 overflow-hidden rounded-xl ${
          imageSrcs.length > 1
            ? "h-[60vh] grid-cols-2 grid-rows-2 md:grid-cols-4"
            : "relative h-[60vh]"
        }`}
      >
        {imageSrcs.length > 1 ? (
          imageSrcs.slice(0, 5).map((src, index) => (
            <div
              key={src}
              className={`relative min-h-0 ${
                index > 0 ? "hidden md:block" : ""
              } ${
                index === 0 ? "row-span-2 md:col-span-2" : ""
              }`}
            >
              <Image
                alt={`${title} - ảnh ${index + 1}`}
                src={src}
                fill
                className="object-cover"
              />
            </div>
          ))
        ) : (
          <Image
            alt="Image"
            src={imageSrc}
            fill
            className="object-cover w-full"
          />
        )}
        <div className="absolute top-5 right-5">
          <HeartButton listingId={id} currentUser={currentUser} />
        </div>
      </div>
    </>
  );
};

export default ListingHead;

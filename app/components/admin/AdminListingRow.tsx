"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { toast } from "react-hot-toast";
import { FaCheck, FaTimes } from "react-icons/fa";
import { formatVndAmount } from "@/app/libs/formatVnd";

type AdminListing = {
  id: string;
  title: string;
  imageSrc: string;
  province: string;
  district: string;
  price: number;
  createdAt: string;
  hostName: string;
};

export default function AdminListingRow({ listing }: { listing: AdminListing }) {
  const router = useRouter();
  const [isUpdating, setIsUpdating] = useState(false);

  const updateStatus = async (action: "approve" | "reject") => {
    setIsUpdating(true);
    try {
      const response = await fetch(`/api/admin/listings/${listing.id}/${action}`, {
        method: "POST",
      });
      if (!response.ok) {
        throw new Error("Could not update listing");
      }
      toast.success(action === "approve" ? "Đã duyệt tin." : "Đã từ chối tin.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không cập nhật được tin.");
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <article className="flex flex-col gap-4 rounded-xl border border-neutral-200 bg-white p-4 sm:flex-row sm:items-center">
      <div className="relative h-24 w-full overflow-hidden rounded-lg sm:w-32">
        <Image src={listing.imageSrc} alt={listing.title} fill className="object-cover" />
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="truncate font-semibold text-neutral-900">{listing.title}</h2>
        <p className="mt-1 text-sm text-neutral-500">{listing.district}, {listing.province}</p>
        <p className="mt-1 text-sm text-neutral-500">Chủ nhà: {listing.hostName} · {formatVndAmount(listing.price)}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          title="Duyệt tin"
          aria-label="Duyệt tin"
          disabled={isUpdating}
          onClick={() => updateStatus("approve")}
          className="rounded-lg bg-emerald-900 p-3 text-white transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FaCheck size={14} />
        </button>
        <button
          type="button"
          title="Từ chối tin"
          aria-label="Từ chối tin"
          disabled={isUpdating}
          onClick={() => updateStatus("reject")}
          className="rounded-lg border border-red-200 p-3 text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FaTimes size={14} />
        </button>
      </div>
    </article>
  );
}

"use client";

import { format } from "date-fns";
import { IoStar } from "react-icons/io5";
import { SafeReview } from "@/app/types";

interface ListingReviewsProps {
  reviews: SafeReview[];
}

const ListingReviews: React.FC<ListingReviewsProps> = ({ reviews }) => (
  <section className="flex flex-col gap-4">
    <h2 className="text-xl font-semibold">Đánh giá của khách</h2>
    {reviews.length === 0 ? (
      <p className="text-sm text-neutral-500">Chỗ ở chưa có đánh giá.</p>
    ) : (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {reviews.map((review) => (
          <article
            key={review.id}
            className="rounded-xl border border-neutral-200 p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">
                  {review.reviewer?.name || "Khách đã lưu trú"}
                </p>
                <p className="text-xs text-neutral-500">
                  {format(new Date(review.createdAt), "dd/MM/yyyy")}
                </p>
              </div>
              <div
                className="flex items-center gap-1 text-amber-500"
                aria-label={`${review.rating} trên 5 sao`}
              >
                <IoStar />
                <span className="font-semibold">{review.rating}/5</span>
              </div>
            </div>
            {review.comment && (
              <p className="mt-3 whitespace-pre-wrap text-sm text-neutral-700">
                {review.comment}
              </p>
            )}
          </article>
        ))}
      </div>
    )}
  </section>
);

export default ListingReviews;

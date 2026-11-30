"use client";

import { useRef, useState, useEffect } from "react";
import ListingCard from "./listings/ListingCard";

interface RecommendationCarouselProps {
  recommendations: any[];
  currentUser: any;
}

export default function RecommendationCarousel({
  recommendations,
  currentUser,
}: RecommendationCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);

  // Hàm tính toán lại số lượng chấm bi (trang) và trang hiện tại
  const updatePagination = () => {
    if (scrollRef.current) {
      const { scrollWidth, clientWidth, scrollLeft } = scrollRef.current;
      // Tổng số nhóm = Tổng chiều dài cuộn / Chiều dài phần hiển thị
      const pages = Math.ceil(scrollWidth / clientWidth);
      setTotalPages(pages);
      
      // Vị trí nhóm hiện tại
      setCurrentPage(Math.round(scrollLeft / clientWidth));
    }
  };

  // 1. Tự động cuộn sang phải sau mỗi 4 giây
  useEffect(() => {
    // Khởi tạo tính toán lúc đầu
    updatePagination();

    const timer = setInterval(() => {
      if (!scrollRef.current) return;
      const { scrollLeft, clientWidth, scrollWidth } = scrollRef.current;

      // Xác định trang tiếp theo
      let nextPage = Math.round(scrollLeft / clientWidth) + 1;
      let nextScroll = nextPage * clientWidth;

      // Nếu cuộn quá giới hạn (hết card), vòng lại từ đầu (0)
      if (nextScroll >= scrollWidth) {
        nextScroll = 0;
      }

      scrollRef.current.scrollTo({ left: nextScroll, behavior: "smooth" });
    }, 4000); // Bạn có thể thay đổi số 4000 (4 giây) tùy ý

    // Lắng nghe khi người dùng resize màn hình để tính toán lại số chấm bi
    window.addEventListener("resize", updatePagination);

    return () => {
      clearInterval(timer);
      window.removeEventListener("resize", updatePagination);
    };
  }, [recommendations]); // Chạy lại nếu danh sách recommendations thay đổi

  // 2. Đồng bộ chấm bi khi người dùng tự vuốt tay trên điện thoại
  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, clientWidth } = scrollRef.current;
    setCurrentPage(Math.round(scrollLeft / clientWidth));
  };

  // 3. Xử lý khi người dùng nhấn vào chấm bi
  const goToPage = (pageIndex: number) => {
    if (!scrollRef.current) return;
    const { clientWidth } = scrollRef.current;
    scrollRef.current.scrollTo({ left: pageIndex * clientWidth, behavior: "smooth" });
  };

  return (
    <div className="relative flex flex-col gap-4 group">
      {/* Danh sách cuộn */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex flex-row gap-6 overflow-x-auto pb-4 snap-x snap-mandatory scroll-smooth [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
      >
        {recommendations.map((listing: any) => (
          <div
            key={listing.id}
            className="flex-none w-[85vw] sm:w-[280px] md:w-[320px] snap-start"
          >
            <ListingCard data={listing} currentUser={currentUser} />
          </div>
        ))}
      </div>

      {/* Dàn chấm bi (Dots) */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-2">
          {Array.from({ length: totalPages }).map((_, index) => (
            <button
              key={index}
              onClick={() => goToPage(index)}
              aria-label={`Nhóm gợi ý ${index + 1}`}
              className={`transition-all duration-300 rounded-full ${
                currentPage === index
                  ? "w-8 h-2 bg-neutral-800" // Đang active: in đậm và kéo dài hơn
                  : "w-2 h-2 bg-neutral-300 hover:bg-neutral-500" // Bình thường: chấm tròn nhỏ
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
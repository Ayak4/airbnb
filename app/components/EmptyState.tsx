"use client";

import { useRouter, useSearchParams } from "next/navigation";
import Heading from "./Heading";
import Button from "./Button";
import qs from "query-string";
import { parseSearchMode } from "@/app/constants/listing";

interface EmptyState {
  title?: string;
  subtitle?: string;
  showReset?: boolean;
}

const EmptyState: React.FC<EmptyState> = ({
  title = "Không có chỗ ở phù hợp",
  subtitle = "Thử đổi khu vực hoặc bỏ bớt bộ lọc.",
  showReset,
}) => {
  const router = useRouter();
  const params = useSearchParams();
  const mode = parseSearchMode(params?.get("mode"));

  return (
    <div className="h-[60vh] flex flex-col gap-2 justify-center items-center">
      <Heading center title={title} subtitle={subtitle} />
      <div className="w-48 mt-4">
        {showReset && (
          <Button
            outline
            label="Xóa bộ lọc"
            onClick={() =>
              router.push(
                qs.stringifyUrl({ url: "/", query: { mode } }, { skipNull: true })
              )
            }
          />
        )}
      </div>
    </div>
  );
};

export default EmptyState;

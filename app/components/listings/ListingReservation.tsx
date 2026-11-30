"use client";
import { Range } from "react-date-range";
import Calendar from "../inputs/Calendar";
import Button from "../Button";
import { isRentalType, priceSuffix } from "@/app/constants/listing";
import { formatVndAmount } from "@/app/libs/formatVnd";

interface ListingReservationProps {
  price: number;
  totalPrice: number;
  onChangeDate: (value: Range) => void;
  dateRange: Range;
  onSubmit: () => void;
  disabled?: boolean;
  disabledDates: Date[];
  listingType?: string | null;
  deposit?: number | null;
  isAvailable: boolean;
}

const ListingReservation: React.FC<ListingReservationProps> = ({
  price,
  totalPrice,
  onChangeDate,
  dateRange,
  onSubmit,
  disabled,
  disabledDates,
  listingType,
  deposit,
  isAvailable,
}) => {
  const rental = isRentalType(listingType);

  return (
    <div className="bg-white rounded-xl border-[1px] border-neutral-200 overflow-hidden">
      <div className="flex flex-row items-center gap-1 p-4">
        <div className="text-2xl font-semibold">{formatVndAmount(price)}</div>
        <div className="font-light text-neutral-600">
          {priceSuffix(listingType)}
        </div>
      </div>
      <hr />
      {!isAvailable ? (
        <p className="bg-red-50 p-4 text-sm font-semibold text-red-700">
          Chỗ ở hiện đã hết phòng.
        </p>
      ) : rental ? (
        <div className="p-4 text-sm text-neutral-600">
          Chọn ngày dự kiến chuyển vào. Giá hiển thị là tiền thuê một tháng
          {deposit != null ? `, chưa gồm cọc ${formatVndAmount(deposit)}.` : "."}
        </div>
      ) : null}
      {isAvailable && (
        <Calendar
          value={dateRange}
          disabledDates={rental ? [] : disabledDates}
          onChange={(value) => onChangeDate(value.selection)}
        />
      )}
      <hr />
      <div className="p-4">
        <Button
          disabled={disabled || !isAvailable}
          label={!isAvailable ? "Hết phòng" : rental ? "Đặt giữ chỗ" : "Đặt phòng"}
          onClick={onSubmit}
        />
      </div>

      <div className="flex flex-row items-center justify-between p-4 text-lg font-semibold">
        <div>{rental ? "Thuê tháng đầu" : "Tổng cộng"}</div>
        <div>{formatVndAmount(totalPrice)}</div>
      </div>
    </div>
  );
};

export default ListingReservation;

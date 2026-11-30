"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { format, formatISO, isAfter, parseISO, startOfDay } from "date-fns";
import { BiSearch } from "react-icons/bi";
import { VIETNAM_ADMINISTRATIVE } from "@/app/constants/vietnamAdministrative";
import { parseSearchMode, SEARCH_MODE } from "@/app/constants/listing";
import { formatVndInput } from "@/app/libs/formatVnd";

const numberOptions = Array.from({ length: 10 }, (_, index) => index + 1);
const inputClassName =
  "mt-1 w-full min-w-0 bg-transparent text-sm font-semibold text-neutral-800 outline-none";

const Search = () => {
  const router = useRouter();
  const params = useSearchParams();
  const mode = parseSearchMode(params?.get("mode"));
  const isRental = mode === SEARCH_MODE.RENTAL;
  const today = format(new Date(), "yyyy-MM-dd");

  const [province, setProvince] = useState(params?.get("province") ?? "");
  const [startDate, setStartDate] = useState(
    params?.get("startDate")?.slice(0, 10) ?? "",
  );
  const [endDate, setEndDate] = useState(params?.get("endDate")?.slice(0, 10) ?? "");
  const [guestCount, setGuestCount] = useState(params?.get("guestCount") ?? "1");
  const [roomCount, setRoomCount] = useState(params?.get("roomCount") ?? "1");
  const [minPrice, setMinPrice] = useState(params?.get("minPrice") ?? "");
  const [maxPrice, setMaxPrice] = useState(params?.get("maxPrice") ?? "");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setProvince(params?.get("province") ?? "");
    setStartDate(params?.get("startDate")?.slice(0, 10) ?? "");
    setEndDate(params?.get("endDate")?.slice(0, 10) ?? "");
    setGuestCount(params?.get("guestCount") ?? "1");
    setRoomCount(params?.get("roomCount") ?? "1");
    setMinPrice(params?.get("minPrice") ?? "");
    setMaxPrice(params?.get("maxPrice") ?? "");
  }, [params]);

  const onSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setFormError("");

      if (!isRental && Boolean(startDate) !== Boolean(endDate)) {
        setFormError("Vui lòng chọn cả ngày nhận phòng và trả phòng.");
        return;
      }
      if (!isRental && startDate && endDate && !isAfter(parseISO(endDate), parseISO(startDate))) {
        setFormError("Ngày trả phòng phải sau ngày nhận phòng.");
        return;
      }

      const min = minPrice ? Number(minPrice) : undefined;
      const max = maxPrice ? Number(maxPrice) : undefined;
      if (
        (min !== undefined && (!Number.isSafeInteger(min) || min < 0)) ||
        (max !== undefined && (!Number.isSafeInteger(max) || max < 0))
      ) {
        setFormError("Giá phải là số tiền hợp lệ.");
        return;
      }
      if (min !== undefined && max !== undefined && min > max) {
        setFormError("Giá tối thiểu không thể lớn hơn giá tối đa.");
        return;
      }

      const query = new URLSearchParams(params?.toString());
      query.set("mode", mode);
      for (const key of [
        "province",
        "district",
        "ward",
        "lat",
        "lng",
        "radius",
        "startDate",
        "endDate",
        "guestCount",
        "roomCount",
        "minPrice",
        "maxPrice",
      ]) {
        query.delete(key);
      }

      if (province) query.set("province", province);
      if (!isRental) {
        if (startDate) {
          query.set("startDate", formatISO(startOfDay(parseISO(startDate))));
          query.set("endDate", formatISO(startOfDay(parseISO(endDate))));
        }
        query.set("guestCount", guestCount);
      }
      query.set("roomCount", roomCount);
      if (min !== undefined) query.set("minPrice", String(min));
      if (max !== undefined) query.set("maxPrice", String(max));

      router.push(query.size > 0 ? `/?${query.toString()}` : "/");
    },
    [
      endDate,
      guestCount,
      isRental,
      maxPrice,
      minPrice,
      mode,
      params,
      province,
      roomCount,
      router,
      startDate,
    ],
  );

  return (
    <form onSubmit={onSubmit} className="w-full">
      <div className="grid grid-cols-2 gap-2 rounded-2xl border-2 border-amber-400 bg-white p-2 shadow-sm lg:grid-cols-[1.2fr_1.5fr_1.25fr_1.5fr_auto]">
        <label className="col-span-2 min-w-0 rounded-xl px-3 py-2 hover:bg-neutral-50 lg:col-span-1">
          <span className="block text-xs text-neutral-500">Điểm đến</span>
          <select
            value={province}
            onChange={(event) => setProvince(event.target.value)}
            className={inputClassName}
          >
            <option value="">Tất cả khu vực</option>
            {VIETNAM_ADMINISTRATIVE.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
        </label>

        {!isRental && (
          <div className="col-span-2 grid grid-cols-2 gap-2 rounded-xl px-3 py-2 hover:bg-neutral-50 lg:col-span-1">
            <label className="min-w-0">
              <span className="block text-xs text-neutral-500">Nhận phòng</span>
              <input
                type="date"
                value={startDate}
                min={today}
                onChange={(event) => setStartDate(event.target.value)}
                className={inputClassName}
              />
            </label>
            <label className="min-w-0 border-l border-neutral-200 pl-2">
              <span className="block text-xs text-neutral-500">Trả phòng</span>
              <input
                type="date"
                value={endDate}
                min={startDate || today}
                onChange={(event) => setEndDate(event.target.value)}
                className={inputClassName}
              />
            </label>
          </div>
        )}

        <div className="min-w-0 rounded-xl px-3 py-2 hover:bg-neutral-50">
          <span className="block text-xs text-neutral-500">
            {isRental ? "Số phòng" : "Số khách và phòng"}
          </span>
          <div className="flex gap-2">
            {!isRental && (
              <label className="min-w-0 flex-1">
                <span className="text-[10px] text-neutral-500">Khách</span>
                <select
                  value={guestCount}
                  onChange={(event) => setGuestCount(event.target.value)}
                  className={inputClassName}
                >
                  {numberOptions.map((count) => (
                    <option key={count} value={count}>
                      {count} {count === 1 ? "khách" : "khách"}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="min-w-0 flex-1">
              {!isRental && (
                <span className="text-[10px] text-neutral-500">Phòng</span>
              )}
              <select
                value={roomCount}
                onChange={(event) => setRoomCount(event.target.value)}
                className={inputClassName}
              >
                {numberOptions.map((count) => (
                  <option key={count} value={count}>
                    {count} phòng
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <fieldset className="min-w-0 rounded-xl px-3 py-2 hover:bg-neutral-50">
          <legend className="text-xs text-neutral-500">
            Ngân sách ({isRental ? "₫/tháng" : "₫/đêm"})
          </legend>
          <div className="flex items-center gap-2">
            <input
              type="text"
              inputMode="numeric"
              value={formatVndInput(minPrice)}
              onChange={(event) =>
                setMinPrice(event.target.value.replace(/\D/g, ""))
              }
              placeholder="Từ"
              aria-label="Giá tối thiểu"
              className="w-1/2 min-w-0 border-b border-neutral-200 py-1 text-sm outline-none focus:border-black"
            />
            <span className="text-neutral-400">–</span>
            <input
              type="text"
              inputMode="numeric"
              value={formatVndInput(maxPrice)}
              onChange={(event) =>
                setMaxPrice(event.target.value.replace(/\D/g, ""))
              }
              placeholder="Đến"
              aria-label="Giá tối đa"
              className="w-1/2 min-w-0 border-b border-neutral-200 py-1 text-sm outline-none focus:border-black"
            />
          </div>
        </fieldset>

        <button
          type="submit"
          className="col-span-2 flex h-11 w-fit items-center justify-center gap-2 justify-self-end rounded-lg bg-emerald-900 px-4 text-sm font-semibold text-white transition hover:bg-emerald-800 lg:col-span-1"
        >
          <BiSearch size={20} />
          Tìm
        </button>
      </div>
      {formError && (
        <p role="alert" className="mt-1 text-sm text-red-600">
          {formError}
        </p>
      )}
    </form>
  );
};

export default Search;

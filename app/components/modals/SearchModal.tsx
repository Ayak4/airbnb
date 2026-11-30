"use client";

import Modal from "./Modal";
import { useRouter, useSearchParams } from "next/navigation";
import useSearchModal from "@/app/hooks/useSearchModal";
import { useCallback, useMemo, useState } from "react";
import { Range } from "react-date-range";
import dynamic from "next/dynamic";
import { VietnamLocationValue } from "@/app/constants/vietnamAdministrative";
import qs from "query-string";
import { formatISO } from "date-fns";
import Heading from "../Heading";
import VietnamLocationSelect from "../inputs/VietnamLocationSelect";
import Calendar from "../inputs/Calendar";
import Counter from "../inputs/Counter";
import { parseSearchMode, SEARCH_MODE } from "@/app/constants/listing";

enum STEPS {
  LOCATION = 0,
  DATE = 1,
  INFO = 2,
}

const SearchModal = () => {
  const router = useRouter();
  const params = useSearchParams();
  const searchModal = useSearchModal();
  const mode = parseSearchMode(params?.get("mode"));
  const isRental = mode === SEARCH_MODE.RENTAL;

  const [step, setStep] = useState(STEPS.LOCATION);
  const [location, setLocation] = useState<VietnamLocationValue>();
  const [guestCount, setGuestCount] = useState(1);
  const [roomCount, setRoomCount] = useState(1);
  const [bathroomCount, setBathroomCount] = useState(1);
  const [dateRange, setDateRange] = useState<Range>({
    startDate: new Date(),
    endDate: new Date(),
    key: "selection",
  });

  const Map = useMemo(
    () =>
      dynamic(() => import("../Map"), {
        ssr: false,
      }),
    [location]
  );

  const lastStep = isRental ? STEPS.INFO : STEPS.INFO;

  const onBack = useCallback(() => {
    if (isRental && step === STEPS.INFO) {
      setStep(STEPS.LOCATION);
      return;
    }
    setStep((value) => value - 1);
  }, [isRental, step]);

  const onNext = useCallback(() => {
    if (isRental && step === STEPS.LOCATION) {
      setStep(STEPS.INFO);
      return;
    }
    setStep((value) => value + 1);
  }, [isRental, step]);

  const onSubmit = useCallback(async () => {
    if (step !== lastStep) {
      return onNext();
    }

    let currentQuery = {};

    if (params) {
      currentQuery = qs.parse(params.toString());
    }

    const updatedQuery: any = {
      ...currentQuery,
      mode,
      province: location?.province,
      district: location?.district,
      ward: location?.ward,
      lat: location?.latitude,
      lng: location?.longitude,
      radius: 10,
      roomCount,
      bathroomCount,
    };

    if (isRental) {
      delete updatedQuery.startDate;
      delete updatedQuery.endDate;
      delete updatedQuery.guestCount;
    } else {
      updatedQuery.guestCount = guestCount;
      if (dateRange.startDate) {
        updatedQuery.startDate = formatISO(dateRange.startDate);
      }
      if (dateRange.endDate) {
        updatedQuery.endDate = formatISO(dateRange.endDate);
      }
    }

    const url = qs.stringifyUrl(
      {
        url: "/",
        query: updatedQuery,
      },
      { skipNull: true }
    );

    setStep(STEPS.LOCATION);
    searchModal.onClose();
    router.push(url);
  }, [
    step,
    lastStep,
    searchModal,
    location,
    router,
    guestCount,
    roomCount,
    bathroomCount,
    dateRange,
    onNext,
    params,
    mode,
    isRental,
  ]);

  const actionLabel = useMemo(() => {
    if (step === lastStep) {
      return "Tìm kiếm";
    }

    return "Tiếp tục";
  }, [step, lastStep]);

  const secondaryActionLabel = useMemo(() => {
    if (step === STEPS.LOCATION) {
      return undefined;
    }

    return "Quay lại";
  }, [step]);

  let bodyContent = (
    <div className="flex flex-col gap-8">
      <Heading
        title={isRental ? "Bạn muốn tìm trọ ở đâu?" : "Bạn muốn đi đâu?"}
        subtitle={
          isRental
            ? "Chọn khu vực gần chỗ làm hoặc trường học."
            : "Chọn tỉnh, quận và phường bạn muốn ở."
        }
      />
      <VietnamLocationSelect
        value={location}
        onChange={setLocation}
      />
      <hr />
      <Map center={location ? [location.latitude, location.longitude] : undefined} />
    </div>
  );

  if (step === STEPS.DATE && !isRental) {
    bodyContent = (
      <div className="flex flex-col gap-8">
        <Heading
          title="Bạn đi vào ngày nào?"
          subtitle="Chọn ngày nhận phòng và trả phòng."
        />
        <Calendar
          value={dateRange}
          onChange={(value) => setDateRange(value.selection)}
        />
      </div>
    );
  }

  if (step === STEPS.INFO) {
    bodyContent = (
      <div className="flex flex-col gap-8">
        <Heading
          title={isRental ? "Nhu cầu phòng trọ" : "Thêm điều kiện"}
          subtitle={
            isRental
              ? "Số phòng và nhà vệ sinh tối thiểu"
              : "Số khách, phòng ngủ và nhà vệ sinh"
          }
        />
        {!isRental && (
          <Counter
            title="Số khách"
            subtitle="Có bao nhiêu người đi cùng?"
            value={guestCount}
            onChange={(value) => setGuestCount(value)}
          />
        )}
        <Counter
          title="Phòng ngủ"
          subtitle={
            isRental ? "Bạn cần bao nhiêu phòng?" : "Bạn cần bao nhiêu phòng ngủ?"
          }
          value={roomCount}
          onChange={(value) => setRoomCount(value)}
        />
        <Counter
          title="Nhà vệ sinh"
          subtitle="Bạn cần bao nhiêu nhà vệ sinh?"
          value={bathroomCount}
          onChange={(value) => setBathroomCount(value)}
        />
      </div>
    );
  }

  return (
    <Modal
      isOpen={searchModal.isOpen}
      onClose={searchModal.onClose}
      onSubmit={onSubmit}
      title={isRental ? "Tìm phòng trọ" : "Tìm homestay"}
      actionLabel={actionLabel}
      secondaryActionLabel={secondaryActionLabel}
      secondaryAction={step === STEPS.LOCATION ? undefined : onBack}
      body={bodyContent}
    />
  );
};

export default SearchModal;

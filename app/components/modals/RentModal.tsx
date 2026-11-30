"use client";

import Modal from "./Modal";
import { useEffect, useMemo, useState } from "react";
import useRentModal from "@/app/hooks/useRentModal";
import Heading from "../Heading";
import Counter from "../inputs/Counter";
import { rentalCategories, travelCategories } from "../navbar/Categories";
import CategoryInput from "../inputs/CategoryInput";
import VietnamLocationSelect from "../inputs/VietnamLocationSelect";
import { FieldValues, SubmitHandler, useForm } from "react-hook-form";
import dynamic from "next/dynamic";
import MultipleImageUpload from "../inputs/MultipleImageUpload";
import Input from "../inputs/Input";
import axios from "axios";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";
import {
  CANCELLATION_POLICIES,
  LISTING_TYPE,
  LISTING_TYPE_OPTIONS,
  ListingType,
  isRentalType,
  normalizeListingType,
} from "@/app/constants/listing";
import { formatVndInput } from "@/app/libs/formatVnd";
import {
  MAX_ROOM_TYPE_INVENTORY,
  ROOM_BED_TYPES,
  RoomBedType,
} from "@/app/constants/roomType";
import { SafeListing } from "@/app/types";

enum STEPS {
  TYPE = 0,
  CATEGORY = 1,
  LOCATION = 2,
  INFO = 3,
  IMAGES = 4,
  DESCRIPTION = 5,
  PRICE = 6,
}

interface RoomTypeDraft {
  id?: string;
  name: string;
  description: string;
  price: string;
  imageSrcs: string[];
  bedType: RoomBedType;
  bedCount: number;
  bathroomCount: number;
  totalRooms: number;
}

const createRoomTypeDraft = (): RoomTypeDraft => ({
  name: "",
  description: "",
  price: "",
  imageSrcs: [],
  bedType: "double",
  bedCount: 1,
  bathroomCount: 1,
  totalRooms: 1,
});

const createDefaultValues = () => ({
  listingType: LISTING_TYPE.RENTAL_ROOM,
  category: [] as string[],
  location: null,
  guestCount: 1,
  roomCount: 1,
  bathroomCount: 1,
  imageSrcs: [] as string[],
  price: 1,
  title: "",
  description: "",
  electricityPrice: "",
  waterPrice: "",
  deposit: "",
  cancellationPolicy: "moderate",
  roomTypes: [createRoomTypeDraft()],
});

const listingToFormValues = (listing: SafeListing) => ({
  listingType: normalizeListingType(listing.listingType),
  category: listing.category ?? [],
  location: {
    province: listing.province ?? "",
    district: listing.district,
    ward: listing.ward ?? "",
    latitude: listing.latitude,
    longitude: listing.longitude,
    label: `${listing.ward ? `${listing.ward}, ` : ""}${listing.district}, ${listing.province ?? ""}`,
    addressDetail: listing.addressDetail ?? undefined,
  },
  guestCount: listing.guestCount,
  roomCount: listing.roomCount,
  bathroomCount: listing.bathroomCount,
  imageSrcs: listing.imageSrcs?.length ? listing.imageSrcs : [listing.imageSrc],
  price: formatVndInput(listing.price),
  title: listing.title,
  description: listing.description,
  electricityPrice: formatVndInput(listing.electricityPrice),
  waterPrice: formatVndInput(listing.waterPrice),
  deposit: formatVndInput(listing.deposit),
  cancellationPolicy: listing.cancellationPolicy ?? "moderate",
  roomTypes: (listing.roomTypes ?? []).map((roomType) => ({
    id: roomType.id,
    name: roomType.name,
    description: roomType.description,
    price: formatVndInput(roomType.price),
    imageSrcs: roomType.imageSrcs,
    bedType: (roomType.bedType ?? "double") as RoomBedType,
    bedCount: roomType.bedCount ?? 1,
    bathroomCount: roomType.bathroomCount ?? 1,
    totalRooms: roomType.totalRooms ?? listing.roomCount ?? 1,
  })),
});

const RentModal = () => {
  const rentModal = useRentModal();
  const editingListing = rentModal.editingListing;
  const router = useRouter();
  const [step, setStep] = useState(STEPS.TYPE);
  const [isLoading, setIsLoading] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
    reset,
  } = useForm<FieldValues>({
    defaultValues: createDefaultValues(),
  });

  useEffect(() => {
    if (!rentModal.isOpen) {
      return;
    }

    reset(editingListing ? listingToFormValues(editingListing) : createDefaultValues());
    setStep(STEPS.TYPE);
  }, [editingListing, rentModal.isOpen, reset]);

  const listingType = watch("listingType") as ListingType;
  const category = watch("category");
  const location = watch("location");
  const guestCount = watch("guestCount");
  const roomCount = watch("roomCount");
  const bathroomCount = watch("bathroomCount");
  const imageSrcs = watch("imageSrcs") as string[];
  const cancellationPolicy = watch("cancellationPolicy");
  const roomTypes = watch("roomTypes") as RoomTypeDraft[];
  const totalRoomInventory = roomTypes.reduce(
    (total, roomType) => total + (Number(roomType.totalRooms) || 0),
    0,
  );
  const rental = isRentalType(listingType);
  const categoryOptions = rental ? rentalCategories : travelCategories;

  const updateRoomType = (index: number, value: Partial<RoomTypeDraft>) => {
    setCustomValue(
      "roomTypes",
      roomTypes.map((roomType, roomIndex) =>
        roomIndex === index ? { ...roomType, ...value } : roomType
      )
    );
  };

  const addRoomType = () => {
    setCustomValue("roomTypes", [
      ...roomTypes,
      createRoomTypeDraft(),
    ]);
  };

  const changeRoomInventory = (index: number, amount: number) => {
    const currentCount = Number(roomTypes[index]?.totalRooms) || 1;
    const totalRooms = Math.min(
      MAX_ROOM_TYPE_INVENTORY,
      Math.max(1, currentCount + amount),
    );
    updateRoomType(index, { totalRooms });
  };

  const LocationPicker = useMemo(
    () =>
      dynamic(() => import("../maps/LocationPicker"), {
        ssr: false,
      }),
    []
  );

  const setCustomValue = (id: string, value: unknown) => {
    setValue(id, value, {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true,
    });
  };

  const onBack = () => {
    setStep((value) => value - 1);
  };

  const onNext = () => {
    setStep((value) => value + 1);
  };

  const onSubmit: SubmitHandler<FieldValues> = (data) => {
    if (step !== STEPS.PRICE) {
      return onNext();
    }

    setIsLoading(true);

    const request = editingListing
      ? axios.put(`/api/listings/${editingListing.id}`, data)
      : axios.post("/api/listings", data);

    request
      .then(() => {
        toast.success(
          editingListing
            ? "Đã lưu thay đổi. Tin đang chờ admin duyệt lại."
            : "Đã gửi tin. Tin sẽ hiện sau khi được duyệt."
        );
        router.refresh();
        reset();
        setStep(STEPS.TYPE);
        rentModal.onClose();
      })
      .catch((error) => {
        const message = error?.response?.data?.error;
        toast.error(typeof message === "string" ? message : "Không đăng được tin. Bạn thử lại nhé.");
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  const actionLabel = useMemo(() => {
    if (step === STEPS.PRICE) {
      return editingListing ? "Lưu thay đổi" : "Đăng tin";
    }

    return "Tiếp tục";
  }, [editingListing, step]);

  const secondaryActionLabel = useMemo(() => {
    if (step === STEPS.TYPE) {
      return undefined;
    }

    return "Quay lại";
  }, [step]);

  let bodyContent = (
    <div className="flex flex-col gap-8">
      <Heading
        title="Bạn cho thuê loại chỗ ở nào?"
        subtitle="Phòng trọ dài hạn, homestay hoặc khách sạn."
      />
      <div className="grid grid-cols-1 gap-3">
        {LISTING_TYPE_OPTIONS.map((item) => (
          <div
            key={item.value}
            onClick={() => {
              setCustomValue("listingType", item.value);
              setCustomValue("category", []);
            }}
            className={`
              p-4 border-2 rounded-xl cursor-pointer transition
              ${listingType === item.value ? "border-black" : "border-neutral-200"}
            `}
          >
            <div className="font-semibold">{item.label}</div>
            <div className="text-sm font-light text-neutral-500">
              {item.description}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  if (step === STEPS.CATEGORY) {
    bodyContent = (
      <div className="flex flex-col gap-8">
        <Heading
          title="Chỗ ở của bạn thuộc kiểu nào?"
          subtitle="Chọn một hoặc vài đặc điểm nổi bật"
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[50vh] overflow-y-auto">
          {categoryOptions.map((item) => (
            <div key={item.label} className="col-span-1">
              <CategoryInput
                icon={item.icon}
                label={item.label}
                selected={category.includes(item.label)}
                onClick={(selectedCategory) => {
                  let newCategories = [...category];
                  if (newCategories.includes(selectedCategory)) {
                    newCategories = newCategories.filter(
                      (cat) => cat !== selectedCategory
                    );
                  } else {
                    newCategories.push(selectedCategory);
                  }
                  setCustomValue("category", newCategories);
                }}
              />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (step === STEPS.LOCATION) {
    bodyContent = (
      <div className="flex flex-col gap-8">
        <Heading
          title="Nhà bạn nằm ở đâu?"
          subtitle="Chọn quận/huyện và phường/xã để đưa bản đồ tới khu vực đó, rồi kéo ghim đến đúng cửa nhà. Nếu không định vị được phường/xã, bản đồ sẽ mở ở trung tâm quận/huyện."
        />
        <VietnamLocationSelect
          value={location}
          onChange={(value) =>
            setCustomValue(
              "location",
              value ? { ...value, addressDetail: location?.addressDetail } : value,
            )
          }
        />
        {location && (
          <label className="flex flex-col gap-2 text-sm font-medium">
            Địa chỉ chi tiết (số nhà, tên đường, tòa nhà)
            <input
              value={location.addressDetail ?? ""}
              onChange={(event) =>
                setCustomValue("location", {
                  ...location,
                  addressDetail: event.target.value,
                })
              }
              className="w-full rounded-lg border border-neutral-300 p-3 font-normal outline-none focus:border-black"
            />
          </label>
        )}
        {location?.latitude && location?.longitude ? (
          <>
            <LocationPicker
              key={`${location.province}-${location.district}-${location.ward}`}
              latitude={location.latitude}
              longitude={location.longitude}
              query={location.label}
              onChange={(latitude, longitude) =>
                setCustomValue("location", { ...location, latitude, longitude })
              }
            />
            <p className="text-sm text-neutral-500">
              Ghim đang ở {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}. Kéo bản đồ, ghim giữ ở giữa như khi đặt xe.
            </p>
          </>
        ) : null}
      </div>
    );
  }

  if (step === STEPS.INFO) {
    bodyContent = (
      <div className="flex flex-col gap-8">
        <Heading
          title="Thông tin cơ bản"
          subtitle={
            rental
              ? "Sức chứa và số phòng của phòng trọ"
              : "Sức chứa và số phòng khách có thể dùng"
          }
        />
        <Counter
          title="Số khách"
          subtitle={
            rental
              ? "Tối đa bao nhiêu người ở được?"
              : "Tối đa bao nhiêu khách?"
          }
          value={guestCount}
          onChange={(value) => setCustomValue("guestCount", value)}
          showAddTen
        />
        <hr />
        <Counter
          title="Phòng ngủ"
          subtitle="Có bao nhiêu phòng ngủ?"
          value={roomCount}
          onChange={(value) => setCustomValue("roomCount", value)}
          showAddTen
        />
        <hr />
        <Counter
          title="Nhà vệ sinh"
          subtitle="Có bao nhiêu nhà vệ sinh?"
          value={bathroomCount}
          onChange={(value) => setCustomValue("bathroomCount", value)}
          showAddTen
        />
      </div>
    );
  }

  if (step === STEPS.IMAGES) {
    bodyContent = (
      <div className="flex flex-col gap-8">
        <Heading
          title="Thêm ảnh chỗ ở"
          subtitle="Ảnh rõ giúp khách hình dung chỗ ở của bạn."
        />
        <MultipleImageUpload
          value={imageSrcs}
          onChange={(value) => setCustomValue("imageSrcs", value)}
          label="Thêm ảnh chỗ ở"
        />
      </div>
    );
  }

  if (step === STEPS.DESCRIPTION) {
    bodyContent = (
      <div className="flex flex-col gap-8">
        <Heading
          title="Mô tả chỗ ở"
          subtitle="Tiêu đề ngắn và mô tả dễ hiểu sẽ thu hút khách hơn."
        />
        <Input
          id="title"
          label="Tiêu đề"
          disabled={isLoading}
          register={register}
          errors={errors}
          required
        />
        <hr />
        <Input
          id="description"
          label="Mô tả"
          disabled={isLoading}
          register={register}
          errors={errors}
          required
        />
      </div>
    );
  }

  if (step === STEPS.PRICE) {
    bodyContent = (
      <div className="flex flex-col gap-8">
        <Heading
          title={rental ? "Giá thuê và điện nước" : "Giá theo đêm"}
          subtitle={
            rental
              ? "Giá theo tháng, tiền cọc và phí điện nước"
              : "Nhập giá từng loại phòng. Khách sẽ thấy khoảng giá trên thẻ."
          }
        />
        {rental ? (
          <Input
            id="price"
            label="Giá / tháng"
            formatPrice
            type="number"
            disabled={isLoading}
            register={register}
            errors={errors}
            required
          />
        ) : (
          <div className="flex flex-col gap-5">
            <div>
              <div className="font-semibold">Các loại phòng</div>
              <div className="text-sm text-neutral-500">
                Tạo từng hạng phòng với loại giường, WC, tiện nghi, giá và ảnh riêng.
              </div>
              <div className="mt-1 text-sm font-semibold text-neutral-700">
                Tổng số phòng: {totalRoomInventory}
              </div>
            </div>
            {roomTypes.map((roomType, index) => (
              <div key={index} className="flex flex-col gap-3 rounded-xl border p-4">
                <div className="flex items-center justify-between">
                  <div className="font-semibold">Phòng {index + 1}</div>
                  {roomTypes.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setCustomValue(
                          "roomTypes",
                          roomTypes.filter((_, roomIndex) => roomIndex !== index)
                        )
                      }
                      className="text-sm text-red-600"
                    >
                      Xoá
                    </button>
                  )}
                </div>
                <input
                  value={roomType.name}
                  onChange={(event) => updateRoomType(index, { name: event.target.value })}
                  placeholder="Ví dụ: Phòng đôi Deluxe"
                  aria-label={`Tên loại phòng ${index + 1}`}
                  className="w-full rounded-lg border border-neutral-300 p-3 outline-none focus:border-black"
                  required
                />
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-neutral-50 p-3">
                  <label
                    htmlFor={`room-inventory-${index}`}
                    className="text-sm font-medium"
                  >
                    Số phòng hạng này
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`Giảm số phòng hạng ${index + 1}`}
                      onClick={() => changeRoomInventory(index, -1)}
                      disabled={roomType.totalRooms <= 1}
                      className="h-9 w-9 rounded-full border border-neutral-300 bg-white text-lg disabled:opacity-40"
                    >
                      −
                    </button>
                    <input
                      id={`room-inventory-${index}`}
                      type="number"
                      min={1}
                      max={MAX_ROOM_TYPE_INVENTORY}
                      value={roomType.totalRooms}
                      onChange={(event) =>
                        updateRoomType(index, {
                          totalRooms: Number(event.target.value),
                        })
                      }
                      className="w-20 rounded-lg border border-neutral-300 bg-white p-2 text-center outline-none focus:border-black"
                      required
                    />
                    <button
                      type="button"
                      aria-label={`Tăng thêm một phòng hạng ${index + 1}`}
                      onClick={() => changeRoomInventory(index, 1)}
                      disabled={roomType.totalRooms >= MAX_ROOM_TYPE_INVENTORY}
                      className="h-9 w-9 rounded-full border border-neutral-300 bg-white text-lg disabled:opacity-40"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      aria-label={`Tăng thêm 10 phòng hạng ${index + 1}`}
                      onClick={() => changeRoomInventory(index, 10)}
                      disabled={roomType.totalRooms >= MAX_ROOM_TYPE_INVENTORY}
                      className="rounded-lg border border-emerald-800 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-40"
                    >
                      +10
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="flex flex-col gap-1 text-sm font-medium">
                    Loại giường
                    <select
                      value={roomType.bedType}
                      onChange={(event) =>
                        updateRoomType(index, {
                          bedType: event.target.value as RoomBedType,
                        })
                      }
                      className="w-full rounded-lg border border-neutral-300 p-3 font-normal outline-none focus:border-black"
                    >
                      {ROOM_BED_TYPES.map((bedType) => (
                        <option key={bedType.value} value={bedType.value}>
                          {bedType.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-sm font-medium">
                    Số giường mỗi phòng
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={roomType.bedCount}
                      onChange={(event) =>
                        updateRoomType(index, {
                          bedCount: Number(event.target.value),
                        })
                      }
                      className="w-full rounded-lg border border-neutral-300 p-3 font-normal outline-none focus:border-black"
                      required
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-sm font-medium">
                    Số WC riêng mỗi phòng (0 nếu dùng chung)
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={roomType.bathroomCount}
                      onChange={(event) =>
                        updateRoomType(index, {
                          bathroomCount: Number(event.target.value),
                        })
                      }
                      className="w-full rounded-lg border border-neutral-300 p-3 font-normal outline-none focus:border-black"
                      required
                    />
                  </label>
                </div>
                <textarea
                  value={roomType.description}
                  onChange={(event) => updateRoomType(index, { description: event.target.value })}
                  placeholder="Tiện nghi và ghi chú: TV, vòi sen nóng lạnh, bồn tắm..."
                  aria-label={`Tiện nghi và ghi chú loại phòng ${index + 1}`}
                  className="min-h-20 w-full rounded-lg border border-neutral-300 p-3 outline-none focus:border-black"
                  required
                />
                <input
                  type="text"
                  inputMode="numeric"
                  value={roomType.price}
                  onChange={(event) =>
                    updateRoomType(index, { price: formatVndInput(event.target.value) })
                  }
                  placeholder="Giá mỗi đêm (VNĐ)"
                  className="w-full rounded-lg border border-neutral-300 p-3 outline-none focus:border-black"
                  required
                />
                <MultipleImageUpload
                  value={roomType.imageSrcs}
                  onChange={(imageSrcs) => updateRoomType(index, { imageSrcs })}
                />
              </div>
            ))}
            <button
              type="button"
              onClick={addRoomType}
              className="rounded-lg border border-neutral-400 p-3 font-semibold hover:bg-neutral-50"
            >
              + Thêm loại phòng
            </button>
          </div>
        )}
        {rental ? (
          <>
            <Input
              id="deposit"
              label="Tiền cọc"
              formatPrice
              type="number"
              disabled={isLoading}
              register={register}
              errors={errors}
            />
            <Input
              id="electricityPrice"
              label="Giá điện (đồng / kWh)"
              formatPrice
              disabled={isLoading}
              register={register}
              errors={errors}
            />
            <Input
              id="waterPrice"
              label="Giá nước (đồng / m³)"
              formatPrice
              disabled={isLoading}
              register={register}
              errors={errors}
            />
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="font-semibold">Chính sách huỷ</div>
            {CANCELLATION_POLICIES.map((item) => (
              <div
                key={item.value}
                onClick={() => setCustomValue("cancellationPolicy", item.value)}
                className={`
                  p-4 border-2 rounded-xl cursor-pointer transition
                  ${
                    cancellationPolicy === item.value
                      ? "border-black"
                      : "border-neutral-200"
                  }
                `}
              >
                <div className="font-semibold">{item.label}</div>
                <div className="text-sm font-light text-neutral-500">
                  {item.description}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <Modal
      isOpen={rentModal.isOpen}
      onClose={rentModal.onClose}
      onSubmit={handleSubmit(onSubmit)}
      title={editingListing ? "Chỉnh sửa chỗ ở" : "Đăng chỗ ở"}
      actionLabel={actionLabel}
      disabled={isLoading}
      secondaryActionLabel={secondaryActionLabel}
      secondaryAction={step === STEPS.TYPE ? undefined : onBack}
      body={bodyContent}
    />
  );
};

export default RentModal;

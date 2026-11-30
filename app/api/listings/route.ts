import { NextResponse } from "next/server";
import prisma from "@/app/libs/prismadb";
import getCurrentUser from "@/app/actions/getCurrentUser";
import {
  LISTING_TYPE,
  normalizeListingType,
  priceUnitForType,
} from "@/app/constants/listing";
import { parseVndToNumber } from "@/app/libs/formatVnd";
import { ACCOUNT_ROLE, isHostRole } from "@/app/constants/account";
import { normalizeRoomType } from "@/app/libs/normalizeRoomType";

export async function POST(request: Request) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return NextResponse.json(
      { error: "Vui lòng nhập tiêu đề, mô tả, vị trí, giá và ít nhất một ảnh." },
      { status: 400 },
    );
  }

  if (!isHostRole(currentUser.role) && currentUser.role !== ACCOUNT_ROLE.ADMIN) {
    return NextResponse.json(
      { error: "Chỉ tài khoản Người cho thuê mới đăng được tin." },
      { status: 403 },
    );
  }

  const body = await request.json();
  const {
    category,
    location,
    guestCount,
    roomCount,
    bathroomCount,
    imageSrc,
    imageSrcs: rawImageSrcs,
    price,
    title,
    description,
    listingType: rawType,
    electricityPrice,
    waterPrice,
    deposit,
    cancellationPolicy,
    roomTypes,
  } = body;

  const imageSrcs = Array.isArray(rawImageSrcs)
    ? rawImageSrcs.filter(
        (value: unknown): value is string =>
          typeof value === "string" && value.trim().length > 0
      ).slice(0, 5)
    : typeof imageSrc === "string" && imageSrc
      ? [imageSrc]
      : [];
  const coverImage = imageSrcs[0] ?? imageSrc;

  if (
    !title ||
    !description ||
    !coverImage ||
    !location?.province ||
    !location?.district ||
    !location?.ward ||
    !Number.isFinite(Number(location.latitude)) ||
    !Number.isFinite(Number(location.longitude)) ||
    !price
  ) {
    return NextResponse.json(
      { error: "Vui lòng nhập tiêu đề, mô tả, vị trí, giá và ít nhất một ảnh." },
      { status: 400 },
    );
  }

  const listingType = normalizeListingType(rawType);
  const isRental = listingType === LISTING_TYPE.RENTAL_ROOM;
  const roomTypeInputs: unknown[] = !isRental && Array.isArray(roomTypes)
    ? roomTypes
    : [];
  const roomTypesWithIds = roomTypeInputs
    .map(normalizeRoomType)
    .filter((roomType) => roomType !== null);

  if (roomTypesWithIds.length !== roomTypeInputs.length) {
    return NextResponse.json(
      { error: "Kiểm tra tên, giá, ảnh, số phòng, loại/số giường và số WC của từng loại phòng." },
      { status: 400 }
    );
  }

  const normalizedRoomTypes = roomTypesWithIds.map((roomType) => {
    const createData = { ...roomType };
    delete createData.id;
    return createData;
  });

  if (!isRental && normalizedRoomTypes.length === 0) {
    return NextResponse.json(
      { error: "At least one room type is required for hotels and homestays." },
      { status: 400 }
    );
  }

  const nightlyPrices = normalizedRoomTypes.map((roomType) => roomType.price);

  const listing = await prisma.listing.create({
    data: {
      category: Array.isArray(category) ? category : [],
      province: location.province,
      district: location.district,
      ward: location.ward || null,
      addressDetail: location.addressDetail || null,
      latitude: Number(location.latitude),
      longitude: Number(location.longitude),
      location: {
        type: "Point",
        coordinates: [
          Number(location.longitude),
          Number(location.latitude),
        ],
      },
      embedding: [],
      guestCount,
      roomCount,
      bathroomCount,
      imageSrc: coverImage,
      imageSrcs,
      isAvailable: true,
      price: isRental
        ? parseVndToNumber(price)
        : Math.min(...nightlyPrices),
      title,
      description,
      userId: currentUser.id,
      listingType,
      priceUnit: priceUnitForType(listingType),
      electricityPrice: isRental && parseVndToNumber(electricityPrice) > 0
        ? parseVndToNumber(electricityPrice)
        : null,
      waterPrice: isRental && parseVndToNumber(waterPrice) > 0
        ? parseVndToNumber(waterPrice)
        : null,
      deposit: isRental && parseVndToNumber(deposit) > 0
        ? parseVndToNumber(deposit)
        : null,
      cancellationPolicy: isRental
        ? null
        : cancellationPolicy || "moderate",
      roomTypes: normalizedRoomTypes.length
        ? { create: normalizedRoomTypes }
        : undefined,
    },
  });

  return NextResponse.json(listing);
}

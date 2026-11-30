import { NextResponse } from "next/server";

import prisma from "@/app/libs/prismadb";
import getCurrentUser from "@/app/actions/getCurrentUser";
import { isAdminRole, isHostRole } from "@/app/constants/account";
import {
  CANCELLATION_POLICIES,
  LISTING_TYPE,
  normalizeListingType,
  priceUnitForType,
} from "@/app/constants/listing";
import { parseVndToNumber } from "@/app/libs/formatVnd";
import { normalizeRoomType } from "@/app/libs/normalizeRoomType";

interface IParams {
  listingId?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<IParams> }
) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }

  const isAdmin = isAdminRole(currentUser.role);
  if (!isAdmin && !isHostRole(currentUser.role)) {
    return NextResponse.json(
      { error: "Chỉ tài khoản Người cho thuê mới có thể sửa tin." },
      { status: 403 },
    );
  }

  const { listingId } = await params;
  if (!listingId || !/^[a-f\d]{24}$/i.test(listingId)) {
    return NextResponse.json(
      { error: "Mã tin đăng không hợp lệ." },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu gửi lên không hợp lệ." },
      { status: 400 },
    );
  }

  if (!isRecord(body) || !isRecord(body.location)) {
    return NextResponse.json(
      { error: "Thông tin tin đăng không hợp lệ." },
      { status: 400 },
    );
  }

  const listing = await prisma.listing.findFirst({
    where: {
      id: listingId,
      ...(isAdmin ? {} : { userId: currentUser.id }),
    },
    include: { roomTypes: true },
  });

  if (!listing) {
    return NextResponse.json(
      { error: "Không tìm thấy tin đăng của bạn." },
      { status: 404 },
    );
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const location = body.location;
  const province = typeof location.province === "string" ? location.province.trim() : "";
  const district = typeof location.district === "string" ? location.district.trim() : "";
  const ward = typeof location.ward === "string" ? location.ward.trim() : "";
  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  const imageSrcs = Array.isArray(body.imageSrcs)
    ? body.imageSrcs
        .filter(
          (imageSrc): imageSrc is string =>
            typeof imageSrc === "string" && imageSrc.trim().length > 0,
        )
        .slice(0, 5)
    : [];
  const listingType = normalizeListingType(
    typeof body.listingType === "string" ? body.listingType : null,
  );
  const isRental = listingType === LISTING_TYPE.RENTAL_ROOM;
  const guestCount = Number(body.guestCount);
  const roomCount = Number(body.roomCount);
  const bathroomCount = Number(body.bathroomCount);
  const price = parseVndToNumber(body.price);

  if (
    !title ||
    !description ||
    !province ||
    !district ||
    !ward ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    imageSrcs.length === 0 ||
    !Number.isInteger(guestCount) ||
    guestCount < 1 ||
    !Number.isInteger(roomCount) ||
    roomCount < 1 ||
    !Number.isInteger(bathroomCount) ||
    bathroomCount < 1 ||
    (isRental && price <= 0)
  ) {
    return NextResponse.json(
      { error: "Vui lòng kiểm tra thông tin, vị trí, giá và ít nhất một ảnh." },
      { status: 400 },
    );
  }

  const roomTypeInputs = Array.isArray(body.roomTypes) ? body.roomTypes : [];
  const normalizedInputs = isRental
    ? []
    : roomTypeInputs.map(normalizeRoomType);
  if (
    (!isRental && normalizedInputs.length === 0) ||
    normalizedInputs.some((roomType) => roomType === null)
  ) {
    return NextResponse.json(
      { error: "Vui lòng kiểm tra thông tin của từng loại phòng." },
      { status: 400 },
    );
  }

  const normalizedRoomTypes = normalizedInputs.filter(
    (roomType) => roomType !== null,
  );
  const roomTypeIds = normalizedRoomTypes
    .map((roomType) => roomType.id)
    .filter((id): id is string => id !== undefined);
  const existingRoomTypeIds = new Set(listing.roomTypes.map((roomType) => roomType.id));
  if (
    new Set(roomTypeIds).size !== roomTypeIds.length ||
    roomTypeIds.some((id) => !existingRoomTypeIds.has(id))
  ) {
    return NextResponse.json(
      { error: "Loại phòng không thuộc tin đăng này." },
      { status: 400 },
    );
  }

  const removedRoomTypeIds = listing.roomTypes
    .map((roomType) => roomType.id)
    .filter((id) => !roomTypeIds.includes(id));
  if (removedRoomTypeIds.length > 0) {
    const futureReservations = await prisma.reservation.count({
      where: {
        listingId,
        roomTypeId: { in: removedRoomTypeIds },
        endDate: { gt: new Date() },
      },
    });
    if (futureReservations > 0) {
      return NextResponse.json(
        { error: "Không thể xoá loại phòng đang có lượt đặt trong tương lai." },
        { status: 409 },
      );
    }
  }

  const nightlyPrices = normalizedRoomTypes.map((roomType) => roomType.price);
  const cancellationPolicy =
    typeof body.cancellationPolicy === "string" &&
    CANCELLATION_POLICIES.some((policy) => policy.value === body.cancellationPolicy)
      ? body.cancellationPolicy
      : "moderate";
  const listingData = {
    category: Array.isArray(body.category)
      ? body.category.filter((item): item is string => typeof item === "string")
      : [],
    province,
    district,
    ward,
    addressDetail:
      typeof location.addressDetail === "string" && location.addressDetail.trim()
        ? location.addressDetail.trim()
        : null,
    latitude,
    longitude,
    location: {
      type: "Point",
      coordinates: [longitude, latitude],
    },
    guestCount,
    roomCount,
    bathroomCount,
    imageSrc: imageSrcs[0],
    imageSrcs,
    price: isRental ? price : Math.min(...nightlyPrices),
    title,
    description,
    listingType,
    priceUnit: priceUnitForType(listingType),
    electricityPrice:
      isRental && parseVndToNumber(body.electricityPrice) > 0
        ? parseVndToNumber(body.electricityPrice)
        : null,
    waterPrice:
      isRental && parseVndToNumber(body.waterPrice) > 0
        ? parseVndToNumber(body.waterPrice)
        : null,
    deposit:
      isRental && parseVndToNumber(body.deposit) > 0
        ? parseVndToNumber(body.deposit)
        : null,
    cancellationPolicy: isRental ? null : cancellationPolicy,
    status: "pending",
  };

  try {
    await prisma.$transaction(async (transaction) => {
      const listingUpdate = await transaction.listing.updateMany({
        where: {
          id: listingId,
          ...(isAdmin ? {} : { userId: currentUser.id }),
        },
        data: listingData,
      });

      if (listingUpdate.count !== 1) {
        throw new Error("Listing ownership changed during update.");
      }

      for (const { id, ...roomTypeData } of normalizedRoomTypes) {
        if (id) {
          const roomTypeUpdate = await transaction.roomType.updateMany({
            where: { id, listingId },
            data: roomTypeData,
          });
          if (roomTypeUpdate.count !== 1) {
            throw new Error("Room type ownership changed during update.");
          }
        } else {
          await transaction.roomType.create({
            data: { ...roomTypeData, listingId },
          });
        }
      }

      if (removedRoomTypeIds.length > 0) {
        await transaction.roomType.deleteMany({
          where: { listingId, id: { in: removedRoomTypeIds } },
        });
      }
    });
  } catch (error) {
    console.error("Failed to update listing", error);
    return NextResponse.json(
      { error: "Không lưu được thay đổi. Vui lòng thử lại." },
      { status: 500 },
    );
  }

  return NextResponse.json({ status: "pending" });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<IParams> }
) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return NextResponse.error();
  }

  const { listingId } = await params;

  if (!listingId || typeof listingId !== "string") {
    throw new Error("Invalid ID");
  }

  const listing = await prisma.listing.deleteMany({
    where: {
      id: listingId,
      userId: currentUser.id,
    },
  });

  return NextResponse.json(listing);
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<IParams> }
) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }

  const isAdmin = isAdminRole(currentUser.role);
  if (!isAdmin && !isHostRole(currentUser.role)) {
    return NextResponse.json(
      { error: "Chỉ chủ nhà mới có thể đổi trạng thái phòng." },
      { status: 403 },
    );
  }

  const { listingId } = await params;
  if (!listingId || !/^[a-f\d]{24}$/i.test(listingId)) {
    return NextResponse.json(
      { error: "Mã tin đăng không hợp lệ." },
      { status: 400 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu gửi lên không hợp lệ." },
      { status: 400 },
    );
  }

  if (!isRecord(body) || typeof body.isAvailable !== "boolean") {
    return NextResponse.json(
      { error: "Trạng thái phòng không hợp lệ." },
      { status: 400 },
    );
  }

  const { count } = await prisma.listing.updateMany({
    where: {
      id: listingId,
      ...(isAdmin ? {} : { userId: currentUser.id }),
    },
    data: {
      isAvailable: body.isAvailable,
    },
  });

  if (count === 0) {
    return NextResponse.json(
      { error: "Không tìm thấy tin đăng của bạn." },
      { status: 404 },
    );
  }

  return NextResponse.json({ isAvailable: body.isAvailable });
}

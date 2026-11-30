import { NextResponse } from "next/server";
import { isBefore, startOfDay } from "date-fns";
import { isHostRole } from "@/app/constants/account";
import getCurrentUser from "@/app/actions/getCurrentUser";
import prisma from "@/app/libs/prismadb";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }
  if (isHostRole(currentUser.role)) {
    return NextResponse.json(
      { error: "Host không thể đánh giá bằng tài khoản cho thuê." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu đánh giá không hợp lệ." },
      { status: 400 },
    );
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { error: "Dữ liệu đánh giá không hợp lệ." },
      { status: 400 },
    );
  }

  const reservationId =
    typeof body.reservationId === "string" ? body.reservationId : "";
  const rating = Number(body.rating);
  const comment =
    typeof body.comment === "string" ? body.comment.trim() : "";
  if (
    !/^[a-f\d]{24}$/i.test(reservationId) ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    (body.comment !== undefined &&
      body.comment !== null &&
      typeof body.comment !== "string") ||
    comment.length > 1000
  ) {
    return NextResponse.json(
      { error: "Chọn số sao từ 1 đến 5; bình luận tối đa 1000 ký tự." },
      { status: 400 },
    );
  }

  const reservation = await prisma.reservation.findUnique({
    where: { id: reservationId },
    include: { listing: true },
  });
  if (!reservation || reservation.userId !== currentUser.id) {
    return NextResponse.json(
      { error: "Không tìm thấy lượt đặt phòng của bạn." },
      { status: 404 },
    );
  }
  if (reservation.listing.userId === currentUser.id) {
    return NextResponse.json(
      { error: "Bạn không thể đánh giá chỗ ở do chính mình đăng." },
      { status: 403 },
    );
  }
  if (reservation.status === "pending") {
    return NextResponse.json(
      { error: "Chủ nhà cần xác nhận đặt phòng trước khi đánh giá." },
      { status: 409 },
    );
  }
  if (!reservation.checkedInAt) {
    return NextResponse.json(
      { error: "Chủ nhà chưa xác nhận bạn đã nhận phòng." },
      { status: 409 },
    );
  }
  if (
    !isBefore(
      startOfDay(reservation.endDate),
      startOfDay(new Date()),
    )
  ) {
    return NextResponse.json(
      { error: "Bạn chỉ có thể đánh giá sau ngày trả phòng." },
      { status: 409 },
    );
  }

  const existingReview = await prisma.review.findUnique({
    where: { reservationId },
    select: { id: true },
  });
  if (existingReview) {
    return NextResponse.json(
      { error: "Lượt đặt phòng này đã được đánh giá." },
      { status: 409 },
    );
  }

  try {
    const review = await prisma.$transaction(async (transaction) => {
      const createdReview = await transaction.review.create({
        data: {
          rating,
          comment: comment || null,
          listingId: reservation.listingId,
          userId: currentUser.id,
          reservationId,
        },
      });

      await transaction.listing.update({
        where: { id: reservation.listingId },
        data: {
          ratingSum: { increment: rating },
          reviewCount: { increment: 1 },
        },
      });

      return createdReview;
    });

    return NextResponse.json({
      id: review.id,
      rating: review.rating,
      comment: review.comment,
      createdAt: review.createdAt.toISOString(),
    });
  } catch (error) {
    if (isRecord(error) && error.code === "P2002") {
      return NextResponse.json(
        { error: "Lượt đặt phòng này đã được đánh giá." },
        { status: 409 },
      );
    }

    console.error("Failed to create stay review", error);
    return NextResponse.json(
      { error: "Không lưu được đánh giá. Vui lòng thử lại." },
      { status: 500 },
    );
  }
}

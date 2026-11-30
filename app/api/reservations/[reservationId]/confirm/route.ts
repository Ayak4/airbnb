import { NextResponse } from "next/server";
import getCurrentUser from "@/app/actions/getCurrentUser";
import { isHostRole } from "@/app/constants/account";
import prisma from "@/app/libs/prismadb";
import { generateReservationCode } from "@/app/libs/reservationCode";
import { sendReservationEmail } from "@/app/libs/sendReservationEmail";

interface RouteParams {
  reservationId?: string;
}

export async function POST(
  _request: Request,
  { params }: { params: Promise<RouteParams> },
) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }
  if (!isHostRole(currentUser.role)) {
    return NextResponse.json(
      { error: "Chỉ chủ nhà mới có thể xác nhận đặt phòng." },
      { status: 403 },
    );
  }

  const { reservationId } = await params;
  if (!reservationId || !/^[a-f\d]{24}$/i.test(reservationId)) {
    return NextResponse.json(
      { error: "Mã đặt phòng không hợp lệ." },
      { status: 400 },
    );
  }

  const reservation = await prisma.reservation.findFirst({
    where: {
      id: reservationId,
      listing: { userId: currentUser.id },
    },
    include: {
      listing: { select: { title: true } },
      user: { select: { name: true, email: true } },
    },
  });
  if (!reservation) {
    return NextResponse.json(
      { error: "Không tìm thấy lượt đặt phòng thuộc chỗ ở của bạn." },
      { status: 404 },
    );
  }
  const bookingCode = reservation.bookingCode ?? generateReservationCode();
  if (reservation.status === "confirmed") {
    return NextResponse.json({ status: "confirmed", bookingCode });
  }
  if (reservation.status !== "pending") {
    return NextResponse.json(
      { error: "Lượt đặt phòng này không thể xác nhận." },
      { status: 409 },
    );
  }

  const updated = await prisma.reservation.updateMany({
    where: {
      id: reservation.id,
      status: "pending",
      listing: { userId: currentUser.id },
    },
    data: { status: "confirmed", bookingCode },
  });
  if (updated.count === 0) {
    return NextResponse.json(
      { error: "Lượt đặt phòng đã được cập nhật. Vui lòng tải lại trang." },
      { status: 409 },
    );
  }

  let emailResult = { configured: false, sent: false };
  try {
    emailResult = await sendReservationEmail({
      to: reservation.user.email,
      guestName: reservation.user.name,
      bookingCode,
      listingTitle: reservation.listing.title,
      startDate: reservation.startDate,
      endDate: reservation.endDate,
      totalPrice: reservation.totalPrice,
      status: "confirmed",
    });
  } catch (error) {
    console.error("Failed to send reservation confirmation email", error);
  }

  return NextResponse.json({
    status: "confirmed",
    bookingCode,
    emailConfigured: emailResult.configured,
    emailSent: emailResult.sent,
  });
}

import { NextResponse } from "next/server";
import { isBefore, startOfDay } from "date-fns";
import { isHostRole } from "@/app/constants/account";
import getCurrentUser from "@/app/actions/getCurrentUser";
import prisma from "@/app/libs/prismadb";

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
      { error: "Chỉ chủ nhà mới có thể xác nhận nhận phòng." },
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
  });

  if (!reservation) {
    return NextResponse.json(
      { error: "Không tìm thấy lượt đặt phòng của khách sạn bạn." },
      { status: 404 },
    );
  }
  if (reservation.status === "pending") {
    return NextResponse.json(
      { error: "Chủ nhà cần xác nhận đặt phòng trước khi check-in." },
      { status: 409 },
    );
  }
  if (reservation.checkedInAt) {
    return NextResponse.json({
      checkedInAt: reservation.checkedInAt.toISOString(),
    });
  }

  const today = startOfDay(new Date());
  if (
    isBefore(today, startOfDay(reservation.startDate)) ||
    !isBefore(today, startOfDay(reservation.endDate))
  ) {
    return NextResponse.json(
      { error: "Chỉ có thể xác nhận check-in từ ngày nhận phòng đến trước ngày trả phòng." },
      { status: 409 },
    );
  }

  const checkedInAt = new Date();
  const updatedReservation = await prisma.reservation.update({
    where: { id: reservation.id },
    data: { checkedInAt },
  });

  return NextResponse.json({
    checkedInAt: updatedReservation.checkedInAt?.toISOString() ?? null,
  });
}

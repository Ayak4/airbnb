import { NextResponse } from "next/server";
import getCurrentUser from "@/app/actions/getCurrentUser";
import getUnreadHostReservationCount from "@/app/actions/getUnreadHostReservationCount";
import prisma from "@/app/libs/prismadb";
import { isHostRole } from "@/app/constants/account";

export async function GET() {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }
  if (!isHostRole(currentUser.role)) {
    return NextResponse.json({ error: "Chỉ chủ nhà mới xem được thông báo đặt chỗ." }, { status: 403 });
  }

  const count = await getUnreadHostReservationCount(currentUser.id);
  return NextResponse.json({ count });
}

export async function POST() {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }
  if (!isHostRole(currentUser.role)) {
    return NextResponse.json({ error: "Chỉ chủ nhà mới có thể đọc thông báo đặt chỗ." }, { status: 403 });
  }

  await prisma.reservation.updateMany({
    where: {
      listing: { userId: currentUser.id },
      OR: [
        { hostViewedAt: null },
        { hostViewedAt: { isSet: false } },
      ],
    },
    data: { hostViewedAt: new Date() },
  });

  return NextResponse.json({ count: 0 });
}

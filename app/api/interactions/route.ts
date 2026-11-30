import { NextRequest, NextResponse } from "next/server";
import prisma from "@/app/libs/prismadb";
import getCurrentUser from "@/app/actions/getCurrentUser";

const WEIGHTS: Record<string, number> = {
  view: 1.0,
  favorite: 2.5,
  booking: 4.0,
};

export async function POST(request: NextRequest) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { listingId, type } = await request.json();

  if (!["view", "favorite", "booking"].includes(type)) {
    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  }

  await prisma.userInteraction.upsert({
    where: {
      userId_listingId_type: {
        userId: currentUser.id,
        listingId,
        type,
      },
    },
    update: { updatedAt: new Date() },
    create: {
      userId: currentUser.id,
      listingId,
      type,
      weight: WEIGHTS[type],
    },
  });

  return NextResponse.json({ success: true });
}
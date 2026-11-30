import { NextResponse } from "next/server";
import getCurrentUser from "@/app/actions/getCurrentUser";
import prisma from "@/app/libs/prismadb";
import { ACCOUNT_ROLE, isHostRole } from "@/app/constants/account";

const isObjectId = (value: string) => /^[a-f\d]{24}$/i.test(value);

export async function GET() {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }

  try {
    const where =
      currentUser.role === ACCOUNT_ROLE.ADMIN
        ? { OR: [{ guestId: currentUser.id }, { hostId: currentUser.id }] }
        : isHostRole(currentUser.role)
          ? { hostId: currentUser.id }
          : { guestId: currentUser.id };

    const conversations = await prisma.conversation.findMany({
      where,
      include: {
        listing: { select: { id: true, title: true, imageSrc: true } },
        guest: { select: { id: true, name: true, image: true } },
        host: { select: { id: true, name: true, image: true, phone: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { id: true, content: true, senderId: true, createdAt: true },
        },
      },
    });

    return NextResponse.json(
      conversations.map((conversation) => ({
        ...conversation,
        createdAt: conversation.createdAt.toISOString(),
        messages: conversation.messages.map((message) => ({
          ...message,
          createdAt: message.createdAt.toISOString(),
        })),
      }))
    );
  } catch (error) {
    console.error("CONVERSATIONS_LIST_ERROR", error);
    return NextResponse.json(
      { error: "Không thể tải hộp thư. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }

  let body: { listingId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const listingId = typeof body.listingId === "string" ? body.listingId : "";
  if (!isObjectId(listingId)) {
    return NextResponse.json({ error: "Tin đăng không hợp lệ." }, { status: 400 });
  }

  try {
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true, userId: true, status: true },
    });
    if (!listing || listing.status !== "approved") {
      return NextResponse.json({ error: "Không tìm thấy tin đăng." }, { status: 404 });
    }
    if (isHostRole(currentUser.role) || currentUser.role === ACCOUNT_ROLE.ADMIN) {
      return NextResponse.json(
        { error: "Chỉ tài khoản Người thuê mới nhắn tin cho chủ nhà. Hãy đăng nhập tài khoản Người thuê." },
        { status: 403 }
      );
    }
    if (listing.userId === currentUser.id) {
      return NextResponse.json(
        { error: "Bạn không thể nhắn tin cho chính mình." },
        { status: 403 }
      );
    }

    const conversation = await prisma.conversation.upsert({
      where: {
        listingId_guestId: { listingId: listing.id, guestId: currentUser.id },
      },
      update: {},
      create: {
        listingId: listing.id,
        hostId: listing.userId,
        guestId: currentUser.id,
      },
      select: { id: true },
    });

    return NextResponse.json({ conversationId: conversation.id });
  } catch (error) {
    console.error("CONVERSATION_CREATE_ERROR", error);
    return NextResponse.json(
      { error: "Không thể mở cuộc trò chuyện. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}

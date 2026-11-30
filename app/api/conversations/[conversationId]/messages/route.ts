import { NextResponse } from "next/server";
import getCurrentUser from "@/app/actions/getCurrentUser";
import prisma from "@/app/libs/prismadb";
import { ACCOUNT_ROLE, isHostRole } from "@/app/constants/account";

interface RouteContext {
  params: Promise<{ conversationId: string }>;
}

const isObjectId = (value: string) => /^[a-f\d]{24}$/i.test(value);

async function getParticipantConversation(
  conversationId: string,
  userId: string,
  role?: string | null,
) {
  if (!isObjectId(conversationId)) {
    return null;
  }

  const side =
    role === ACCOUNT_ROLE.ADMIN
      ? { OR: [{ guestId: userId }, { hostId: userId }] }
      : isHostRole(role)
        ? { hostId: userId }
        : { guestId: userId };

  return prisma.conversation.findFirst({
    where: { id: conversationId, ...side },
    select: { id: true },
  });
}

export async function GET(_request: Request, { params }: RouteContext) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }

  const { conversationId } = await params;
  try {
    const conversation = await getParticipantConversation(
      conversationId,
      currentUser.id,
      currentUser.role,
    );
    if (!conversation) {
      return NextResponse.json(
        { error: "Không tìm thấy cuộc trò chuyện." },
        { status: 404 }
      );
    }

    const messages = await prisma.message.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { sender: { select: { id: true, name: true, image: true } } },
    });

    return NextResponse.json(
      messages
        .reverse()
        .map((message) => ({
          ...message,
          createdAt: message.createdAt.toISOString(),
        }))
    );
  } catch (error) {
    console.error("CONVERSATION_MESSAGES_READ_ERROR", error);
    return NextResponse.json(
      { error: "Không thể tải tin nhắn. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }

  const { conversationId } = await params;
  let body: { content?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const content = typeof body.content === "string" ? body.content.trim() : "";
  if (!content || content.length > 2000) {
    return NextResponse.json(
      { error: "Tin nhắn phải có từ 1 đến 2.000 ký tự." },
      { status: 400 }
    );
  }

  try {
    const conversation = await getParticipantConversation(
      conversationId,
      currentUser.id,
      currentUser.role,
    );
    if (!conversation) {
      return NextResponse.json(
        { error: "Không tìm thấy cuộc trò chuyện." },
        { status: 404 }
      );
    }

    const message = await prisma.message.create({
      data: {
        conversationId: conversation.id,
        senderId: currentUser.id,
        content,
      },
      include: { sender: { select: { id: true, name: true, image: true } } },
    });

    return NextResponse.json({
      ...message,
      createdAt: message.createdAt.toISOString(),
    });
  } catch (error) {
    console.error("CONVERSATION_MESSAGE_SEND_ERROR", error);
    return NextResponse.json(
      { error: "Không thể gửi tin nhắn. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}

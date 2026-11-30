import { NextResponse } from "next/server";
import getCurrentUser from "@/app/actions/getCurrentUser";
import prisma from "@/app/libs/prismadb";
import { isHostRole } from "@/app/constants/account";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function GET() {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }
  if (!isHostRole(currentUser.role)) {
    return NextResponse.json(
      { error: "Chỉ tài khoản Người cho thuê mới gửi yêu cầu xác minh." },
      { status: 403 },
    );
  }

  const [user, requests] = await Promise.all([
    prisma.user.findUnique({
      where: { id: currentUser.id },
      select: { name: true, email: true, phone: true },
    }),
    prisma.hostVerificationRequest.findMany({
      where: { hostId: currentUser.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        contactName: true,
        contactPhone: true,
        note: true,
        status: true,
        createdAt: true,
        reviewedAt: true,
      },
    }),
  ]);

  return NextResponse.json({
    contact: user,
    requests: requests.map((request) => ({
      ...request,
      createdAt: request.createdAt.toISOString(),
      reviewedAt: request.reviewedAt?.toISOString() ?? null,
    })),
  });
}

export async function POST(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Bạn cần đăng nhập." }, { status: 401 });
  }
  if (!isHostRole(currentUser.role)) {
    return NextResponse.json(
      { error: "Chỉ tài khoản Người cho thuê mới gửi yêu cầu xác minh." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }
  if (!isRecord(body)) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const contactName =
    typeof body.contactName === "string" ? body.contactName.trim() : "";
  const contactPhone =
    typeof body.contactPhone === "string"
      ? body.contactPhone.replace(/\D/g, "")
      : "";
  const note = typeof body.note === "string" ? body.note.trim() : "";

  if (
    (body.note !== undefined && body.note !== null && typeof body.note !== "string") ||
    contactName.length < 2 ||
    contactName.length > 100 ||
    contactPhone.length < 9 ||
    contactPhone.length > 15 ||
    note.length > 1000
  ) {
    return NextResponse.json(
      { error: "Vui lòng kiểm tra tên, số điện thoại và ghi chú (tối đa 1.000 ký tự)." },
      { status: 400 },
    );
  }

  const previousRequest = await prisma.hostVerificationRequest.findFirst({
    where: { hostId: currentUser.id },
    orderBy: { createdAt: "desc" },
    select: { status: true },
  });
  if (previousRequest?.status === "pending") {
    return NextResponse.json(
      { error: "Bạn đã có yêu cầu xác minh đang chờ xử lý." },
      { status: 409 },
    );
  }
  if (previousRequest?.status === "approved") {
    return NextResponse.json(
      { error: "Tài khoản của bạn đã được xác minh." },
      { status: 409 },
    );
  }

  const verificationRequest = await prisma.hostVerificationRequest.create({
    data: {
      hostId: currentUser.id,
      contactName,
      contactPhone,
      note: note || null,
    },
    select: { id: true, status: true, createdAt: true },
  });

  return NextResponse.json(
    {
      ...verificationRequest,
      createdAt: verificationRequest.createdAt.toISOString(),
    },
    { status: 201 },
  );
}

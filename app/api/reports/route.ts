import { NextResponse } from "next/server";
import getCurrentUser from "@/app/actions/getCurrentUser";
import prisma from "@/app/libs/prismadb";
import { isAdminRole } from "@/app/constants/account";

const LISTING_REASONS = new Set([
  "inaccurate_information",
  "suspected_scam",
  "unavailable",
  "inappropriate_content",
  "other",
]);
const USER_REASONS = new Set([
  "impersonation",
  "harassment",
  "suspected_scam",
  "other",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    return NextResponse.json({ error: "Bạn cần đăng nhập để gửi báo cáo." }, { status: 401 });
  }
  if (isAdminRole(currentUser.role)) {
    return NextResponse.json(
      { error: "Tài khoản quản trị không thể gửi báo cáo người dùng." },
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

  const targetType = body.targetType;
  const reason = typeof body.reason === "string" ? body.reason : "";
  const details = typeof body.details === "string" ? body.details.trim() : "";
  const listingId = typeof body.listingId === "string" ? body.listingId : "";
  const reportedUserId =
    typeof body.reportedUserId === "string" ? body.reportedUserId : "";

  if (
    (body.details !== undefined &&
      body.details !== null &&
      typeof body.details !== "string") ||
    details.length > 1000
  ) {
    return NextResponse.json(
      { error: "Nội dung bổ sung không được vượt quá 1.000 ký tự." },
      { status: 400 },
    );
  }

  let reportTarget:
    | { listingId: string; reportedUserId?: never }
    | { reportedUserId: string; listingId?: never };

  if (targetType === "listing") {
    if (
      !/^[a-f\d]{24}$/i.test(listingId) ||
      reportedUserId ||
      !LISTING_REASONS.has(reason)
    ) {
      return NextResponse.json(
        { error: "Thông tin báo cáo chỗ ở không hợp lệ." },
        { status: 400 },
      );
    }
    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      select: { id: true, userId: true, status: true },
    });
    if (!listing || listing.status !== "approved") {
      return NextResponse.json({ error: "Không tìm thấy chỗ ở." }, { status: 404 });
    }
    if (listing.userId === currentUser.id) {
      return NextResponse.json(
        { error: "Bạn không thể báo cáo tin đăng của chính mình." },
        { status: 403 },
      );
    }
    reportTarget = { listingId };
  } else if (targetType === "user") {
    if (
      !/^[a-f\d]{24}$/i.test(reportedUserId) ||
      listingId ||
      !USER_REASONS.has(reason)
    ) {
      return NextResponse.json(
        { error: "Thông tin báo cáo tài khoản không hợp lệ." },
        { status: 400 },
      );
    }
    if (reportedUserId === currentUser.id) {
      return NextResponse.json(
        { error: "Bạn không thể báo cáo chính mình." },
        { status: 403 },
      );
    }
    const reportedUser = await prisma.user.findUnique({
      where: { id: reportedUserId },
      select: { id: true, role: true },
    });
    if (!reportedUser || isAdminRole(reportedUser.role)) {
      return NextResponse.json(
        { error: "Không tìm thấy tài khoản có thể báo cáo." },
        { status: 404 },
      );
    }
    reportTarget = { reportedUserId };
  } else {
    return NextResponse.json(
      { error: "Loại đối tượng báo cáo không hợp lệ." },
      { status: 400 },
    );
  }

  const duplicate = await prisma.report.findFirst({
    where: {
      reporterId: currentUser.id,
      status: "pending",
      ...(reportTarget.listingId
        ? { listingId: reportTarget.listingId }
        : { reportedUserId: reportTarget.reportedUserId }),
    },
    select: { id: true },
  });
  if (duplicate) {
    return NextResponse.json(
      { error: "Bạn đã gửi báo cáo đang chờ xử lý cho đối tượng này." },
      { status: 409 },
    );
  }

  const report = await prisma.report.create({
    data: {
      reporterId: currentUser.id,
      listingId: reportTarget.listingId,
      reportedUserId: reportTarget.reportedUserId,
      reason,
      details: details || null,
    },
    select: { id: true, status: true, createdAt: true },
  });

  return NextResponse.json(
    { ...report, createdAt: report.createdAt.toISOString() },
    { status: 201 },
  );
}

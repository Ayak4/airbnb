import { NextResponse } from "next/server";
import getCurrentUser from "@/app/actions/getCurrentUser";
import prisma from "@/app/libs/prismadb";
import { isAdminRole } from "@/app/constants/account";

interface RouteContext {
  params: Promise<{ reportId: string }>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const currentUser = await getCurrentUser();
  if (!currentUser || !isAdminRole(currentUser.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { reportId } = await params;
  if (!/^[a-f\d]{24}$/i.test(reportId)) {
    return NextResponse.json(
      { error: "Mã báo cáo không hợp lệ." },
      { status: 400 },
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

  const status = body.status;
  const adminNote =
    typeof body.adminNote === "string" ? body.adminNote.trim() : "";
  if (
    (status !== "resolved" && status !== "dismissed") ||
    (body.adminNote !== undefined &&
      body.adminNote !== null &&
      typeof body.adminNote !== "string") ||
    adminNote.length > 1000
  ) {
    return NextResponse.json(
      { error: "Trạng thái hoặc ghi chú quản trị không hợp lệ." },
      { status: 400 },
    );
  }

  const result = await prisma.report.updateMany({
    where: { id: reportId, status: "pending" },
    data: {
      status,
      adminNote: adminNote || null,
      reviewerId: currentUser.id,
      reviewedAt: new Date(),
    },
  });

  if (result.count === 0) {
    return NextResponse.json(
      { error: "Báo cáo không tồn tại hoặc đã được xử lý." },
      { status: 409 },
    );
  }

  return NextResponse.json({ status });
}

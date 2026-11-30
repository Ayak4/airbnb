import { NextResponse } from "next/server";
import getCurrentUser from "@/app/actions/getCurrentUser";
import prisma from "@/app/libs/prismadb";
import { isAdminRole } from "@/app/constants/account";

export async function GET() {
  const currentUser = await getCurrentUser();
  if (!currentUser || !isAdminRole(currentUser.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const include = {
    reporter: { select: { id: true, name: true, email: true, role: true } },
    listing: { select: { id: true, title: true, status: true } },
    reportedUser: { select: { id: true, name: true, email: true, role: true } },
  };
  const [pendingReports, closedReports] = await Promise.all([
    prisma.report.findMany({
      where: { status: "pending" },
      orderBy: { createdAt: "desc" },
      take: 100,
      include,
    }),
    prisma.report.findMany({
      where: { status: { in: ["resolved", "dismissed"] } },
      orderBy: { createdAt: "desc" },
      take: 100,
      include,
    }),
  ]);

  return NextResponse.json(
    [...pendingReports, ...closedReports].map((report) => ({
        ...report,
        createdAt: report.createdAt.toISOString(),
        updatedAt: report.updatedAt.toISOString(),
        reviewedAt: report.reviewedAt?.toISOString() ?? null,
    })),
  );
}

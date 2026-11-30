"use client";

import { useEffect, useState } from "react";
import { toast } from "react-hot-toast";

interface ReportItem {
  id: string;
  reason: string;
  details: string | null;
  status: string;
  adminNote: string | null;
  createdAt: string;
  reporter: { name: string | null; email: string | null; role: string };
  listing: { id: string; title: string; status: string } | null;
  reportedUser: { id: string; name: string | null; email: string | null; role: string } | null;
}

const reasonLabels: Record<string, string> = {
  inaccurate_information: "Thông tin không chính xác",
  suspected_scam: "Nghi ngờ lừa đảo",
  unavailable: "Chỗ ở không còn khả dụng",
  inappropriate_content: "Nội dung không phù hợp",
  impersonation: "Mạo danh",
  harassment: "Quấy rối hoặc ứng xử không phù hợp",
  other: "Lý do khác",
};

const AdminReportsClient = () => {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [error, setError] = useState("");

  const loadReports = async () => {
    setError("");
    try {
      const response = await fetch("/api/admin/reports");
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Không tải được báo cáo.");
      }
      setReports(data as ReportItem[]);
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error ? loadError.message : "Không tải được báo cáo.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReports();
  }, []);

  const updateReport = async (
    reportId: string,
    status: "resolved" | "dismissed",
  ) => {
    setUpdatingId(reportId);
    setError("");
    try {
      const response = await fetch(`/api/admin/reports/${reportId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, adminNote: notes[reportId] ?? "" }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Không cập nhật được báo cáo.");
      }
      toast.success(status === "resolved" ? "Đã đánh dấu báo cáo đã xử lý." : "Đã bỏ qua báo cáo.");
      await loadReports();
    } catch (updateError: unknown) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Không cập nhật được báo cáo.",
      );
    } finally {
      setUpdatingId("");
    }
  };

  if (loading) {
    return <p className="text-sm text-neutral-500">Đang tải báo cáo...</p>;
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-semibold text-neutral-900">Báo cáo</h1>
        <p className="mt-2 text-neutral-500">
          Xem báo cáo về chỗ ở hoặc tài khoản. Việc xử lý báo cáo không tự động gỡ tin hay khóa tài khoản.
        </p>
      </header>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {reports.length === 0 && !error ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-10 text-center text-neutral-500">
          Chưa có báo cáo.
        </div>
      ) : reports.length > 0 ? (
        reports.map((report) => (
          <article key={report.id} className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">
                  {report.listing
                    ? `Báo cáo chỗ ở: ${report.listing.title}`
                    : `Báo cáo tài khoản: ${report.reportedUser?.name || report.reportedUser?.email || "Không rõ"}`}
                </h2>
                <p className="mt-1 text-sm text-neutral-500">
                  Người gửi: {report.reporter.name || report.reporter.email || "Người dùng"} ·{" "}
                  {new Date(report.createdAt).toLocaleString("vi-VN")}
                </p>
              </div>
              <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs">
                {report.status === "pending"
                  ? "Đang chờ"
                  : report.status === "resolved"
                    ? "Đã xử lý"
                    : "Đã bỏ qua"}
              </span>
            </div>
            <p className="text-sm">
              <span className="font-semibold">Lý do:</span>{" "}
              {reasonLabels[report.reason] ?? report.reason}
            </p>
            <p className="whitespace-pre-wrap rounded-lg bg-neutral-50 p-3 text-sm">
              {report.details || "Không có nội dung bổ sung."}
            </p>
            {report.status === "pending" ? (
              <div className="space-y-3">
                <label htmlFor={`report-note-${report.id}`} className="block text-sm font-medium">
                  Ghi chú nội bộ (không hiển thị cho người gửi)
                </label>
                <textarea
                  id={`report-note-${report.id}`}
                  value={notes[report.id] ?? ""}
                  onChange={(event) =>
                    setNotes((current) => ({ ...current, [report.id]: event.target.value }))
                  }
                  maxLength={1000}
                  rows={2}
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={updatingId === report.id}
                    onClick={() => void updateReport(report.id, "resolved")}
                    className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    Đánh dấu đã xử lý
                  </button>
                  <button
                    type="button"
                    disabled={updatingId === report.id}
                    onClick={() => void updateReport(report.id, "dismissed")}
                    className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-semibold disabled:opacity-50"
                  >
                    Bỏ qua báo cáo
                  </button>
                </div>
              </div>
            ) : report.adminNote ? (
              <p className="rounded-lg bg-amber-50 p-3 text-sm">
                Ghi chú nội bộ: {report.adminNote}
              </p>
            ) : null}
          </article>
        ))
      ) : null}
    </div>
  );
};

export default AdminReportsClient;

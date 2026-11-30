"use client";

import { FormEvent, useState } from "react";
import { toast } from "react-hot-toast";
import useLoginModal from "@/app/hooks/useLoginModal";
import { SafeUser } from "@/app/types";

type ReportTarget = "listing" | "user";

interface ReportActionsProps {
  listingId: string;
  hostId: string;
  currentUser?: SafeUser | null;
}

const reasons: Record<ReportTarget, { value: string; label: string }[]> = {
  listing: [
    { value: "inaccurate_information", label: "Thông tin không chính xác" },
    { value: "suspected_scam", label: "Nghi ngờ lừa đảo" },
    { value: "unavailable", label: "Chỗ ở không còn khả dụng" },
    { value: "inappropriate_content", label: "Nội dung không phù hợp" },
    { value: "other", label: "Lý do khác" },
  ],
  user: [
    { value: "impersonation", label: "Mạo danh" },
    { value: "harassment", label: "Quấy rối hoặc ứng xử không phù hợp" },
    { value: "suspected_scam", label: "Nghi ngờ lừa đảo" },
    { value: "other", label: "Lý do khác" },
  ],
};

const ReportActions: React.FC<ReportActionsProps> = ({
  listingId,
  hostId,
  currentUser,
}) => {
  const loginModal = useLoginModal();
  const [target, setTarget] = useState<ReportTarget | null>(null);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const openReport = (nextTarget: ReportTarget) => {
    if (!currentUser) {
      loginModal.onOpen();
      return;
    }
    setTarget(nextTarget);
    setReason(reasons[nextTarget][0].value);
    setDetails("");
  };

  const submitReport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!target || submitting) return;

    setSubmitting(true);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: target,
          listingId: target === "listing" ? listingId : undefined,
          reportedUserId: target === "user" ? hostId : undefined,
          reason,
          details,
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Không gửi được báo cáo.");
      }
      toast.success("Đã gửi báo cáo để quản trị viên xem xét.");
      setTarget(null);
    } catch (error: unknown) {
      toast.error(
        error instanceof Error ? error.message : "Không gửi được báo cáo.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap gap-3 text-sm">
        <button
          type="button"
          onClick={() => openReport("listing")}
          className="text-neutral-500 underline underline-offset-2 hover:text-neutral-900"
        >
          Báo cáo chỗ ở
        </button>
        <button
          type="button"
          onClick={() => openReport("user")}
          className="text-neutral-500 underline underline-offset-2 hover:text-neutral-900"
        >
          Báo cáo chủ nhà
        </button>
      </div>

      {target && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submitting) {
              setTarget(null);
            }
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-dialog-title"
            onSubmit={submitReport}
            className="w-full max-w-lg space-y-4 rounded-xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="report-dialog-title" className="text-lg font-semibold">
                  {target === "listing" ? "Báo cáo chỗ ở" : "Báo cáo chủ nhà"}
                </h2>
                <p className="mt-1 text-sm text-neutral-500">
                  Báo cáo chỉ được gửi đến quản trị viên xem xét.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTarget(null)}
                disabled={submitting}
                aria-label="Đóng"
                className="rounded px-2 text-xl text-neutral-500 hover:bg-neutral-100"
              >
                ×
              </button>
            </div>

            <div>
              <label htmlFor="report-reason" className="mb-1 block text-sm font-medium">
                Lý do báo cáo
              </label>
              <select
                id="report-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2"
              >
                {reasons[target].map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="report-details" className="mb-1 block text-sm font-medium">
                Mô tả thêm (không bắt buộc)
              </label>
              <textarea
                id="report-details"
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                maxLength={1000}
                rows={4}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2"
                placeholder="Cung cấp thông tin giúp quản trị viên xem xét"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTarget(null)}
                disabled={submitting}
                className="rounded-lg border border-neutral-300 px-4 py-2 text-sm"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {submitting ? "Đang gửi..." : "Gửi báo cáo"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};

export default ReportActions;

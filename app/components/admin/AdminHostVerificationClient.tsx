"use client";

import { useEffect, useState } from "react";
import { toast } from "react-hot-toast";

interface VerificationRequest {
  id: string;
  contactName: string;
  contactPhone: string;
  note: string | null;
  createdAt: string;
  host: {
    id: string;
    name: string | null;
    email: string | null;
    phone: string | null;
  };
}

const AdminHostVerificationClient = () => {
  const [requests, setRequests] = useState<VerificationRequest[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [error, setError] = useState("");

  const loadRequests = async () => {
    setError("");
    try {
      const response = await fetch("/api/admin/host-verification");
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Không tải được yêu cầu xác minh.");
      }
      setRequests(data as VerificationRequest[]);
    } catch (loadError: unknown) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Không tải được yêu cầu xác minh.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRequests();
  }, []);

  const decide = async (
    requestId: string,
    status: "approved" | "rejected",
  ) => {
    setUpdatingId(requestId);
    setError("");
    try {
      const response = await fetch(`/api/admin/host-verification/${requestId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, adminNote: notes[requestId] ?? "" }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error ?? "Không cập nhật được yêu cầu.");
      }
      toast.success(status === "approved" ? "Đã xác minh chủ nhà." : "Đã từ chối yêu cầu.");
      await loadRequests();
    } catch (updateError: unknown) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : "Không cập nhật được yêu cầu.",
      );
    } finally {
      setUpdatingId("");
    }
  };

  if (loading) {
    return <p className="text-sm text-neutral-500">Đang tải yêu cầu...</p>;
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-semibold text-neutral-900">Xác minh chủ nhà</h1>
        <p className="mt-2 text-neutral-500">
          Xem xét thông tin liên hệ và ghi chú do chủ nhà cung cấp.
        </p>
      </header>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {requests.length === 0 && !error ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-10 text-center text-neutral-500">
          Không có yêu cầu xác minh đang chờ.
        </div>
      ) : requests.length > 0 ? (
        requests.map((request) => (
          <article key={request.id} className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5">
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <p><span className="font-semibold">Chủ nhà:</span> {request.contactName}</p>
              <p><span className="font-semibold">Tài khoản:</span> {request.host.name || request.host.email || request.host.id}</p>
              <p><span className="font-semibold">Email:</span> {request.host.email || "Chưa cung cấp"}</p>
              <p><span className="font-semibold">Điện thoại:</span> {request.contactPhone}</p>
              <p><span className="font-semibold">Ngày gửi:</span> {new Date(request.createdAt).toLocaleString("vi-VN")}</p>
            </div>
            <p className="whitespace-pre-wrap rounded-lg bg-neutral-50 p-3 text-sm">
              {request.note || "Không có ghi chú bổ sung."}
            </p>
            <div className="space-y-3">
              <label htmlFor={`verification-note-${request.id}`} className="block text-sm font-medium">
                Ghi chú nội bộ (không hiển thị cho chủ nhà)
              </label>
              <textarea
                id={`verification-note-${request.id}`}
                value={notes[request.id] ?? ""}
                onChange={(event) =>
                  setNotes((current) => ({ ...current, [request.id]: event.target.value }))
                }
                maxLength={1000}
                rows={2}
                className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={updatingId === request.id}
                  onClick={() => void decide(request.id, "approved")}
                  className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Xác minh
                </button>
                <button
                  type="button"
                  disabled={updatingId === request.id}
                  onClick={() => void decide(request.id, "rejected")}
                  className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50"
                >
                  Từ chối
                </button>
              </div>
            </div>
          </article>
        ))
      ) : null}
    </div>
  );
};

export default AdminHostVerificationClient;

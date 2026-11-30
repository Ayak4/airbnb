"use client";

import { FormEvent, useEffect, useState } from "react";
import { toast } from "react-hot-toast";

interface VerificationRequest {
  id: string;
  contactName: string;
  contactPhone: string;
  note: string | null;
  status: string;
  createdAt: string;
}

interface VerificationData {
  contact: {
    name: string | null;
    email: string | null;
    phone: string | null;
  } | null;
  requests: VerificationRequest[];
}

const statusLabels: Record<string, string> = {
  pending: "Đang chờ xử lý",
  approved: "Đã xác minh",
  rejected: "Đã từ chối",
};

const HostVerificationClient = () => {
  const [data, setData] = useState<VerificationData | null>(null);
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadRequests = async () => {
    setError("");
    try {
      const response = await fetch("/api/host-verification");
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Không tải được yêu cầu xác minh.");
      }
      const verificationData = result as VerificationData;
      setData(verificationData);
      setContactName(
        verificationData.requests[0]?.contactName ??
          verificationData.contact?.name ??
          "",
      );
      setContactPhone(
        verificationData.requests[0]?.contactPhone ??
          verificationData.contact?.phone ??
          "",
      );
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

  const latestRequest = data?.requests[0];
  const canSubmit =
    !latestRequest ||
    (latestRequest.status !== "pending" && latestRequest.status !== "approved");

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/host-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contactName, contactPhone, note }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Không gửi được yêu cầu xác minh.");
      }
      toast.success("Đã gửi yêu cầu xác minh.");
      setNote("");
      await loadRequests();
    } catch (submitError: unknown) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Không gửi được yêu cầu xác minh.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-neutral-500">Đang tải yêu cầu xác minh...</p>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Xác minh chủ nhà</h1>
        <p className="mt-2 text-sm text-neutral-500">
          Gửi thông tin liên hệ để quản trị viên xem xét. Không tải lên giấy tờ
          tùy thân trong quy trình này.
        </p>
      </header>

      {latestRequest && (
        <section className="rounded-xl border border-neutral-200 bg-white p-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-semibold">Yêu cầu gần nhất</h2>
            <span className="rounded-full bg-neutral-100 px-3 py-1 text-sm">
              {statusLabels[latestRequest.status] ?? latestRequest.status}
            </span>
          </div>
          <p className="mt-2 text-sm text-neutral-500">
            Gửi ngày {new Date(latestRequest.createdAt).toLocaleDateString("vi-VN")}
          </p>
        </section>
      )}

      {canSubmit ? (
        <form
          onSubmit={onSubmit}
          className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5"
        >
          <h2 className="font-semibold">Gửi yêu cầu</h2>
          <div>
            <label htmlFor="verification-name" className="mb-1 block text-sm font-medium">
              Tên liên hệ
            </label>
            <input
              id="verification-name"
              value={contactName}
              onChange={(event) => setContactName(event.target.value)}
              required
              minLength={2}
              maxLength={100}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="verification-email" className="mb-1 block text-sm font-medium">
              Email tài khoản
            </label>
            <input
              id="verification-email"
              value={data?.contact?.email ?? ""}
              readOnly
              className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-neutral-500"
            />
          </div>
          <div>
            <label htmlFor="verification-phone" className="mb-1 block text-sm font-medium">
              Số điện thoại liên hệ
            </label>
            <input
              id="verification-phone"
              type="tel"
              value={contactPhone}
              onChange={(event) => setContactPhone(event.target.value)}
              required
              minLength={9}
              maxLength={20}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2"
            />
          </div>
          <div>
            <label htmlFor="verification-note" className="mb-1 block text-sm font-medium">
              Ghi chú (không bắt buộc)
            </label>
            <textarea
              id="verification-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={1000}
              rows={4}
              className="w-full rounded-lg border border-neutral-300 px-3 py-2"
              placeholder="Thông tin bổ sung để quản trị viên xem xét"
            />
          </div>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {submitting ? "Đang gửi..." : "Gửi yêu cầu xác minh"}
          </button>
        </form>
      ) : (
        !error && (
          <p className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-600">
            {latestRequest?.status === "approved"
              ? "Tài khoản của bạn đã được xác minh."
              : "Yêu cầu xác minh của bạn đang chờ quản trị viên xử lý."}
          </p>
        )
      )}
      {error && !canSubmit && (
        <p role="alert" className="text-sm text-red-600">{error}</p>
      )}
    </div>
  );
};

export default HostVerificationClient;

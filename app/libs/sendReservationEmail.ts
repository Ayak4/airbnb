import "server-only";
import nodemailer from "nodemailer";

interface ReservationEmailDetails {
  to: string | null;
  guestName: string | null;
  bookingCode: string;
  listingTitle: string;
  startDate: Date;
  endDate: Date;
  totalPrice: number;
  status: "pending" | "confirmed";
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

export async function sendReservationEmail(details: ReservationEmailDetails) {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const appPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (!gmailUser || !appPassword) {
    return { configured: false, sent: false };
  }
  if (!details.to) {
    return { configured: true, sent: false };
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user: gmailUser, pass: appPassword },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  const confirmed = details.status === "confirmed";
  const statusText = confirmed
    ? "Đặt chỗ đã được chủ nhà xác nhận."
    : "Yêu cầu đặt chỗ đã được gửi và đang chờ chủ nhà xác nhận.";
  const guestName = escapeHtml(details.guestName || "Quý khách");
  const listingTitle = escapeHtml(details.listingTitle);
  const bookingCode = escapeHtml(details.bookingCode);
  const dateRange = `${details.startDate.toLocaleDateString("vi-VN")} – ${details.endDate.toLocaleDateString("vi-VN")}`;
  const totalPrice = new Intl.NumberFormat("vi-VN").format(details.totalPrice);

  await transporter.sendMail({
    from: `"Lumora" <${gmailUser}>`,
    to: details.to,
    subject: confirmed
      ? `Đặt chỗ ${details.bookingCode} đã được xác nhận`
      : `Mã đặt chỗ ${details.bookingCode} - Lumora`,
    text: [
      `Xin chào ${details.guestName || "Quý khách"},`,
      statusText,
      `Chỗ ở: ${details.listingTitle}`,
      `Thời gian: ${dateRange}`,
      `Tổng tiền dự kiến: ${totalPrice} đ`,
      `Mã đặt chỗ: ${details.bookingCode}`,
    ].join("\n"),
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#262626">
        <h2>${confirmed ? "Đặt chỗ đã được xác nhận" : "Đã nhận yêu cầu đặt chỗ"}</h2>
        <p>Xin chào ${guestName}, ${escapeHtml(statusText)}</p>
        <div style="border:1px solid #e5e5e5;border-radius:12px;padding:20px">
          <p><strong>Chỗ ở:</strong> ${listingTitle}</p>
          <p><strong>Thời gian:</strong> ${escapeHtml(dateRange)}</p>
          <p><strong>Tổng tiền dự kiến:</strong> ${totalPrice} đ</p>
          <p><strong>Mã đặt chỗ:</strong></p>
          <p style="font-size:24px;font-weight:bold;letter-spacing:2px;color:#064e3b">${bookingCode}</p>
        </div>
        <p>Vui lòng lưu mã này để tra cứu thông tin đặt chỗ.</p>
        <p>Lumora</p>
      </div>
    `,
  });

  return { configured: true, sent: true };
}

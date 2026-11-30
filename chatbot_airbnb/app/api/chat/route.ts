import { NextResponse } from "next/server";

const ML_URL = process.env.ML_SERVICE_URL ?? "http://localhost:8000";

export async function POST(request: Request) {
  let body: { message?: unknown; sessionId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const message = typeof body.message === "string" ? body.message.trim() : "";
  const sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
  if (!message || !sessionId || sessionId.length > 100) {
    return NextResponse.json({ error: "message and sessionId are required" }, { status: 400 });
  }

  try {
    const res = await fetch(`${ML_URL}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, message: message.slice(0, 500) }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`ML service responded ${res.status}`);

    const data = await res.json();
    return NextResponse.json({ answer: data.answer, cards: data.cards ?? [] });
  } catch (error) {
    // Graceful degradation: the site keeps working when the ML service is down.
    console.error("CHAT_ERROR", error);
    return NextResponse.json({
      answer: "Xin lỗi, trợ lý đang tạm thời không phản hồi. Bạn thử lại sau ít phút nhé.",
      cards: [],
    });
  }
}

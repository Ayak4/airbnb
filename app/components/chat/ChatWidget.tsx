"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { formatVndAmount } from "@/app/libs/formatVnd";

type Card = {
  id: string;
  title: string;
  price: number;
  priceUnit?: string;
  listingType?: string;
  locationValue?: string;
  imageSrc?: string;
  roomTypes?: string;
  availability?: "available" | "unknown";
  availableRoomTypes?: { name: string; price?: number; remainingRooms: number }[];
  availabilityNote?: string;
};
type Msg = { role: "user" | "assistant"; content: string; cards?: Card[] };

const WELCOME: Msg = {
  role: "assistant",
  content:
    "Chào bạn! Mình có thể giúp bạn tìm phòng trọ, homestay hoặc khách sạn. Bạn muốn ở khu vực nào, ngân sách bao nhiêu?",
};

const ChatWidget = () => {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([WELCOME]);
  const sessionId = useRef<string>("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let id = sessionStorage.getItem("chatSessionId");
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem("chatSessionId", id);
    }
    sessionId.current = id;
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  if (pathname === "/messages") return null;

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, sessionId: sessionId.current }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Trợ lý hiện không khả dụng. Bạn thử lại sau nhé.");
      }
      setMessages((m) => [
        ...m,
        { role: "assistant", content: data.answer ?? "Xin lỗi, mình chưa trả lời được.", cards: data.cards },
      ]);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Có lỗi kết nối, bạn thử lại nhé.";
      setMessages((m) => [...m, { role: "assistant", content: message }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed z-50 bottom-4 right-4">
      {open && (
        <div className="flex flex-col w-[340px] sm:w-[380px] h-[520px] mb-3 bg-white border rounded-xl shadow-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 text-white bg-rose-500">
            <span className="font-semibold">Trợ lý tìm chỗ ở</span>
            <button onClick={() => setOpen(false)} aria-label="Đóng">✕</button>
          </div>

          <div className="flex-1 p-3 space-y-3 overflow-y-auto bg-neutral-50">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "text-right" : "text-left"}>
                <div
                  className={`inline-block max-w-[85%] px-3 py-2 rounded-xl text-sm whitespace-pre-line ${
                    m.role === "user" ? "bg-rose-500 text-white" : "bg-white border text-neutral-800"
                  }`}
                >
                  {m.content}
                </div>
                {m.cards && m.cards.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {m.cards.map((c) => (
                      <a
                        key={c.id}
                        href={`/listings/${c.id}`}
                        className="flex gap-2 p-2 text-left bg-white border rounded-lg hover:border-rose-400"
                      >
                        {c.imageSrc ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.imageSrc} alt={c.title} className="object-cover w-16 h-16 rounded-md" />
                        ) : (
                          <div className="w-16 h-16 rounded-md bg-neutral-200" />
                        )}
                        <div className="text-xs">
                          <div className="text-neutral-500">
                            {c.listingType === "hotel" ? "Khách sạn" :
                              c.listingType === "homestay" ? "Homestay" :
                                c.listingType === "rental_room" ? "Phòng trọ" : null}
                          </div>
                          <div className="font-semibold line-clamp-2">{c.title}</div>
                          <div className="text-neutral-500">{c.locationValue}</div>
                          <div className="font-semibold">
                            {formatVndAmount(c.price)}/{c.priceUnit ?? "đêm"}
                          </div>
                          {c.roomTypes && (
                            <div className="mt-1 text-neutral-500 line-clamp-2">
                              Loại phòng: {c.roomTypes}
                            </div>
                          )}
                          {c.availability === "available" && (
                            <div className="mt-1 font-medium text-emerald-700">
                              Còn phòng trong ngày đã chọn
                            </div>
                          )}
                          {c.availability === "unknown" && (
                            <div className="mt-1 font-medium text-amber-700">
                              Chưa xác minh lịch phòng
                            </div>
                          )}
                          {c.availableRoomTypes?.map((room) => (
                            <div key={room.name} className="mt-1 text-neutral-600">
                              {room.name}{room.price ? ` · ${formatVndAmount(room.price)}/đêm` : ""}
                              {` · còn ${room.remainingRooms} phòng`}
                            </div>
                          ))}
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && <div className="text-sm text-neutral-400">Đang trả lời…</div>}
            <div ref={bottomRef} />
          </div>

          <div className="flex gap-2 p-3 border-t">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="Ví dụ: khách sạn gần biển hoặc phòng trọ ở Ninh Kiều"
              className="flex-1 px-3 py-2 text-sm border rounded-lg outline-none focus:border-rose-400"
              maxLength={500}
            />
            <button
              onClick={send}
              disabled={loading}
              className="px-3 py-2 text-sm text-white rounded-lg bg-rose-500 disabled:opacity-50"
            >
              Gửi
            </button>
          </div>
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center justify-center w-14 h-14 ml-auto text-2xl text-white rounded-full shadow-lg bg-rose-500 hover:bg-rose-600"
        aria-label="Mở trợ lý"
      >
        💬
      </button>
    </div>
  );
};

export default ChatWidget;

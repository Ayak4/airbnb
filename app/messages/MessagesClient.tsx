"use client";

import { SafeUser } from "@/app/types";
import useLoginModal from "@/app/hooks/useLoginModal";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { IoArrowBack, IoCallOutline, IoSend } from "react-icons/io5";
import { accountRoleLabel, isHostRole } from "@/app/constants/account";
import Avatar from "@/app/components/Avatar";
import Container from "@/app/components/Container";

interface Person {
  id: string;
  name: string | null;
  image: string | null;
  phone?: string | null;
}

interface Conversation {
  id: string;
  guestId: string;
  hostId: string;
  guest: Person;
  host: Person;
  listing: { id: string; title: string; imageSrc: string };
  createdAt: string;
  messages: Message[];
}

interface Message {
  id: string;
  content: string;
  senderId: string;
  createdAt: string;
  sender?: Person;
}

interface MessagesClientProps {
  currentUser: SafeUser | null;
}

async function readError(response: Response) {
  const body = await response.json().catch(() => null);
  return typeof body?.error === "string" ? body.error : "Đã xảy ra lỗi. Vui lòng thử lại.";
}

const MessagesClient: React.FC<MessagesClientProps> = ({ currentUser }) => {
  const router = useRouter();
  const loginModal = useLoginModal();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async () => {
    const response = await fetch("/api/conversations", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(await readError(response));
    }
    const result = (await response.json()) as Conversation[];
    result.sort((first, second) => {
      const firstDate = first.messages[0]?.createdAt ?? first.createdAt;
      const secondDate = second.messages[0]?.createdAt ?? second.createdAt;
      return new Date(secondDate).getTime() - new Date(firstDate).getTime();
    });
    setConversations(result);
    return result;
  }, []);

  useEffect(() => {
    if (!currentUser) {
      setIsLoading(false);
      return;
    }

    let active = true;
    loadConversations()
      .then((result) => {
        if (!active) return;
        const requestedId = new URLSearchParams(window.location.search).get("conversationId");
        const nextId =
          requestedId && result.some((conversation) => conversation.id === requestedId)
            ? requestedId
            : result[0]?.id ?? "";
        setSelectedId(nextId);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Không thể tải hộp thư.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentUser, loadConversations]);

  useEffect(() => {
    if (!currentUser) return;

    const intervalId = window.setInterval(() => {
      loadConversations().catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Không thể cập nhật hộp thư.");
      });
    }, 10000);

    return () => window.clearInterval(intervalId);
  }, [currentUser, loadConversations]);

  const selectedConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === selectedId),
    [conversations, selectedId]
  );
  const partner = selectedConversation
    ? selectedConversation.hostId === currentUser?.id
      ? selectedConversation.guest
      : selectedConversation.host
    : null;

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }

    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch(
          `/api/conversations/${selectedId}/messages`,
          { cache: "no-store" }
        );
        if (!response.ok) {
          throw new Error(await readError(response));
        }
        const result = (await response.json()) as Message[];
        if (active) {
          setMessages((current) => {
            const currentLastId = current[current.length - 1]?.id;
            const nextLastId = result[result.length - 1]?.id;
            return current.length === result.length && currentLastId === nextLastId
              ? current
              : result;
          });
        }
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Không thể tải tin nhắn.");
        }
      }
    };

    void refresh();
    const intervalId = window.setInterval(refresh, 5000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [selectedId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const selectConversation = (conversationId: string) => {
    setSelectedId(conversationId);
    setMessages([]);
    setError("");
    router.replace(`/messages?conversationId=${conversationId}`, { scroll: false });
  };

  const sendMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = input.trim();
    if (!content || !selectedId || isSending) return;

    setIsSending(true);
    setError("");
    try {
      const response = await fetch(
        `/api/conversations/${selectedId}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content }),
        }
      );
      if (!response.ok) {
        throw new Error(await readError(response));
      }
      const message = (await response.json()) as Message;
      setMessages((current) =>
        current.some((existing) => existing.id === message.id)
          ? current
          : [...current, message]
      );
      setInput("");
      await loadConversations();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể gửi tin nhắn.");
    } finally {
      setIsSending(false);
    }
  };

  if (!currentUser) {
    return (
      <Container>
        <div className="mx-auto max-w-lg rounded-2xl border p-8 text-center">
          <h1 className="text-2xl font-semibold">Hộp thư</h1>
          <p className="mt-2 text-neutral-500">Đăng nhập để nhắn tin với chủ nhà hoặc khách.</p>
          <button
            type="button"
            onClick={loginModal.onOpen}
            className="mt-6 rounded-lg bg-emerald-900 px-5 py-3 font-semibold text-white"
          >
            Đăng nhập
          </button>
        </div>
      </Container>
    );
  }

  return (
    <Container>
      <section className="mx-auto max-w-screen-xl">
        <h1 className="mb-1 text-2xl font-semibold">
          {isHostRole(currentUser.role) ? "Hộp thư chủ nhà" : "Hộp thư người thuê"}
        </h1>
        <p className="mb-5 text-sm text-neutral-500">
          {accountRoleLabel(currentUser.role)} chỉ thấy cuộc trò chuyện của vai trò này.
        </p>
        <div className="grid h-[65vh] overflow-hidden rounded-2xl border border-neutral-200 bg-white md:grid-cols-[320px_1fr]">
          <aside className={`${selectedId ? "hidden md:block" : ""} border-r border-neutral-200`}>
            <h2 className="border-b px-5 py-4 font-semibold">Cuộc trò chuyện</h2>
            <div className="max-h-[65vh] overflow-y-auto">
              {isLoading && <p className="p-5 text-sm text-neutral-500">Đang tải hộp thư…</p>}
              {error && !selectedConversation && (
                <p role="alert" className="p-5 text-sm text-red-600">{error}</p>
              )}
              {!isLoading && conversations.length === 0 && (
                <p className="p-5 text-sm text-neutral-500">
                  {isHostRole(currentUser.role)
                    ? "Chưa có khách nhắn tin."
                    : "Chưa có tin nhắn. Hãy mở một tin đăng và nhắn cho chủ nhà."}
                </p>
              )}
              {conversations.map((conversation) => {
                const person =
                  conversation.hostId === currentUser.id
                    ? conversation.guest
                    : conversation.host;
                const lastMessage = conversation.messages[0];
                return (
                  <button
                    type="button"
                    key={conversation.id}
                    onClick={() => selectConversation(conversation.id)}
                    className={`flex w-full gap-3 border-b px-4 py-4 text-left hover:bg-neutral-50 ${
                      selectedId === conversation.id ? "bg-neutral-100" : ""
                    }`}
                  >
                    <Avatar src={person.image} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">
                        {person.name || "Người dùng Lumora"}
                      </span>
                      <span className="block truncate text-xs text-neutral-500">
                        {conversation.listing.title}
                      </span>
                      <span className="mt-1 block truncate text-sm text-neutral-500">
                        {lastMessage?.content ?? "Bắt đầu cuộc trò chuyện"}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          <div className={`${selectedId ? "flex" : "hidden md:flex"} min-w-0 flex-col`}>
            {selectedConversation && partner ? (
              <>
                <header className="flex items-center gap-3 border-b px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setSelectedId("")}
                    className="rounded-full p-2 hover:bg-neutral-100 md:hidden"
                    aria-label="Quay lại hộp thư"
                  >
                    <IoArrowBack size={20} />
                  </button>
                  <Avatar src={partner.image} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">
                      {partner.name || "Người dùng Lumora"}
                    </div>
                    <div className="truncate text-sm text-neutral-500">
                      {selectedConversation.listing.title}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      router.push(`/listings/${selectedConversation.listing.id}`)
                    }
                    className="hidden text-sm font-semibold text-emerald-900 hover:underline sm:block"
                  >
                    Xem tin đăng
                  </button>
                  {selectedConversation.hostId !== currentUser.id && partner.phone ? (
                    <a
                      href={`tel:${partner.phone}`}
                      aria-label="Gọi chủ nhà"
                      title={`Gọi chủ nhà${partner.phone ? ` ${partner.phone}` : ""}`}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-900 text-white"
                    >
                      <IoCallOutline size={18} />
                    </a>
                  ) : null}
                </header>

                <div className="flex-1 space-y-3 overflow-y-auto bg-neutral-50 p-4">
                  {messages.map((message) => {
                    const isOwnMessage = message.senderId === currentUser.id;
                    return (
                      <div
                        key={message.id}
                        className={`flex ${isOwnMessage ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2 ${
                            isOwnMessage
                              ? "bg-emerald-900 text-white"
                              : "border bg-white text-neutral-900"
                          }`}
                        >
                          <p>{message.content}</p>
                          <time className={`mt-1 block text-right text-[11px] ${
                            isOwnMessage ? "text-white/70" : "text-neutral-400"
                          }`}>
                            {new Date(message.createdAt).toLocaleString("vi-VN", {
                              hour: "2-digit",
                              minute: "2-digit",
                              day: "2-digit",
                              month: "2-digit",
                            })}
                          </time>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={bottomRef} />
                </div>

                {error && <p role="alert" className="px-4 pt-3 text-sm text-red-600">{error}</p>}
                <form onSubmit={sendMessage} className="flex gap-2 border-t p-3">
                  <input
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder="Nhập tin nhắn…"
                    maxLength={2000}
                    className="min-w-0 flex-1 rounded-full border px-4 py-3 outline-none focus:border-neutral-500"
                    aria-label="Nội dung tin nhắn"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || isSending}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-900 text-white disabled:opacity-50"
                    aria-label="Gửi tin nhắn"
                  >
                    <IoSend />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center p-8 text-center text-neutral-500">
                Chọn một cuộc trò chuyện để xem tin nhắn.
              </div>
            )}
          </div>
        </div>
      </section>
    </Container>
  );
};

export default MessagesClient;

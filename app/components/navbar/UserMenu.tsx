"use client";
import { AiOutlineMenu } from "react-icons/ai";
import Avatar from "../Avatar";
import { useCallback, useEffect, useRef, useState } from "react";
import MenuItem from "./MenuItem";

import useRegisterModal from "@/app/hooks/useRegisterModal";
import useLoginModal from "@/app/hooks/useLoginModal";
import { signOut } from "next-auth/react";
import { SafeUser } from "@/app/types";
import useRentModal from "@/app/hooks/useRentModal";
import { useRouter } from "next/navigation";
import { IoMailOutline, IoNotificationsOutline } from "react-icons/io5";
import { toast } from "react-hot-toast";
import { ACCOUNT_ROLE, accountRoleLabel, isHostRole } from "@/app/constants/account";

interface UserMenuProps {
    currentUser?: SafeUser | null;
}
const UserMenu: React.FC<UserMenuProps> = ({
  currentUser
}) => {
  const router = useRouter();
  const registerModal = useRegisterModal();
  const loginModal = useLoginModal();
  const rentModal = useRentModal();

  const [isOpen, setIsOpen] = useState(false);
  const [unreadReservationCount, setUnreadReservationCount] = useState(0);
  const lastUnreadCount = useRef<number | null>(null);

  const toggleOpen = useCallback(() => {
    setIsOpen((value) => !value);
  }, []);

  const isHost = isHostRole(currentUser?.role);

  useEffect(() => {
    if (!isHost) {
      setUnreadReservationCount(0);
      return;
    }

    let active = true;
    const refreshCount = async () => {
      try {
        const response = await fetch("/api/reservations/notifications", {
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error(`Notification request failed with status ${response.status}`);
        }

        const data = (await response.json()) as { count?: unknown };
        const count =
          typeof data.count === "number" && Number.isInteger(data.count)
            ? Math.max(0, data.count)
            : 0;
        if (!active) return;

        if (lastUnreadCount.current !== null && count > lastUnreadCount.current) {
          toast.success("Bạn có lượt đặt chỗ mới từ khách.");
        }
        lastUnreadCount.current = count;
        setUnreadReservationCount(count);
      } catch (error) {
        if (active) {
          console.error("Failed to load host booking notifications", error);
        }
      }
    };

    const handleRead = () => {
      lastUnreadCount.current = 0;
      setUnreadReservationCount(0);
    };

    window.addEventListener("host-booking-notifications-read", handleRead);
    void refreshCount();
    const intervalId = window.setInterval(() => void refreshCount(), 20_000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener("host-booking-notifications-read", handleRead);
    };
  }, [isHost]);

  const onRent = useCallback(() => {
    if (!currentUser) {
      return registerModal.onOpen(ACCOUNT_ROLE.HOST);
    }
    if (!isHostRole(currentUser.role)) {
      toast.error("Bạn cần tài khoản Người cho thuê riêng để đăng tin.");
      registerModal.onOpen(ACCOUNT_ROLE.HOST);
      return;
    }
    rentModal.onOpen();

  }, [currentUser, registerModal, rentModal]);

  return (
    <div className="relative">
      <div className="flex flex-row items-center gap-3">
        <div
          onClick={onRent}
          className="hidden px-4 py-3 text-sm font-semibold transition rounded-full cursor-pointer md:block hover:bg-neutral-100"
          >
              Đăng chỗ ở
              </div>
              {currentUser && (
                <button
                  type="button"
                  onClick={() => router.push("/messages")}
                  aria-label="Mở hộp thư"
                  title="Tin nhắn"
                  className="flex items-center justify-center transition border rounded-full h-11 w-11 border-neutral-200 hover:bg-neutral-100"
                >
                  <IoMailOutline size={21} />
                </button>
              )}
              {isHost && (
                <button
                  type="button"
                  onClick={() => router.push("/reservations")}
                  aria-label={
                    unreadReservationCount > 0
                      ? `${unreadReservationCount} lượt đặt mới từ khách`
                      : "Đặt chỗ từ khách"
                  }
                  title="Đặt chỗ từ khách"
                  className="relative flex items-center justify-center transition border rounded-full h-11 w-11 border-neutral-200 hover:bg-neutral-100"
                >
                  <IoNotificationsOutline size={21} />
                  {unreadReservationCount > 0 && (
                    <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-red-600 px-1.5 py-0.5 text-center text-[10px] font-bold leading-4 text-white">
                      {unreadReservationCount > 99 ? "99+" : unreadReservationCount}
                    </span>
                  )}
                </button>
              )}
              <div
              onClick={toggleOpen}
              className="p-4 
              md:py-1 
              md:px-2 
              border-[1px] 
              transition 
            border-neutral-200 
              flex 
              flex-row 
              items-center 
              gap-3 
              rounded-full 
              cursor-pointer 
              hover:shadow-md"
              >
                <AiOutlineMenu />
                <div className="hidden md:block">
                  <Avatar src={currentUser?.image}/>
                </div>
                {currentUser && (
                  <span className="text-xs font-medium text-neutral-500">
                    {accountRoleLabel(currentUser.role)}
                  </span>
                )}
              </div>
        </div>
      {isOpen && (
        <div className="absolute rounded-xl shadow-md w-[40vw] md:w-3/4 bg-white overflow-hidden right-0 top-12 text-sm">
          <div className="flex flex-col">
            {currentUser ? (
              <>
              <MenuItem
                onClick={() => {
                  setIsOpen(false);
                  router.push('/messages');
                }}
                label={isHost ? "Tin nhắn từ khách" : "Tin nhắn với chủ nhà"}
              />
              {isHost ? (
                <>
                  <MenuItem
                    onClick={() => router.push('/properties')}
                    label="Quản lý chỗ ở"
                  />
                  <MenuItem
                    onClick={() => router.push('/host/verification')}
                    label="Thông tin chủ nhà"
                  />
                  <MenuItem
                    onClick={() => {
                      setIsOpen(false);
                      router.push('/reservations');
                    }}
                    label={unreadReservationCount > 0
                      ? `Đặt chỗ từ khách (${unreadReservationCount} mới)`
                      : "Đặt chỗ từ khách"}
                  />
                  <MenuItem
                    onClick={onRent}
                    label="Đăng chỗ ở"
                  />
                </>
              ) : (
                <>
                  <MenuItem
                    onClick={() => {
                      setIsOpen(false);
                      registerModal.onOpen(ACCOUNT_ROLE.HOST);
                    }}
                    label="Tạo tài khoản Người cho thuê"
                  />
                  <MenuItem
                    onClick={() => router.push('/trips')}
                    label="Chuyến đi"
                  />
                  <MenuItem
                    onClick={() => router.push('/favorites')}
                    label="Yêu thích"
                  />
                </>
              )}
              <hr />
              <MenuItem 
                onClick={() => signOut()} 
                label="Đăng xuất"
              />
              </>
            ) : (

            <>
            <MenuItem 
              onClick={loginModal.onOpen} 
              label="Đăng nhập"
            />
            <MenuItem 
              onClick={registerModal.onOpen} 
              label="Đăng ký"
            />
            
            </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default UserMenu;
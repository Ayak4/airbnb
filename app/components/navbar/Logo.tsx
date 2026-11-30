"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";

const Logo = () => {
  const router = useRouter();
  return (
    <button type="button" onClick={() => router.push("/")} className="shrink-0" aria-label="Về trang chủ">
      <Image
        alt="Lumora"
        className="hidden cursor-pointer md:block"
        height={150}
        width={150}
        style={{ width: "auto", height: "auto" }}
        src="/images/logo.png"
      />
      <span className="text-xl font-bold text-emerald-900 md:hidden">Lumora</span>
    </button>
  );
};
export default Logo;
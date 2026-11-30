import Link from "next/link";

const links = [
  { href: "/admin", label: "Tổng quan" },
  { href: "/admin/listings", label: "Tin chờ duyệt" },
  { href: "/admin/hosts", label: "Xác minh chủ nhà" },
  { href: "/admin/reports", label: "Báo cáo" },
];

export default function AdminSidebar() {
  return (
    <aside className="w-full shrink-0 rounded-xl border border-neutral-200 bg-white p-4 md:w-56">
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-neutral-500">
        Quản trị
      </p>
      <nav className="flex gap-2 overflow-x-auto md:flex-col">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100"
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}

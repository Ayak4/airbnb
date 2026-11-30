import Link from "next/link";
import getPendingListings from "@/app/actions/admin/getPendingListings";

export default async function AdminDashboardPage() {
  const pendingListings = await getPendingListings();

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold text-neutral-900">Bảng quản trị</h1>
        <p className="mt-2 text-neutral-500">Xem và xử lý hoạt động trên Lumora.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/admin/listings" className="rounded-xl border border-neutral-200 bg-white p-6 transition hover:border-emerald-900">
          <p className="text-sm text-neutral-500">Tin chờ duyệt</p>
          <p className="mt-2 text-3xl font-semibold text-neutral-900">{pendingListings.length}</p>
        </Link>
      </div>
    </section>
  );
}

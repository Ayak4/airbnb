import getPendingListings from "@/app/actions/admin/getPendingListings";
import AdminListingRow from "@/app/components/admin/AdminListingRow";

export default async function AdminListingsPage() {
  const listings = await getPendingListings();

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-neutral-900">Tin cần duyệt</h1>
        <p className="mt-2 text-neutral-500">Duyệt hoặc từ chối tin mới.</p>
      </div>
      <div className="space-y-3">
        {listings.length === 0 ? (
          <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-10 text-center text-neutral-500">
            Không có tin nào đang chờ.
          </div>
        ) : (
          listings.map((listing) => (
            <AdminListingRow
              key={listing.id}
              listing={{
                id: listing.id,
                title: listing.title,
                imageSrc: listing.imageSrc,
                province: listing.province ?? "Chưa cập nhật",
                district: listing.district,
                price: listing.price,
                createdAt: listing.createdAt.toISOString(),
                hostName: listing.user.name || listing.user.email || "Chủ nhà",
              }}
            />
          ))
        )}
      </div>
    </section>
  );
}

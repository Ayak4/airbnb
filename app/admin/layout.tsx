import { redirect } from "next/navigation";
import getCurrentUser from "@/app/actions/getCurrentUser";
import AdminSidebar from "@/app/components/admin/AdminSidebar";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const currentUser = await getCurrentUser();

  if (!currentUser || currentUser.role !== "admin") {
    redirect("/");
  }

  return (
    <div className="flex min-h-[calc(100vh-5rem)] flex-col gap-8 md:flex-row">
      <AdminSidebar />
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}

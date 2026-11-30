import { redirect } from "next/navigation";
import getCurrentUser from "@/app/actions/getCurrentUser";
import { isHostRole } from "@/app/constants/account";
import HostVerificationClient from "./HostVerificationClient";

export default async function HostVerificationPage() {
  const currentUser = await getCurrentUser();
  if (!currentUser || !isHostRole(currentUser.role)) {
    redirect("/");
  }

  return (
    <main className="mx-auto max-w-screen-xl px-4 py-10 sm:px-6 lg:px-8">
      <HostVerificationClient />
    </main>
  );
}

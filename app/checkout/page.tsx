import { addMonths } from "date-fns";
import { redirect } from "next/navigation";
import getCurrentUser from "@/app/actions/getCurrentUser";
import getListingById from "@/app/actions/getListingById";
import CheckoutClient from "./CheckoutClient";
import { isRentalType } from "@/app/constants/listing";
import { isHostRole } from "@/app/constants/account";

interface CheckoutPageProps {
  searchParams: Promise<{
    listingId?: string;
    startDate?: string;
    endDate?: string;
    roomTypeId?: string;
  }>;
}

export default async function CheckoutPage({
  searchParams,
}: CheckoutPageProps) {
  const params = await searchParams;
  const currentUser = await getCurrentUser();
  if (!currentUser) {
    redirect(params.listingId ? `/listings/${params.listingId}` : "/");
  }

  if (!params.listingId || !params.startDate || !params.endDate) {
    redirect("/");
  }

  const listing = await getListingById({ listingId: params.listingId });
  if (
    !listing ||
    listing.user.id === currentUser.id ||
    isHostRole(currentUser.role)
  ) {
    redirect("/");
  }

  const startDate = new Date(params.startDate);
  const requestedEndDate = new Date(params.endDate);
  const rental = isRentalType(listing.listingType);
  const endDate = rental ? addMonths(startDate, 1) : requestedEndDate;
  if (
    !Number.isFinite(startDate.getTime()) ||
    !Number.isFinite(endDate.getTime()) ||
    startDate >= endDate
  ) {
    redirect(`/listings/${listing.id}`);
  }

  const roomType = params.roomTypeId
    ? listing.roomTypes?.find((item) => item.id === params.roomTypeId) ?? null
    : null;
  if (
    (params.roomTypeId && !roomType) ||
    ((listing.roomTypes?.length ?? 0) > 0 && !roomType)
  ) {
    redirect(`/listings/${listing.id}`);
  }

  return (
    <CheckoutClient
      listing={listing}
      currentUser={currentUser}
      startDate={startDate.toISOString()}
      endDate={endDate.toISOString()}
      roomType={roomType}
      isRental={rental}
    />
  );
}

import { User, Listing, Reservation, Review, RoomType } from "@prisma/client";

export type SafeRoomType = Omit<RoomType, "createdAt"> & {
  createdAt: string;
};

export type SafeReview = Omit<
  Review,
  "createdAt" | "listingId" | "userId" | "reservationId"
> & {
  createdAt: string;
  reviewer?: Pick<User, "name" | "image">;
};

export type SafeListing = Omit<
  Listing,
  "createdAt" | "imageSrcs" | "isAvailable" | "ratingSum" | "reviewCount"
> & {
  createdAt: string;
  imageSrcs: string[];
  isAvailable: boolean;
  listingType: string;
  priceUnit: string;
  ratingAverage: number | null;
  reviewCount: number;
  roomTypes?: SafeRoomType[];
  reviews?: SafeReview[];
};

export type SafeReservation = Omit<
Reservation, 'createdAt' | 'startDate' | 'endDate' | 'listing' | 'checkedInAt'
> & 
{
  createdAt: string;
  startDate: string;
  endDate: string;
  checkedInAt: string | null;
  listing: SafeListing;
  guest?: Pick<User, "name" | "phone">;
  review?: SafeReview | null;
};

export type SafeUser = Omit<
User, 'createdAt' | 'updatedAt' | 'emailVerified' | 'hashedPassword'
> & {
    createdAt: string;
    updatedAt: string;
    emailVerified: string | null;
    };
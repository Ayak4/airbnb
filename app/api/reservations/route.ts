import { NextResponse } from "next/server";

import prisma from "@/app/libs/prismadb";
import getCurrentUser from "@/app/actions/getCurrentUser";
import { differenceInCalendarDays } from "date-fns";
import { isRentalType } from "@/app/constants/listing";
import { isHostRole } from "@/app/constants/account";
import { generateReservationCode } from "@/app/libs/reservationCode";
import { sendReservationEmail } from "@/app/libs/sendReservationEmail";

export async function POST(
    request: Request
) {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
        return NextResponse.error();
    }

    if (isHostRole(currentUser.role)) {
        return NextResponse.json(
            { error: "Tài khoản Người cho thuê không đặt phòng. Hãy dùng tài khoản Người thuê." },
            { status: 403 },
        );
    }

    const body = await request.json();
    const { 
        listingId, 
        startDate, 
        endDate, 
        roomTypeId,
    } = body;

    if (!listingId || !startDate || !endDate) {
        return NextResponse.error();
    }

        const listing = await prisma.listing.findUnique({
            where: { id: listingId },
            include: { roomTypes: true },
        });

        if (!listing) {
            return NextResponse.error();
        }

        if (listing.isAvailable === false) {
            return NextResponse.json(
                { error: "Chỗ ở hiện đã hết phòng." },
                { status: 409 },
            );
        }
        if (listing.userId === currentUser.id) {
            return NextResponse.json(
                { error: "Bạn không thể đặt chỗ ở do chính mình đăng." },
                { status: 403 },
            );
        }

        const selectedRoomType = roomTypeId
            ? listing.roomTypes.find((roomType) => roomType.id === roomTypeId)
            : null;

        if (roomTypeId && !selectedRoomType) {
            return NextResponse.json({ error: "Invalid room type." }, { status: 400 });
        }

        if (listing.roomTypes.length > 0 && !roomTypeId) {
            return NextResponse.json(
                { error: "Vui lòng chọn loại phòng muốn đặt." },
                { status: 400 },
            );
        }

        const start = new Date(startDate);
        const end = new Date(endDate);
        if (
            !Number.isFinite(start.getTime()) ||
            !Number.isFinite(end.getTime()) ||
            start >= end
        ) {
            return NextResponse.json(
                { error: "Ngày trả phòng phải sau ngày nhận phòng." },
                { status: 400 },
            );
        }

        if (selectedRoomType && !isRentalType(listing.listingType)) {
            const reservedRooms = await prisma.reservation.count({
                where: {
                    listingId,
                    startDate: { lt: end },
                    endDate: { gt: start },
                    OR: [
                        { roomTypeId: selectedRoomType.id },
                        { roomTypeId: null },
                    ],
                },
            });
            const roomInventory =
                selectedRoomType.totalRooms ?? listing.roomCount ?? 1;

            if (reservedRooms >= roomInventory) {
                return NextResponse.json(
                    { error: "Loại phòng này đã hết phòng trong khoảng ngày đã chọn." },
                    { status: 409 },
                );
            }
        }

        const nightCount = Math.max(differenceInCalendarDays(end, start), 1);
        const nightlyPrice = selectedRoomType?.price ?? listing.price;
        const calculatedTotal = isRentalType(listing.listingType)
            ? listing.price
            : nightlyPrice * nightCount;

        const bookingCode = generateReservationCode();
        const reservation = await prisma.reservation.create({
            data: {
                userId: currentUser.id,
                listingId,
                startDate: start,
                endDate: end,
                totalPrice: calculatedTotal,
                roomTypeId: selectedRoomType?.id,
                roomTypeName: selectedRoomType?.name,
                roomTypePrice: nightlyPrice,
                status: "pending",
                bookingCode,
                hostViewedAt: null,
            },
        });

        let emailResult = { configured: false, sent: false };
        try {
            emailResult = await sendReservationEmail({
                to: currentUser.email,
                guestName: currentUser.name,
                bookingCode,
                listingTitle: listing.title,
                startDate: start,
                endDate: end,
                totalPrice: calculatedTotal,
                status: "pending",
            });
        } catch (error) {
            console.error("Failed to send reservation ticket email", error);
        }

        return NextResponse.json(
            {
                reservationId: reservation.id,
                bookingCode,
                emailConfigured: emailResult.configured,
                emailSent: emailResult.sent,
            },
            { status: 201 },
        );
}
import { NextResponse } from "next/server";

import getCurrentUser from "@/app/actions/getCurrentUser";
import prisma from "@/app/libs/prismadb";

interface IParams {
    reservationId?: string;
};

export async function DELETE(
    request: Request, 
    { params }: { params: Promise<IParams> }
) {
    const currentUser = await getCurrentUser();

    if (!currentUser) {
        return NextResponse.error();
    }

    const { reservationId } = await params;

    if (!reservationId || typeof reservationId !== 'string') {
        throw new Error('Invalid ID');
    }

    const reservation = await prisma.reservation.deleteMany({
        where: {
            id: reservationId,
            checkedInAt: null,
            OR: [
                {   userId: currentUser.id},
                {   listing: {userId: currentUser.id}}
            ]
        }
    });

    if (reservation.count === 0) {
        const existingReservation = await prisma.reservation.findUnique({
            where: { id: reservationId },
            select: { checkedInAt: true },
        });
        if (existingReservation?.checkedInAt) {
            return NextResponse.json(
                { error: "Không thể hủy lượt đặt sau khi khách đã check-in." },
                { status: 409 },
            );
        }
    }
        
    return NextResponse.json(reservation);
    
}
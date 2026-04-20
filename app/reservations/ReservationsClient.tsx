"use client";

import {toast} from "react-hot-toast";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { SafeUser, SafeReservation } from "@/app/types";
import Heading from "@/app/components/Heading";
import Container from "@/app/components/Container";
import ListingCard from "@/app/components/listings/ListingCard";

interface ReservationsClientProps {
    reservations: SafeReservation[];
    currentUser?: SafeUser | null;
}

const ReservationsClient: React.FC<ReservationsClientProps> = ({
    reservations,
    currentUser
}) => {

    const router = useRouter();
    const [deletingId, setDeletingId] = useState('');
    
    const onCancel = useCallback((id: string) => {
        setDeletingId(id);
    
        axios.delete(`/api/reservations/${id}`)
        .then(() => {
            toast.success('Reservation cancelled');
            router.refresh();
        })
        .catch((error) => {
            toast.error('Something went wrong.');
        })
        .finally(() => {
            setDeletingId('');
        })
            
        },[router]);
    return ( 
    <Container>
        <Heading 
        title="Reservations"
        subtitle="Bookings on your properties"
        />
        <div
        className="grid grid-cols-1 gap-8 mt-10 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 "
        >
        {reservations.map((reservation) => (
            <ListingCard
            key={reservation.id}
            data={reservation.listing}
            reservation={reservation}
            actionId={reservation.id}
            onAction={onCancel}
            disabled={deletingId === reservation.id}
            actionLabel="Cancel guest reservation"
            currentUser={currentUser}
            />
        ))}

        </div>
    </Container> 
    );
}
 
export default ReservationsClient;
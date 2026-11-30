import { create } from "zustand";
import { SafeListing } from "@/app/types";

interface RentModalStore {
  isOpen: boolean;
  editingListing: SafeListing | null;
  onOpen: (listing?: SafeListing) => void;
  onClose: () => void;
}

const useRentModal = create<RentModalStore>((set) => ({
  isOpen: false,
  editingListing: null,
  onOpen: (editingListing) => set({ isOpen: true, editingListing: editingListing ?? null }),
  onClose: () => set({ isOpen: false, editingListing: null }),
}));

export default useRentModal;
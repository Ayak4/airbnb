import { create } from "zustand";

interface RegisterModalStore {
  isOpen: boolean;
  preferredRole: string | null;
  onOpen: (preferredRole?: string) => void;
  onClose: () => void;
}

const useRegisterModal = create<RegisterModalStore>((set) => ({
  isOpen: false,
  preferredRole: null,
  onOpen: (preferredRole) => set({ isOpen: true, preferredRole: preferredRole ?? null }),
  onClose: () => set({ isOpen: false, preferredRole: null }),
}));

export default useRegisterModal;
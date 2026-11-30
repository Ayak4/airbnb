import "./globals.css";
import { Nunito } from "next/font/google";
import Navbar from "./components/navbar/Navbar";
import ClientOnly from "./components/ClientOnly";
import RentModal from "./components/modals/RentModal";
import RegisterModal from "./components/modals/RegisterModal";
import ToasterProvider from "./providers/ToasterProvider";
import LoginModal from "./components/modals/LoginModal";
import getCurrentUser from "./actions/getCurrentUser";
import ChatWidget from "./components/chat/ChatWidget";
export const metadata = {
  title: "Lumora",
  description: "Tìm phòng trọ, homestay và khách sạn trên Lumora",
};

const font = Nunito({
  subsets: ["latin"],
});

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const currentUser = await getCurrentUser();
  return (
    <html lang="vi">
      <body className={font.className}>
        <ClientOnly>
          <ToasterProvider />
          <LoginModal />
          <RegisterModal />
          <RentModal />        
          <Navbar currentUser={currentUser}/>
        </ClientOnly>
        <ChatWidget />
        <div className="pb-20 pt-8">
        
        {children}

        </div>
      </body>
    </html>
  );
}

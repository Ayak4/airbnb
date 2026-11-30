"use client";

import Container from "../Container";
import Logo from "./Logo";
import Search from "./Search";
import UserMenu from "./UserMenu";
import { SafeUser } from "@/app/types";
import Categories from "./Categories";
import SearchModeToggle from "./SearchModeToggle";

interface NavbarProps {
  currentUser?: SafeUser | null;
}

const Navbar: React.FC<NavbarProps> = ({ currentUser }) => {
  return (
    <div className="sticky top-0 z-10 w-full bg-white shadow-sm">
      <div className="py-4 border-b-[1px]">
        <Container>
          <SearchModeToggle />
          <div className="flex flex-row items-center justify-between gap-3 md:gap-6">
            <Logo />
            <UserMenu currentUser={currentUser} />
          </div>
          <div className="mt-4">
            <Search />
          </div>
          <Categories />
        </Container>
      </div>
    </div>
  );
};

export default Navbar;

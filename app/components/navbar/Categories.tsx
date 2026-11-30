"use client";
import {
  GiHouse,
  GiPalmTree,
  GiRiver,
} from "react-icons/gi";
import Container from "../Container";
import { TbBeach, TbBuildingSkyscraper, TbMountain, TbPool } from "react-icons/tb";
import {
  MdApartment,
  MdBalcony,
  MdChair,
  MdGroups,
  MdHome,
  MdKitchen,
  MdLocalParking,
  MdOutlineVilla,
  MdPets,
  MdSchool,
  MdStairs,
} from "react-icons/md";
import { HiOutlineHomeModern } from "react-icons/hi2";
import CategoryBox from "../CategoryBox";
import { useSearchParams, usePathname } from "next/navigation";
import { IoDiamond } from "react-icons/io5";
import { parseSearchMode, SEARCH_MODE } from "@/app/constants/listing";

export const travelCategories = [
  {
    label: "Gần biển",
    icon: TbBeach,
    description: "Lưu trú gần biển, thuận tiện đi tắm biển",
  },
  {
    label: "Hồ bơi",
    icon: TbPool,
    description: "Có hồ bơi riêng hoặc hồ bơi chung",
  },
  {
    label: "Villa",
    icon: MdOutlineVilla,
    description: "Villa phù hợp cho gia đình và nhóm bạn",
  },
  {
    label: "Căn hộ",
    icon: MdApartment,
    description: "Căn hộ tiện nghi cho kỳ nghỉ dài ngày",
  },
  {
    label: "Núi & cao nguyên",
    icon: TbMountain,
    description: "Không gian nghỉ dưỡng giữa núi và cao nguyên",
  },
  {
    label: "Trung tâm thành phố",
    icon: TbBuildingSkyscraper,
    description: "Gần điểm tham quan, ăn uống và mua sắm",
  },
  {
    label: "Bungalow",
    icon: GiHouse,
    description: "Không gian riêng tư, gần gũi thiên nhiên",
  },
  {
    label: "Ven sông / hồ",
    icon: GiRiver,
    description: "Tận hưởng không gian thoáng đãng bên mặt nước",
  },
  {
    label: "Resort",
    icon: GiPalmTree,
    description: "Khu nghỉ dưỡng với nhiều tiện ích thư giãn",
  },
  {
    label: "Nhà vườn",
    icon: GiHouse,
    description: "Không gian xanh, yên tĩnh cho kỳ nghỉ",
  },
  {
    label: "Bếp riêng",
    icon: MdKitchen,
    description: "Có bếp để tự chuẩn bị bữa ăn",
  },
  {
    label: "Ban công / sân thượng",
    icon: MdBalcony,
    description: "Có không gian ngoài trời để thư giãn",
  },
  {
    label: "Có chỗ đậu xe",
    icon: MdLocalParking,
    description: "Thuận tiện đỗ xe máy hoặc ô tô",
  },
  {
    label: "Cho phép thú cưng",
    icon: MdPets,
    description: "Chào đón khách đi cùng thú cưng",
  },
  {
    label: "Lux",
    icon: IoDiamond,
    description: "This property is luxurious!",
  },
];

export const rentalCategories = [
  {
    label: "Studio",
    icon: HiOutlineHomeModern,
    description: "Phòng studio khép kín",
  },
  {
    label: "Có gác",
    icon: MdStairs,
    description: "Phòng có gác lửng",
  },
  {
    label: "Nguyên căn",
    icon: MdHome,
    description: "Nhà nguyên căn cho thuê",
  },
  {
    label: "Ở ghép",
    icon: MdGroups,
    description: "Phòng ở ghép / KTX",
  },
  {
    label: "Gần trường",
    icon: MdSchool,
    description: "Gần trường học, đại học",
  },
  {
    label: "Nội thất",
    icon: MdChair,
    description: "Đầy đủ nội thất",
  },
];

export const categories = travelCategories;

const Categories = () => {
  const params = useSearchParams();
  const category = params?.get("category");
  const pathname = usePathname();
  const isMainPage = pathname === "/";
  const mode = parseSearchMode(params?.get("mode"));
  const items =
    mode === SEARCH_MODE.RENTAL ? rentalCategories : travelCategories;

  if (!isMainPage) {
    return null;
  }

  return (
    <Container>
      <div className="flex flex-row items-center justify-between pt-4 overflow-x-auto ">
        {items.map((item) => (
          <CategoryBox
            key={item.label}
            label={item.label}
            selected={category === item.label}
            icon={item.icon}
          />
        ))}
      </div>
    </Container>
  );
};

export default Categories;

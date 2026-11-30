export type VietnamWard = {
  name: string;
  latitude?: number;
  longitude?: number;
};

export type VietnamDistrict = {
  name: string;
  latitude?: number;
  longitude?: number;
  wards: VietnamWard[];
};

export type VietnamProvince = {
  name: string;
  districts: VietnamDistrict[];
};

export type VietnamLocationValue = {
  province: string;
  district: string;
  ward: string;
  latitude: number;
  longitude: number;
  label: string;
  addressDetail?: string;
};

type DistrictSeed = [name: string, latitude: number, longitude: number, wards: string];

const createDistricts = (seeds: DistrictSeed[]): VietnamDistrict[] =>
  seeds.map(([name, latitude, longitude, wardNames]) => ({
    name,
    latitude,
    longitude,
    wards: wardNames.split("|").map((wardName) => ({ name: wardName })),
  }));

// Legacy district/ward names are retained to match the listing schema.
// District coordinates are approximate starting points; hosts can drag the pin.
const hoChiMinhDistricts = createDistricts([
  ["Quận 1", 10.7754, 106.6996, "Phường Tân Định|Phường Đa Kao|Phường Bến Nghé|Phường Bến Thành|Phường Nguyễn Thái Bình|Phường Phạm Ngũ Lão|Phường Cầu Ông Lãnh|Phường Cô Giang|Phường Nguyễn Cư Trinh|Phường Cầu Kho"],
  ["Quận 12", 10.8671, 106.6504, "Phường Thạnh Xuân|Phường Thạnh Lộc|Phường Hiệp Thành|Phường Thới An|Phường Tân Chánh Hiệp|Phường An Phú Đông|Phường Tân Thới Hiệp|Phường Trung Mỹ Tây|Phường Tân Hưng Thuận|Phường Đông Hưng Thuận|Phường Tân Thới Nhất"],
  ["Quận Gò Vấp", 10.8367, 106.6650, "Phường 15|Phường 17|Phường 6|Phường 16|Phường 12|Phường 14|Phường 10|Phường 5|Phường 1|Phường 8|Phường 11|Phường 3"],
  ["Quận Bình Thạnh", 10.8038, 106.7122, "Phường 13|Phường 11|Phường 27|Phường 26|Phường 12|Phường 25|Phường 5|Phường 7|Phường 14|Phường 2|Phường 1|Phường 17|Phường 22|Phường 19|Phường 28"],
  ["Quận Tân Bình", 10.8011, 106.6534, "Phường 2|Phường 4|Phường 12|Phường 13|Phường 1|Phường 3|Phường 11|Phường 7|Phường 5|Phường 10|Phường 6|Phường 8|Phường 9|Phường 14|Phường 15"],
  ["Quận Tân Phú", 10.7905, 106.6270, "Phường Tân Sơn Nhì|Phường Tây Thạnh|Phường Sơn Kỳ|Phường Tân Quý|Phường Tân Thành|Phường Phú Thọ Hòa|Phường Phú Thạnh|Phường Phú Trung|Phường Hòa Thạnh|Phường Hiệp Tân|Phường Tân Thới Hòa"],
  ["Quận Phú Nhuận", 10.7998, 106.6806, "Phường 4|Phường 5|Phường 9|Phường 7|Phường 1|Phường 2|Phường 8|Phường 15|Phường 10|Phường 11|Phường 13"],
  ["Thành phố Thủ Đức", 10.8457, 106.7530, "Phường Linh Xuân|Phường Bình Chiểu|Phường Linh Trung|Phường Tam Bình|Phường Tam Phú|Phường Hiệp Bình Phước|Phường Hiệp Bình Chánh|Phường Linh Chiểu|Phường Linh Tây|Phường Linh Đông|Phường Bình Thọ|Phường Trường Thọ|Phường Long Bình|Phường Long Thạnh Mỹ|Phường Tân Phú|Phường Hiệp Phú|Phường Tăng Nhơn Phú A|Phường Tăng Nhơn Phú B|Phường Phước Long B|Phường Phước Long A|Phường Trường Thạnh|Phường Long Phước|Phường Long Trường|Phường Phước Bình|Phường Phú Hữu|Phường Thảo Điền|Phường An Phú|Phường An Khánh|Phường Bình Trưng Đông|Phường Bình Trưng Tây|Phường Cát Lái|Phường Thạnh Mỹ Lợi|Phường An Lợi Đông|Phường Thủ Thiêm"],
  ["Quận 3", 10.7834, 106.6842, "Phường 14|Phường 12|Phường 11|Phường Võ Thị Sáu|Phường 9|Phường 4|Phường 5|Phường 3|Phường 2|Phường 1"],
  ["Quận 10", 10.7731, 106.6671, "Phường 15|Phường 13|Phường 14|Phường 12|Phường 10|Phường 9|Phường 1|Phường 8|Phường 2|Phường 4|Phường 6"],
  ["Quận 11", 10.7634, 106.6497, "Phường 15|Phường 5|Phường 14|Phường 11|Phường 3|Phường 10|Phường 8|Phường 7|Phường 1|Phường 16"],
  ["Quận 4", 10.7575, 106.7045, "Phường 13|Phường 9|Phường 8|Phường 18|Phường 4|Phường 3|Phường 16|Phường 2|Phường 15|Phường 1"],
  ["Quận 5", 10.7558, 106.6678, "Phường 4|Phường 9|Phường 2|Phường 12|Phường 7|Phường 1|Phường 11|Phường 14|Phường 5|Phường 13"],
  ["Quận 6", 10.7463, 106.6347, "Phường 14|Phường 13|Phường 9|Phường 12|Phường 2|Phường 11|Phường 8|Phường 1|Phường 7|Phường 10"],
  ["Quận 8", 10.7378, 106.6650, "Phường Rạch Ông|Phường Hưng Phú|Phường 4|Phường Xóm Củi|Phường 5|Phường 14|Phường 6|Phường 15|Phường 16|Phường 7"],
  ["Quận Bình Tân", 10.7650, 106.6030, "Phường Bình Hưng Hòa|Phường Bình Hưng Hoà A|Phường Bình Hưng Hoà B|Phường Bình Trị Đông|Phường Bình Trị Đông A|Phường Bình Trị Đông B|Phường Tân Tạo|Phường Tân Tạo A|Phường An Lạc|Phường An Lạc A"],
  ["Quận 7", 10.7340, 106.7215, "Phường Tân Thuận Đông|Phường Tân Thuận Tây|Phường Tân Kiểng|Phường Tân Hưng|Phường Bình Thuận|Phường Tân Quy|Phường Phú Thuận|Phường Tân Phú|Phường Tân Phong|Phường Phú Mỹ"],
  ["Huyện Củ Chi", 11.0060, 106.5130, "Thị trấn Củ Chi|Xã Phú Mỹ Hưng|Xã An Phú|Xã Trung Lập Thượng|Xã An Nhơn Tây|Xã Nhuận Đức|Xã Phạm Văn Cội|Xã Phú Hòa Đông|Xã Trung Lập Hạ|Xã Trung An|Xã Phước Thạnh|Xã Phước Hiệp|Xã Tân An Hội|Xã Phước Vĩnh An|Xã Thái Mỹ|Xã Tân Thạnh Tây|Xã Hòa Phú|Xã Tân Thạnh Đông|Xã Bình Mỹ|Xã Tân Phú Trung|Xã Tân Thông Hội"],
  ["Huyện Hóc Môn", 10.8890, 106.5920, "Thị trấn Hóc Môn|Xã Tân Hiệp|Xã Nhị Bình|Xã Đông Thạnh|Xã Tân Thới Nhì|Xã Thới Tam Thôn|Xã Xuân Thới Sơn|Xã Tân Xuân|Xã Xuân Thới Đông|Xã Trung Chánh|Xã Xuân Thới Thượng|Xã Bà Điểm"],
  ["Huyện Bình Chánh", 10.6850, 106.5930, "Thị trấn Tân Túc|Xã Phạm Văn Hai|Xã Vĩnh Lộc A|Xã Vĩnh Lộc B|Xã Bình Lợi|Xã Lê Minh Xuân|Xã Tân Nhựt|Xã Tân Kiên|Xã Bình Hưng|Xã Phong Phú|Xã An Phú Tây|Xã Hưng Long|Xã Đa Phước|Xã Tân Quý Tây|Xã Bình Chánh|Xã Quy Đức"],
  ["Huyện Nhà Bè", 10.6960, 106.7340, "Thị trấn Nhà Bè|Xã Phước Kiển|Xã Phước Lộc|Xã Nhơn Đức|Xã Phú Xuân|Xã Long Thới|Xã Hiệp Phước"],
  ["Huyện Cần Giờ", 10.4110, 106.9540, "Thị trấn Cần Thạnh|Xã Bình Khánh|Xã Tam Thôn Hiệp|Xã An Thới Đông|Xã Thạnh An|Xã Long Hòa|Xã Lý Nhơn"],
]);

const canThoDistricts = createDistricts([
  ["Quận Ninh Kiều", 10.0343, 105.7832, "Phường Cái Khế|Phường An Hòa|Phường Thới Bình|Phường Tân An|Phường Xuân Khánh|Phường Hưng Lợi|Phường An Khánh|Phường An Bình"],
  ["Quận Ô Môn", 10.1200, 105.6200, "Phường Châu Văn Liêm|Phường Thới Hòa|Phường Thới Long|Phường Long Hưng|Phường Thới An|Phường Phước Thới|Phường Trường Lạc"],
  ["Quận Bình Thủy", 10.0620, 105.7460, "Phường Bình Thủy|Phường Trà An|Phường Trà Nóc|Phường Thới An Đông|Phường An Thới|Phường Bùi Hữu Nghĩa|Phường Long Hòa|Phường Long Tuyền"],
  ["Quận Cái Răng", 9.9900, 105.8100, "Phường Lê Bình|Phường Hưng Phú|Phường Hưng Thạnh|Phường Ba Láng|Phường Thường Thạnh|Phường Phú Thứ|Phường Tân Phú"],
  ["Quận Thốt Nốt", 10.2500, 105.5300, "Phường Thốt Nốt|Phường Thới Thuận|Phường Thuận An|Phường Tân Lộc|Phường Trung Nhứt|Phường Thạnh Hoà|Phường Trung Kiên|Phường Tân Hưng|Phường Thuận Hưng"],
  ["Huyện Vĩnh Thạnh", 10.2200, 105.4600, "Xã Vĩnh Bình|Thị trấn Thanh An|Thị trấn Vĩnh Thạnh|Xã Thạnh Mỹ|Xã Vĩnh Trinh|Xã Thạnh An|Xã Thạnh Tiến|Xã Thạnh Thắng|Xã Thạnh Lợi|Xã Thạnh Qưới|Xã Thạnh Lộc"],
  ["Huyện Cờ Đỏ", 10.1000, 105.4200, "Xã Trung An|Xã Trung Thạnh|Xã Thạnh Phú|Xã Trung Hưng|Thị trấn Cờ Đỏ|Xã Thới Hưng|Xã Đông Hiệp|Xã Đông Thắng|Xã Thới Đông|Xã Thới Xuân"],
  ["Huyện Phong Điền", 9.9900, 105.6700, "Thị trấn Phong Điền|Xã Nhơn Ái|Xã Giai Xuân|Xã Tân Thới|Xã Trường Long|Xã Mỹ Khánh|Xã Nhơn Nghĩa"],
  ["Huyện Thới Lai", 10.0700, 105.5800, "Thị trấn Thới Lai|Xã Thới Thạnh|Xã Tân Thạnh|Xã Xuân Thắng|Xã Đông Bình|Xã Đông Thuận|Xã Thới Tân|Xã Trường Thắng|Xã Định Môn|Xã Trường Thành|Xã Trường Xuân|Xã Trường Xuân A|Xã Trường Xuân B"],
]);

export const VIETNAM_ADMINISTRATIVE: VietnamProvince[] = [
  {
    name: "Thành phố Hà Nội",
    districts: [
      {
        name: "Quận Hoàn Kiếm",
        wards: [
          { name: "Phường Hàng Bạc", latitude: 21.0341, longitude: 105.8516 },
          { name: "Phường Hàng Trống", latitude: 21.0279, longitude: 105.8481 },
        ],
      },
      {
        name: "Quận Cầu Giấy",
        wards: [
          { name: "Phường Dịch Vọng", latitude: 21.0367, longitude: 105.7931 },
          { name: "Phường Yên Hòa", latitude: 21.0124, longitude: 105.8001 },
        ],
      },
    ],
  },
  {
    name: "Thành phố Hồ Chí Minh",
    districts: hoChiMinhDistricts,
  },
  {
    name: "Thành phố Đà Nẵng",
    districts: [
      {
        name: "Quận Hải Châu",
        wards: [
          { name: "Phường Hải Châu", latitude: 16.0604, longitude: 108.221 },
          { name: "Phường Thạch Thang", latitude: 16.0714, longitude: 108.217 },
        ],
      },
      {
        name: "Quận Sơn Trà",
        wards: [
          { name: "Phường An Hải Bắc", latitude: 16.0858, longitude: 108.239 },
          { name: "Phường Mân Thái", latitude: 16.105, longitude: 108.254 },
        ],
      },
    ],
  },
  {
    name: "Thành phố Cần Thơ",
    districts: canThoDistricts,
  },
];

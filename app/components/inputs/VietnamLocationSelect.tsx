"use client";

import {
  VIETNAM_ADMINISTRATIVE,
  VietnamLocationValue,
} from "@/app/constants/vietnamAdministrative";

interface VietnamLocationSelectProps {
  value?: VietnamLocationValue;
  onChange: (value: VietnamLocationValue | undefined) => void;
}

const selectClassName =
  "w-full rounded-md border-2 border-neutral-200 bg-white p-3 text-base outline-none focus:border-black";

const VietnamLocationSelect: React.FC<VietnamLocationSelectProps> = ({
  value,
  onChange,
}) => {
  const province = VIETNAM_ADMINISTRATIVE.find(
    (item) => item.name === value?.province
  );
  const district = province?.districts.find(
    (item) => item.name === value?.district
  );

  const updateLocation = (provinceName: string, districtName: string, wardName: string) => {
    const selectedProvince = VIETNAM_ADMINISTRATIVE.find(
      (item) => item.name === provinceName
    );
    const selectedDistrict = selectedProvince?.districts.find(
      (item) => item.name === districtName
    );
    const selectedWard = selectedDistrict?.wards.find(
      (item) => item.name === wardName
    );

    if (!selectedProvince || !selectedDistrict || !selectedWard) {
      onChange(undefined);
      return;
    }

    onChange({
      province: selectedProvince.name,
      district: selectedDistrict.name,
      ward: selectedWard.name,
      latitude: selectedWard.latitude ?? selectedDistrict.latitude ?? 0,
      longitude: selectedWard.longitude ?? selectedDistrict.longitude ?? 0,
      label: `${selectedWard.name}, ${selectedDistrict.name}, ${selectedProvince.name}`,
    });
  };

  return (
    <div className="flex flex-col gap-3">
      <select
        className={selectClassName}
        value={value?.province ?? ""}
        onChange={(event) => {
          onChange(undefined);
          if (event.target.value) {
            const nextProvince = VIETNAM_ADMINISTRATIVE.find(
              (item) => item.name === event.target.value
            );
            const nextDistrict = nextProvince?.districts[0];
            const nextWard = nextDistrict?.wards[0];
            if (nextProvince && nextDistrict && nextWard) {
              updateLocation(nextProvince.name, nextDistrict.name, nextWard.name);
            }
          }
        }}
      >
        <option value="">Chọn Tỉnh / Thành phố</option>
        {VIETNAM_ADMINISTRATIVE.map((item) => (
          <option key={item.name} value={item.name}>
            {item.name}
          </option>
        ))}
      </select>

      <select
        className={selectClassName}
        value={value?.district ?? ""}
        disabled={!province}
        onChange={(event) => {
          const nextDistrict = province?.districts.find(
            (item) => item.name === event.target.value
          );
          const nextWard = nextDistrict?.wards[0];
          if (province && nextDistrict && nextWard) {
            updateLocation(province.name, nextDistrict.name, nextWard.name);
          }
        }}
      >
        <option value="">Chọn Quận / Huyện</option>
        {province?.districts.map((item) => (
          <option key={item.name} value={item.name}>
            {item.name}
          </option>
        ))}
      </select>

      <select
        className={selectClassName}
        value={value?.ward ?? ""}
        disabled={!district}
        onChange={(event) => {
          if (province && district) {
            updateLocation(province.name, district.name, event.target.value);
          }
        }}
      >
        <option value="">Chọn Phường / Xã</option>
        {district?.wards.map((item) => (
          <option key={item.name} value={item.name}>
            {item.name}
          </option>
        ))}
      </select>
    </div>
  );
};

export default VietnamLocationSelect;

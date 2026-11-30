"use client";

import { CldUploadWidget } from "next-cloudinary";
import Image from "next/image";
import { TbPhotoPlus, TbX } from "react-icons/tb";

interface MultipleImageUploadProps {
  value: string[];
  onChange: (value: string[]) => void;
  label?: string;
}

const MultipleImageUpload: React.FC<MultipleImageUploadProps> = ({
  value,
  onChange,
  label = "Thêm ảnh phòng",
}) => {
  return (
    <div className="flex flex-col gap-3">
      <CldUploadWidget
        onSuccess={(result: unknown) => {
          const imageUrl =
            typeof result === "object" &&
            result !== null &&
            "info" in result &&
            typeof result.info === "object" &&
            result.info !== null &&
            "secure_url" in result.info
              ? result.info.secure_url
              : null;
          if (typeof imageUrl === "string") {
            if (value.length < 5 && !value.includes(imageUrl)) {
              onChange([...value, imageUrl]);
            }
          }
        }}
        uploadPreset="default"
        options={{ maxFiles: 5, multiple: true }}
      >
        {({ open }) => (
          <button
            type="button"
            disabled={value.length >= 5}
            onClick={() => open?.()}
            className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-neutral-300 text-neutral-600 transition hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <TbPhotoPlus size={24} />
            {value.length >= 5 ? "Đã đủ 5 ảnh" : `${label} (tối đa 5 ảnh)`}
          </button>
        )}
      </CldUploadWidget>
      {value.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {value.map((imageSrc) => (
            <div key={imageSrc} className="relative aspect-square overflow-hidden rounded-lg">
              <Image fill src={imageSrc} alt="Ảnh phòng" className="object-cover" />
              <button
                type="button"
                aria-label="Xoá ảnh"
                onClick={() => onChange(value.filter((item) => item !== imageSrc))}
                className="absolute top-1 right-1 rounded-full bg-white p-1 text-neutral-700"
              >
                <TbX size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MultipleImageUpload;
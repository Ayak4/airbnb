"use client";
import { CldUploadWidget } from "next-cloudinary";
import Image from "next/image";
import  { useCallback } from "react";
import { TbPhotoPlus } from "react-icons/tb";

declare global {
    var cloudinary: any;
  }

interface ImageUploadProps {
    onChange: (value: string) => void;
    value: string;
}
const ImageUpload: React.FC<ImageUploadProps> = ({
    onChange,
    value
}) => {
    const handleUpload = useCallback((result: any) => {
        onChange(result.info.secure_url);
    }, [onChange]);
    return ( 
        <CldUploadWidget
            onSuccess={handleUpload}
            uploadPreset="default"
            options={{ 
                maxFiles: 1 
            }}
        >
        {({ open }) => {
            return (
                <div
                    onClick={() => open?.()}
                    className="relative flex flex-col items-center justify-center gap-4 p-20 transition border-2 border-dashed cursor-pointer hover:opacity-70 border-neutral-300 text-neutral-600"
                >
                    {value ? (
                        <div className="absolute inset-0 w-full h-full">
                            <Image 
                                alt="Upload"
                                fill
                                style={{ objectFit: 'cover' }}
                                src={value}
                            />
                        </div>
                    ) : (
                        <>
                            <TbPhotoPlus size={50}/>
                            <div className="text-lg font-semibold">
                                Click to upload
                            </div>
                        </>
                    )}
                </div>
            )
        }}
        </CldUploadWidget>
     );
}
 
export default ImageUpload;
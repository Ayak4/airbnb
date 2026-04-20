"use client";
import { Icon } from "next/dist/lib/metadata/types/metadata-types";
import { IconType } from "react-icons";

   

interface CategoriesInputProps {
    icon: IconType;
    label: string;
    selected?: boolean;
    onClick: (value: string) => void;
}
const CategoriesInput: React.FC<CategoriesInputProps> = ({
    icon: Icon,
    label,
    selected,
    onClick
}) => {
    return ( 
        <div
        onClick={() => onClick(label)}
        className={`
            roundered-xl
            border-2
            p-4
            flex
            flex-col
            gap-3
            hover:border-black
            transition
            cursor-pointer
            ${selected ? 'border-black' : 'border-neutral-200'}`}
        >
           <Icon size={30}/>
              <div className="font-semibold">
                {label}
              </div>
        </div>
     );
}
 
export default CategoriesInput;
"use client";
import { UseFormRegister, FieldErrors, FieldValues } from "react-hook-form";
import { formatVndInput, parseVndToNumber } from "@/app/libs/formatVnd";

interface InputProps {
    id: string;
    label: string;
    type?: string;
    disabled?: boolean;
    formatPrice?: boolean;
    required?: boolean;
    register: UseFormRegister<FieldValues>,
    errors: FieldErrors,
}

const Input: React.FC<InputProps> = ({
    id,
    label,
    type = "text",
    disabled,
    formatPrice,
    required,
    register,
    errors
}) => {
    const registration = register(id, {
        required,
        setValueAs: formatPrice ? parseVndToNumber : undefined,
    });

    return ( 
        <div className="relative w-full">
            {formatPrice && (
                <span className="absolute text-neutral-700 top-5 left-3 text-sm font-semibold">
                  đ
                </span>
            )}
            <input
                id={id}
                disabled={disabled}
                {...registration}
                placeholder=" "
                type={formatPrice ? "text" : type}
                inputMode={formatPrice ? "numeric" : undefined}
                onChange={(event) => {
                    if (formatPrice) {
                        event.target.value = formatVndInput(event.target.value);
                    }
                    registration.onChange(event);
                }}
                className={`
                peer
                w-full
                p-4
                pt-6
                font-light
                bg-white
                border-2
                rounded-md
                outline-none
                transition
                disabled:opacity-70
                disabled:cursor-not-allowed
                ${formatPrice ? 'pl-9' : 'pl-4'}
                ${errors[id] ? 'border-emerald-800' : 'border-neutral-300'}
                ${errors[id] ? 'focus:border-emerald-800' : 'focus:border-black'}
                `} 
                />
                <label className={`
                absolute
                text-md
                duration-150
                transform
                -translate-y-3
                top-5
                z-10
                origin-[0]
                ${formatPrice ? 'left-9' : 'left-4'}
                peer-placeholder-shown:scale-100
                peer-placeholder-shown:translate-y-0
                peer-focus:scale-75
                peer-focus:-translate-y-4
                ${errors[id] ? 'text-emerald-800' : 'text-zinc-400'}
                    `}
                    >
                    {label}
                </label>
            
        </div>
     );
}
 
export default Input;

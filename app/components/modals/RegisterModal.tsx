"use client";
import axios from "axios";
import { FcGoogle } from "react-icons/fc";
import { useCallback, useEffect, useState } from "react";
import { FieldValues, SubmitHandler, useForm } from "react-hook-form";
import useRegisterModal from "@/app/hooks/useRegisterModal";
import Modal from "./Modal";
import Heading from "../Heading";
import Input from "../inputs/Input";
import { toast } from "react-hot-toast";
import Button from "../Button";
import useLoginModal from "@/app/hooks/useLoginModal";
import { signIn } from "next-auth/react";
import { ACCOUNT_ROLE } from "@/app/constants/account";

const RegisterModal = () => {
    const registerModal = useRegisterModal();
    const preferredRole = useRegisterModal((state) => state.preferredRole);
    const [isLoading, setIsLoading] = useState(false);
    const [accountRole, setAccountRole] = useState<string>("");
    const loginModal = useLoginModal();
    const { register, handleSubmit, formState: { errors }, reset } = useForm<FieldValues>({
        defaultValues: {
            name: "",
            email: "",
            password: "",
            phone: "",
        },
    });

    useEffect(() => {
        if (registerModal.isOpen) {
            setAccountRole(preferredRole ?? "");
        }
    }, [preferredRole, registerModal.isOpen]);

    const onSubmit: SubmitHandler<FieldValues> = (data) => {
        if (accountRole !== ACCOUNT_ROLE.GUEST && accountRole !== ACCOUNT_ROLE.HOST) {
            toast.error("Hãy chọn Người thuê hoặc Người cho thuê.");
            return;
        }

        setIsLoading(true);

        axios.post("/api/register", { ...data, role: accountRole })
        .then(() => {
            toast.success("Đã tạo tài khoản. Hãy đăng nhập.");
            reset();
            setAccountRole("");
            registerModal.onClose();
            loginModal.onOpen();
        })
        .catch((error) => {
            const message = error?.response?.data?.error;
            toast.error(typeof message === "string" ? message : "Không tạo được tài khoản.");
        })
        .finally(() => {
            setIsLoading(false);
        });
    };

    const toggle = useCallback(() => {
        registerModal.onClose();
        loginModal.onOpen();
    }, [loginModal, registerModal]);

    const roleCard = (role: string, title: string, description: string) => (
        <button
            type="button"
            onClick={() => setAccountRole(role)}
            className={`rounded-xl border p-4 text-left transition ${
                accountRole === role ? "border-black bg-neutral-50" : "border-neutral-200 hover:border-neutral-400"
            }`}
        >
            <div className="font-semibold">{title}</div>
            <div className="mt-1 text-sm text-neutral-500">{description}</div>
        </button>
    );

    const bodyContent = (
        <div className="flex flex-col gap-4">
            <Heading
                title="Tạo tài khoản Lumora"
                subtitle={preferredRole === ACCOUNT_ROLE.HOST
                    ? "Tạo tài khoản Người cho thuê để đăng phòng trọ, homestay hoặc khách sạn. Mỗi tài khoản chỉ có một vai trò."
                    : "Chọn một vai trò. Mỗi tài khoản chỉ là Người thuê hoặc Người cho thuê."}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {roleCard(
                    ACCOUNT_ROLE.GUEST,
                    "Người thuê",
                    "Tìm chỗ ở, đặt phòng và nhắn tin cho chủ nhà.",
                )}
                {roleCard(
                    ACCOUNT_ROLE.HOST,
                    "Người cho thuê",
                    "Đăng tin, nhận tin nhắn và cuộc gọi từ khách.",
                )}
            </div>
            <Input
                id="email"
                label="Email"
                disabled={isLoading}
                register={register}
                errors={errors}
                required
            />
            <Input
                id="name"
                label="Tên"
                disabled={isLoading}
                register={register}
                errors={errors}
                required
            />
            <Input
                id="password"
                type="password"
                label="Mật khẩu"
                disabled={isLoading}
                register={register}
                errors={errors}
                required
            />
            {accountRole === ACCOUNT_ROLE.HOST && (
                <Input
                    id="phone"
                    label="Số điện thoại"
                    disabled={isLoading}
                    register={register}
                    errors={errors}
                    required
                />
            )}
            <p className="text-xs text-neutral-500">
                Đăng nhập Google tạo tài khoản Người thuê. Muốn cho thuê, hãy đăng ký bằng email và chọn Người cho thuê.
            </p>
        </div>
    );

    const footerContent = (
        <div className="flex flex-col gap-4 mt-3">
            <hr />
            {accountRole !== ACCOUNT_ROLE.HOST && (
                <Button
                    outline
                    label="Tiếp tục với Google (Người thuê)"
                    icon={FcGoogle}
                    onClick={() => signIn("google")}
                />
            )}
            <div className="mt-4 font-light text-center text-neutral-500">
                <div className="flex flex-row items-center justify-center gap-2">
                    Đã có tài khoản?
                    <span
                        onClick={toggle}
                        className="font-semibold cursor-pointer text-emerald-800 hover:underline"
                    >
                        Đăng nhập
                    </span>
                </div>
            </div>
        </div>
    );

    return (
        <Modal
            disabled={isLoading}
            isOpen={registerModal.isOpen}
            title="Đăng ký"
            actionLabel="Tạo tài khoản"
            onClose={registerModal.onClose}
            onSubmit={handleSubmit(onSubmit)}
            body={bodyContent}
            footer={footerContent}
        />
    );
};

export default RegisterModal;

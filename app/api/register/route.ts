import bcrypt from "bcrypt";
import prisma from "@/app/libs/prismadb";
import { NextResponse } from "next/server";
import { ACCOUNT_ROLE } from "@/app/constants/account";

const phoneDigits = (value: unknown) => String(value ?? "").replace(/\D/g, "");

export async function POST(request: Request) {
    const body = await request.json();
    const {
        email,
        name,
        password,
        role,
        phone,
    } = body;

    const accountRole = role === ACCOUNT_ROLE.HOST ? ACCOUNT_ROLE.HOST : ACCOUNT_ROLE.GUEST;
    const normalizedPhone = phoneDigits(phone);

    if (!email || !name || !password || String(password).length < 6) {
        return NextResponse.json(
            { error: "Vui lòng nhập tên, email và mật khẩu ít nhất 6 ký tự." },
            { status: 400 },
        );
    }

    if (accountRole === ACCOUNT_ROLE.HOST && normalizedPhone.length < 9) {
        return NextResponse.json(
            { error: "Người cho thuê cần số điện thoại hợp lệ để khách gọi." },
            { status: 400 },
        );
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await prisma.user.create({
        data: {
            email,
            name,
            hashedPassword,
            role: accountRole,
            phone: normalizedPhone || null,
        },
    });

    return NextResponse.json({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
    });
}
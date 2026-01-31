import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getUserByName } from '@/lib/database';
import { generateToken } from '@/lib/auth';

export async function POST(request: NextRequest) {
    try {
        const { name, password } = await request.json();

        // Validate input
        if (!name || !password) {
            return NextResponse.json(
                { message: 'اسم المستخدم وكلمة المرور مطلوبان' },
                { status: 400 }
            );
        }

        // Get user
        const user = getUserByName(name) as any;
        if (!user) {
            return NextResponse.json(
                { message: 'اسم المستخدم أو كلمة المرور غير صحيحة' },
                { status: 401 }
            );
        }

        // Verify password
        const isValidPassword = await bcrypt.compare(password, user.password_hash);
        if (!isValidPassword) {
            return NextResponse.json(
                { message: 'اسم المستخدم أو كلمة المرور غير صحيحة' },
                { status: 401 }
            );
        }

        // Generate token
        const token = generateToken({
            userId: user.id,
            name: user.name
        });

        return NextResponse.json({
            message: 'تم تسجيل الدخول بنجاح',
            token,
            user: {
                id: user.id,
                name: user.name
            }
        });

    } catch (error: any) {
        console.error('Login error:', error);
        return NextResponse.json(
            { message: 'حدث خطأ أثناء تسجيل الدخول' },
            { status: 500 }
        );
    }
}

import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getUserByName, getUserById, createUser } from '@/lib/database';
import { generateToken } from '@/lib/auth';

export async function POST(request: NextRequest) {
    try {
        const { name, password } = await request.json();

        // Validate input
        if (!name || !password) {
            return NextResponse.json(
                { message: 'الاسم وكلمة المرور مطلوبة' },
                { status: 400 }
            );
        }

        // Check if user already exists
        const existingUser = getUserByName(name) as any;
        if (existingUser) {
            return NextResponse.json(
                { message: 'اسم المستخدم مسجل بالفعل' },
                { status: 400 }
            );
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 10);

        // Create user (name, passwordHash, email optional)
        const userId = createUser(name, passwordHash);

        // Get created user
        const user = getUserById(userId as number) as any;

        // Generate token
        const token = generateToken({
            userId: user.id,
            name: user.name
        });

        return NextResponse.json({
            message: 'تم إنشاء الحساب بنجاح',
            token,
            user: {
                id: user.id,
                name: user.name
            }
        });

    } catch (error: any) {
        console.error('Registration error:', error);
        return NextResponse.json(
            { message: 'حدث خطأ أثناء التسجيل' },
            { status: 500 }
        );
    }
}

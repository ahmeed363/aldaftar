import { NextRequest, NextResponse } from 'next/server';
import { licenseManager } from '@/lib/license';

export async function GET(request: NextRequest) {
    try {
        const { searchParams } = new URL(request.url);
        const deviceId = searchParams.get('deviceId') || 'unknown';
        const status = licenseManager.checkLicense(deviceId);
        return NextResponse.json(status);
    } catch (error: any) {
        return NextResponse.json({ message: error.message }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const { licenseKey, deviceId } = await request.json();

        if (!licenseKey) {
            return NextResponse.json(
                { message: 'مفتاح الترخيص مطلوب' },
                { status: 400 }
            );
        }

        if (!deviceId) {
            return NextResponse.json(
                { message: 'معرف الجهاز مطلوب' },
                { status: 400 }
            );
        }

        const result = licenseManager.activateLicense(deviceId, licenseKey);

        if (result.success) {
            return NextResponse.json(result);
        } else {
            return NextResponse.json(result, { status: 400 });
        }
    } catch (error: any) {
        return NextResponse.json(
            { message: 'حدث خطأ أثناء التفعيل' },
            { status: 500 }
        );
    }
}

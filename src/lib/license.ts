import crypto from 'crypto';
import { db } from './database';

// Secret key for encryption (matching Bayan)
const ENCRYPTION_KEY = process.env.LICENSE_ENCRYPTION_KEY || 'bayan-erp-license-key-2026-secret';
const ALGORITHM = 'aes-256-cbc';

export interface LicenseStatus {
    isValid: boolean;
    licenseType: 'trial' | 'paid';
    daysRemaining: number | null;
    message: string;
    deviceId: string;
    isActive: boolean;
}

interface LicenseKeyData {
    deviceId: string;
    duration: string;
    issueDate: string;
}

export class LicenseManager {
    private static instance: LicenseManager;

    private constructor() { }

    public static getInstance(): LicenseManager {
        if (!LicenseManager.instance) {
            LicenseManager.instance = new LicenseManager();
        }
        return LicenseManager.instance;
    }

    /**
     * Initialize license for this device on first run
     */
    public initializeLicense(deviceId: string) {
        const stmt = db.prepare('SELECT * FROM license_info WHERE device_id = ?');
        let license = stmt.get(deviceId) as any;

        if (!license) {
            // First time running - create trial license
            const insert = db.prepare(`
                INSERT INTO license_info (device_id, activation_date, trial_days, license_type, is_active)
                VALUES (?, ?, ?, ?, ?)
            `);
            insert.run(deviceId, new Date().toISOString(), 5, 'trial', 1);

            license = stmt.get(deviceId);
        }

        return license;
    }

    /**
     * Check if license is valid and return status
     */
    public checkLicense(deviceId: string): LicenseStatus {
        const stmt = db.prepare('SELECT * FROM license_info WHERE device_id = ?');
        const license = stmt.get(deviceId) as any;

        if (!license) {
            this.initializeLicense(deviceId);
            return this.checkLicense(deviceId);
        }



        // Paid license
        if (license.license_type === 'paid') {
            if (license.expiry_date) {
                const now = new Date();
                const expiryDate = new Date(license.expiry_date);

                if (now > expiryDate) {
                    return {
                        isValid: false,
                        licenseType: 'paid',
                        daysRemaining: 0,
                        message: 'انتهت صلاحية الترخيص. يرجى التواصل معنا للتجديد.',
                        deviceId: deviceId,
                        isActive: false
                    };
                }

                const daysRemaining = Math.ceil(
                    (expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
                );

                return {
                    isValid: true,
                    licenseType: 'paid',
                    daysRemaining,
                    message: `الترخيص صالح - متبقي ${daysRemaining} يوم`,
                    deviceId: deviceId,
                    isActive: true
                };
            }

            // Unlimited license
            return {
                isValid: true,
                licenseType: 'paid',
                daysRemaining: null,
                message: 'ترخيص كامل - غير محدود',
                deviceId: deviceId,
                isActive: true
            };
        }

        // Trial license
        const activationDate = new Date(license.activation_date);
        const now = new Date();
        const diffTime = Math.abs(now.getTime() - activationDate.getTime());
        const daysPassed = Math.floor(diffTime / (1000 * 60 * 60 * 24));

        // Use the actual trial days assigned to the license
        const trialDays = license.trial_days;
        const daysRemaining = trialDays - daysPassed;

        if (daysRemaining <= 0) {
            return {
                isValid: false,
                licenseType: 'trial',
                daysRemaining: 0,
                message: 'انتهت الفترة التجريبية. يرجى شراء الترخيص للمتابعة.',
                deviceId: deviceId,
                isActive: false
            };
        }

        return {
            isValid: true,
            licenseType: 'trial',
            daysRemaining,
            message: `فترة تجريبية - متبقي ${daysRemaining} أيام`,
            deviceId: deviceId,
            isActive: true
        };
    }

    /**
     * Decrypt and validate license key
     */
    private decryptLicenseKey(licenseKey: string): LicenseKeyData | null {
        try {
            // Remove prefix and dashes
            const encrypted = licenseKey.replace(/^BAYAN-/, '').replace(/-/g, '');

            // Decrypt
            const key = crypto.scryptSync(ENCRYPTION_KEY, 'salt', 32);
            const iv = Buffer.alloc(16, 0);

            const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
            let decrypted = decipher.update(encrypted, 'hex', 'utf8');
            decrypted += decipher.final('utf8');

            const data: LicenseKeyData = JSON.parse(decrypted);
            return data;
        } catch (error) {
            return null;
        }
    }

    /**
     * Activate license with provided key
     */
    public activateLicense(deviceId: string, licenseKey: string) {
        // Validate key format
        if (!licenseKey.startsWith('BAYAN-')) {
            return {
                success: false,
                message: 'مفتاح الترخيص غير صحيح. يجب أن يبدأ بـ BAYAN-',
            };
        }

        // Decrypt key
        const keyData = this.decryptLicenseKey(licenseKey);

        if (!keyData) {
            return {
                success: false,
                message: 'مفتاح الترخيص غير صحيح أو تالف.',
            };
        }

        // Check if key has already been used
        const usedKeyStmt = db.prepare('SELECT * FROM used_license_keys WHERE license_key = ?');
        const usedKey = usedKeyStmt.get(licenseKey);
        if (usedKey) {
            return {
                success: false,
                message: 'عذراً، هذا المفتاح تم استخدامه مسبقاً ولا يمكن استخدامه مرة أخرى.',
            };
        }

        // Check if device ID matches
        if (keyData.deviceId !== deviceId) {
            return {
                success: false,
                message: 'هذا المفتاح مخصص لجهاز آخر. يرجى الحصول على مفتاح صحيح.',
            };
        }

        // Handle special trial keys (extend, reduce, set)
        const isSpecialTrialKey =
            keyData.duration.startsWith('extend-') ||
            keyData.duration.startsWith('reduce-') ||
            keyData.duration.startsWith('set-');

        if (isSpecialTrialKey) {
            let daysChange = parseInt(keyData.duration.split('-')[1]) || 0;
            const stmt = db.prepare('SELECT * FROM license_info WHERE device_id = ?');
            const currentLicense = stmt.get(deviceId) as any;

            let newTrialDays = 5;
            let actionText = '';

            if (keyData.duration.startsWith('extend-')) {
                newTrialDays = (currentLicense?.trial_days || 5) + daysChange;
                actionText = `تمديد الفترة التجريبية بنجاح لمدة ${daysChange} يوم إضافي! ⏳`;
            } else if (keyData.duration.startsWith('reduce-')) {
                newTrialDays = Math.max(0, (currentLicense?.trial_days || 5) - daysChange);
                actionText = `تقليل الفترة التجريبية بنجاح بمقدار ${daysChange} يوم. 📉`;
            } else if (keyData.duration.startsWith('set-')) {
                newTrialDays = daysChange;
                actionText = `تعديل الفترة التجريبية بنجاح لتصبح ${daysChange} يوم. ⚙️`;
            }

            const upsert = db.prepare(`
                INSERT INTO license_info (device_id, license_type, trial_days, license_key, is_active, activation_date)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(device_id) DO UPDATE SET
                    license_type = 'trial',
                    trial_days = excluded.trial_days,
                    license_key = excluded.license_key,
                    expiry_date = NULL,
                    is_active = 1
            `);
            upsert.run(deviceId, 'trial', newTrialDays, licenseKey, 1, new Date().toISOString());

            // Record key usage
            const recordKey = db.prepare('INSERT INTO used_license_keys (license_key, device_id) VALUES (?, ?)');
            recordKey.run(licenseKey, deviceId);

            return {
                success: true,
                message: actionText,
                license: {
                    type: 'trial',
                    totalTrialDays: newTrialDays,
                },
            };
        }

        // Calculate expiry date for paid licenses
        let expiryDate: string | null = null;
        if (keyData.duration === '1year') {
            const date = new Date();
            date.setFullYear(date.getFullYear() + 1);
            expiryDate = date.toISOString();
        } else if (keyData.duration === '2years') {
            const date = new Date();
            date.setFullYear(date.getFullYear() + 2);
            expiryDate = date.toISOString();
        }

        // Update license to paid
        const upsert = db.prepare(`
            INSERT INTO license_info (device_id, license_type, license_key, expiry_date, is_active, activation_date)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(device_id) DO UPDATE SET
                license_type = 'paid',
                license_key = excluded.license_key,
                expiry_date = excluded.expiry_date,
                is_active = 1
        `);
        upsert.run(deviceId, 'paid', licenseKey, expiryDate, 1, new Date().toISOString());

        // Record key usage
        const recordKey = db.prepare('INSERT INTO used_license_keys (license_key, device_id) VALUES (?, ?)');
        recordKey.run(licenseKey, deviceId);

        return {
            success: true,
            message: 'تم تفعيل الترخيص بنجاح! 🎉',
            license: {
                type: 'paid',
                expiryDate: expiryDate || 'unlimited',
            },
        };
    }
}

export const licenseManager = LicenseManager.getInstance();

import crypto from 'crypto';
import { config } from '../config.js';

export function normalizePhone(rawPhone = '') {
  const cleaned = String(rawPhone).trim().replace(/[^\d+]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) {
    const digits = cleaned.slice(1).replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15 ? `+${digits}` : '';
  }
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`; // Default India country code
  if (digits.length >= 11 && digits.length <= 15) return `+${digits}`;
  return '';
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(otp, phone) {
  return crypto.createHash('sha256').update(`${config.jwtSecret}:${phone}:${otp}`).digest('hex');
}

export function getSmsGatewayStatus() {
  const { twilioSid, twilioToken, twilioFrom, fast2smsKey, msg91Key, msg91TemplateId } = config.sms;
  if (twilioSid && twilioToken && twilioFrom) {
    return { configured: true, provider: 'Twilio SMS' };
  }
  if (fast2smsKey) {
    return { configured: true, provider: 'Fast2SMS' };
  }
  if (msg91Key && msg91TemplateId) {
    return { configured: true, provider: 'MSG91' };
  }
  return {
    configured: false,
    provider: 'None',
    requiredEnvHint: 'Configure TWILIO_ACCOUNT_SID/AUTH_TOKEN/PHONE_NUMBER, FAST2SMS_API_KEY, or MSG91_AUTH_KEY/TEMPLATE_ID.',
  };
}

/**
 * Dispatches a real 6-digit SMS OTP via Twilio, Fast2SMS, or MSG91.
 * No test/demo OTP fallback is used — returns an error honestly when no SMS gateway is configured.
 */
export async function sendRealSmsOtp(phoneE164, otp, expiryMinutes = 10) {
  const { twilioSid, twilioToken, twilioFrom, fast2smsKey, msg91Key, msg91TemplateId } = config.sms;
  const message = `Your FOUNDIT! verification code is ${otp}. Valid for ${expiryMinutes} minutes. Do not share this code.`;

  // 1. Twilio SMS
  if (twilioSid && twilioToken && twilioFrom) {
    const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
    const body = new URLSearchParams({ To: phoneE164, From: twilioFrom, Body: message });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Twilio SMS failed (${res.status}): ${errText}`);
    }
    return { provider: 'Twilio SMS' };
  }

  // 2. Fast2SMS (popular for Indian +91 numbers)
  if (fast2smsKey) {
    const indianDigits = phoneE164.replace(/^\+91/, '').replace(/\D/g, '').slice(-10);
    const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: fast2smsKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'otp',
        variables_values: otp,
        numbers: indianDigits,
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Fast2SMS failed (${res.status}): ${errText}`);
    }
    return { provider: 'Fast2SMS' };
  }

  // 3. MSG91
  if (msg91Key && msg91TemplateId) {
    const mobile = phoneE164.replace(/\D/g, '');
    const res = await fetch(
      `https://control.msg91.com/api/v5/otp?template_id=${encodeURIComponent(msg91TemplateId)}&mobile=${encodeURIComponent(mobile)}&otp=${encodeURIComponent(otp)}`,
      {
        method: 'POST',
        headers: {
          authkey: msg91Key,
          'Content-Type': 'application/json',
        },
      }
    );
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`MSG91 failed (${res.status}): ${errText}`);
    }
    return { provider: 'MSG91' };
  }

  const err = new Error(
    'Real SMS OTP service is not configured yet on the server. Add Twilio, Fast2SMS, or MSG91 API keys in environment settings to send OTPs to mobile numbers.'
  );
  err.statusCode = 503;
  throw err;
}

export interface ChannelDeliveryResult {
  channel: "in_app" | "push" | "email" | "sms" | "whatsapp";
  deliveryStatus: "delivered" | "queued" | "requires_configuration" | "failed";
  provider: string;
  detail: string;
}

export function getIntegrationConfigSummary() {
  const smsProvider = process.env.SMS_PROVIDER || "unconfigured";
  const emailProvider = process.env.EMAIL_PROVIDER || "unconfigured";
  const fcmConfigured = Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY && process.env.FIREBASE_SERVICE_ACCOUNT_JSON
  );
  const whatsappConfigured =
    process.env.WHATSAPP_API_ENABLED === "true" &&
    Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN);
  const googleMapsConfigured = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY);
  const eRaktKoshConfigured =
    process.env.ERAKTKOSH_API_ENABLED === "true" &&
    Boolean(process.env.ERAKTKOSH_API_BASE_URL && process.env.ERAKTKOSH_API_KEY);

  return {
    sms: { configured: smsProvider !== "unconfigured" && Boolean(process.env.SMS_API_KEY || process.env.TWILIO_ACCOUNT_SID), provider: smsProvider },
    email: { configured: emailProvider !== "unconfigured" && Boolean(process.env.RESEND_API_KEY || process.env.SMTP_HOST), provider: emailProvider },
    pushFcm: { configured: fcmConfigured, provider: fcmConfigured ? "firebase_fcm" : "unconfigured" },
    whatsapp: { configured: whatsappConfigured, provider: whatsappConfigured ? "whatsapp_business_api" : "unconfigured" },
    googleMaps: { configured: googleMapsConfigured, provider: googleMapsConfigured ? "google_maps_js" : "unconfigured" },
    eRaktKosh: { configured: eRaktKoshConfigured, provider: eRaktKoshConfigured ? "eraktkosh_official_api" : "requires_official_api_access" },
  };
}

export async function dispatchSmsOtp(
  mobileNumber: string,
  otpCode: string
): Promise<ChannelDeliveryResult> {
  const provider = process.env.SMS_PROVIDER || "unconfigured";

  if (provider === "msg91" && process.env.SMS_API_KEY && process.env.SMS_TEMPLATE_ID) {
    try {
      const res = await fetch("https://control.msg91.com/api/v5/otp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          authkey: process.env.SMS_API_KEY,
        },
        body: JSON.stringify({
          template_id: process.env.SMS_TEMPLATE_ID,
          mobile: `91${mobileNumber}`,
          otp: otpCode,
        }),
      });
      if (res.ok) {
        return { channel: "sms", deliveryStatus: "delivered", provider: "msg91", detail: "OTP dispatched via MSG91" };
      }
      return { channel: "sms", deliveryStatus: "failed", provider: "msg91", detail: `MSG91 error ${res.status}` };
    } catch (err) {
      return { channel: "sms", deliveryStatus: "failed", provider: "msg91", detail: String(err) };
    }
  }

  if (
    provider === "twilio" &&
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_FROM_NUMBER
  ) {
    try {
      const creds = Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");
      const params = new URLSearchParams({
        To: `+91${mobileNumber}`,
        From: process.env.TWILIO_FROM_NUMBER,
        Body: `Your BloodSetu verification OTP is ${otpCode}. Valid for 10 minutes. Do not share.`,
      });
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${creds}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: params.toString(),
        }
      );
      if (res.ok) {
        return { channel: "sms", deliveryStatus: "delivered", provider: "twilio", detail: "OTP dispatched via Twilio" };
      }
      return { channel: "sms", deliveryStatus: "failed", provider: "twilio", detail: `Twilio error ${res.status}` };
    } catch (err) {
      return { channel: "sms", deliveryStatus: "failed", provider: "twilio", detail: String(err) };
    }
  }

  if (provider === "webhook" && process.env.SMS_WEBHOOK_URL) {
    try {
      const res = await fetch(process.env.SMS_WEBHOOK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(process.env.SMS_API_KEY ? { Authorization: `Bearer ${process.env.SMS_API_KEY}` } : {}),
        },
        body: JSON.stringify({ mobileNumber, otpCode }),
      });
      return {
        channel: "sms",
        deliveryStatus: res.ok ? "delivered" : "failed",
        provider: "webhook",
        detail: res.ok ? "OTP dispatched via configured SMS webhook" : `Webhook returned ${res.status}`,
      };
    } catch (err) {
      return { channel: "sms", deliveryStatus: "failed", provider: "webhook", detail: String(err) };
    }
  }

  return {
    channel: "sms",
    deliveryStatus: "requires_configuration",
    provider: "unconfigured",
    detail: "SMS_PROVIDER credentials are not configured. OTP challenge created in local verification queue.",
  };
}

export async function dispatchEmailNotification(
  toEmail: string,
  subject: string,
  textBody: string
): Promise<ChannelDeliveryResult> {
  const provider = process.env.EMAIL_PROVIDER || "unconfigured";
  if (provider === "resend" && process.env.RESEND_API_KEY) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || "BloodSetu <noreply@bloodsetu.org>",
          to: [toEmail],
          subject,
          text: textBody,
        }),
      });
      return {
        channel: "email",
        deliveryStatus: res.ok ? "delivered" : "failed",
        provider: "resend",
        detail: res.ok ? "Email delivered via Resend" : `Resend error ${res.status}`,
      };
    } catch (err) {
      return { channel: "email", deliveryStatus: "failed", provider: "resend", detail: String(err) };
    }
  }

  return {
    channel: "email",
    deliveryStatus: "requires_configuration",
    provider: "unconfigured",
    detail: "EMAIL_PROVIDER (Resend/SMTP) not configured. Saved to in-app notification inbox.",
  };
}

export async function dispatchWhatsAppNotification(
  mobileNumber: string,
  templateText: string
): Promise<ChannelDeliveryResult> {
  if (
    process.env.WHATSAPP_API_ENABLED === "true" &&
    process.env.WHATSAPP_PHONE_NUMBER_ID &&
    process.env.WHATSAPP_ACCESS_TOKEN
  ) {
    try {
      const version = process.env.WHATSAPP_API_VERSION || "v20.0";
      const res = await fetch(
        `https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: `91${mobileNumber}`,
            type: "text",
            text: { body: templateText },
          }),
        }
      );
      return {
        channel: "whatsapp",
        deliveryStatus: res.ok ? "delivered" : "failed",
        provider: "whatsapp_business_api",
        detail: res.ok ? "WhatsApp message sent" : `WhatsApp API error ${res.status}`,
      };
    } catch (err) {
      return { channel: "whatsapp", deliveryStatus: "failed", provider: "whatsapp_business_api", detail: String(err) };
    }
  }

  return {
    channel: "whatsapp",
    deliveryStatus: "requires_configuration",
    provider: "unconfigured",
    detail: "WhatsApp Business API requires WHATSAPP_API_ENABLED=true and Meta Business credentials.",
  };
}

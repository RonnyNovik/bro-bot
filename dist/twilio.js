import twilio from 'twilio';
import { ENV } from './env.js';
export const twilioClient = twilio(ENV.TWILIO_ACCOUNT_SID, ENV.TWILIO_AUTH_TOKEN);
export function verifyTwilioSignature(req, res, next) {
    const signature = req.headers['x-twilio-signature'];
    const proto = req.headers['x-forwarded-proto'] || req.protocol;
    const host = req.headers['x-forwarded-host'] || req.get('host');
    const url = `${proto}://${host}${req.originalUrl}`;
    const valid = twilio.validateRequest(ENV.TWILIO_AUTH_TOKEN, signature ?? '', url, req.body);
    if (!valid)
        return res.status(403).send('Invalid Twilio signature');
    next();
}
export async function sendWhatsApp(to, body) {
    if (process.env.NODE_ENV !== 'production')
        console.log('OUT', { to, body });
    return twilioClient.messages.create({
        from: ENV.TWILIO_WHATSAPP_FROM,
        to: `whatsapp:${to.replace(/^whatsapp:/, '')}`,
        body
    });
}
export async function sendWhatsAppTemplate(to, templateName, lang = 'en', components) {
    if (process.env.NODE_ENV !== 'production')
        console.log('OUT:TEMPLATE', { to, templateName, lang });
    return twilioClient.messages.create({
        from: ENV.TWILIO_WHATSAPP_FROM,
        to: `whatsapp:${to.replace(/^whatsapp:/, '')}`,
        contentSid: undefined,
        body: undefined,
    });
}
//# sourceMappingURL=twilio.js.map
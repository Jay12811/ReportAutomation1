// lib/sendWhatsApp.js
// Sends WhatsApp message via CallMeBot (free, no approval needed)
// Setup: https://www.callmebot.com/blog/free-api-whatsapp-messages/

import { formatReport } from './parseReport.js';

export async function sendReportWhatsApp(reportData) {
  const { CALLMEBOT_PHONE, CALLMEBOT_APIKEY } = process.env;

  if (!CALLMEBOT_PHONE || !CALLMEBOT_APIKEY) {
    console.warn('WhatsApp not configured — skipping WhatsApp delivery.');
    return { success: false, reason: 'CallMeBot credentials not set.' };
  }

  const reportText = formatReport(reportData);
  const encoded = encodeURIComponent(reportText);
  const phone = CALLMEBOT_PHONE.replace('+', '');

  const url = `https://api.callmebot.com/whatsapp.php?phone=${phone}&text=${encoded}&apikey=${CALLMEBOT_APIKEY}`;

  try {
    const res = await fetch(url);
    const body = await res.text();
    if (res.ok && !body.toLowerCase().includes('error')) {
      return { success: true };
    }
    return { success: false, reason: body };
  } catch (err) {
    return { success: false, reason: err.message };
  }
}

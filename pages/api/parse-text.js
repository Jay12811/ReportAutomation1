// pages/api/parse-text.js
// Accepts raw pasted text, parses it as a BF report

import { aiParseReport, parseBFReport, extractBFMessageFromChat } from '../../lib/parseReport.js';
import { saveReport } from '../../lib/reportStore.js';
import { sendReportEmail } from '../../lib/sendEmail.js';
import { sendReportWhatsApp } from '../../lib/sendWhatsApp.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const { text, sendEmail, sendWhatsApp, useAI = true } = req.body || {};
  if (!text) return res.status(400).json({ error: 'No text provided' });

  try {
    const bfText = extractBFMessageFromChat(text);
    const reportData = useAI
      ? await aiParseReport(bfText)
      : parseBFReport(bfText);

    saveReport(reportData);

    const deliveryResults = {};
    if (sendEmail) deliveryResults.email = await sendReportEmail(reportData);
    if (sendWhatsApp) deliveryResults.whatsapp = await sendReportWhatsApp(reportData);

    return res.status(200).json({ success: true, report: reportData, delivery: deliveryResults });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}

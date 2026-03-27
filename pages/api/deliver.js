// pages/api/deliver.js
// Delivers the currently saved report via email and/or WhatsApp

import { getLatestReport } from '../../lib/reportStore.js';
import { sendReportEmail } from '../../lib/sendEmail.js';
import { sendReportWhatsApp } from '../../lib/sendWhatsApp.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();

  const report = getLatestReport();
  if (!report) return res.status(404).json({ error: 'No report available yet. Please upload and parse a report first.' });

  const { channels = [] } = req.body || {};
  const results = {};

  if (channels.includes('email')) {
    results.email = await sendReportEmail(report);
  }
  if (channels.includes('whatsapp')) {
    results.whatsapp = await sendReportWhatsApp(report);
  }

  return res.status(200).json({ success: true, results });
}

// pages/api/parse.js
// Accepts a WhatsApp .txt file upload, parses it, saves & delivers the report

import { IncomingForm } from 'formidable';
import fs from 'fs';
import { extractBFMessageFromChat, aiParseReport, parseBFReport } from '../../lib/parseReport.js';
import { saveReport } from '../../lib/reportStore.js';
import { sendReportEmail } from '../../lib/sendEmail.js';
import { sendReportWhatsApp } from '../../lib/sendWhatsApp.js';

export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const form = new IncomingForm({ maxFileSize: 10 * 1024 * 1024 });

  form.parse(req, async (err, fields, files) => {
    if (err) {
      return res.status(400).json({ error: 'File parse error: ' + err.message });
    }

    try {
      const file = Array.isArray(files.file) ? files.file[0] : files.file;
      const rawText = fs.readFileSync(file.filepath, 'utf-8');

      // Extract the BF report message from the chat export
      const bfText = extractBFMessageFromChat(rawText);

      // Parse with AI (falls back to regex if no API key)
      const useAI = fields.useAI?.[0] !== 'false';
      const reportData = useAI
        ? await aiParseReport(bfText)
        : parseBFReport(bfText);

      // Save to store
      saveReport(reportData);

      // Deliver
      const deliveryResults = {};
      if (fields.sendEmail?.[0] === 'true') {
        deliveryResults.email = await sendReportEmail(reportData);
      }
      if (fields.sendWhatsApp?.[0] === 'true') {
        deliveryResults.whatsapp = await sendReportWhatsApp(reportData);
      }

      return res.status(200).json({
        success: true,
        report: reportData,
        delivery: deliveryResults,
      });
    } catch (e) {
      console.error(e);
      return res.status(500).json({ error: e.message });
    }
  });
}

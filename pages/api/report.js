// pages/api/report.js
// Returns the latest parsed report

import { getLatestReport, getReportHistory } from '../../lib/reportStore.js';

export default function handler(req, res) {
  if (req.method === 'GET') {
    const history = req.query.history === 'true';
    const data = history ? getReportHistory() : getLatestReport();
    return res.status(200).json({ report: data });
  }
  return res.status(405).end();
}

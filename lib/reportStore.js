// lib/reportStore.js
// Simple in-memory store for the latest parsed report
// In production, replace with a database (Vercel KV, Supabase, etc.)

let latestReport = null;
let reportHistory = [];

export function saveReport(reportData) {
  latestReport = { ...reportData, savedAt: new Date().toISOString() };
  reportHistory.unshift(latestReport);
  if (reportHistory.length > 30) reportHistory = reportHistory.slice(0, 30);
  return latestReport;
}

export function getLatestReport() {
  return latestReport;
}

export function getReportHistory() {
  return reportHistory;
}

// lib/parseReport.js
// Parses WhatsApp .txt export and extracts Blast Furnace report data

export const EMPTY_REPORT = {
  date: '',
  hmProduction: { actual: 'N/A', target: 'N/A' },
  poolPit: { actual: 'N/A', target: 'N/A' },
  hmToPcm: { actual: 'N/A', target: 'N/A' },
  cokeRate: { actual: 'N/A', target: 'N/A' },
  ncRate: { actual: 'N/A', target: 'N/A' },
  feCRatio: 'N/A',
  oCRatio: { actual: 'N/A', target: 'N/A' },
  hmSi: { actual: 'N/A', target: 'N/A' },
  hmS: { actual: 'N/A', target: 'N/A' },
  hmt: { actual: 'N/A', target: 'N/A' },
  hbt: { actual: 'N/A', target: 'N/A' },
  snpomrp: 'N/A',
  slagRate: { actual: 'N/A', target: 'N/A' },
  fluxRate: { actual: 'N/A', target: 'N/A' },
  feBearing: { actual: 'N/A', target: 'N/A' },
  cdqCoke: { total: 'N/A', breakdown: 'N/A' },
  freshSinter: 'N/A',
  pLoads: { actual: 'N/A', total: 'N/A' },
  cokeRateReasons: [],
  concerns: [],
  rawText: '',
};

/**
 * Extract text block that looks like a BF report from WhatsApp export
 */
export function extractBFMessageFromChat(rawChatText) {
  const lines = rawChatText.split('\n');
  let inBlock = false;
  let blockLines = [];
  let allBlocks = [];

  for (const line of lines) {
    // WhatsApp export format: "DD/MM/YYYY, HH:MM - Name: message"
    // or "DD/MM/YY, HH:MM am/pm - Name: message"
    const msgMatch = line.match(/^\d{1,2}\/\d{1,2}\/\d{2,4},\s*\d{1,2}:\d{2}(?:\s*[aApP][mM])?\s*-\s*.+?:\s*(.*)/);
    
    if (msgMatch) {
      const msgContent = msgMatch[1];
      if (blockLines.length > 0) {
        allBlocks.push(blockLines.join('\n'));
        blockLines = [];
      }
      if (
        /blast furnace|HM Production|HM to PCM|Coke rate|Slag rate/i.test(msgContent)
      ) {
        inBlock = true;
        blockLines.push(msgContent);
      } else {
        inBlock = false;
      }
    } else if (inBlock) {
      // continuation line of WhatsApp message
      blockLines.push(line);
    }
  }
  if (blockLines.length > 0) allBlocks.push(blockLines.join('\n'));

  // Return the longest block (most likely the full report)
  if (allBlocks.length === 0) return rawChatText; // fallback: treat whole thing as report
  return allBlocks.sort((a, b) => b.length - a.length)[0];
}

/**
 * Parse a BF report text block into structured data
 * Handles variations in formatting (bold markers, degree symbols, spacing)
 */
export function parseBFReport(text) {
  const result = { ...EMPTY_REPORT, rawText: text };

  // Normalize: remove WhatsApp bold markers, normalize whitespace
  const norm = text
    .replace(/\*/g, '')
    .replace(/\u200b/g, '') // zero-width space
    .replace(/⁠/g, '')
    .replace(/°C/g, '°C')
    .replace(/⁰C/g, '°C')
    .replace(/⁰c/g, '°C');

  // --- Date ---
  const dateMatch = norm.match(/Date\s*[:\-]?\s*(\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2,4})/i);
  if (dateMatch) result.date = dateMatch[1];

  // --- Helper: extract "X/Y" pair ---
  function extractPair(pattern) {
    const m = norm.match(pattern);
    if (!m) return { actual: 'N/A', target: 'N/A' };
    const parts = m[1].split('/');
    return {
      actual: parts[0]?.trim() || 'N/A',
      target: parts[1]?.trim() || 'N/A',
    };
  }

  function extractSingle(pattern) {
    const m = norm.match(pattern);
    return m ? m[1].trim() : 'N/A';
  }

  // --- Field extraction ---
  result.hmProduction = extractPair(/HM\s*Production\s*[:\-]\s*([\d.]+\s*\/\s*[\d.]+)/i);
  result.poolPit = extractPair(/Pool\s*pit\s*[:\-]\s*([\d.]+\s*\/\s*[\d.]+)/i);
  result.hmToPcm = extractPair(/HM\s*to\s*PCM\s*[:\-]\s*([\d.]+\s*\/\s*[\d.]+)/i);
  result.cokeRate = extractPair(/Coke\s*rate\s*[:\-]\s*([\d.]+\s*\/\s*[\d.]+)/i);
  result.ncRate = extractPair(/NC\s*rate\s*[:\-]\s*([\d.]+\s*\/\s*[\d.]+)/i);

  const feCMatch = norm.match(/Fe\s*\/\s*C\s*ratio\s*[:\-]\s*([\d.]+)/i);
  result.feCRatio = feCMatch ? feCMatch[1] : 'N/A';

  result.oCRatio = extractPair(/O\s*\/\s*C\s*ratio\s*[:\-]\s*([\d.]+\s*\/\s*[\d.]+)/i);
  result.hmSi = extractPair(/HM\s*Si\s*[:\-]\s*([\d.]+\s*\/\s*[\d.]+)/i);
  result.hmS = extractPair(/HM\s*S\s*[:\-]\s*([\d.]+\s*\/\s*[\d.]+)/i);

  result.hmt = extractPair(/HMT\s*[:\-]\s*([\d.]+°C\s*\/\s*[\d.]+°C|[\d.]+\s*\/\s*[\d.]+)/i);
  result.hbt = extractPair(/HBT\s*[:\-]\s*([\d.]+°C\s*\/\s*[\d.]+°C|[\d.]+\s*\/\s*[\d.]+)/i);

  const snpomrpMatch = norm.match(/SN\s*\/\s*P\s*\/\s*O\s*\/\s*MRP\s*[:\-]\s*([\d.]+\s*\/\s*[\d.]+\s*\/\s*[\d.]+\s*\/\s*[\d.]+)/i);
  result.snpomrp = snpomrpMatch ? snpomrpMatch[1] : 'N/A';

  result.slagRate = extractPair(/Slag\s*rate\s*[:\-]\s*([\d.]+\s*\/\s*[\d.]+)/i);
  result.fluxRate = extractPair(/Flux\s*rate\s*[:\-]\s*([\d.]+\s*\/\s*[\d.]+)/i);
  result.feBearing = extractPair(/Fe\s*bearing\s*[:\-]\s*([\d.]+\s*\/\s*[\d.]+)/i);

  // CDQ Coke — complex: "85.93 (A-81.39, B-83.98, C-92.42)"
  const cdqMatch = norm.match(/CDQ\s*[Cc]oke\s*[:\-]\s*([\d.]+(?:\s*\(.*?\))?)/i);
  if (cdqMatch) {
    const raw = cdqMatch[1];
    const totalM = raw.match(/^([\d.]+)/);
    const brkM = raw.match(/\((.*?)\)/);
    result.cdqCoke = {
      total: totalM ? totalM[1] : 'N/A',
      breakdown: brkM ? brkM[1] : 'N/A',
    };
  }

  const sinterMatch = norm.match(/(?:Fresh\s*Sinter|%\s*Fresh\s*Sinter)\s*[:\-]\s*([\d.]+)/i);
  result.freshSinter = sinterMatch ? sinterMatch[1] : 'N/A';

  const pLoadsMatch = norm.match(/P\s*>=?\s*0\.1[89]0\s*[:\-]\s*([\d]+)\s*\/\s*([\d]+)/i);
  if (pLoadsMatch) {
    result.pLoads = { actual: pLoadsMatch[1], total: pLoadsMatch[2] };
  }

  // --- Coke Rate Reasons (numbered list after "Reasons for Coke rate deviation") ---
  const reasonsSection = norm.match(/Reasons for Coke rate deviation[\s\S]*?(?=Concerns:|$)/i);
  if (reasonsSection) {
    const reasons = [...reasonsSection[0].matchAll(/\d+\.\s*(.+?)(?=\n\d+\.|\n[A-Z]|$)/g)];
    result.cokeRateReasons = reasons.map(r => r[1].trim()).filter(Boolean);
  }

  // --- Concerns ---
  const concernsSection = norm.match(/Concerns[\s\S]*?(?=\n\n|$)/i);
  if (concernsSection) {
    const concerns = [...concernsSection[0].matchAll(/\d+\.\s*(.+?)(?=\n\d+\.|\n\n|$)/g)];
    result.concerns = concerns.map(c => c[1].trim()).filter(Boolean);
  }

  return result;
}

/**
 * Format parsed data back into the official BF report template
 */
export function formatReport(data) {
  const p = (obj) => {
    if (typeof obj === 'string') return obj;
    if (!obj || (!obj.actual && !obj.target)) return 'N/A';
    return `${obj.actual}/${obj.target}`;
  };

  const dateStr = data.date || new Date().toLocaleDateString('en-IN').replace(/\//g, '.');

  let report = `*Blast furnace:*\nDate: ${dateStr}\n`;
  report += `1. HM Production: *${p(data.hmProduction)}*\n`;
  report += `2. Pool pit : ${p(data.poolPit)}\n`;
  report += `3. HM to PCM: ${p(data.hmToPcm)}\n`;
  report += `4. Coke rate : *${p(data.cokeRate)}*\n`;
  report += `5. NC rate: *${p(data.ncRate)}*\n`;
  report += `6. Fe/C ratio: ${data.feCRatio}\n`;
  report += `7. O/C ratio: ${p(data.oCRatio)}\n`;
  report += `8. HM Si: *${p(data.hmSi)}*\n`;
  report += `9. HM S:*${p(data.hmS)}*\n`;
  report += `10. HMT:  ${p(data.hmt)}\n`;
  report += `11. HBT: *${p(data.hbt)}*\n`;
  report += `12. SN/P/O/MRP: ${data.snpomrp}\n`;
  report += `13. Slag rate: *${p(data.slagRate)}*\n`;
  report += `14. Flux rate: *${p(data.fluxRate)}*\n`;
  report += `15. Fe bearing: ${p(data.feBearing)}\n`;

  const cdqStr = data.cdqCoke?.breakdown && data.cdqCoke.breakdown !== 'N/A'
    ? `${data.cdqCoke.total} (${data.cdqCoke.breakdown})`
    : (data.cdqCoke?.total || 'N/A');
  report += `16. %CDQ Coke: *${cdqStr}*\n`;
  report += `17. % Fresh Sinter: *${data.freshSinter}*\n`;
  report += `18. P >= 0.190 :  ${data.pLoads?.actual || 'N/A'}/${data.pLoads?.total || 'N/A'} HM loads.\n`;

  report += `\n*Reasons for Coke rate deviation wrt previous day:*\n`;
  if (data.cokeRateReasons?.length > 0) {
    data.cokeRateReasons.forEach((r, i) => {
      report += `${i + 1}. *${r}*\n`;
    });
  } else {
    report += `1. Not reported\n`;
  }

  report += `\nConcerns:\n`;
  if (data.concerns?.length > 0) {
    data.concerns.forEach((c, i) => {
      report += `${i + 1}.  ${c}\n`;
    });
  } else {
    report += `1. No concerns reported\n`;
  }

  return report;
}

/**
 * Use Claude AI to parse a messy/unstructured message
 * Falls back to regex parser if API not configured
 */
export async function aiParseReport(text) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return parseBFReport(text);

  try {
    const prompt = `You are a data extraction assistant for a steel plant's Blast Furnace daily report.

Extract the following fields from the WhatsApp message below. Return ONLY valid JSON, no explanation.

Fields to extract:
- date (string, format DD.MM.YYYY)
- hmProduction: {actual, target} (numbers like "3760/73250")  
- poolPit: {actual, target}
- hmToPcm: {actual, target}
- cokeRate: {actual, target}
- ncRate: {actual, target}
- feCRatio (single number)
- oCRatio: {actual, target}
- hmSi: {actual, target}
- hmS: {actual, target}
- hmt: {actual, target} (temperatures)
- hbt: {actual, target} (temperatures)
- snpomrp (string like "74/0/24.4/1.6")
- slagRate: {actual, target}
- fluxRate: {actual, target}
- feBearing: {actual, target}
- cdqCoke: {total, breakdown} (breakdown like "A-81.39, B-83.98, C-92.42")
- freshSinter (number)
- pLoads: {actual, total}
- cokeRateReasons (array of strings)
- concerns (array of strings)

If a field is missing, use "N/A" as the value.

WhatsApp message:
${text}`;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1500,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    const data = await response.json();
    const rawJson = data.content?.[0]?.text || '';
    const cleaned = rawJson.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return { ...EMPTY_REPORT, ...parsed, rawText: text };
  } catch (e) {
    console.error('AI parse failed, falling back to regex:', e);
    return parseBFReport(text);
  }
}

# 🔥 Blast Furnace Daily Report System

A web app that reads WhatsApp messages, extracts BF report data using AI, and delivers formatted reports via Email, WhatsApp, and a live dashboard.

## What it does

1. **Upload** a WhatsApp .txt export (or paste the message directly)
2. **AI Parsing** — Claude AI extracts all 18 fields from your BF report
3. **Dashboard** — Visual display of all metrics, highlights missing data
4. **Delivery** — Sends formatted report via Email and/or WhatsApp
5. **Copy Report** — Get the exact original format ready to share

## 5-Minute Deployment to Vercel

### 1. Get the code on GitHub

```bash
# If you have git installed:
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/bf-report.git
git push -u origin main
```

Or just zip the folder and upload to a new GitHub repo.

### 2. Deploy to Vercel

1. Go to https://vercel.com → Sign in with GitHub
2. Click "Add New Project"
3. Select your `bf-report` repo
4. Click **Deploy** (no settings needed to change)

### 3. Set Environment Variables

In Vercel: Your Project → Settings → Environment Variables

| Variable | Value | Required? |
|---|---|---|
| `ANTHROPIC_API_KEY` | Your key from console.anthropic.com | Optional (enables AI parsing) |
| `EMAIL_FROM` | your.gmail@gmail.com | For email delivery |
| `EMAIL_PASSWORD` | Gmail App Password (16 chars) | For email delivery |
| `EMAIL_TO` | recipient@example.com | For email delivery |
| `CALLMEBOT_PHONE` | +911234567890 | For WhatsApp delivery |
| `CALLMEBOT_APIKEY` | From callmebot.com setup | For WhatsApp delivery |

After adding variables, go to **Deployments → Redeploy** to apply them.

## Setting Up Gmail App Password

1. Enable 2-Factor Authentication at myaccount.google.com/security
2. Search for "App passwords" at myaccount.google.com
3. Generate a new app password → Select "Mail"
4. Use the 16-character code as `EMAIL_PASSWORD`
5. Do NOT use your regular Gmail password

## Setting Up CallMeBot (Free WhatsApp API)

1. Add `+34 644 59 81 00` to your WhatsApp contacts (name it "CallMeBot")
2. Send them: `I allow callmebot to send me messages`
3. Wait ~2 minutes for API key reply
4. Set `CALLMEBOT_PHONE` = your number with country code (+91xxxxxxxxxx)
5. Set `CALLMEBOT_APIKEY` = the key you received

## Daily Workflow

1. Open your Vercel URL on any device
2. Export WhatsApp group → Chat → ··· → Export Chat → Without Media
3. Upload the .txt file
4. Click "Parse & Extract Report"
5. Dashboard auto-fills, Email/WhatsApp sent automatically

## Report Format

The system is pre-configured for your exact Blast Furnace report format with all 18 fields:
- HM Production, Pool Pit, HM to PCM
- Coke Rate, NC Rate, Fe/C Ratio, O/C Ratio
- HM Si, HM S, HMT, HBT
- SN/P/O/MRP, Slag Rate, Flux Rate
- Fe Bearing, CDQ Coke, Fresh Sinter, P>=0.190 loads
- Coke Rate Deviation Reasons
- Concerns

## Changing the Report Format in Future

Edit `lib/parseReport.js`:
- Add new fields to `EMPTY_REPORT` object
- Add regex extraction in `parseBFReport()` function
- Add AI extraction prompt in `aiParseReport()`
- Add display in `pages/index.js` metrics grid
- Add to `formatReport()` for the text output

## Tech Stack

- **Next.js 14** — React framework, works perfectly on Vercel
- **Formidable** — File upload handling
- **Nodemailer** — Email via Gmail SMTP
- **Claude API** — AI text parsing (Anthropic)
- **CallMeBot** — Free WhatsApp messaging API

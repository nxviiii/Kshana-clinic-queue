# Kshana: Smart Clinic Queue

> **Know your moment.** Live queue management with waiting-time estimates that update automatically.

**Live demo:** <your-live-url>
**Staff login:** `/staff` with PIN `1234` (demo PIN only)

## Problem

Patients often wait for hours without knowing when their turn will come. This crowds waiting rooms and leaves reception staff answering "how long?" all day.

## What Kshana does

Kshana keeps one live queue per doctor and recalculates every patient's estimated wait whenever something changes. Patients get a token and a live ETA on their phone. Staff run the queue from a dashboard.

### Mandatory features

- **Token generation:** per-doctor tokens such as `A-014`, with a shared counter so devices never get the same number.
- **Staff-assigned priority:** Emergency, Urgent or Normal. Only staff can change it.
- **Estimated waiting time:** shown to each patient as a range (for example, "about 25-35 min").
- **Automatic updates:** ETAs change after consultation delays, urgent insertions, no-shows and rejoins.
- **No-show and rejoin:** a called patient has a 5-minute grace period, then is marked no-show. They can rejoin once, within 30 minutes, at the back of their priority tier.
- **Separate views:** a patient view (own ticket only) and a staff dashboard (PIN-gated).

### Bonus features

- QR-based check-in
- Multiple doctor queues
- Peak-hour analytics
- Multilingual display (English, Hindi, Telugu)
- Public queue board (tokens only, no names)

## How the ETA works

- Average consult time is the mean of the doctor's last 5 completed consultations. Until 3 are done, it uses a default of 8 minutes (an assumption).
- Queue order: priority first, then arrival time. A Normal patient waiting over 45 minutes is promoted to Urgent so they are not starved.
- ETAs are computed from live data on every render and never stored, so they can't go stale.
- This is a transparent heuristic, not a trained ML model. Accuracy depends on recent consultation times.

## Tech stack

- React + TypeScript + Tailwind CSS
- Firebase Firestore (real-time listeners) and anonymous authentication
- Queue engine written as pure TypeScript functions
- qrcode.react (QR codes), Recharts (analytics), a static i18n dictionary
- Built with Google AI Studio

## Run locally

```bash
git clone <your-repo-url>
cd <repo-folder>
npm install
npm run dev
```

Open the local URL shown in the terminal.

### Firebase setup

1. Create a Firebase project and a Firestore database.
2. Enable **Authentication > Sign-in method > Anonymous**.
3. Add your domain under **Authentication > Settings > Authorized domains**.
4. Put your Firebase web config in the project's Firebase config file.

## Routes

| Route | Purpose |
|---|---|
| `/` | Home |
| `/checkin?doctor=ID` | Patient check-in and token generation |
| `/t/:token` | Patient ticket with live position and ETA |
| `/queue/:doctorId` | Public queue board (tokens only) |
| `/staff` | Staff dashboard (PIN) |
| `/staff/qr` | QR codes per doctor |
| `/staff/analytics` | Peak-hour analytics |

## Demo flow

1. Scan a doctor's QR code, check in and get a token.
2. On the staff screen, add an Emergency patient. The patient's ETA updates live.
3. Let a consultation run long. All ETAs increase.
4. Mark a called patient as a no-show, then use Rejoin.
5. Switch the language and open analytics.

Use **Reset demo data** on the staff screen to start clean. Any pre-filled analytics history is sample data.

## Limitations

- The staff PIN is checked in the browser. It is demo-grade, not production security.
- ETAs depend on recent consultation times and are estimates.
- SMS and WhatsApp notifications are not implemented.

## Future work

Real staff authentication, SMS/WhatsApp alerts, learning from historical data, and multi-clinic support.

## Team

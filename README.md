# ZRNG GYM · Coaching, 25-Question Intake, Body Photos, Course & Food Plan System

A complete gym coaching & nutrition web application with a local SQLite database and local photo storage, designed for gyms that collect customer intake answers (25 questions) and body photos via social media (Instagram, WhatsApp, Telegram).

## Key Features
- **Local PC Database (`./data/zrnggym.db` + `./data/uploads/`)**: Works 100% locally and offline on the gym's PC with zero external database setup (uses Node.js built-in `node:sqlite`).
- **Player / Customer Profiles**: Name, player code, social media platform & handle, phone, age, gender, starting/current/target weight, height, auto-calculated BMI, BMR/TDEE, medical alerts, assigned coach, plus 7 preloaded Kurdish athlete profiles built directly into the database.
- **Global Quick Search (`Ctrl+K`) & Single/Multi-Player PDF Export**: Jump to any player or page immediately and export printable/PDF athlete dossiers or meal/training sheets.
- **25 Intake Questions & Social Media Workflow**:
  - 1-click **"Copy 25 Questions for DM"** to send to customers on WhatsApp / Instagram.
  - **"Smart Paste DM Reply"** parser automatically splits numbered customer answers (`1. ... 25. ...`) into the 25 fields.
  - Flag important answers (e.g., knee injuries, food allergies) so they appear on the Overview banner.
  - Customize or translate any of the 25 questions in **Settings**.
- **Body Progress Photos**: Upload multiple JPG/PNG/WEBP body photos per player, tag by Pose (`Front`, `Back`, `Left Side`, `Right Side`), Date, and Weight, zoom lightbox, and **Side-by-Side Before/After Comparison**.
- **GYM Course & Food Plan Databases**:
  - Preloaded master Exercise Library & Food Nutrition Library + reusable Course & Food Plan templates.
  - Per-player Course Builder and Meal/Macro Food Plan Builder with live macro calculations, version history, **Print / Save PDF**, and **Copy Formatted Text for WhatsApp / Instagram**.
- **Coaching Notes & Check-in Measurements**: Categorized pinnable notes + measurement check-in log with interactive weight progress chart.
- **Multi-Admin Management**: Gym Owner can add/edit/disable/delete Coach Admins and reset passwords.
- **Portable Backup & Restore**: Export a `.db` snapshot or full `.json` bundle (including all photos) and restore on any PC.

---

## Option A: Upload Online First as a Test Preview for Your Customer (`DEMO_MODE=true`)

You can deploy this repository to **Render**, **Railway**, **Fly.io**, or any **Docker / VPS** host and send the test link to your gym buyer:

1. Push this project to a private/public GitHub repo (or deploy via Docker).
2. On **Render.com**: Click **New -> Blueprint** (uses `render.yaml` automatically) OR create a Web Service with:
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Environment Variables**:
     - `DEMO_MODE=true`
     - `TRUST_PROXY=true`
     - `DATA_DIR=/tmp/zrnggym-data` (or mount a persistent disk at `/data` and set `DATA_DIR=/data`)
3. Send the live URL to the customer. On the login screen, 1-click demo buttons let them test immediately as:
   - **Owner Admin**: `owner` / `zrng2026`
   - **Coach Admin**: `coach` / `coach2026`

---

## Option B: Deliver the Local PC WebApp After Purchase (`DEMO_MODE=false`)

1. Run `npm install` and `npm run build` (so `dist/` is ready to run!).
2. Ensure `.env` does **not** set `DEMO_MODE=true` (or delete `./data/` so the buyer gets a fresh database).
3. Zip and send the project folder (excluding `.env` / `./data/` if you tested locally) to the customer.
4. On the customer's Windows PC:
   - Install **Node.js 24 LTS** once from https://nodejs.org/
   - Double-click **`Start-ZRNG-Gym.bat`** (or **`Start-ZRNG-Gym.command`** on Mac).
   - It launches `http://localhost:3000` in their browser and opens the **First-Time Local Setup** wizard to create their Gym Name & Owner Admin account.

---

## Local Development Commands
```bash
npm install
npm run dev       # Starts Vite (5173) + Express API (3000) with hot reload
npm run build     # Compiles frontend -> dist/public and backend -> dist/server
npm start         # Runs standalone production server on PORT (default 3000)
```


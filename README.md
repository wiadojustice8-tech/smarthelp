# SmartHelp 📚✨

Your personal study planner. Upload your lecture timetable and lecture notes, and SmartHelp builds a study timetable that:

1. **Reviews each lecture soon after you're taught it** (spaced repetition: same/next day → ~3 days → ~7 days).
2. **Ramps up revision before midsems and end-of-semester exams.**

Everything runs **inside your browser**. There is no server and no account, and your files never leave your device.

**Live site:** <https://wiadojustice8-tech.github.io/smarthelp/>

> **Status:** version 1.0 – all 5 phases done: (1) layout, theme, 3D, (2) file uploads and setup wizard, (3) study timetable generator, (4) offline chat assistant, (5) progress page, backup/restore, iPhone app install and online deploy.

## Try it in 1 minute

- **Sample semester:** on the Today page, tap **Load sample semester** to fill the app with made-up courses, classes and topics. Tap **Clear sample** when you're done.
- **Then build the plan:** Today → step 4 → **Generate my study timetable**. Look at **Week**, **Today** and **Exams**.
- **Progress:** the **Progress** page shows your study streak, hours this week, a chart of hours per week, exam countdowns and a progress bar for each course.
- **Chat:** tap the round gold–purple bubble (bottom right) and ask “What should I study today?” or “Find Thevenin in my notes”.
- **Sample files:** the `public/samples` folder has a timetable PDF, a timetable screenshot and some PowerPoint slides. Start the setup (Today → step 1) and drop them in to see how files are read.

---

## 1. Run it on your Windows laptop (first time)

You only do steps 1–3 once.

1. **Install Node.js**: go to <https://nodejs.org>, download the **LTS** version for Windows, run the installer and click *Next* through it (keep the defaults).
2. **Install Git**: go to <https://git-scm.com/download/win>, download, install with the default options.
3. **Download the project.** Open **PowerShell** (press the Windows key, type `powershell`, press Enter) and run:

   ```powershell
   cd $HOME\Documents
   git clone https://github.com/<your-github-username>/smarthelp.git
   cd smarthelp
   ```

4. **Install the project's libraries** (takes a minute or two):

   ```powershell
   npm install
   ```

5. **Start it:**

   ```powershell
   npm run dev
   ```

   You'll see a line like `Local: http://localhost:5173/`. Hold **Ctrl** and click it, or type that address into your browser.
   To stop it, click in PowerShell and press **Ctrl + C**.

## 2. Run it again later

```powershell
cd $HOME\Documents\smarthelp
npm run dev
```

## 3. Get the latest version

```powershell
cd $HOME\Documents\smarthelp
git pull
npm install
npm run dev
```

## 4. Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the site on your laptop. It reloads automatically when files change. |
| `npm run build` | Checks the code for mistakes and makes the final website in the `dist` folder. |
| `npm run preview` | Shows the built `dist` website, the same as it will look online. |
| `npm run lint` | Looks for common coding problems. |
| `npm test` | Runs the automatic checks (unit tests) for the file readers, the study planner, progress stats, backups and the chat. |

> **About the "vulnerability" warning after `npm install`:** npm may say the `xlsx` (SheetJS) package has
> known security issues. The fixed version is only published on SheetJS's own website. SmartHelp only uses it to
> open **your own** Excel/CSV files on **your own** device, so this is low risk. To use the newest version on your laptop, run:
> `npm install https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`

## 5. Put it online (free, GitHub Pages)

It's already set up: every time you push changes to the `main` branch on GitHub, GitHub builds the site and publishes it at
**<https://wiadojustice8-tech.github.io/smarthelp/>** (about 2 minutes later). The recipe is in `.github/workflows/deploy.yml`.

**One-time switch (only if the site shows "404"):** on GitHub open your **smarthelp** repo → **Settings** → **Pages** (left menu) →
under *Build and deployment*, set **Source** to **GitHub Actions**. Then go to the **Actions** tab → **Deploy to GitHub Pages** → **Run workflow**.

**To publish a change you made on your laptop:**

```powershell
cd $HOME\Documents\smarthelp
git add .
git commit -m "Describe what you changed"
git push
```

Then watch the **Actions** tab on GitHub: a green tick ✅ means it's live. A red ✗ means a check or the build failed – click it to read why
(you can run `npm test` and `npm run build` on your laptop to see the same error).

> Your data is **not** on GitHub. Only the website's code is. Your timetable, notes and progress stay in the browser of each device.

## 6. Install it on your iPhone

1. Open **<https://wiadojustice8-tech.github.io/smarthelp/>** in **Safari** (it must be Safari).
2. Tap the **Share** button (square with an arrow ↑) → scroll down → **Add to Home Screen** → **Add**.
3. Open **SmartHelp** from the new icon. It opens full-screen like a normal app and **works offline** (after the first visit).

Important things to know:

- **The home-screen app has its own storage, separate from Safari.** Set up your semester *inside the app*, not in a Safari tab. If you already set it up in Safari: Settings → **Back up** in Safari, then **Restore** that file inside the app.
- **Photos of timetables:** the photo-reading engine (~15 MB) downloads the first time you read a photo, then works offline.
- **Updates:** when a new version is online, SmartHelp shows *"A new version is ready – Reload"*. Tap **Reload**.
- On a laptop (Chrome or Edge) you can install it too: click the install icon at the right end of the address bar.

## 7. Backups (please do this!)

Everything lives only in your browser, so if you clear Safari's data, lose your phone or delete the app, it's gone. Settings → **Your data**:

- **Back up** downloads one file, e.g. `smarthelp-backup-2026-12-19.json`, with all your courses, timetable, notes text, plan and progress.
  On iPhone, choose **Save to Files** (iCloud Drive is a good place). SmartHelp reminds you on the Today page if you haven't backed up for 2 weeks.
- **Restore** opens a backup file. It shows what's inside and asks before **replacing** everything on this device. Use it to move to a new phone or laptop.
- **Reset semester** starts a fresh semester: it deletes courses, lectures, notes, plan and progress (you type `reset` to confirm). Tick **Keep my routine** to keep your sleep times, study hours, rest day and blocked times. It offers a backup first.

## 8. If something goes wrong

| Problem | Fix |
|---|---|
| `npm` is not recognised | Close and reopen PowerShell after installing Node.js. Still failing? Restart the laptop. |
| `npm install` shows red errors | Delete the `node_modules` folder and run `npm install` again. Check you have internet. |
| Port 5173 is in use | Another `npm run dev` is still running – close that PowerShell window, or use the new address Vite prints. |
| The site online looks old | Pull down to refresh (or close and reopen the app), then tap **Reload** on the "new version" message. |
| GitHub Actions shows a red ✗ | Open it to read the error. Run `npm test` and `npm run build` on your laptop, fix, then push again. |
| The online site shows 404 | Settings → Pages → Source must be **GitHub Actions** (see section 5). |
| My data disappeared on iPhone | You may be in Safari instead of the home-screen app (they have separate storage), or Safari's data was cleared. Restore your last backup. |
| A file was read wrongly | Fix it in the preview before saving, or edit it later on the Lectures/Files pages. Clear, straight photos read best. |
| The 3D background is slow | Settings → 3D quality → **Battery saver**, or turn the 3D background off. |

---

## How the project is organised

```
src/
  main.tsx                  Starts the app
  App.tsx                   Page layout + list of pages (routes)
  index.css                 Colours, fonts and the "glass" card style
  data/
    db.ts                   The on-device database (IndexedDB via Dexie)
    types.ts                What is stored: courses, topics, lectures, files, setup answers
    store.ts                Functions to read and save data
    sample.ts               The demo semester
    backupFormat.ts         The backup file format + safety checks (tested in __tests__/)
    backup.ts               Back up, restore and reset semester
  chat/                     The offline chat assistant (no screen code – easy to test)
    engine.ts               Understands questions and builds answers
    nlp.ts                  Finds courses, days and search words in what you type
    search.ts               Searches the text of your notes
    aiEngine.ts             Which engine is used + how to plug in a real AI later
    types.ts                The ChatEngine interface
    __tests__/              Automatic checks for the chat
  planner/                  Building the study plan (no database code – easy to test)
    rules.ts                All the numbers: review days, ramp-up, weights…
    calendar.ts             Free time, session slots, clash checks
    generate.ts             The study timetable generator
    reschedule.ts           Finds a new time for a missed session
    ics.ts                  Calendar (.ics) export
    fingerprint.ts          Spotting changes that need a new plan
    stats.ts                Streaks, hours per week, course progress
    __tests__/              Automatic checks for the planner
  parsing/                  Reading files (all inside your browser)
    pdf.ts / pptx.ts / docx.ts / sheet.ts / ocr.ts   One reader per file type
    analyze.ts              Guesses the course code, course name and topics
    timetable.ts            Turns a timetable grid/photo into weekly classes
    __tests__/              Automatic checks for the guessing code
  lib/
    prefs.ts                Display settings (3D on/off, quality)
    media.ts                Phone / reduced-motion detection
    time.ts                 Ghana time (GMT) date helpers
    pwa.ts                  Offline support, "new version" message, install button
  components/
    background/Scene3D.tsx  The 3D background (Three.js)
    background/Background.tsx  Glows + decides when to show 3D
    layout/                 Sidebar (laptop), bottom bar (phone), logo
    ui/                     Reusable pieces: cards, buttons, switches…
    upload/                 Drag-and-drop box and the review screens
    timetable/              Weekly grid and the editable class list
    setup/                  The setup questions
    plan/                   Day list, session details, "update plan" banner
    chat/                   The chat bubble and chat window
    settings/               Backup/restore/reset, install card, backup reminder
  pages/                    One file per page (Today, Week, Exams, Setup, …)
public/icons/               App icons for the home screen
.github/workflows/deploy.yml  Builds and publishes the site on every push
scripts/copy-ocr-assets.mjs Copies the photo-reading engine into the app so it works offline
```

### How the study plan is built

All the rules are in `src/planner/rules.ts` – change a number there and the plan follows. The generator itself is `src/planner/generate.ts` (it has a long comment at the top explaining each step). In short, for every day from today to your last exam:

1. **Free time** = your study window (earliest → latest study time, inside wake/sleep) minus lectures (+10 min to get away), blocked times (lunch, church…) and sessions you've done or moved. It's cut into sessions of your chosen length with breaks between them.
2. **How many sessions** = your weekday or weekend study hours ÷ session length. The **rest day** gets at most one light review; exam days get half.
3. **Lecture reviews first:** each lecture gets a review the same evening (or next day), about 3 days later and about 7 days later. Reviews of the same course on the same day are merged.
4. **Then study / exam prep**, shared between courses by weight: difficulty × hard topics × **ramp-up**. The ramp-up grows over the **14 days before a midsem** and the **28 days before an exam** (up to 5× the normal share). In the last 3 days, every second session is **past questions**. Within a course, the topic you haven't studied for longest comes next, and **hard topics come up about twice as often**.
5. Sessions are **spread through the day**, not crammed together.

Using the plan:

- **Done / missed:** tick ✓ on Today or Week. Tap ✕ ("I missed it") and the session moves to your next free slot in the coming week, before that course's exam.
- **Moving:** drag a session on the Week grid (on a phone: press and hold, then drag), or tap it → **Move**. SmartHelp refuses times that clash and tells you why.
- **Changed something?** If you edit lectures, topics, exam dates or answers, a banner offers **Update plan**. Sessions you've done, missed or moved stay as they are.
- **Add to calendar:** Week → **Add to calendar** downloads a `.ics` file with your upcoming sessions (with a 10-minute reminder), weekly lectures and exam dates. On iPhone, open the file and tap *Add All*. For Google Calendar, go to calendar.google.com → Settings → *Import & export* → Import.
- **Print / PDF:** Week → **Print / PDF** prints a clean black-and-white table of that week. Choose *Save as PDF* as the printer to get a file.

Automatic checks for all of this are in `src/planner/__tests__/planner.test.ts` (run `npm test`).

### The chat assistant

The bubble in the bottom-right corner opens a chat that **works offline** and only reads the data on your device. It understands questions like:

| Ask | It does |
|---|---|
| What should I study today? / What's on tomorrow? / My plan for Friday | Lists that day's sessions (and how long they are) |
| What's next? / What should I study for EE 251? | Your next session, with a “Mark it done” button |
| When is my EE 251 midsem? / When is the circuits exam? | Midsem and exam dates for that course |
| How many days until my exams? / How long till my midsems? | Countdown to each one |
| What topics are in MATH 251? / Hard topics in thermo | The course's topics (★ = hard) |
| Find Thevenin in my notes / Search for Laplace | Snippets from your slides with the file name and page/slide |
| I finished my session / Done with EE 251 | Marks it done (with Undo) |
| I missed today's session / I couldn't study | Marks it missed and moves it to your next free slot |
| Where is my next lecture? / Lectures tomorrow | Lectures and venues |
| How much have I studied this week? | Sessions, hours and your streak |

It recognises course codes written any way (“ee251”, “EE-251”), course names and short forms (“circuits”, “thermo”, “maths”), and small typos. If it isn't sure which course you mean, it asks with buttons. If it doesn't understand, it says so politely and suggests questions.

**How it works:** `src/chat/engine.ts` has a list of “intents” – each scores how well your message matches (by keywords) and builds the answer from your data. To teach it a new question, add an intent there and a test in `src/chat/__tests__/chat.test.ts`.

**Adding a real AI later:** the chat window only talks to the `ChatEngine` interface (`src/chat/types.ts`). `src/chat/aiEngine.ts` explains how to swap in an online AI, with an example. Note that an online AI would send your questions and a summary of your timetable to that company, so it should only ever be an opt-in setting, and an API key must never be put in the website's code.

### How file reading works

| File | How it's read |
|---|---|
| PDF | pdf.js reads the text **and where it sits on the page** (needed to rebuild timetable grids). Scanned pages are read with OCR. |
| PowerPoint (.pptx) | A .pptx is a zip of XML files – SmartHelp reads each slide's title and text. |
| Word (.docx) | mammoth – headings become topics. |
| Excel / CSV | SheetJS – either a list (Course, Day, Start, End, Venue) or a grid like a printed timetable. |
| Photo / screenshot | Tesseract.js OCR, fully offline. The first photo loads ~7 MB, which is then cached. |

Reading is never perfect, so you **always** get an editable preview before anything is saved.
Tips for photos: take them straight on, in good light, and crop to the timetable.

### Changing the colours

Open `src/index.css` and edit the values under `@theme`, for example `--color-gold` or `--color-royal`. Save, and the browser updates instantly.

### The 3D background

- On phones (or when you pick **Battery saver** in Settings) it uses fewer shapes and a lower resolution.
- If your device has **Reduce Motion** turned on (iPhone: Settings → Accessibility → Motion), the scene stays still.
- You can switch it off completely in **Settings → 3D background**.

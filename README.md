# SmartHelp 📚✨

Your personal study planner. Upload your lecture timetable and lecture notes, and SmartHelp builds a study timetable that:

1. **Reviews each lecture soon after you're taught it** (spaced repetition: same/next day → ~3 days → ~7 days).
2. **Ramps up revision before midsems and end-of-semester exams.**

Everything runs **inside your browser**. There is no server and no account, and your files never leave your device.

> **Status:** Phase 1 of 5 – layout, theme and 3D background.
> Coming next: (2) file uploads + setup wizard, (3) timetable + study plan generator, (4) offline chatbot, (5) progress, backup, phone install, deploy.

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

## 3. Get the latest version (after I add a new phase)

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

## 5. Deploying it online (free, GitHub Pages)

Full step-by-step instructions, including installing it on your iPhone, come in Phase 5.

---

## How the project is organised

```
src/
  main.tsx                  Starts the app
  App.tsx                   Page layout + list of pages (routes)
  index.css                 Colours, fonts and the "glass" card style
  lib/
    prefs.ts                Display settings (3D on/off, quality)
    media.ts                Phone / reduced-motion detection
    time.ts                 Ghana time (GMT) date helpers
  components/
    background/Scene3D.tsx  The 3D background (Three.js)
    background/Background.tsx  Glows + decides when to show 3D
    layout/                 Sidebar (laptop), bottom bar (phone), logo
    ui/                     Reusable pieces: cards, buttons, switches…
  pages/                    One file per page (Today, Week, Exams, …)
```

### Changing the colours

Open `src/index.css` and edit the values under `@theme`, for example `--color-gold` or `--color-royal`. Save, and the browser updates instantly.

### The 3D background

- On phones (or when you pick **Battery saver** in Settings) it uses fewer shapes and a lower resolution.
- If your device has **Reduce Motion** turned on (iPhone: Settings → Accessibility → Motion), the scene stays still.
- You can switch it off completely in **Settings → 3D background**.

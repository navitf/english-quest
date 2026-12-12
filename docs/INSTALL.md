# התקנה על הטאבלט (Galaxy Tab A9+)

## עברית

**חשוב:** התקנה ועבודה באופליין דורשות כתובת HTTPS. כתובת רשת מקומית (`http://<IP>:4173`) אינה מאובטחת, ולכן Chrome לא ירשום Service Worker ולא יציע "Install app".

### התקנה אמיתית (מ-GitHub Pages)
1. בטאבלט, ב-Chrome, פתחו: `https://<user>.github.io/<repo>/` (הכתובת המדויקת תתמלא במשימה 16).
2. תפריט Chrome (⋮) ← **"Add to Home screen"** / **"Install app"**.
3. הפעילו את המשחק מהאייקון (מסך מלא, לרוחב).
4. **בדיקת אופליין:** הפעילו מצב טיסה, פתחו שוב מהאייקון ושחקו סיבוב שלם, כולל קול.
5. **קול באנגלית (US):** הגדרות ← ניהול כללי ← המרת טקסט לדיבור ← Google TTS ← הורדת נתוני קול ← English (United States).

גרסה חדשה יורדת ברקע ופעילה בהפעלה הבאה (לא באמצע סיבוב).

### תצוגה מקדימה מקומית (רק להצצה בפריסה)
**לא ניתן להתקין / לא עובד אופליין מכאן.**
1. במק: `npm run build && npx vite preview --host --port 4173`
2. כתובת ה-IP: `ipconfig getifaddr en0` (אם אין פלט, נסו `en1`).
3. בטאבלט באותה רשת: `http://<IP>:4173`

למפתחים: `adb reverse tcp:4173 tcp:4173` ואז `http://localhost:4173` בטאבלט (localhost נחשב מאובטח ולכן מאפשר התקנה).

## English

**Important:** installing and working offline require HTTPS. A LAN address (`http://<IP>:4173`) is not a secure context, so Chrome will not register the service worker or offer "Install app".

### Real install (from GitHub Pages)
1. On the tablet, in Chrome, open `https://<user>.github.io/<repo>/` (exact URL to be filled in by Task 16).
2. Chrome menu (⋮) -> **Add to Home screen** / **Install app**.
3. Launch from the home-screen icon (fullscreen, landscape).
4. **Offline check:** turn on airplane mode, launch from the icon and play a full round, including audio.
5. **English (US) voice:** Settings -> General management -> Text-to-speech -> Google TTS -> Install voice data -> English (United States).

A new version downloads in the background and activates on the next launch (never mid-round).

### Local preview (layout look only)
**Cannot install / no offline from here.**
1. On the Mac: `npm run build && npx vite preview --host --port 4173`
2. Find the IP: `ipconfig getifaddr en0` (try `en1` if it prints nothing).
3. On the tablet, same Wi-Fi: `http://<IP>:4173`

Developers: `adb reverse tcp:4173 tcp:4173` then open `http://localhost:4173` on the tablet (localhost is a secure context, so install works).

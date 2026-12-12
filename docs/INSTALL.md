# התקנה על הטאבלט (Galaxy Tab A9+)

## עברית

1. **הפעלת השרת במק:** בתיקיית הפרויקט הריצו
   `npm run build && npx vite preview --host --port 4173`
2. **כתובת ה-IP של המק:** `ipconfig getifaddr en0`
3. בטאבלט (מחובר לאותה רשת Wi-Fi) פתחו ב-Chrome: `http://<ה-IP>:4173`
4. תפריט Chrome (⋮) ← **"Add to Home screen"** / **"Install app"**.
5. הפעילו את המשחק מהאייקון במסך הבית (מסך מלא, לרוחב).
6. **בדיקת אופליין:** הפעילו מצב טיסה, פתחו שוב מהאייקון ושחקו סיבוב שלם, כולל קול.
7. **קול באנגלית (US):** הגדרות ← ניהול כללי ← המרת טקסט לדיבור ← Google TTS ← הורדת נתוני קול ← English (United States).

הערה: גרסה חדשה יורדת ברקע ופעילה בהפעלה הבאה של האפליקציה (לא באמצע סיבוב).
כשהאתר יעלה ל-GitHub Pages (המשימה הבאה), שלב ההפעלה המקומית (1-2) מתייתר.

## English

1. **Start the server on the Mac:** from the project folder run
   `npm run build && npx vite preview --host --port 4173`
2. **Find the Mac's IP:** `ipconfig getifaddr en0`
3. On the tablet (same Wi-Fi) open Chrome at `http://<ip>:4173`.
4. Chrome menu (⋮) -> **Add to Home screen** / **Install app**.
5. Launch the game from the home-screen icon (fullscreen, landscape).
6. **Offline check:** turn on airplane mode, launch from the icon again and play a full round, including audio.
7. **English (US) voice:** Settings -> General management -> Text-to-speech -> Google TTS -> Install voice data -> English (United States).

Note: a new version downloads in the background and activates the next time the app is launched (never mid-round).
Once the site is hosted on GitHub Pages (next task), the local preview steps (1-2) are no longer needed.

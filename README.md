# Pro English Academy — Audio Reader

Listen to every English sentence from the Pro English Academy book series (Levels 1–4), read aloud out loud — English only, no Kurdish narration.

**Live app:** replace this line with your GitHub Pages link once published, e.g. `https://USERNAME.github.io/pro-english-audio/`

## What it does
- 4 levels, 10 units each, matching the printed books
- Tap any sentence to hear it in British English
- "Play this page" reads every sentence on the page in order
- Speed control (0.6x–1.4x)
- Jump straight to any page number printed in the book
- QR code on the home screen — scan to open on a phone

## Files
- `index.html` — the app shell
- `style.css` — styling
- `app.js` — app logic (navigation, text-to-speech, page jump)
- `data.js` — all sentences, units, and page numbers for the 4 levels

## Hosting on GitHub Pages
1. Upload all files (including this README) to a repository
2. Go to **Settings → Pages**
3. Under "Build and deployment", set **Source** to `Deploy from a branch`
4. Set **Branch** to `main` and folder to `/ (root)`, then **Save**
5. Wait a few minutes — your link will be `https://USERNAME.github.io/REPO-NAME/`

## Notes
- Sentences were extracted from the book PDFs with OCR, so a small number may contain minor errors. If you spot one, it can be corrected directly in `data.js`.
- Voice selection uses the browser's built-in text-to-speech (Web Speech API) and picks the best available British female voice automatically.

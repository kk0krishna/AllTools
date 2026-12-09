# pingdrop - send anything to your Telegram bot

URL: `https://pingdrop-swart.vercel.app`
Key: set as RELAY_KEY in Vercel env (keep it out of git)

Wrong or missing key returns 404, as if the site did not exist.

## One-time setup on any computer

**cmd**
```
setx TG_URL https://pingdrop-swart.vercel.app
setx TG_KEY YOUR_RELAY_KEY
```
**PowerShell**
```
setx TG_URL https://pingdrop-swart.vercel.app; setx TG_KEY YOUR_RELAY_KEY
```
Open a new terminal afterwards. Linux/mac: `export TG_URL=... TG_KEY=...`.

## Send text

cmd (Windows 10+ has curl):
```
curl -s -H "x-key: %TG_KEY%" -d "build finished" %TG_URL%
```
PowerShell:
```
.\tg.ps1 -Text "build finished"
Get-Process | Select -First 10 | .\tg.ps1 -Tag procs
```
Bash / pipe any command output:
```
mycmd 2>&1 | curl -s -H "x-key: $TG_KEY" --data-binary @- $TG_URL
```
Text over ~3900 characters arrives automatically as `output.txt`.

## Send a file (any type)

Put the file name in `?name=`. Optional `&tag=label` adds a caption.

cmd:
```
curl -s -H "x-key: %TG_KEY%" --data-binary @C:\path\report.pdf "%TG_URL%/?name=report.pdf"
```
PowerShell:
```
.\tg.ps1 -File C:\path\report.pdf -Tag nightly
```
Files are delivered as-is (as documents, so images/video keep full quality).

## Limits

- One request is capped at **4.5 MB** by Vercel. `tg.ps1 -File` splits bigger files into `name.part01`, `.part02`... automatically.
  Rejoin on Windows: `copy /b name.part* name`  (check the order is 01, 02, ...).
- Telegram allows bots up to 50 MB per file; splitting keeps each piece well under it.
- No rate limiting. Do not publish the key.

## Maintenance

- Source: `api/notify.js` (project name `pingdrop` on Vercel). Redeploy: `vercel deploy --prod`.
- Rotate key: `vercel env rm RELAY_KEY production`, then `vercel env add RELAY_KEY production`, then redeploy; update `TG_KEY` on your machines.
- Bot token and chat id live only in Vercel env vars (`TG_TOKEN`, `TG_CHAT_ID`).

## Vault (private notes + files, like a notes app)

Page: `<your site>/vault/` (hidden: not listed, not in the sitemap, `noindex`). Backend: `api/vault.js` on the same Vercel project.
Key: set as RELAY_KEY in Vercel env (keep it out of git)
`<your site>/vault/#YOUR_VAULT_KEY` - it is saved in that browser and removed from the address bar. "Lock" forgets it.

- Save text (title, tags), attach or drag-drop or paste files (any type, up to ~4.4 MB each).
- Search across text, titles, tags, file names; sort; filter by Notes / Files / #tag; pin to top; edit; copy; delete.
- Storage is your Telegram bot chat: each note/file is a message, and the list (pins, tags, titles) is one pinned `index.json` there.
  **Do not pin other messages in the bot chat** and do not delete `index.json`; the newest pin is treated as the index.
- Deleting in the vault also deletes the Telegram message (best effort).
- Wrong key: the API answers 404. Rotate: `vercel env rm VAULT_KEY production`, add it again, redeploy.

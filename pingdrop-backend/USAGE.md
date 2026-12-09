# pingdrop API

Base URL: `https://pingdrop-swart.vercel.app`
Auth: header `x-key: <key>` on every request. Wrong or missing key returns `404`.
Limit: 40 requests/min per IP, then blocked for 15 min. Max body about 4.4 MB.

Keys (set in Vercel env, never in git): `RELAY_KEY` for the relay, `VAULT_KEY` for the vault.

## Relay: send to Telegram

`POST /` (alias of `/api/notify`)

| Send | How |
|---|---|
| Text | request body, or `?text=` |
| File (any type) | raw body plus `?name=report.pdf` |
| Label | `&tag=job1` adds a prefix or caption |

Text over about 3900 characters arrives as `output.txt`.

```
# one-time: set TG_URL and TG_KEY as environment variables
curl -s -H "x-key: $TG_KEY" -d "build done" "$TG_URL/?tag=ci"
mycmd 2>&1 | curl -s -H "x-key: $TG_KEY" --data-binary @- "$TG_URL"
curl -s -H "x-key: $TG_KEY" --data-binary @report.pdf "$TG_URL/?name=report.pdf"
```

cmd: use `%TG_KEY%` and `%TG_URL%`. PowerShell helper: `.\tg.ps1 -Text "hi"`, `cmd | .\tg.ps1`, `.\tg.ps1 -File x.zip` (splits files over 4 MB into `.partNN`; rejoin with `copy /b name.part* name`).
Success returns `{"ok":true}`.

## Vault: private notes and files

`/api/vault?op=...` with `x-key: <VAULT_KEY>`. Every call returns `{"notes":[...]}` (the full list), except `file`.

| op | Method | Body / query | Does |
|---|---|---|---|
| `list` | GET | none | list all |
| `add` | POST | JSON `{title,text,tags,pinned}` | new note |
| `addfile` | POST | raw bytes, `?name=&title=&tags=` | new file note |
| `update` | POST | JSON `{id,title,text,tags,pinned}` | edit or pin |
| `delete` | POST | JSON `{id}` | delete note and its Telegram message |
| `file` | GET | `?id=` | download the file bytes |

Web UI: `https://clinikkit.web.app/vault/` (first time on a device: `/vault/#YOURKEY`).

## Notes

- Telegram is the storage. The vault list is a pinned `index.json` in the bot chat: never pin other messages there or delete it.
- Not end-to-end encrypted. Use a long random `VAULT_KEY` (16+ chars).
- Rotate a key: `vercel env rm VAULT_KEY production`, `vercel env add VAULT_KEY production`, `vercel deploy --prod`.

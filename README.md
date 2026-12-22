# ZEEL SAP SD Knowledge Hub

Client handover package · December 2026

## [Netlify deployment and admin setup](NETLIFY.md)

Use npm start, Docker Compose or Netlify. The library is public and only /admin requires a login.

## Included

The static training portal contains 23 original resources: 14 user manuals (12 PDF, 2 Word), 2 Excel reference workbooks and 7 training videos. The tax invoice is deliberately excluded. The original files have been preserved byte-for-byte; PDF reading copies of the two Word documents and an MP4 playback copy of the M4V recording are included separately. The Excel preview is a read-only cell-value view; use the original workbook for formatting, formulas, validation rules and editing. Search covers resource titles, categories, filenames and descriptions, not the full text of all files. Saved resources and the display mode are browser-local, not synchronized across users.

## 1. Quick local preview

Extract the entire ZIP. Do not move `index.html` away from the other site files.

Open `site/index.html` in a current desktop browser. For reliable embedded PDF and video playback, use a local web server instead:

```sh
cd site
python -m http.server 8080 --bind 127.0.0.1
```

Open `http://127.0.0.1:8080`. This is a preview only, not a production hosting setup. On Windows, use `py -m http.server 8080 --bind 127.0.0.1` if `python` is not available. No Node.js installation, npm packages, databases, third-party CDNs or Internet calls are required by the portal itself.

## 2. Deployment

Follow [NETLIFY.md](NETLIFY.md) for local and Netlify setup. Docker Compose runs the same Node server with deploy/admin.hash and deploy/library mounted. Use HTTPS in production. Avoid serving site directly because static hosting bypasses resource management.

### Acceptance checklist before client sign-off

- Confirm public viewing and downloads work without login and admin operations require authentication.
- Verify all 23 files match the intended training release; compare hashes in `SHA256SUMS.txt`.
- Open representative PDFs, both Word reading copies, both Excel previews, and all seven videos on client-supported browsers; test downloading original files and video seeking.
- Check mobile layout, keyboard navigation, document accessibility, and content accuracy. The source documents and videos are supplied as-is; captions/transcripts have not been added.
- Confirm internal screenshots and workbook data are appropriate for the approved audience. Verify company branding and spelling.
- Assign an owner for future content updates, credential/access management, backup and versioning.

## 3. Maintain the content

`site/catalog.js` is the resource catalog. Each entry has a stable ID, title, process category, type (`manual`, `excel`, `video`), format, original filename, relative file path, byte size and optional preview information. Keep all file paths relative and case-sensitive. Place original files under `site/assets/documents/` and any browser reading/playback copies under `site/assets/previews/`. Video posters live in `site/assets/thumbnails/`. Update the catalog for a new file and regenerate the checksum manifest. Counts, search results and navigation counts update automatically. To add a new process category, update the categories array in `site/app.js` as well.

## 4. Package layout

- `site/index.html`, `styles.css`, `app.js`, `catalog.js` — complete editable static website.
- `site/assets/documents/` — all 23 original files.
- `site/assets/previews/` — Word PDF reading copies and M4V MP4 playback copy.
- `site/assets/thumbnails/` — preview cover images and video posters.
- Dockerfile and compose.yaml run the Node portal. The legacy nginx.conf is unused.
- `SHA256SUMS.txt` — SHA-256 checksums for original files.
- `QA.md` — scope and limits of build verification.

This is a deployable handover package, not a live hosted website. Production readiness depends on the client's infrastructure, access-control setup and acceptance testing.

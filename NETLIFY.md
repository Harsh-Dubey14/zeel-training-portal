# Public library and administrator setup

Run `npm ci` once, then `npm start`. Open http://127.0.0.1:8080 for the public library or http://127.0.0.1:8080/admin for administration. Browsers may reuse a successful Basic login until the private session or browser closes.

The only administrator ID is harsh.dubey@expoundtechnivo.com. Local authentication reads the bcrypt hash from deploy/admin.hash. Keep that file private and transfer it separately when moving to another machine. Missing credentials disable admin access. Old staff accounts and PORTAL_USERS and PORTAL_ADMINS have no effect.

## Netlify

Setting `PORTAL_PUBLIC_ADMIN=true` in production gives everyone access to /admin, including uploads and permanent deletion of uploaded files. To restore login, remove this variable, ensure PORTAL_ADMIN_HASH is configured and redeploy. Local authentication is unchanged.

1. Import the project from a private Git repository. Set the base directory to the folder containing netlify.toml. Include the site assets. Publishing makes active files and previews available to everyone with a link. Check the SAP screenshots and workbook data before publishing.
2. Add PORTAL_ADMIN_HASH as a secret environment variable for production Functions. Paste the single line from deploy/admin.hash unchanged, including dollar signs. Do not enter the plain password. Leave it unset on untrusted previews.
3. Deploy with netlify.toml and verify the portal function and protect edge function deployed. Redeploy after changing the variable.
4. Test / and a document in a private window without logging in. Visit /admin and sign in to add or remove resources. Verify that removed links return 404.

## Managing resources

Upload PDF, DOCX, XLSX, MP4 or M4V up to 10 MiB. Bundled files can be larger. New PDFs and compatible videos support inline previews. New Office uploads are download-only.

Changes appear on reload. Removing a bundled resource hides it and blocks its links while preserving source files. Removing an uploaded resource deletes its stored file. Downloaded copies cannot be revoked.

Netlify Blobs persists changes in the training-library site store across deployments. Local runs use a separate deploy/library directory. Run npm test for local verification.

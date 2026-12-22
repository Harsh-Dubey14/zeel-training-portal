import {getStore} from '@netlify/blobs';
import {handle} from '../../portal.mjs';

export default async function handler(request) {
  const hash = process.env.PORTAL_ADMIN_HASH?.trim();
  const publicAdmin = process.env.PORTAL_PUBLIC_ADMIN === 'true';
  if (!publicAdmin && new URL(request.url).pathname.startsWith('/admin') &&
      !/^\$2[aby]\$(?:0[4-9]|[12]\d|3[01])\$[./A-Za-z0-9]{53}$/.test(hash || '')) {
    console.error('PORTAL_ADMIN_HASH is missing or malformed. Check the Functions environment and redeploy.');
    return new Response('Admin login is unavailable. Check the Netlify configuration and redeploy.', {
      status: 503, headers: {'Cache-Control':'no-store'}
    });
  }
  return handle(request, hash, () => getStore({name:'training-library',consistency:'strong'}), publicAdmin);
}

export const config = {
  path: ['/', '/index.html', '/app.js', '/catalog.js', '/styles.css', '/favicon.svg',
    '/robots.txt', '/admin', '/admin/', '/admin.js', '/admin.css', '/admin/resources',
    '/admin/resources/:id', '/files/:filename', '/preview/:id/:page', '/asset-access']
};

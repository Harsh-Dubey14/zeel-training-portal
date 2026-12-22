import {getStore} from '@netlify/blobs';
import {handle} from '../../portal.mjs';

export default async function handler(request) {
  return handle(request, process.env.PORTAL_ADMIN_HASH?.trim(),
    getStore({name:'training-library',consistency:'strong'}));
}

export const config = {
  path: ['/', '/index.html', '/app.js', '/catalog.js', '/styles.css', '/favicon.svg',
    '/robots.txt', '/admin', '/admin.js', '/admin.css', '/admin/resources',
    '/admin/resources/:id', '/files/:filename', '/asset-access']
};

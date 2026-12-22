import {getStore} from '@netlify/blobs';
import portal from '../../portal.cjs';

export default async function handler(request) {
  return portal.handle(request, process.env.PORTAL_ADMIN_HASH?.trim(),
    getStore({name:'training-library',consistency:'strong'}));
}

export const config = {
  path: ['/', '/index.html', '/app.js', '/catalog.js', '/styles.css', '/favicon.svg',
    '/robots.txt', '/admin', '/admin.js', '/admin.css', '/admin/resources',
    '/admin/resources/:id', '/files/:filename', '/asset-access']
};

export default async function protect(request, context) {
  const { pathname } = new URL(request.url);
  if (pathname === '/admin/') return context.next();
  if (!pathname.startsWith('/assets/')) {
    if (pathname.toLowerCase().startsWith('/assets/')) return new Response(null, {status: 404});
    if (!/^\/[a-zA-Z0-9.-]*(\/[a-zA-Z0-9.-]+)*$/.test(pathname))
      return new Response('Not found', {status: 404});
    return context.next();
  }
  const check = new URL('/asset-access', request.url);
  check.searchParams.set('asset', pathname);
  const result = await fetch(check, {redirect: 'error'});
  if (result.status !== 204) return result;
  return context.next();
}

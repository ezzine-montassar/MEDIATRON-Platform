/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Every public page reads live data (cache: 'no-store' in lib/api.ts's
    // request()), but Next's client-side Router Cache still reused a stale
    // RSC payload for up to 30s after a client-side navigation (default
    // "dynamic" staleTime) — e.g. add a partner in the Lab Head dashboard,
    // then click over to /about and still see the old list. Setting this to
    // 0 makes every dynamic-route navigation refetch instead of reusing the
    // cache.
    staleTimes: { dynamic: 0 },
  },
};

export default nextConfig;

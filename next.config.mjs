/** @type {import('next').NextConfig} */
const nextConfig = {
  // No other site may show our pages in a frame (a clickjacking guard Shopify's
  // review checks for). /shopify is left out: it opens inside the Shopify admin
  // and sets its own rule for each store.
  async headers() {
    return [
      {
        source: "/((?!shopify(?:/|$)).*)",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self'" }],
      },
    ];
  },
};

export default nextConfig;

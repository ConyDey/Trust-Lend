const routes = [
  ["identity", "http://localhost:4001/:path*"],
  ["kyc", "http://localhost:4002/:path*"],
  ["consent", "http://localhost:4003/:path*"],
  ["lending", "http://localhost:4004/:path*"],
  ["audit", "http://localhost:4005/audit/:path*"],
];

export default {
  async rewrites() {
    return routes.map(([name, destination]) => ({ source: `/api/${name}/:path*`, destination }));
  },
};
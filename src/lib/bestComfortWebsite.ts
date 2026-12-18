/** Best Comfort's uploaded website: original static documents in public/bestcomfort-site. */
const bestComfortHosts = new Set(["bestcomforthvac.hcshvac.com"]);

const websitePages = new Set(["index.html", "about.html", "contact.html", "products.html", "product-detail.html", "services.html"]);

const SITE = "/bestcomfort-site";

/** The company that receives this website's quote and booking requests. */
export const BEST_COMFORT_SLUG = "bestcomforthvac";

/** The company whose Page Builder sections control this website (chosen by the owner). */
export const BEST_COMFORT_SETTINGS_SLUG = "bestcomforthvacchicago";

/** True on Best Comfort's own website address. */
export const isBestComfortHost = (hostname: string) => bestComfortHosts.has(hostname.toLowerCase());

/** Outside Best Comfort's own address (e.g. the preview), the company path opens the uploaded site. */
export function bestComfortWebsiteDestination(pathname: string): string | null {
  return /^\/company\/bestcomforthvac\/?$/.test(pathname) ? `${SITE}/index.html` : null;
}

/** On Best Comfort's own address, the static page to show at the current URL (no redirect). */
export function bestComfortInPlacePage(hostname: string, pathname: string): string | null {
  if (!bestComfortHosts.has(hostname.toLowerCase())) return null;
  if (pathname === "/" || pathname === "") return `${SITE}/index.html`;
  const page = pathname.slice(1);
  return websitePages.has(page) ? `${SITE}/${page}` : null;
}

/** Point the page's own css/js/images references at the static folder so it works from the domain root. */
export function rewriteBestComfortAssets(html: string): string {
  return html
    .replace(/(href|src|data-img|poster)=(["'])(css|js|images)\//g, `$1=$2${SITE}/$3/`)
    .replace(/url\((["']?)images\//g, `url($1${SITE}/images/`);
}

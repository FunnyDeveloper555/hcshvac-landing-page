import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, MapPin } from "lucide-react";
import { useActiveMassPages } from "@/hooks/useActiveMassPages";
import {
  MassCountyGroup,
  MassService,
  locationLabel,
} from "@/lib/massPages";

interface MassPagesMenuProps {
  company: Record<string, unknown> & { name: string };
  groups: MassCountyGroup[];
  onNavigate: (path: string) => void;
  /** Prefix for real hrefs (empty on subdomains, /company/:slug on the apex). */
  basePath?: string;
}

/**
 * Nested "Mass Pages" tree: service category -> county -> city page link.
 * Fully derived from the company profile (services + service areas).
 */
const MassPagesMenu = ({ company, groups, onNavigate, basePath = "" }: MassPagesMenuProps) => {
  const { pages, loading, error } = useActiveMassPages(company, groups);
  const services = useMemo(() => [...new Map(pages.map(({ page }) => [page.service.label, page.service])).values()], [pages]);
  const [openService, setOpenService] = useState<string | null>(services[0]?.label ?? null);
  const [openCounty, setOpenCounty] = useState<string | null>(null);

  const totalPages = pages.length;
  const countyCount = new Set(pages.map(({ page }) => `${page.location.county}|${page.location.state}`)).size;

  const toggleService = (service: MassService) => {
    setOpenCounty(null);
    setOpenService((prev) => (prev === service.label ? null : service.label));
  };

  if (loading || error) return <p className="text-sm text-muted-foreground">{error ? "Campaign pages could not be loaded. Please refresh to try again." : "Loading active campaign pages…"}</p>;
  if (totalPages === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No active campaign pages are available for {company.name} yet.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold">Service &amp; Location Pages</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {totalPages.toLocaleString()} active {totalPages === 1 ? "page" : "pages"} across {countyCount}{" "}
          {countyCount === 1 ? "county" : "counties"} — pick a service, then a city.
        </p>
      </div>

      <ul className="rounded-lg border divide-y bg-background">
        {services.map((service) => {
          const serviceOpen = openService === service.label;
          return (
            <li key={service.label}>
              <button
                type="button"
                onClick={() => toggleService(service)}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold hover:bg-muted/60 transition-colors"
              >
                {serviceOpen ? (
                  <ChevronDown className="w-4 h-4 text-primary shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                )}
                <span>{service.label}</span>
              </button>

              {serviceOpen && (
                <ul className="pb-2">
                  {groups.map((group) => {
                    const entries = pages.filter(({ page }) => page.service.label === service.label && page.location.county === group.county && page.location.state === group.state);
                    if (!entries.length) return null;
                    const countyKey = `${service.label}|${group.county}|${group.state}`;
                    const countyOpen = openCounty === countyKey;
                    return (
                      <li key={countyKey} className="pl-6">
                        <button
                          type="button"
                          onClick={() => setOpenCounty(countyOpen ? null : countyKey)}
                          className="w-full flex items-center gap-2 px-2 py-1.5 text-left text-sm font-medium text-primary hover:underline"
                        >
                          {countyOpen ? (
                            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                          )}
                          {group.county}
                          <span className="text-xs text-muted-foreground font-normal">
                            ({entries.length})
                          </span>
                        </button>

                        {countyOpen && (
                          <ul className="pl-6 py-1 grid sm:grid-cols-2 lg:grid-cols-2 gap-x-6 gap-y-1">
                            {entries.map(({ path, page }) => (
                              <li key={path}>
                                <a
                                  href={`${basePath}${path}`}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    onNavigate(path);
                                  }}
                                  className="flex items-start gap-1.5 py-1 text-sm text-foreground/80 hover:text-primary transition-colors"
                                >
                                  <MapPin className="w-3 h-3 shrink-0 text-muted-foreground mt-0.5" />
                                  <span className="break-words leading-snug">{locationLabel(page.location)}{[page.locationType, page.visitType, page.serviceType].filter(Boolean).length ? ` — ${[page.locationType, page.visitType, page.serviceType].filter(Boolean).join(" / ")}` : ""}</span>
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default MassPagesMenu;

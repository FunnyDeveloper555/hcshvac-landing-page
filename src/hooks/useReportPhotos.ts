import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ReportPhoto, isVideo } from "@/lib/fieldReport";

export interface ShownPhoto extends ReportPhoto { url: string; video: boolean }

/** Short-lived links to a report's private photos and videos (staff only). */
export function useReportPhotos(photos: ReportPhoto[] | null | undefined) {
  const list = Array.isArray(photos) ? photos.filter((p) => p?.path) : [];
  const paths = list.map((p) => p.path);
  const q = useQuery({
    queryKey: ["field-report-photos", paths], enabled: paths.length > 0, staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("appointment-files").createSignedUrls(paths, 3600);
      if (error) throw error;
      return Object.fromEntries((data || []).map((d) => [d.path, d.signedUrl])) as Record<string, string>;
    },
  });
  const shown: ShownPhoto[] = list.map((p) => ({ ...p, url: q.data?.[p.path] || "", video: isVideo(p.path) }));
  return { photos: shown, isLoading: paths.length > 0 && q.isLoading, isError: q.isError };
}

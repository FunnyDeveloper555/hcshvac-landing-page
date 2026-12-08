import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

interface Loc { id?: string; name: string; city: string; state: string; phone: string; email: string; website: string; manager: string }
const blank = (): Loc => ({ name: "", city: "", state: "", phone: "", email: "", website: "", manager: "" });
const FIELDS: [keyof Loc, string, number][] = [
  ["name", "Location name *", 120], ["city", "City / town", 80], ["state", "State", 2], ["phone", "Phone", 30],
  ["email", "Email", 160], ["website", "Website", 200], ["manager", "Branch manager", 120],
];

/** Other branches of one vendor, kept under the same profile; each has its own phone, email, website and manager. */
export default function VendorLocations({ vendorId }: { vendorId: string }) {
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Loc>(blank);
  const key = ["vendor-locations", vendorId];
  const { data: rows = [], isLoading } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("vendor_locations" as any).select("*").eq("vendor_id", vendorId).order("sort_order").order("name");
      if (error) throw error;
      return (data as any[]) || [];
    },
  });
  const add = useMutation({
    mutationFn: async () => {
      const row = Object.fromEntries(FIELDS.map(([k]) => [k, (draft[k] as string).trim() || null]));
      const { error } = await supabase.from("vendor_locations" as any).insert({ ...row, name: draft.name.trim(), vendor_id: vendorId, sort_order: rows.length } as any);
      if (error) throw error;
    },
    onSuccess: () => { setDraft(blank()); qc.invalidateQueries({ queryKey: key }); toast.success("Location added"); },
    onError: (e: any) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("vendor_locations" as any).delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">Other locations</CardTitle>
        <p className="text-sm text-muted-foreground">
          Branches of this same vendor. They appear as "Available in our other locations" on the price &amp; availability form the vendor fills in.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
        {rows.map((r) => (
          <div key={r.id} className="flex items-start justify-between gap-3 rounded-md border p-3 text-sm">
            <div>
              <div className="font-medium">{r.name}{r.city ? ` (${[r.city, r.state].filter(Boolean).join(", ")})` : ""}</div>
              <div className="text-muted-foreground">{[r.manager, r.phone, r.email, r.website].filter(Boolean).join(" · ") || "No contact details yet"}</div>
            </div>
            <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${r.name}`} onClick={() => remove.mutate(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </div>
        ))}
        <div className="grid gap-2 rounded-md border border-dashed p-3 sm:grid-cols-2 lg:grid-cols-4">
          {FIELDS.map(([k, label, max]) => (
            <Input key={k} aria-label={label} placeholder={label} maxLength={max} value={draft[k] as string}
              onChange={(e) => setDraft({ ...draft, [k]: k === "state" ? e.target.value.toUpperCase() : e.target.value })} />
          ))}
          <Button type="button" variant="outline" disabled={!draft.name.trim() || add.isPending} onClick={() => add.mutate()}>
            {add.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plus className="mr-1 h-4 w-4" />} Add Another Location
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Check, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { fetchPartOptions, partOptionsKey } from "@/hooks/usePartsMatrix";
import { useAdminLog } from "@/hooks/useAdminLog";
import { EstimateKind, KIND_LABEL, groupPartOptions, kindOf } from "@/lib/serviceEstimate";

const clean = (v: string) => v.trim().replace(/\s+/g, " ").slice(0, 80);
const friendly = (err: any) => (err?.code === "23505" ? "That name is already in this column" : err?.message || "Could not save");

/** Inline text that turns into an input with Save / Cancel. */
function EditableName({ value, label, onSave, bold }: { value: string; label: string; onSave: (v: string) => Promise<unknown>; bold?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const commit = async () => {
    const v = clean(draft);
    if (!v) return toast.error("Type a name");
    if (v !== value) await onSave(v);
    setEditing(false);
  };
  if (!editing) return (
    <div className="flex min-w-0 grow items-center gap-1">
      <span className={`min-w-0 grow truncate ${bold ? "font-semibold" : ""}`}>{value}</span>
      <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" aria-label={`Edit ${label}`} onClick={() => { setDraft(value); setEditing(true); }}>
        <Pencil className="mr-1 h-3 w-3" />Edit
      </Button>
    </div>
  );
  return (
    <form className="flex grow items-center gap-1" onSubmit={(ev) => { ev.preventDefault(); commit(); }}>
      <Input autoFocus aria-label={`Rename ${label}`} className="h-8" value={draft} maxLength={80} onChange={(ev) => setDraft(ev.target.value)} />
      <Button type="submit" size="icon" variant="ghost" className="h-7 w-7" aria-label="Save name"><Check className="h-4 w-4" /></Button>
      <Button type="button" size="icon" variant="ghost" className="h-7 w-7" aria-label="Cancel" onClick={() => setEditing(false)}><X className="h-4 w-4" /></Button>
    </form>
  );
}

/** Staff editor for the Parts Filter columns technicians pick from on repair and installation estimates. */
export default function PartsListsEditor() {
  const qc = useQueryClient();
  const { logAction } = useAdminLog();
  const [params, setParams] = useSearchParams();
  const kind: EstimateKind = kindOf(params.get("kind"));
  const [adding, setAdding] = useState<Record<string, string>>({});
  const [newColumn, setNewColumn] = useState({ category: "", first: "" });

  const { data: rows = [], isLoading } = useQuery({ queryKey: partOptionsKey(kind), queryFn: () => fetchPartOptions(kind) });
  const columns = groupPartOptions(rows);

  const run = useMutation({
    mutationFn: async (job: { what: string; fn: () => PromiseLike<{ error: any }> }) => {
      const { error } = await job.fn();
      if (error) throw error;
      return job.what;
    },
    onSuccess: (what) => { qc.invalidateQueries({ queryKey: partOptionsKey(kind) }); toast.success(what); logAction("update", "estimate_part_options", undefined, { list: kind, change: what }); },
    onError: (err) => toast.error(friendly(err)),
  });
  const table = () => supabase.from("estimate_part_options");

  const addOption = (category: string, order: number, last: number) => {
    const name = clean(adding[category] || "");
    if (!name) return toast.error("Type the option name");
    run.mutate({ what: `Added ${name}`, fn: () => table().insert({ kind, category, category_order: order, name, sort_order: last + 1 }) },
      { onSuccess: () => setAdding((p) => ({ ...p, [category]: "" })) });
  };
  const addColumn = () => {
    const category = clean(newColumn.category), name = clean(newColumn.first);
    if (!category || !name) return toast.error("Type the column name and its first option");
    if (columns.some((c) => c.category.toLowerCase() === category.toLowerCase())) return toast.error("That column already exists");
    const order = Math.max(0, ...columns.map((c) => c.order)) + 1;
    run.mutate({ what: `Added column ${category}`, fn: () => table().insert({ kind, category, category_order: order, name, sort_order: 1 }) },
      { onSuccess: () => setNewColumn({ category: "", first: "" }) });
  };

  return (
    <div className="compact-form space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Estimate Parts Lists</h1>
        <p className="text-sm text-muted-foreground">
          The columns and options a technician sees in the Parts Filter after Start Appointment. Changes show on new selections; estimates already written keep their items.
        </p>
      </div>
      <Tabs value={kind} onValueChange={(k) => setParams((prev) => { const n = new URLSearchParams(prev); n.set("kind", k); return n; }, { replace: true })}>
        <TabsList>
          <TabsTrigger value="repair">{KIND_LABEL.repair}</TabsTrigger>
          <TabsTrigger value="installation">{KIND_LABEL.installation}</TabsTrigger>
        </TabsList>
      </Tabs>

      {isLoading ? <div className="flex justify-center p-10"><Loader2 className="h-6 w-6 animate-spin" /></div> : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {columns.map((c) => (
            <Card key={c.category} data-testid={`column-${c.category}`}>
              <CardHeader className="p-3 pb-1">
                <CardTitle className="flex items-center text-base">
                  <EditableName bold value={c.category} label={`column ${c.category}`}
                    onSave={(v) => {
                      if (columns.some((x) => x.category.toLowerCase() === v.toLowerCase() && x.category !== c.category)) { toast.error("That column already exists"); return Promise.resolve(); }
                      return run.mutateAsync({ what: `Renamed column to ${v}`, fn: () => table().update({ category: v }).eq("kind", kind).eq("category", c.category) }).catch(() => undefined);
                    }} />
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 p-3 pt-1 text-sm">
                {c.rows.map((r) => (
                  <div key={r.id} className="flex items-center gap-1 rounded border px-2 py-0.5">
                    <EditableName value={r.name} label={r.name}
                      onSave={(v) => run.mutateAsync({ what: `Renamed to ${v}`, fn: () => table().update({ name: v }).eq("id", r.id) }).catch(() => undefined)} />
                    <Button type="button" size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label={`Remove ${r.name}`} disabled={run.isPending}
                      onClick={() => { if (window.confirm(`Remove "${r.name}" from ${c.category}?${c.rows.length === 1 ? " This is the last option, so the column goes too." : ""}`)) run.mutate({ what: `Removed ${r.name}`, fn: () => table().delete().eq("id", r.id) }); }}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                ))}
                <form className="flex items-center gap-1 pt-1" onSubmit={(ev) => { ev.preventDefault(); addOption(c.category, c.order, Math.max(0, ...c.rows.map((r) => r.sort_order))); }}>
                  <Input aria-label={`New option for ${c.category}`} className="h-8" placeholder="Add option" maxLength={80}
                    value={adding[c.category] || ""} onChange={(ev) => setAdding((p) => ({ ...p, [c.category]: ev.target.value }))} />
                  <Button type="submit" size="sm" variant="outline" disabled={run.isPending}><Plus className="mr-1 h-4 w-4" />Add</Button>
                </form>
              </CardContent>
            </Card>
          ))}
          <Card className="border-dashed">
            <CardHeader className="p-3 pb-1"><CardTitle className="text-base">Add a column</CardTitle></CardHeader>
            <CardContent className="p-3 pt-1">
              <form className="space-y-2" onSubmit={(ev) => { ev.preventDefault(); addColumn(); }}>
                <Input aria-label="New column name" placeholder="Column name, e.g. Mini Split" maxLength={80} value={newColumn.category} onChange={(ev) => setNewColumn({ ...newColumn, category: ev.target.value })} />
                <Input aria-label="First option in the new column" placeholder="First option" maxLength={80} value={newColumn.first} onChange={(ev) => setNewColumn({ ...newColumn, first: ev.target.value })} />
                <Button type="submit" size="sm" disabled={run.isPending}><Plus className="mr-1 h-4 w-4" />Add column</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

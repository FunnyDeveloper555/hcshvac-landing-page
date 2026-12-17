import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ChevronDown, Play } from "lucide-react";

/** The documents a technician can start from an appointment. `to` is missing for forms that are not built yet. */
export const START_DOCUMENTS: { label: string; to?: (appointmentId: string) => string }[] = [
  { label: "New Service Repair Estimate", to: (id) => `/admin/service-estimates/new?appointment=${id}` },
  { label: "New Installation Estimate", to: (id) => `/admin/service-estimates/new?appointment=${id}&kind=installation` },
  { label: "Field Service Report", to: (id) => `/admin/field-reports/new?appointment=${id}&type=field` },
  { label: "Estimate Form", to: () => "/admin/products/estimates" },
  { label: "New Installation Agreement", to: (id) => `/admin/installations/agreements/new?appointment=${id}` },
  { label: "New Installation Receipt", to: (id) => `/admin/installations/receipts/new?appointment=${id}` },
  { label: "Field Service/Inspection Report", to: (id) => `/admin/field-reports/new?appointment=${id}&type=inspection` },
  { label: "Field Service Estimate Approval", to: (id) => `/admin/estimate-approvals?appointment=${id}` },
  { label: "Field Service Receipt", to: (id) => `/admin/service-receipts/new?appointment=${id}` },
  { label: "Buyer/Seller Report Form", to: (id) => `/admin/buyer-seller-reports/new?appointment=${id}` },
  { label: "Right to Repair and Correct", to: (id) => `/admin/right-to-repair/new?appointment=${id}` },
  { label: "Decline to Service/Repair Report", to: (id) => `/admin/decline-reports/new?appointment=${id}` },
  { label: "Manufacturers Warranties and Guidelines Documentation", to: (id) => `/admin/warranty-documents/new?appointment=${id}` },
];

export default function StartAppointmentMenu({ appointmentId, small }: { appointmentId: string; small?: boolean }) {
  const navigate = useNavigate();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" className={small ? "col-span-2" : undefined}>
          <Play className={small ? "mr-1 h-3.5 w-3.5" : "mr-1 h-4 w-4"} /> Start Appointment <ChevronDown className="ml-1 h-3.5 w-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Provide</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {START_DOCUMENTS.map((d) => (
          <DropdownMenuItem key={d.label} disabled={!d.to} onSelect={() => d.to && navigate(d.to(appointmentId))} className="flex items-center justify-between gap-2">
            <span>{d.label}</span>
            {!d.to && <span className="text-xs text-muted-foreground">Not built yet</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

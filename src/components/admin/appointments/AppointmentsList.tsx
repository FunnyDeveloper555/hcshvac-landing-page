import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, CheckCircle, XCircle, Clock, Calendar, Pencil, Send, Eye, ClipboardList, ListChecks, Ticket } from "lucide-react";
import { getCompanyInviterEmail } from "@/lib/companyEmail";
import { buildAppointmentIcs } from "@/lib/appointmentIcs";
import { format, isToday, startOfWeek, startOfMonth, startOfYear, isAfter, parseISO } from "date-fns";
import { useAdminLog } from "@/hooks/useAdminLog";
import { useNavigate, useLocation } from "react-router-dom";
import SendInvitationDialog from "./SendInvitationDialog";
import SubmissionDetailsDialog from "./SubmissionDetailsDialog";
import { sortOpenAppointments } from "./appointmentOrder";
import { warrantyStatus, isInstallationVisit, WARRANTY_CLASS, WarrantyColor } from "../installations/warrantyStatus";
import { Wrench } from "lucide-react";
import { usePendingSubmissions } from "@/hooks/usePendingSubmissions";
import { pendingSubmissionIds } from "@/lib/submissionAlerts";
import { PendingSubmissionDot } from "../PendingSubmissionDot";
import { CloseAppointmentDialog, CancelAppointmentDialog } from "./CloseAppointmentDialog";
import StartAppointmentMenu from "./StartAppointmentMenu";

type AppointmentStatus = "open" | "closed" | "cancelled";
type AppointmentType = "residential" | "commercial" | "non_profit" | "church" | "school" | "government" | "other";

interface Appointment {
  id: string;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string;
  customer_address: string | null;
  appointment_type: AppointmentType;
  status: AppointmentStatus;
  scheduled_date: string;
  scheduled_time: string;
  notes: string | null;
  created_at: string;
  closed_at: string | null;
  confirmed_at: string | null;
  visit_type?: string | null;
  company_id: string | null;
  companies?: { name: string } | null;
  visit_summary_notes?: string | null;
  closure_photos?: string[] | null;
  cancellation_reason?: string | null;
}

type FilterType = "all" | "open" | "closed" | "open_today" | "closed_today" | "closed_week" | "closed_month" | "closed_year";

const ITEMS_PER_PAGE = 20;

export default function AppointmentsList() {
  const location = useLocation();
  const routeFilter: FilterType = location.pathname.endsWith("/open") ? "open" : location.pathname.endsWith("/closed") ? "closed" : "all";
  const [filter, setFilter] = useState<FilterType>(routeFilter);
  const [currentPage, setCurrentPage] = useState(1);
  const [invitationTarget, setInvitationTarget] = useState<Appointment | null>(null);
  const [submissionTarget, setSubmissionTarget] = useState<Appointment | null>(null);
  const [closeTarget, setCloseTarget] = useState<Appointment | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const queryClient = useQueryClient();
  const { logAction } = useAdminLog();
  const navigate = useNavigate();
  const { data: pendingSubmissions = [] } = usePendingSubmissions();
  const pendingAppointmentIds = pendingSubmissionIds(pendingSubmissions, "appointment");

  useEffect(() => {
    setFilter(routeFilter);
    setCurrentPage(1);
  }, [routeFilter]);

  const { data: appointments, isLoading } = useQuery({
    queryKey: ["appointments"],
    queryFn: async () => {
      // Auto-close any open appointments whose date has already passed
      await supabase.rpc("auto_close_past_appointments" as never).then(() => {});
      const { data, error } = await supabase
        .from("appointments")
        .select("*, companies(name)")
        .order("scheduled_date", { ascending: false });

      if (error) throw error;
      return data as Appointment[];
    },
  });

  const { data: invitations } = useQuery({
    queryKey: ["booking_invitations_for_appointments"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("booking_invitations")
        .select("id, company_id, recipient_phone, recipient_email, status, sent_at, opened_at, completed_at, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    staleTime: 30000,
  });

  const { data: installByAppt = {} } = useQuery({
    queryKey: ["we-installed-by-appointment"],
    queryFn: async () => {
      const { data } = await supabase
        .from("installation_records")
        .select("appointment_id, install_date, last_maintenance_date, maintenance_interval_months, labor_warranty_years, equipment_warranty_years")
        .not("appointment_id", "is", null);
      const today = new Date().toISOString().slice(0, 10);
      const rank: Record<WarrantyColor, number> = { green: 0, yellow: 1, expired: 2, red: 3 };
      const map: Record<string, WarrantyColor> = {};
      (data || []).forEach((r: any) => {
        const c = warrantyStatus(r, today).color;
        if (!map[r.appointment_id] || rank[c] > rank[map[r.appointment_id]]) map[r.appointment_id] = c;
      });
      return map;
    },
    staleTime: 30000,
  });

  const WeInstalledButton = ({ appt, small }: { appt: Appointment; small?: boolean }) => {
    const color = installByAppt[appt.id];
    if (!color && !isInstallationVisit(appt.visit_type)) return null;
    return (
      <Button
        size="sm"
        variant={color ? "default" : "outline"}
        className={color ? WARRANTY_CLASS[color] : "border-destructive text-destructive"}
        title={color ? "We Installed record on file" : "Installation form required before closing"}
        onClick={() => navigate(`/admin/installations/add?appointmentId=${appt.id}`)}
      >
        <Wrench className={small ? "h-3.5 w-3.5 mr-1" : "h-4 w-4 mr-1"} /> We Installed{color ? "" : " (required)"}
      </Button>
    );
  };

  const closeAppointment = (appt: Appointment) => {
    if (isInstallationVisit(appt.visit_type) && !installByAppt[appt.id]) {
      toast.error("Complete the We Installed form before closing this installation job.");
      navigate(`/admin/installations/add?appointmentId=${appt.id}`);
      return;
    }
    setCloseTarget(appt);
  };

  const normalizePhone = (p?: string | null) => (p || "").replace(/\D/g, "").slice(-10);

  const getInvitationFor = (appt: Appointment) => {
    if (!invitations) return null;
    const phone = normalizePhone(appt.customer_phone);
    const email = (appt.customer_email || "").toLowerCase().trim();
    return invitations.find((inv) => {
      if (appt.company_id && inv.company_id && inv.company_id !== appt.company_id) return false;
      const invPhone = normalizePhone(inv.recipient_phone);
      const invEmail = (inv.recipient_email || "").toLowerCase().trim();
      return (phone && invPhone && phone === invPhone) || (email && invEmail && email === invEmail);
    }) || null;
  };

  const getInvitationBadge = (appt: Appointment) => {
    const inv = getInvitationFor(appt);
    if (!inv) return <Badge variant="outline" className="text-muted-foreground">Not sent</Badge>;
    switch (inv.status) {
      case "completed":
        return <Badge className="bg-green-600">Submitted</Badge>;
      case "opened":
        return <Badge className="bg-blue-500">Opened</Badge>;
      case "sent":
        return <Badge className="bg-amber-500">Sent</Badge>;
      case "pending":
        return <Badge variant="secondary">Pending</Badge>;
      default:
        return <Badge variant="outline">{inv.status}</Badge>;
    }
  };

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, customerName }: { id: string; status: AppointmentStatus; customerName: string }) => {
      const updateData: Record<string, unknown> = { status };
      if (status === "closed") {
        updateData.closed_at = new Date().toISOString();
      }
      const { error } = await supabase
        .from("appointments")
        .update(updateData)
        .eq("id", id);
      if (error) throw error;
      return { id, status, customerName };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      toast.success("Appointment status updated");
      logAction("status_change", "appointment", data.id, { 
        new_status: data.status,
        customer_name: data.customerName 
      });
    },
    onError: () => {
      toast.error("Failed to update appointment status");
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async (appt: Appointment) => {
      // Stamp confirmation
      const { data: userData } = await supabase.auth.getUser();
      const { error: updErr } = await supabase
        .from("appointments")
        .update({ confirmed_at: new Date().toISOString(), confirmed_by: userData.user?.id ?? null } as any)
        .eq("id", appt.id);
      if (updErr) throw updErr;

      const companyName = appt.companies?.name || "Our team";
      const inviterEmail = getCompanyInviterEmail(companyName);
      const dateStr = appt.scheduled_date
        ? format(parseISO(appt.scheduled_date), "EEE, MMM d, yyyy")
        : "";
      const timeStr = appt.scheduled_time || "";
      const meetingUrl: string | undefined = undefined;

      const results: string[] = [];

      // SMS
      if (appt.customer_phone) {
        const smsBody = `${companyName}: Your appointment is confirmed for ${dateStr}${timeStr ? ` at ${timeStr}` : ""}. Reply to reschedule.`;
        const { error: smsErr } = await supabase.functions.invoke("send-sms", {
          body: { phoneNumber: appt.customer_phone, message: smsBody },
        });
        if (smsErr) {
          console.error("SMS send failed", smsErr);
        } else {
          results.push("SMS");
        }
      }

      // Email to customer (with .ics inviting them as attendee)
      if (appt.customer_email) {
        const ics = buildAppointmentIcs({
          uid: appt.id,
          summary: `Appointment with ${companyName}`,
          description: appt.notes || `Appointment confirmed by ${companyName}.`,
          location: appt.customer_address || "",
          method: "REQUEST",
          organizerEmail: inviterEmail,
          organizerName: companyName,
          attendeeEmail: appt.customer_email,
          attendeeName: appt.customer_name,
          scheduledDate: appt.scheduled_date,
          scheduledTime: appt.scheduled_time,
          durationMinutes: 60,
          meetingUrl,
        });

        const { error: emailErr } = await supabase.functions.invoke("send-transactional-email", {
          body: {
            templateName: "appointment-confirmation",
            recipientEmail: appt.customer_email,
            idempotencyKey: `appt-confirm-${appt.id}`,
            fromEmail: inviterEmail,
            fromName: companyName,
            attachments: ics
              ? [
                  {
                    filename: ics.filename,
                    content: ics.contentBase64,
                    contentType: 'text/calendar; charset=utf-8; method=REQUEST',
                    encoding: 'base64',
                  },
                ]
              : undefined,
            templateData: {
              customerName: appt.customer_name,
              companyName,
              scheduledDate: dateStr,
              scheduledTime: timeStr,
              address: appt.customer_address || "",
              notes: appt.notes || "",
              meetingUrl,
            },
          },
        });
        if (emailErr) {
          console.error("Email send failed", emailErr);
        } else {
          results.push("Email");
        }
      }

      // Separate calendar invite TO the company mailbox so MailEnable adds it
      // to the mailbox calendar. MailEnable/Outlook only auto-process .ics
      // attachments when the mailbox is a TO recipient AND listed as ATTENDEE.
      if (inviterEmail) {
        const companyIcs = buildAppointmentIcs({
          uid: appt.id,
          summary: `Appointment: ${appt.customer_name}`,
          description: [
            `Customer: ${appt.customer_name}`,
            appt.customer_phone ? `Phone: ${appt.customer_phone}` : "",
            appt.customer_email ? `Email: ${appt.customer_email}` : "",
            appt.notes ? `\nNotes: ${appt.notes}` : "",
          ].filter(Boolean).join("\n"),
          location: appt.customer_address || "",
          method: "REQUEST",
          organizerEmail: inviterEmail,
          organizerName: companyName,
          attendeeEmail: inviterEmail,
          attendeeName: companyName,
          extraAttendees: appt.customer_email
            ? [{ email: appt.customer_email, name: appt.customer_name }]
            : undefined,
          scheduledDate: appt.scheduled_date,
          scheduledTime: appt.scheduled_time,
          durationMinutes: 60,
          meetingUrl,
        });

        if (companyIcs) {
          const { error: companyEmailErr } = await supabase.functions.invoke("send-transactional-email", {
            body: {
              templateName: "appointment-confirmation",
              recipientEmail: inviterEmail,
              idempotencyKey: `appt-confirm-company-${appt.id}`,
              fromEmail: inviterEmail,
              fromName: companyName,
              attachments: [
                {
                  filename: companyIcs.filename,
                  content: companyIcs.contentBase64,
                  contentType: 'text/calendar; charset=utf-8; method=REQUEST',
                  encoding: 'base64',
                },
              ],
              templateData: {
                customerName: appt.customer_name,
                companyName,
                scheduledDate: dateStr,
                scheduledTime: timeStr,
                address: appt.customer_address || "",
                notes: appt.notes || "",
                meetingUrl,
              },
            },
          });
          if (companyEmailErr) {
            console.error("Company calendar email failed", companyEmailErr);
          } else {
            results.push("Company Calendar");
          }
        }
      }


      return { appt, results };
    },
    onSuccess: ({ appt, results }) => {
      queryClient.invalidateQueries({ queryKey: ["appointments"] });
      if (results.length === 0) {
        toast.warning("Appointment confirmed, but no SMS/email could be sent (missing phone & email).");
      } else {
        toast.success(`Appointment confirmed — notified customer via ${results.join(" + ")}`);
      }
      logAction("update", "appointment", appt.id, {
        action: "confirm_and_notify",
        notified_via: results.join(",") || "none",
        customer_name: appt.customer_name,
      });
    },
    onError: (e: any) => {
      toast.error("Failed to confirm appointment: " + (e?.message || "unknown error"));
    },
  });

  const filterAppointments = (appointments: Appointment[] | undefined): Appointment[] => {
    if (!appointments) return [];
    
    const now = new Date();
    const weekStart = startOfWeek(now);
    const monthStart = startOfMonth(now);
    const yearStart = startOfYear(now);

    switch (filter) {
      case "open":
        return appointments.filter(a => a.status === "open");
      case "closed":
        return appointments.filter(a => a.status === "closed");
      case "open_today":
        return appointments.filter(a => a.status === "open" && isToday(parseISO(a.scheduled_date)));
      case "closed_today":
        return appointments.filter(a => a.status === "closed" && a.closed_at && isToday(parseISO(a.closed_at)));
      case "closed_week":
        return appointments.filter(a => a.status === "closed" && a.closed_at && isAfter(parseISO(a.closed_at), weekStart));
      case "closed_month":
        return appointments.filter(a => a.status === "closed" && a.closed_at && isAfter(parseISO(a.closed_at), monthStart));
      case "closed_year":
        return appointments.filter(a => a.status === "closed" && a.closed_at && isAfter(parseISO(a.closed_at), yearStart));
      default:
        return appointments;
    }
  };

  const getStats = () => {
    if (!appointments) return { open: 0, closed: 0, openToday: 0, closedToday: 0, closedWeek: 0, closedMonth: 0, closedYear: 0 };
    
    const now = new Date();
    const weekStart = startOfWeek(now);
    const monthStart = startOfMonth(now);
    const yearStart = startOfYear(now);

    return {
      open: appointments.filter(a => a.status === "open").length,
      closed: appointments.filter(a => a.status === "closed").length,
      openToday: appointments.filter(a => a.status === "open" && isToday(parseISO(a.scheduled_date))).length,
      closedToday: appointments.filter(a => a.status === "closed" && a.closed_at && isToday(parseISO(a.closed_at))).length,
      closedWeek: appointments.filter(a => a.status === "closed" && a.closed_at && isAfter(parseISO(a.closed_at), weekStart)).length,
      closedMonth: appointments.filter(a => a.status === "closed" && a.closed_at && isAfter(parseISO(a.closed_at), monthStart)).length,
      closedYear: appointments.filter(a => a.status === "closed" && a.closed_at && isAfter(parseISO(a.closed_at), yearStart)).length,
    };
  };

  const stats = getStats();
  const matchingAppointments = filterAppointments(appointments);
  const filteredAppointments = filter === "open" || filter === "open_today"
    ? sortOpenAppointments(matchingAppointments, format(new Date(), "yyyy-MM-dd"))
    : matchingAppointments;
  
  // Pagination
  const totalPages = Math.ceil(filteredAppointments.length / ITEMS_PER_PAGE);
  const paginatedAppointments = filteredAppointments.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // Reset page when filter changes
  const handleFilterChange = (newFilter: FilterType) => {
    setFilter(newFilter);
    setCurrentPage(1);
  };

  const handleEdit = (id: string) => {
    navigate(`/admin/appointments/add?id=${id}`);
  };

  const getStatusBadge = (status: AppointmentStatus) => {
    switch (status) {
      case "open":
        return <Badge variant="default" className="bg-green-500">Open</Badge>;
      case "closed":
        return <Badge variant="secondary">Closed</Badge>;
      case "cancelled":
        return <Badge variant="destructive">Cancelled</Badge>;
    }
  };

  const getTypeBadge = (type: AppointmentType) => {
    const labels: Record<AppointmentType, string> = {
      residential: "Residential",
      commercial: "Commercial",
      non_profit: "Non-Profit",
      church: "Church",
      school: "School",
      government: "Government",
      other: "Other",
    };
    return <Badge variant="outline">{labels[type]}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-2xl font-bold">Appointments</h2>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate("/admin/tasks/add")}>
            <ListChecks className="mr-2 h-4 w-4" /> Create Task
          </Button>
          <Button variant="outline" onClick={() => navigate("/admin/tickets/add")}>
            <Ticket className="mr-2 h-4 w-4" /> Create Ticket
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        <Card className="cursor-pointer hover:bg-accent/50" onClick={() => handleFilterChange("open")}>
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-green-600">{stats.open}</div>
            <div className="text-xs text-muted-foreground">Open</div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-accent/50" onClick={() => handleFilterChange("open_today")}>
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-blue-600">{stats.openToday}</div>
            <div className="text-xs text-muted-foreground">Open Today</div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-accent/50" onClick={() => handleFilterChange("closed_today")}>
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-gray-600">{stats.closedToday}</div>
            <div className="text-xs text-muted-foreground">Closed Today</div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-accent/50" onClick={() => handleFilterChange("closed_week")}>
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-gray-600">{stats.closedWeek}</div>
            <div className="text-xs text-muted-foreground">Closed This Week</div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-accent/50" onClick={() => handleFilterChange("closed_month")}>
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-gray-600">{stats.closedMonth}</div>
            <div className="text-xs text-muted-foreground">Closed This Month</div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-accent/50" onClick={() => handleFilterChange("closed_year")}>
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-gray-600">{stats.closedYear}</div>
            <div className="text-xs text-muted-foreground">Closed YTD</div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:bg-accent/50" onClick={() => handleFilterChange("closed")}>
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-gray-600">{stats.closed}</div>
            <div className="text-xs text-muted-foreground">Total Closed</div>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
        <Select value={filter} onValueChange={(v) => handleFilterChange(v as FilterType)}>
          <SelectTrigger className="w-full sm:w-[200px]">
            <SelectValue placeholder="Filter appointments" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Appointments</SelectItem>
            <SelectItem value="open">Open</SelectItem>
            <SelectItem value="closed">Closed</SelectItem>
            <SelectItem value="open_today">Open Today</SelectItem>
            <SelectItem value="closed_today">Closed Today</SelectItem>
            <SelectItem value="closed_week">Closed This Week</SelectItem>
            <SelectItem value="closed_month">Closed This Month</SelectItem>
            <SelectItem value="closed_year">Closed This Year</SelectItem>
          </SelectContent>
        </Select>
        <span className="text-xs sm:text-sm text-muted-foreground">
          Showing {paginatedAppointments.length} of {filteredAppointments.length} appointments
        </span>
      </div>

      {/* Table - desktop */}
      <Card className="hidden md:block">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date/Time</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submission</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAppointments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No appointments found
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedAppointments.map((appointment) => (
                    <TableRow key={appointment.id} data-pending-submission={pendingAppointmentIds.has(appointment.id) || undefined} className={pendingAppointmentIds.has(appointment.id) ? "bg-pending-submission hover:bg-pending-submission-hover" : undefined}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <div className="font-medium">
                              {format(parseISO(appointment.scheduled_date), "MMM d, yyyy")}
                            </div>
                            <div className="text-sm text-muted-foreground">
                              {appointment.scheduled_time}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <div className="font-medium flex items-center gap-2">
                            {pendingAppointmentIds.has(appointment.id) && <PendingSubmissionDot submittedAt={pendingSubmissions.find((s) => s.kind === "appointment" && s.id === appointment.id)?.submitted_at || appointment.created_at} />}
                            <span>{appointment.customer_name}</span>
                          </div>
                          <div className="text-sm text-muted-foreground">{appointment.customer_phone}</div>
                          {appointment.customer_email && (
                            <div className="text-sm text-muted-foreground">{appointment.customer_email}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{getTypeBadge(appointment.appointment_type)}</TableCell>
                      <TableCell>{appointment.companies?.name || "-"}</TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          {getStatusBadge(appointment.status)}
                          {appointment.confirmed_at && (
                            <Badge className="bg-emerald-600 text-white">Confirmed</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{getInvitationBadge(appointment)}</TableCell>
                      <TableCell>
                        <div className="flex gap-2 flex-wrap">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleEdit(appointment.id)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={!appointment.customer_phone && !appointment.customer_email}
                            onClick={() => setInvitationTarget(appointment)}
                          >
                            <Send className="h-4 w-4 mr-1" />
                            Send Invitation
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSubmissionTarget(appointment)}
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            View Submission
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => navigate(`/admin/site-profiles/new?appointmentId=${appointment.id}`)}
                          >
                            <ClipboardList className="h-4 w-4 mr-1" />
                            Site Profile
                          </Button>
                          <WeInstalledButton appt={appointment} />
                          {appointment.status === "open" && (
                            <>
                              <StartAppointmentMenu appointmentId={appointment.id} />
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-emerald-600 text-emerald-700 hover:bg-emerald-50"
                                disabled={confirmMutation.isPending}
                                onClick={() => confirmMutation.mutate(appointment)}
                              >
                                <CheckCircle className="h-4 w-4 mr-1" />
                                {appointment.confirmed_at ? "Re-notify" : "Confirm & Notify"}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => closeAppointment(appointment)}
                              >
                                <CheckCircle className="h-4 w-4 mr-1" />
                                Close
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => setCancelTarget(appointment)}
                              >
                                <XCircle className="h-4 w-4 mr-1" />
                                Cancel
                              </Button>
                            </>
                          )}
                          {appointment.status === "closed" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateStatusMutation.mutate({ id: appointment.id, status: "open", customerName: appointment.customer_name })}
                            >
                              <Clock className="h-4 w-4 mr-1" />
                              Reopen
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Mobile card list */}
      <div className="md:hidden space-y-3">
        {filteredAppointments.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-muted-foreground text-sm">
              No appointments found
            </CardContent>
          </Card>
        ) : (
          paginatedAppointments.map((appointment) => (
            <Card key={appointment.id} data-pending-submission={pendingAppointmentIds.has(appointment.id) || undefined} className={pendingAppointmentIds.has(appointment.id) ? "overflow-hidden bg-pending-submission" : "overflow-hidden"}>
              <CardContent className="p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold flex items-center gap-2">
                      {pendingAppointmentIds.has(appointment.id) && <PendingSubmissionDot submittedAt={pendingSubmissions.find((s) => s.kind === "appointment" && s.id === appointment.id)?.submitted_at || appointment.created_at} />}
                      <span className="truncate">{appointment.customer_name}</span>
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Calendar className="h-3 w-3" />
                      {format(parseISO(appointment.scheduled_date), "MMM d, yyyy")}
                      {appointment.scheduled_time ? ` · ${appointment.scheduled_time}` : ""}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {getStatusBadge(appointment.status)}
                    {appointment.confirmed_at && (
                      <Badge className="bg-emerald-600 text-white text-[10px]">Confirmed</Badge>
                    )}
                  </div>
                </div>

                <div className="text-xs space-y-0.5">
                  {appointment.customer_phone && (
                    <div>
                      <a href={`tel:${appointment.customer_phone}`} className="text-primary underline">
                        {appointment.customer_phone}
                      </a>
                    </div>
                  )}
                  {appointment.customer_email && (
                    <div className="truncate">
                      <a href={`mailto:${appointment.customer_email}`} className="text-primary underline">
                        {appointment.customer_email}
                      </a>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5 text-xs">
                  {getTypeBadge(appointment.appointment_type)}
                  {appointment.companies?.name && (
                    <Badge variant="outline">{appointment.companies.name}</Badge>
                  )}
                  {getInvitationBadge(appointment)}
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <Button size="sm" variant="outline" onClick={() => handleEdit(appointment.id)}>
                    <Pencil className="h-3.5 w-3.5 mr-1" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!appointment.customer_phone && !appointment.customer_email}
                    onClick={() => setInvitationTarget(appointment)}
                  >
                    <Send className="h-3.5 w-3.5 mr-1" /> Invite
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setSubmissionTarget(appointment)}>
                    <Eye className="h-3.5 w-3.5 mr-1" /> Submission
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigate(`/admin/site-profiles/new?appointmentId=${appointment.id}`)}
                  >
                    <ClipboardList className="h-3.5 w-3.5 mr-1" /> Profile
                  </Button>
                  <WeInstalledButton appt={appointment} small />
                  {appointment.status === "open" && (
                    <>
                      <StartAppointmentMenu appointmentId={appointment.id} small />
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-emerald-600 text-emerald-700 hover:bg-emerald-50 col-span-2"
                        disabled={confirmMutation.isPending}
                        onClick={() => confirmMutation.mutate(appointment)}
                      >
                        <CheckCircle className="h-3.5 w-3.5 mr-1" />
                        {appointment.confirmed_at ? "Re-notify" : "Confirm & Notify"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => closeAppointment(appointment)}
                      >
                        <CheckCircle className="h-3.5 w-3.5 mr-1" /> Close
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setCancelTarget(appointment)}
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" /> Cancel
                      </Button>
                    </>
                  )}
                  {appointment.status === "closed" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="col-span-2"
                      onClick={() =>
                        updateStatusMutation.mutate({ id: appointment.id, status: "open", customerName: appointment.customer_name })
                      }
                    >
                      <Clock className="h-3.5 w-3.5 mr-1" /> Reopen
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1}
            >
              First
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Next
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage === totalPages}
            >
              Last
            </Button>
          </div>
        </div>
      )}

      <SendInvitationDialog
        appointment={invitationTarget}
        open={!!invitationTarget}
        onOpenChange={(v) => {
          if (!v) {
            setInvitationTarget(null);
            queryClient.invalidateQueries({ queryKey: ["booking_invitations_for_appointments"] });
          }
        }}
      />

      <SubmissionDetailsDialog
        open={!!submissionTarget}
        onOpenChange={(v) => !v && setSubmissionTarget(null)}
        appointment={submissionTarget}
        invitation={submissionTarget ? getInvitationFor(submissionTarget) : null}
      />

      <CloseAppointmentDialog
        open={!!closeTarget}
        onOpenChange={(v) => !v && setCloseTarget(null)}
        appointment={closeTarget}
      />

      <CancelAppointmentDialog
        open={!!cancelTarget}
        onOpenChange={(v) => !v && setCancelTarget(null)}
        appointment={cancelTarget}
      />
    </div>
  );
}

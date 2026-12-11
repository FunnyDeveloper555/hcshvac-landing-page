CREATE TABLE public.field_service_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_number text UNIQUE,
  report_type text NOT NULL DEFAULT 'field' CHECK (report_type IN ('job_notes','field','inspection','escalation','transfer')),
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES public.customer_registrations(id) ON DELETE SET NULL,
  customer jsonb NOT NULL DEFAULT '{}'::jsonb,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  photos jsonb NOT NULL DEFAULT '[]'::jsonb,
  internal_notes text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','completed')),
  completed_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX field_service_reports_appointment_idx ON public.field_service_reports (appointment_id);
CREATE INDEX field_service_reports_customer_idx ON public.field_service_reports (customer_id);
CREATE INDEX field_service_reports_company_idx ON public.field_service_reports (company_id);
CREATE INDEX field_service_reports_created_idx ON public.field_service_reports (created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.field_service_reports TO authenticated;
GRANT ALL ON public.field_service_reports TO service_role;
ALTER TABLE public.field_service_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage field service reports" ON public.field_service_reports FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.generate_field_service_report_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE yr text := to_char(now(), 'YY'); seq int;
BEGIN
  IF NEW.report_number IS NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('field_service_report_number'));
    SELECT COALESCE(MAX(NULLIF(substring(report_number from 'FSR' || yr || '(\d+)$'), '')::int), 0) + 1
      INTO seq FROM public.field_service_reports WHERE report_number ~ ('FSR' || yr || '\d+$');
    NEW.report_number := public.work_item_prefix(NEW.company_id) || '-FSR' || yr || lpad(seq::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.generate_field_service_report_number() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER field_service_reports_number BEFORE INSERT ON public.field_service_reports
  FOR EACH ROW EXECUTE FUNCTION public.generate_field_service_report_number();
CREATE TRIGGER field_service_reports_updated_at BEFORE UPDATE ON public.field_service_reports
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE POLICY "Staff delete appointment files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'appointment-files' AND public.is_staff(auth.uid()));
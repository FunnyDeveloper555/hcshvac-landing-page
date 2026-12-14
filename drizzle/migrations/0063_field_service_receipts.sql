CREATE TABLE public.field_service_receipts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), receipt_number text UNIQUE,
 company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
 appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
 customer_id uuid REFERENCES public.customer_registrations(id) ON DELETE SET NULL,
 customer jsonb NOT NULL DEFAULT '{}'::jsonb, data jsonb NOT NULL DEFAULT '{}'::jsonb,
 items jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(items) = 'array'),
 internal_notes text, status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','completed')),
 completed_at timestamptz, created_by uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.field_service_receipts TO authenticated;
GRANT ALL ON public.field_service_receipts TO service_role;
ALTER TABLE public.field_service_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage field service receipts" ON public.field_service_receipts FOR ALL TO authenticated USING ((select public.is_staff((select auth.uid())))) WITH CHECK ((select public.is_staff((select auth.uid()))));
CREATE INDEX field_service_receipts_appointment_idx ON public.field_service_receipts(appointment_id);
CREATE INDEX field_service_receipts_customer_idx ON public.field_service_receipts(customer_id);
CREATE INDEX field_service_receipts_company_idx ON public.field_service_receipts(company_id);
CREATE INDEX field_service_receipts_created_idx ON public.field_service_receipts(created_at DESC);
CREATE FUNCTION public.generate_field_service_receipt_number() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE yr text := to_char(now(),'YY'); seq integer;
BEGIN
 IF NEW.receipt_number IS NULL THEN
  PERFORM pg_advisory_xact_lock(hashtext('field_service_receipt_number'));
  SELECT COALESCE(MAX(substring(receipt_number from 'FSC' || yr || '([0-9]+)$')::integer),0)+1 INTO seq FROM public.field_service_receipts WHERE receipt_number ~ ('FSC' || yr || '[0-9]+$');
  NEW.receipt_number := public.work_item_prefix(NEW.company_id) || '-FSC' || yr || lpad(seq::text,4,'0');
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.generate_field_service_receipt_number() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER field_service_receipts_number BEFORE INSERT ON public.field_service_receipts FOR EACH ROW EXECUTE FUNCTION public.generate_field_service_receipt_number();
CREATE TRIGGER field_service_receipts_updated BEFORE UPDATE ON public.field_service_receipts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
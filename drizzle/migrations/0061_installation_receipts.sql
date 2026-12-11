CREATE TABLE public.installation_receipts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), receipt_number text UNIQUE,
 company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
 appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
 customer_id uuid REFERENCES public.customer_registrations(id) ON DELETE SET NULL,
 customer jsonb NOT NULL DEFAULT '{}'::jsonb,
 data jsonb NOT NULL DEFAULT '{}'::jsonb,
 items jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(items) = 'array'),
 units jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(units) = 'array'),
 internal_notes text, status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','completed')),
 completed_at timestamptz, created_by uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.installation_receipts TO authenticated;
GRANT ALL ON public.installation_receipts TO service_role;
ALTER TABLE public.installation_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage installation receipts" ON public.installation_receipts FOR ALL TO authenticated USING ((select public.is_staff((select auth.uid())))) WITH CHECK ((select public.is_staff((select auth.uid()))));
CREATE INDEX installation_receipts_appointment_idx ON public.installation_receipts(appointment_id);
CREATE INDEX installation_receipts_customer_idx ON public.installation_receipts(customer_id);
CREATE INDEX installation_receipts_company_idx ON public.installation_receipts(company_id);
CREATE INDEX installation_receipts_created_idx ON public.installation_receipts(created_at DESC);
CREATE FUNCTION public.generate_installation_receipt_number() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE yr text := to_char(now(),'YY'); seq integer;
BEGIN
 IF NEW.receipt_number IS NULL THEN
  PERFORM pg_advisory_xact_lock(hashtext('installation_receipt_number'));
  SELECT COALESCE(MAX(substring(receipt_number from 'IRC' || yr || '([0-9]+)$')::integer),0)+1 INTO seq FROM public.installation_receipts WHERE receipt_number ~ ('IRC' || yr || '[0-9]+$');
  NEW.receipt_number := public.work_item_prefix(NEW.company_id) || '-IRC' || yr || lpad(seq::text,4,'0');
 END IF;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.generate_installation_receipt_number() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER installation_receipts_number BEFORE INSERT ON public.installation_receipts FOR EACH ROW EXECUTE FUNCTION public.generate_installation_receipt_number();
CREATE TRIGGER installation_receipts_updated BEFORE UPDATE ON public.installation_receipts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
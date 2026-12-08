
CREATE TABLE public.service_estimates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  estimate_number text UNIQUE,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES public.customer_registrations(id) ON DELETE SET NULL,
  customer jsonb NOT NULL DEFAULT '{}'::jsonb,
  header jsonb NOT NULL DEFAULT '{}'::jsonb,
  equipment jsonb NOT NULL DEFAULT '{}'::jsonb,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  chosen_option text,
  deposit numeric,
  customer_notes text,
  internal jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'draft',
  public_token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  sent_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX service_estimates_appointment_idx ON public.service_estimates (appointment_id);
CREATE INDEX service_estimates_customer_idx ON public.service_estimates (customer_id);
CREATE INDEX service_estimates_company_idx ON public.service_estimates (company_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.service_estimates TO authenticated;
GRANT ALL ON public.service_estimates TO service_role;
ALTER TABLE public.service_estimates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage service estimates" ON public.service_estimates FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.generate_service_estimate_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE yr text := to_char(now(), 'YY'); seq int;
BEGIN
  IF NEW.estimate_number IS NULL THEN
    SELECT COALESCE(MAX(NULLIF(substring(estimate_number from 'SRE' || yr || '(\d+)$'), '')::int), 0) + 1
      INTO seq FROM public.service_estimates WHERE estimate_number ~ ('SRE' || yr || '\d+$');
    NEW.estimate_number := public.work_item_prefix(NEW.company_id) || '-SRE' || yr || lpad(seq::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER service_estimates_number BEFORE INSERT ON public.service_estimates
  FOR EACH ROW EXECUTE FUNCTION public.generate_service_estimate_number();
CREATE TRIGGER service_estimates_updated_at BEFORE UPDATE ON public.service_estimates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Customer-safe read by emailed link: never returns the internal (cost / vendor) section.
CREATE OR REPLACE FUNCTION public.get_service_estimate(_token uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'estimate_number', e.estimate_number, 'customer', e.customer, 'header', e.header,
    'equipment', e.equipment, 'options', e.options, 'chosen_option', e.chosen_option,
    'deposit', e.deposit, 'customer_notes', e.customer_notes, 'status', e.status,
    'sent_at', e.sent_at, 'created_at', e.created_at, 'updated_at', e.updated_at,
    'company', (SELECT jsonb_build_object(
        'name', c.name, 'slug', c.slug, 'logo_url', c.logo_url, 'phone', c.company_phone,
        'email', c.company_email_primary, 'tagline', c.website_tagline, 'primary_color', c.primary_color,
        'address', concat_ws(', ', NULLIF(c.company_address, ''), NULLIF(c.company_city, ''),
                   NULLIF(concat_ws(' ', c.company_state, c.company_zip_code), '')))
      FROM public.companies c WHERE c.id = e.company_id)
  )
  FROM public.service_estimates e
  WHERE e.public_token = _token AND (e.status <> 'draft' OR public.is_staff(auth.uid()))
$$;
GRANT EXECUTE ON FUNCTION public.get_service_estimate(uuid) TO anon, authenticated;

CREATE TABLE public.vendor_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL REFERENCES public.vendors(id) ON DELETE CASCADE,
  name text NOT NULL,
  city text,
  state text,
  phone text,
  email text,
  website text,
  manager text,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX vendor_locations_vendor_idx ON public.vendor_locations (vendor_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendor_locations TO authenticated;
GRANT ALL ON public.vendor_locations TO service_role;
ALTER TABLE public.vendor_locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage vendor locations" ON public.vendor_locations FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

CREATE TABLE public.sourcing_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  service_estimate_id uuid REFERENCES public.service_estimates(id) ON DELETE CASCADE,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  vendor_id uuid REFERENCES public.vendors(id) ON DELETE SET NULL,
  vendor_name text NOT NULL,
  line_id text,
  part jsonb NOT NULL DEFAULT '{}'::jsonb,
  ticket jsonb NOT NULL DEFAULT '{}'::jsonb,
  requester jsonb NOT NULL DEFAULT '{}'::jsonb,
  sent_via text,
  sent_at timestamptz,
  status text NOT NULL DEFAULT 'pending',
  response jsonb,
  responded_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sourcing_requests_estimate_idx ON public.sourcing_requests (service_estimate_id);
CREATE INDEX sourcing_requests_vendor_idx ON public.sourcing_requests (vendor_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sourcing_requests TO authenticated;
GRANT ALL ON public.sourcing_requests TO service_role;
ALTER TABLE public.sourcing_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage sourcing requests" ON public.sourcing_requests FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));

-- Installation agreement additions
ALTER TABLE public.installation_agreements
  ADD COLUMN we_will jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN first_year jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN bid_number text;

CREATE OR REPLACE FUNCTION public.generate_agreement_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE yr text := to_char(now(), 'YY'); seq int;
BEGIN
  IF NEW.agreement_number IS NULL THEN
    SELECT COALESCE(MAX(NULLIF(substring(agreement_number from 'AGR' || yr || '(\d+)$'), '')::int), 0) + 1
      INTO seq FROM public.installation_agreements WHERE agreement_number ~ ('AGR' || yr || '\d+$');
    NEW.agreement_number := public.work_item_prefix(NEW.company_id) || '-AGR' || yr || lpad(seq::text, 4, '0');
  END IF;
  IF NEW.bid_number IS NULL THEN
    SELECT COALESCE(MAX(NULLIF(substring(bid_number from 'BID' || yr || '(\d+)$'), '')::int), 0) + 1
      INTO seq FROM public.installation_agreements WHERE bid_number ~ ('BID' || yr || '\d+$');
    NEW.bid_number := public.work_item_prefix(NEW.company_id) || '-BID' || yr || lpad(seq::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.get_installation_agreement(_token uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'agreement_number', a.agreement_number, 'estimate_number', a.estimate_number, 'bid_number', a.bid_number,
    'service_call_number', a.service_call_number,
    'customer_name', a.customer_name, 'customer_phone', a.customer_phone, 'customer_email', a.customer_email,
    'customer_street', a.customer_street, 'customer_city_state_zip', a.customer_city_state_zip,
    'identifies_as', a.identifies_as, 'start_date', a.start_date, 'start_time', a.start_time,
    'expected_completion_date', a.expected_completion_date, 'multiple_suppliers', a.multiple_suppliers,
    'installers', a.installers, 'needs', a.needs, 'we_will', a.we_will, 'first_year', a.first_year,
    'manufacturers', a.manufacturers,
    'scope', a.scope, 'terms', a.terms, 'closing_statement', a.closing_statement, 'rep_name', a.rep_name,
    'status', a.status, 'sent_at', a.sent_at, 'signed_at', a.signed_at, 'signed_name', a.signed_name,
    'created_at', a.created_at, 'updated_at', a.updated_at,
    'company', (SELECT jsonb_build_object(
        'name', c.name, 'slug', c.slug, 'logo_url', c.logo_url, 'phone', c.company_phone,
        'email', c.company_email_primary, 'tagline', c.website_tagline, 'primary_color', c.primary_color,
        'address', concat_ws(', ', NULLIF(c.company_address, ''), NULLIF(c.company_city, ''),
                   NULLIF(concat_ws(' ', c.company_state, c.company_zip_code), '')))
      FROM public.companies c WHERE c.id = a.company_id)
  )
  FROM public.installation_agreements a
  WHERE a.public_token = _token
    AND (a.status IN ('sent','signed') OR public.is_staff(auth.uid()))
$$;

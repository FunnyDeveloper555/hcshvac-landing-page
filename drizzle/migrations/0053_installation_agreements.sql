ALTER TABLE public.brands ADD COLUMN IF NOT EXISTS warranty_registration_url text;

UPDATE public.brands b SET warranty_registration_url = v.url
FROM (VALUES
  ('Amana', 'https://www.amana-hac.com/product-registration'),
  ('Goodman', 'https://www.goodmanmfg.com/product-registration'),
  ('Daikin', 'https://daikincomfort.com/product-registration'),
  ('Bryant', 'https://www.bryant.com/en/us/service-support/product-registration/'),
  ('Carrier', 'https://www.carrier.com/residential/en/us/service-support/product-registration/'),
  ('Trane', 'https://www.trane.com/residential/en/resources/warranty-and-registration/'),
  ('American Standard', 'https://www.americanstandardair.com/resources/warranty-and-registration/')
) AS v(name, url)
WHERE b.name = v.name AND b.warranty_registration_url IS NULL;

CREATE TABLE public.installation_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_number text UNIQUE,
  company_id uuid REFERENCES public.companies(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES public.customer_registrations(id) ON DELETE SET NULL,
  estimate_id uuid REFERENCES public.product_estimates(id) ON DELETE SET NULL,
  estimate_number text,
  service_call_number text,
  appointment_id uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
  customer_name text NOT NULL DEFAULT '',
  customer_phone text,
  customer_email text,
  customer_street text,
  customer_city_state_zip text,
  identifies_as text,
  start_date date,
  start_time text,
  expected_completion_date date,
  multiple_suppliers boolean NOT NULL DEFAULT false,
  installers jsonb NOT NULL DEFAULT '[]'::jsonb,
  needs jsonb NOT NULL DEFAULT '[]'::jsonb,
  manufacturers jsonb NOT NULL DEFAULT '[]'::jsonb,
  scope text,
  terms text,
  closing_statement text,
  rep_name text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','signed')),
  public_token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  sent_at timestamptz,
  signed_at timestamptz,
  signed_name text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.installation_agreements TO authenticated;
GRANT ALL ON public.installation_agreements TO service_role;

ALTER TABLE public.installation_agreements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff manage installation agreements" ON public.installation_agreements
  FOR ALL TO authenticated
  USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

CREATE INDEX installation_agreements_created_idx ON public.installation_agreements (created_at DESC);
CREATE INDEX installation_agreements_customer_idx ON public.installation_agreements (customer_id);

CREATE OR REPLACE FUNCTION public.generate_agreement_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE yr text := to_char(now(), 'YY'); seq int;
BEGIN
  IF NEW.agreement_number IS NULL THEN
    SELECT COALESCE(MAX(NULLIF(substring(agreement_number from 'AGR' || yr || '(\d+)$'), '')::int), 0) + 1
      INTO seq FROM public.installation_agreements WHERE agreement_number ~ ('AGR' || yr || '\d+$');
    NEW.agreement_number := public.work_item_prefix(NEW.company_id) || '-AGR' || yr || lpad(seq::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER installation_agreements_number BEFORE INSERT ON public.installation_agreements
  FOR EACH ROW EXECUTE FUNCTION public.generate_agreement_number();
CREATE TRIGGER installation_agreements_updated_at BEFORE UPDATE ON public.installation_agreements
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Customer-facing read by private link: only sent/signed agreements (staff may preview drafts).
CREATE OR REPLACE FUNCTION public.get_installation_agreement(_token uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'agreement_number', a.agreement_number, 'estimate_number', a.estimate_number,
    'service_call_number', a.service_call_number,
    'customer_name', a.customer_name, 'customer_phone', a.customer_phone, 'customer_email', a.customer_email,
    'customer_street', a.customer_street, 'customer_city_state_zip', a.customer_city_state_zip,
    'identifies_as', a.identifies_as, 'start_date', a.start_date, 'start_time', a.start_time,
    'expected_completion_date', a.expected_completion_date, 'multiple_suppliers', a.multiple_suppliers,
    'installers', a.installers, 'needs', a.needs, 'manufacturers', a.manufacturers,
    'scope', a.scope, 'terms', a.terms, 'closing_statement', a.closing_statement, 'rep_name', a.rep_name,
    'status', a.status, 'sent_at', a.sent_at, 'signed_at', a.signed_at, 'signed_name', a.signed_name,
    'created_at', a.created_at,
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

CREATE OR REPLACE FUNCTION public.sign_installation_agreement(_token uuid, _name text, _identifies_as text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE nm text := btrim(coalesce(_name, '')); st text;
BEGIN
  IF length(nm) < 2 OR length(nm) > 120 THEN
    RAISE EXCEPTION 'Please type your full name to sign.';
  END IF;
  UPDATE public.installation_agreements
     SET status = 'signed', signed_at = now(), signed_name = nm,
         identifies_as = COALESCE(NULLIF(left(btrim(coalesce(_identifies_as, '')), 120), ''), identifies_as)
   WHERE public_token = _token AND status = 'sent'
   RETURNING status INTO st;
  IF st IS NULL THEN
    SELECT status INTO st FROM public.installation_agreements WHERE public_token = _token;
    IF st IS NULL OR st = 'draft' THEN RAISE EXCEPTION 'This agreement link is not valid.'; END IF;
  END IF;
  RETURN st;
END $$;

REVOKE EXECUTE ON FUNCTION public.get_installation_agreement(uuid) FROM public;
REVOKE EXECUTE ON FUNCTION public.sign_installation_agreement(uuid, text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.get_installation_agreement(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.sign_installation_agreement(uuid, text, text) TO anon, authenticated, service_role;
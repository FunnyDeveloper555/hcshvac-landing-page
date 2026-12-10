ALTER TABLE public.service_estimates
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_name text;

CREATE OR REPLACE FUNCTION public.get_service_estimate(_token uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'estimate_number', e.estimate_number, 'kind', e.kind, 'customer', e.customer, 'header', e.header,
    'equipment', e.equipment, 'options', e.options, 'chosen_option', e.chosen_option,
    'deposit', e.deposit, 'customer_notes', e.customer_notes, 'status', e.status,
    'sent_at', e.sent_at, 'approved_at', e.approved_at, 'approved_name', e.approved_name,
    'created_at', e.created_at, 'updated_at', e.updated_at,
    'company', (SELECT jsonb_build_object(
        'name', c.name, 'slug', c.slug, 'logo_url', c.logo_url, 'phone', c.company_phone,
        'email', c.company_email_primary, 'tagline', c.website_tagline, 'primary_color', c.primary_color,
        'address', concat_ws(', ', NULLIF(c.company_address, ''), NULLIF(c.company_city, ''),
                   NULLIF(concat_ws(' ', c.company_state, c.company_zip_code), '')))
      FROM public.companies c WHERE c.id = e.company_id)
  )
  FROM public.service_estimates e
  WHERE e.public_token = _token AND (e.status <> 'draft' OR public.is_staff(auth.uid()))
$function$;

CREATE OR REPLACE FUNCTION public.approve_service_estimate(_token uuid, _name text, _option text DEFAULT NULL)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  nm text := btrim(coalesce(_name, ''));
  r public.service_estimates%ROWTYPE;
  opt text := NULLIF(btrim(coalesce(_option, '')), '');
  n int;
BEGIN
  IF length(nm) < 2 OR length(nm) > 120 THEN
    RAISE EXCEPTION 'Please type your full name to approve.';
  END IF;
  SELECT * INTO r FROM public.service_estimates WHERE public_token = _token FOR UPDATE;
  IF NOT FOUND OR r.status = 'draft' THEN
    RAISE EXCEPTION 'This estimate link is not valid.';
  END IF;
  IF r.status = 'approved' THEN RETURN 'approved'; END IF;
  IF r.status <> 'sent' THEN
    RAISE EXCEPTION 'This estimate can no longer be approved online. Please call us.';
  END IF;
  n := jsonb_array_length(coalesce(r.options, '[]'::jsonb));
  IF n = 0 THEN RAISE EXCEPTION 'This estimate has nothing to approve yet. Please call us.'; END IF;
  IF opt IS NULL AND n = 1 THEN opt := r.options -> 0 ->> 'id'; END IF;
  IF opt IS NULL OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(r.options) o WHERE o ->> 'id' = opt) THEN
    RAISE EXCEPTION 'Please choose the option you want before approving.';
  END IF;
  UPDATE public.service_estimates
     SET status = 'approved', approved_at = now(), approved_name = nm, chosen_option = opt
   WHERE id = r.id;
  RETURN 'approved';
END $function$;

REVOKE ALL ON FUNCTION public.approve_service_estimate(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_service_estimate(uuid, text, text) TO anon, authenticated, service_role;
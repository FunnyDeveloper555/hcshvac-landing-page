CREATE OR REPLACE FUNCTION public.submit_website_request(
  _company_slug text, _request_type text, _name text, _phone text,
  _address text DEFAULT NULL, _zip text DEFAULT NULL, _product text DEFAULT NULL,
  _date date DEFAULT NULL, _time text DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  cid uuid;
  new_id uuid;
  clean_phone text := left(btrim(coalesce(_phone, '')), 40);
  clean_name text := left(btrim(coalesce(_name, '')), 120);
  is_booking boolean := lower(coalesce(_request_type, '')) = 'booking';
BEGIN
  IF clean_name = '' OR length(regexp_replace(clean_phone, '\D', '', 'g')) < 7 THEN
    RAISE EXCEPTION 'Name and phone are required';
  END IF;
  SELECT id INTO cid FROM public.companies WHERE slug = _company_slug AND coalesce(is_active, true);
  IF cid IS NULL THEN RAISE EXCEPTION 'Unknown company'; END IF;
  IF (SELECT count(*) FROM public.appointments
      WHERE customer_phone = clean_phone AND created_at > now() - interval '1 hour') >= 5 THEN
    RAISE EXCEPTION 'Too many requests, please call us';
  END IF;

  INSERT INTO public.appointments (
    company_id, customer_name, customer_phone, customer_address,
    appointment_type, status, scheduled_date, scheduled_time, visit_type, notes
  ) VALUES (
    cid, clean_name, clean_phone,
    nullif(left(btrim(concat_ws(' ', nullif(btrim(coalesce(_address, '')), ''), nullif(btrim(coalesce(_zip, '')), ''))), 300), ''),
    'residential'::public.appointment_type, 'open'::public.appointment_status,
    CASE WHEN is_booking AND _date IS NOT NULL AND _date >= current_date THEN _date ELSE current_date END,
    CASE WHEN is_booking AND nullif(btrim(coalesce(_time, '')), '') IS NOT NULL THEN left(btrim(_time), 40) ELSE 'To be scheduled' END,
    CASE WHEN is_booking THEN 'Website install booking' ELSE 'Website quote request' END,
    left(concat_ws(E'\n',
      CASE WHEN is_booking THEN 'Requested from the website product page — confirm the date and time with the customer.'
           ELSE 'Quote requested from the website — call the customer to schedule.' END,
      CASE WHEN nullif(btrim(coalesce(_product, '')), '') IS NOT NULL THEN 'Product: ' || btrim(_product) END,
      CASE WHEN nullif(btrim(coalesce(_zip, '')), '') IS NOT NULL THEN 'ZIP: ' || btrim(_zip) END), 2000)
  ) RETURNING id INTO new_id;
  RETURN new_id;
END; $$;

REVOKE ALL ON FUNCTION public.submit_website_request(text, text, text, text, text, text, text, date, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_website_request(text, text, text, text, text, text, text, date, text) TO anon, authenticated, service_role;
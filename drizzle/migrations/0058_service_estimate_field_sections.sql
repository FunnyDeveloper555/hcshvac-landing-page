ALTER TABLE public.service_estimates ADD COLUMN IF NOT EXISTS field jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.get_service_estimate(_token uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'estimate_number', e.estimate_number, 'kind', e.kind, 'customer', e.customer, 'header', e.header,
    'equipment', e.equipment, 'options', e.options, 'chosen_option', e.chosen_option, 'field', e.field,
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
ALTER TABLE public.installation_agreements ADD COLUMN IF NOT EXISTS guidelines jsonb;
COMMENT ON COLUMN public.installation_agreements.guidelines IS 'Snapshot of editable installation warranty, cancellation and electronic-parts clauses; null preserves legacy signed documents.';
CREATE OR REPLACE FUNCTION public.get_installation_agreement(_token uuid)
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public
AS $function$
 SELECT jsonb_build_object(
 'agreement_number',a.agreement_number,'estimate_number',a.estimate_number,'bid_number',a.bid_number,'service_call_number',a.service_call_number,
 'customer_name',a.customer_name,'customer_phone',a.customer_phone,'customer_email',a.customer_email,'customer_street',a.customer_street,'customer_city_state_zip',a.customer_city_state_zip,
 'identifies_as',a.identifies_as,'start_date',a.start_date,'start_time',a.start_time,'expected_completion_date',a.expected_completion_date,'multiple_suppliers',a.multiple_suppliers,
 'installers',a.installers,'needs',a.needs,'we_will',a.we_will,'first_year',a.first_year,'manufacturers',a.manufacturers,
 'scope',a.scope,'terms',a.terms,'closing_statement',a.closing_statement,'guidelines',a.guidelines,'rep_name',a.rep_name,
 'status',a.status,'sent_at',a.sent_at,'signed_at',a.signed_at,'signed_name',a.signed_name,'created_at',a.created_at,'updated_at',a.updated_at,
 'company',(SELECT jsonb_build_object('name',c.name,'slug',c.slug,'logo_url',c.logo_url,'phone',c.company_phone,'email',c.company_email_primary,'tagline',c.website_tagline,'primary_color',c.primary_color,
 'address',concat_ws(', ',NULLIF(c.company_address,''),NULLIF(c.company_city,''),NULLIF(concat_ws(' ',c.company_state,c.company_zip_code),''))) FROM public.companies c WHERE c.id=a.company_id))
 FROM public.installation_agreements a WHERE a.public_token=_token AND (a.status IN ('sent','signed') OR public.is_staff(auth.uid()))
$function$;
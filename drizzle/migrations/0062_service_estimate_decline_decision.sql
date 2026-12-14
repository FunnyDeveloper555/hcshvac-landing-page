ALTER TABLE public.service_estimates ADD COLUMN declined_at timestamptz, ADD COLUMN declined_name text;
CREATE OR REPLACE FUNCTION public.decline_service_estimate(_token uuid, _name text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.service_estimates%ROWTYPE; nm text := btrim(coalesce(_name,''));
BEGIN
 IF length(nm)<2 OR length(nm)>120 THEN RAISE EXCEPTION 'Please type your full name.'; END IF;
 SELECT * INTO r FROM public.service_estimates WHERE public_token=_token FOR UPDATE;
 IF NOT FOUND OR r.status='draft' THEN RAISE EXCEPTION 'This estimate link is not valid.'; END IF;
 IF r.status='declined' THEN RETURN 'declined'; END IF;
 IF r.status<>'sent' THEN RAISE EXCEPTION 'This estimate already has a decision. Please call us.'; END IF;
 UPDATE public.service_estimates SET status='declined',declined_at=now(),declined_name=nm,approved_at=NULL,approved_name=NULL,chosen_option=NULL WHERE id=r.id;
 RETURN 'declined';
END $$;
REVOKE ALL ON FUNCTION public.decline_service_estimate(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.decline_service_estimate(uuid,text) TO anon,authenticated;
CREATE OR REPLACE FUNCTION public.get_service_estimate(_token uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT jsonb_build_object(
 'estimate_number',e.estimate_number,'kind',e.kind,'customer',e.customer,'header',e.header,'equipment',e.equipment,'options',e.options,'chosen_option',e.chosen_option,'field',e.field,
 'deposit',e.deposit,'customer_notes',e.customer_notes,'status',e.status,'sent_at',e.sent_at,'approved_at',e.approved_at,'approved_name',e.approved_name,'declined_at',e.declined_at,'declined_name',e.declined_name,'created_at',e.created_at,'updated_at',e.updated_at,
 'company',(SELECT jsonb_build_object('name',c.name,'slug',c.slug,'logo_url',c.logo_url,'phone',c.company_phone,'email',c.company_email_primary,'tagline',c.website_tagline,'primary_color',c.primary_color,'address',concat_ws(', ',NULLIF(c.company_address,''),NULLIF(c.company_city,''),NULLIF(concat_ws(' ',c.company_state,c.company_zip_code),''))) FROM public.companies c WHERE c.id=e.company_id))
 FROM public.service_estimates e WHERE e.public_token=_token AND (e.status<>'draft' OR public.is_staff(auth.uid()))
$$;
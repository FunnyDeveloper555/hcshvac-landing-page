CREATE TABLE public.estimate_part_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL CHECK (kind IN ('repair', 'installation')),
  category text NOT NULL,
  category_order int NOT NULL DEFAULT 0,
  name text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kind, category, name)
);
CREATE INDEX estimate_part_options_kind_idx ON public.estimate_part_options (kind, category_order, sort_order);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.estimate_part_options TO authenticated;
GRANT ALL ON public.estimate_part_options TO service_role;
ALTER TABLE public.estimate_part_options ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage estimate part options" ON public.estimate_part_options FOR ALL TO authenticated
  USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER estimate_part_options_updated_at BEFORE UPDATE ON public.estimate_part_options
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.estimate_part_options (kind, category, category_order, name, sort_order)
SELECT c.kind, c.category, c.ord, p.name, p.ord::int
FROM (VALUES
  ('repair', 1, 'Air Conditioning', ARRAY['Capacitor (Start)','Capacitor (Start/Run)','Breaker (Electrical Panel)','Fan Motor','Reversing Valve','Heating Element','Filter Dryer','Compressor','3/8" SVC Valve','3/4" SVC Valve','7/8" SVC Valve','R22 Freon','R410a Freon','R32','R454b','Refrigerant (Other)','Leveling Pad','Mounting Brackets','Mounting Bricks','Disconnect Box','Contactor Relay','Control Board','Timer Board','Body Part/Panel']),
  ('installation', 1, 'Air Conditioning', ARRAY['Capacitor (Start)','Capacitor (Start/Run)','Breaker (Electrical Panel)','Fan Motor','Reversing Valve','Heating Element','Filter Dryer','Compressor','3/8" SVC Valve','3/4" SVC Valve','7/8" SVC Valve','R22 Freon','Line Set 3/8"','Line Set 3/4"','Line Set 7/8"','Tubing Insulation','Leveling Pad','Mounting Brackets','Mounting Bricks','Disconnect Box','Pea Gravel (Bag)','Crushed Stone (Bag)','Sand (Bag)','Body Part/Panel'])
) c(kind, ord, category, parts)
CROSS JOIN LATERAL unnest(c.parts) WITH ORDINALITY p(name, ord);

INSERT INTO public.estimate_part_options (kind, category, category_order, name, sort_order)
SELECT k.kind, c.category, c.ord, p.name, p.ord::int
FROM (VALUES ('repair'), ('installation')) k(kind)
CROSS JOIN (VALUES
  (2, 'Furnace', ARRAY['Blower Motor','Capacitor','Control Board','Flame Sensor','Ignitor (Carbide)','Ignitor (Nitride)','Ignitor (Spark)','Gas Valve','Limit Switch','Roll Out Switch','Draft Motor','Trap (Condensate)','Thermal Couple','Transformer','Fan Control Relay']),
  (3, 'Air Handler', ARRAY['Blower Motor','Control Board','Transformer']),
  (4, 'Boiler/Water Heater', ARRAY['Pressure Valve 15psi','Pressure Valve 30psi','Pressure Valve 150psi','Circulation Pump','Back Flow Preventer','Auto Feeder','Gas Valve (H2O Htr)','3/4" Tank Drain Valve','Heating Elements (H2O Htr)','Sequencer','Transformer','Fan Control Relay','Aqua Stat Relay','Low Water Cut Off']),
  (5, 'Special Order Parts', ARRAY['Wiring Harness','Blower Housing','Condensate Trap','Flue Assembly','Heat Exchanger']),
  (6, 'Air Quality Equipment/Parts', ARRAY['Furnace Filter','Humidifier Filter','U.V Bulb','Humidifier','U.V Light','Thermostat/s','Dehumidifier'])
) c(ord, category, parts)
CROSS JOIN LATERAL unnest(c.parts) WITH ORDINALITY p(name, ord);

ALTER TABLE public.service_estimates ADD COLUMN kind text NOT NULL DEFAULT 'repair' CHECK (kind IN ('repair', 'installation'));

CREATE OR REPLACE FUNCTION public.generate_service_estimate_number()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE yr text := to_char(now(), 'YY'); seq int;
  code text := CASE WHEN NEW.kind = 'installation' THEN 'INE' ELSE 'SRE' END;
BEGIN
  IF NEW.estimate_number IS NULL THEN
    SELECT COALESCE(MAX(NULLIF(substring(estimate_number from code || yr || '(\d+)$'), '')::int), 0) + 1
      INTO seq FROM public.service_estimates WHERE estimate_number ~ (code || yr || '\d+$');
    NEW.estimate_number := public.work_item_prefix(NEW.company_id) || '-' || code || yr || lpad(seq::text, 4, '0');
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.get_service_estimate(_token uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'estimate_number', e.estimate_number, 'kind', e.kind, 'customer', e.customer, 'header', e.header,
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
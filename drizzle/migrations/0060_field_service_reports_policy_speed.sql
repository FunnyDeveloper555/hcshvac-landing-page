DROP POLICY "Staff manage field service reports" ON public.field_service_reports;
CREATE POLICY "Staff manage field service reports" ON public.field_service_reports FOR ALL TO authenticated
  USING ((select public.is_staff((select auth.uid())))) WITH CHECK ((select public.is_staff((select auth.uid()))));
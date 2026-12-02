DO $$
DECLARE def text;
BEGIN
  def := pg_get_functiondef('public.submit_website_request(text, text, text, text, text, text, text, date, text)'::regprocedure);
  def := replace(def, 'left(btrim(_time), 40)', 'left(btrim(_time), 80)');
  EXECUTE def;
END $$;
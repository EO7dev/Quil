-- Supabase default privileges may grant anon EXECUTE independently of PUBLIC.
revoke execute on function public.create_project(text, text, integer, jsonb),
  public.append_project_ops(text, bigint, jsonb, jsonb) from public, anon;
grant execute on function public.create_project(text, text, integer, jsonb),
  public.append_project_ops(text, bigint, jsonb, jsonb) to authenticated;

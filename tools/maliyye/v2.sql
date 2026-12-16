-- Maliyyə v2: Yalçın müəllim təsdiqləyir (maliyye_tesdiq), Mahirə xanım yekun yoxlayır (maliyye_admin), Forma 2 aktları
create or replace function public.fin_role() returns text language sql stable security definer set search_path=public as $$
  select case
    when exists(select 1 from lux_profiles p where p.user_id=auth.uid() and (p.is_admin or p.perms && array['dev','sys'])) then 'admin'
    when exists(select 1 from lux_profiles p where p.user_id=auth.uid() and p.perms && array['maliyye_tesdiq']) then 'approver'
    when exists(select 1 from lux_profiles p where p.user_id=auth.uid() and p.perms && array['maliyye_admin']) then 'checker'
    when exists(select 1 from lux_profiles p where p.user_id=auth.uid() and p.perms && array['maliyye']) then 'user'
    else null end $$;
alter table fin_invoices add column if not exists doc_type text not null default 'qaime';
alter table fin_invoices add column if not exists contractor text;
alter table fin_invoices add column if not exists issued_by text;
alter table fin_invoices add column if not exists contract_no text;
alter table fin_invoices add column if not exists checked_by uuid;
alter table fin_invoices add column if not exists checked_at timestamptz;
alter table fin_invoices add column if not exists check_note text;
alter table fin_invoices add column if not exists category text;
alter table fin_invoices add column if not exists paid boolean not null default false;
alter table fin_invoices drop constraint if exists fin_invoices_status_check;
alter table fin_invoices add constraint fin_invoices_status_check check (status in ('reading','draft','sent','approved','checked','rejected'));
alter table fin_invoices drop constraint if exists fin_invoices_doc_check;
alter table fin_invoices add constraint fin_invoices_doc_check check (doc_type in ('qaime','forma2'));

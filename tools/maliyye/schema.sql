-- Maliyyə: qaimələr (Hüseyn şəkil çəkir, AI oxuyur, Mahirə təsdiqləyir)
create or replace function public.fin_role() returns text language sql stable security definer set search_path=public as $$
  select case
    when exists(select 1 from lux_profiles p where p.user_id=auth.uid() and (p.is_admin or p.perms && array['maliyye_admin','dev','sys'])) then 'admin'
    when exists(select 1 from lux_profiles p where p.user_id=auth.uid() and p.perms && array['maliyye']) then 'user'
    else null end $$;

create table if not exists public.fin_projects(
  id serial primary key, name text not null unique, sort int default 0, active boolean default true);
insert into fin_projects(name,sort) values ('LUX Residence',1),('Nizami City',2),('LUX Tikinti',3),('Baş Ofis',4),('Digər',9) on conflict do nothing;

create table if not exists public.fin_invoices(
  id bigserial primary key,
  created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid(),
  project text,
  supplier text, supplier_voen text, inv_no text, inv_date date,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(14,2), vat numeric(14,2), total numeric(14,2),
  currency text not null default 'AZN',
  photos text[] not null default '{}',
  status text not null default 'reading' check (status in ('reading','draft','sent','approved','rejected')),
  ai_model text, ai_warn text[] default '{}', ai_raw jsonb,
  note text, mgr_note text,
  sent_at timestamptz, approved_by uuid, approved_at timestamptz,
  updated_at timestamptz default now(),
  deleted_at timestamptz
);
create index if not exists fin_inv_status on fin_invoices(status) where deleted_at is null;
create index if not exists fin_inv_date on fin_invoices(inv_date);

alter table fin_invoices enable row level security;
alter table fin_projects enable row level security;
drop policy if exists fin_proj_r on fin_projects;
create policy fin_proj_r on fin_projects for select using (fin_role() is not null);
drop policy if exists fin_proj_w on fin_projects;
create policy fin_proj_w on fin_projects for all using (fin_role()='admin') with check (fin_role()='admin');

drop policy if exists fin_inv_r on fin_invoices;
create policy fin_inv_r on fin_invoices for select using (fin_role()='admin' or (fin_role()='user' and created_by=auth.uid()));
drop policy if exists fin_inv_i on fin_invoices;
create policy fin_inv_i on fin_invoices for insert with check (fin_role() is not null and created_by=auth.uid());
drop policy if exists fin_inv_u on fin_invoices;
create policy fin_inv_u on fin_invoices for update using (fin_role()='admin' or (created_by=auth.uid() and status in ('reading','draft','rejected')));

create or replace function public.fin_inv_guard() returns trigger language plpgsql security definer set search_path=public as $$
begin
  new.updated_at:=now();
  if auth.uid() is null then return new; end if; -- server (AI funksiyası)
  if fin_role()='admin' then
    if new.status='approved' and old.status<>'approved' then new.approved_by:=auth.uid(); new.approved_at:=now(); end if;
    return new; end if;
  if new.status not in ('reading','draft','sent') then raise exception 'Bu statusu yalnız maliyyə təyin edə bilər'; end if;
  new.approved_by:=old.approved_by; new.approved_at:=old.approved_at; new.mgr_note:=old.mgr_note; new.created_by:=old.created_by; new.deleted_at:=old.deleted_at;
  if new.status='sent' and old.status<>'sent' then new.sent_at:=now(); end if;
  return new; end $$;
drop trigger if exists fin_inv_guard on fin_invoices;
create trigger fin_inv_guard before update on fin_invoices for each row execute function fin_inv_guard();
drop trigger if exists sys_audit on fin_invoices;
create trigger sys_audit after insert or update or delete on fin_invoices for each row execute function sys_audit_fn();

insert into storage.buckets(id,name,public) values ('maliyye','maliyye',false) on conflict (id) do nothing;
drop policy if exists fin_obj_i on storage.objects;
create policy fin_obj_i on storage.objects for insert to authenticated with check (bucket_id='maliyye' and fin_role() is not null and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists fin_obj_r on storage.objects;
create policy fin_obj_r on storage.objects for select to authenticated using (bucket_id='maliyye' and (fin_role()='admin' or (storage.foldername(name))[1]=auth.uid()::text));

-- icazələr: Hüseyn — göndərən; Mahirə və Yalçın — maliyyə paneli
update lux_profiles set perms=array(select distinct unnest(perms||array['maliyye'])) where user_id='41167c67-7a78-4284-899a-cbd789958669';
update lux_profiles set perms=array(select distinct unnest(perms||array['maliyye','maliyye_admin'])) where user_id in ('43f92edd-efcb-412c-b6d9-192713cb99de','178aca3c-f978-4332-9984-99852cafdac5');

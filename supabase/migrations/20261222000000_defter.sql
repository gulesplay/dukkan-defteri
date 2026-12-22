-- Ortak defter. Tablolar dışarıya kapalıdır; tek giriş, dükkân kodunu isteyen aşağıdaki işlevlerdir.
create schema if not exists defter;
revoke all on schema defter from public;

create table if not exists defter.dukkan (
  id uuid primary key default gen_random_uuid(),
  ad text not null default '',
  kod bytea not null unique,               -- kodun kendisi değil, sha256 özeti
  kanal uuid not null default gen_random_uuid(),
  ver bigint not null default 0,
  acilis timestamptz not null default now());
create table if not exists defter.satir (
  dukkan uuid not null references defter.dukkan on delete cascade,
  a text not null, v jsonb not null, sil boolean not null default false, ver bigint not null,
  primary key (dukkan, a));
create index if not exists satir_ver on defter.satir (dukkan, ver);
create table if not exists defter.cihaz (
  dukkan uuid not null references defter.dukkan on delete cascade,
  id uuid not null, ad text not null default '', son bigint not null default 0, gorulme timestamptz not null default now(),
  primary key (dukkan, id));
-- Her değişikliğin izi. Yanlışlıkla silinen bir şey buradan bulunabilir.
create table if not exists defter.gecmis (
  no bigint generated always as identity primary key,
  dukkan uuid not null references defter.dukkan on delete cascade,
  a text not null, p jsonb, s smallint not null, kim text, z timestamptz not null default now());

alter table defter.dukkan enable row level security;
alter table defter.satir enable row level security;
alter table defter.cihaz enable row level security;
alter table defter.gecmis enable row level security;

create or replace function defter.ozet(kod text) returns bytea language sql immutable set search_path = '' as
$$ select pg_catalog.sha256(pg_catalog.convert_to(kod, 'UTF8')) $$;

create or replace function public.defter_var() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from defter.dukkan) $$;

-- Yalnız hiç dükkân yokken çalışır; sonradan başkası bu adreste defter açamaz.
create or replace function public.defter_kur(kod text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if kod !~ '^[A-HJKMNP-TV-Z2-9]{12}$' then raise exception 'KOD'; end if;
  lock table defter.dukkan in exclusive mode;
  if exists (select 1 from defter.dukkan) then raise exception 'VAR'; end if;
  insert into defter.dukkan (kod) values (defter.ozet(kod));
end $$;

-- Cihazdaki değişiklikleri yazar, o cihazın görmediklerini geri verir.
-- p_liste: [{no, a, p, s}]  s: 0 alan düzelt, 1 sil, 2 bütün olarak yaz
create or replace function public.defter_esit(p_kod text, p_cihaz uuid, p_ad text, p_ver bigint, p_liste jsonb default '[]')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d defter.dukkan; c defter.cihaz; o jsonb; yeni bigint; sonno bigint; satirlar jsonb; enson bigint; adet int;
begin
  select * into d from defter.dukkan where kod = defter.ozet(p_kod);
  if not found then raise exception 'KOD'; end if;
  if jsonb_array_length(p_liste) > 500 or length(p_liste::text) > 2000000 then raise exception 'COK'; end if;

  if jsonb_array_length(p_liste) > 0 then
    -- Dükkân satırı kilitlenir: iki cihaz aynı anda yazarsa sırayla işlenir.
    select * into d from defter.dukkan where id = d.id for update;
    insert into defter.cihaz (dukkan, id, ad) values (d.id, p_cihaz, left(p_ad, 40)) on conflict do nothing;
    select * into c from defter.cihaz where dukkan = d.id and id = p_cihaz;
    yeni := d.ver; sonno := c.son;
    for o in select e from jsonb_array_elements(p_liste) e loop
      continue when (o->>'no')::bigint <= sonno;   -- cevabı kaybolup yeniden gönderilen
      sonno := (o->>'no')::bigint; yeni := yeni + 1;
      if length(o->>'a') > 60 then raise exception 'COK'; end if;
      insert into defter.gecmis (dukkan, a, p, s, kim) values (d.id, o->>'a', o->'p', (o->>'s')::smallint, left(p_ad, 40));
      if (o->>'s')::int = 1 then
        update defter.satir set sil = true, ver = yeni where dukkan = d.id and a = o->>'a';
      elsif (o->>'s')::int = 2 then
        insert into defter.satir (dukkan, a, v, ver) values (d.id, o->>'a', jsonb_strip_nulls(o->'p'), yeni)
        on conflict (dukkan, a) do update set v = excluded.v, sil = false, ver = excluded.ver;
      else
        insert into defter.satir (dukkan, a, v, ver) values (d.id, o->>'a', jsonb_strip_nulls(o->'p'), yeni)
        on conflict (dukkan, a) do update set v = jsonb_strip_nulls(defter.satir.v || (o->'p')), ver = excluded.ver;
      end if;
    end loop;
    if yeni > d.ver then
      update defter.dukkan set ver = yeni where id = d.id;
      perform realtime.send('{}'::jsonb, 'degisti', d.kanal::text, false);
    end if;
    update defter.cihaz set son = sonno, ad = left(p_ad, 40), gorulme = now() where dukkan = d.id and id = p_cihaz;
  else
    insert into defter.cihaz (dukkan, id, ad) values (d.id, p_cihaz, left(p_ad, 40))
    on conflict (dukkan, id) do update set ad = excluded.ad, gorulme = now()
    where defter.cihaz.gorulme < now() - interval '1 minute' or defter.cihaz.ad <> excluded.ad;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('a', t.a, 'v', t.v, 's', t.sil) order by t.ver), '[]'), max(t.ver), count(*)
    into satirlar, enson, adet
    from (select * from defter.satir where dukkan = d.id and ver > p_ver order by ver limit 1500) t;
  return jsonb_build_object('ver', coalesce(enson, p_ver), 'kanal', d.kanal, 'satirlar', satirlar, 'dahasi', adet = 1500);
end $$;

create or replace function public.defter_cihazlar(p_kod text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare d uuid;
begin
  select id into d from defter.dukkan where kod = defter.ozet(p_kod);
  if d is null then raise exception 'KOD'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'ad', ad, 'z', gorulme) order by gorulme desc), '[]') from defter.cihaz where dukkan = d);
end $$;

-- Telefon kaybolursa: yeni kod verilir, eski kodu bilen cihazlar dışarıda kalır.
create or replace function public.defter_kod(p_kod text, p_yeni text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_yeni !~ '^[A-HJKMNP-TV-Z2-9]{12}$' then raise exception 'KOD'; end if;
  update defter.dukkan set kod = defter.ozet(p_yeni), kanal = gen_random_uuid() where kod = defter.ozet(p_kod);
  if not found then raise exception 'KOD'; end if;
end $$;

revoke all on function defter.ozet(text) from public;
do $$ declare f text; begin
  foreach f in array array['defter_var()', 'defter_kur(text)', 'defter_esit(text,uuid,text,bigint,jsonb)', 'defter_cihazlar(text)', 'defter_kod(text,text)'] loop
    execute 'revoke all on function public.' || f || ' from public';
    execute 'grant execute on function public.' || f || ' to anon';
  end loop;
end $$;

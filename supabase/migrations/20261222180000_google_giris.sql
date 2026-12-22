-- Dükkân kodunun yerine Google hesabı. Kişi bir kez Google ile girer, cihazına kendine özel bir anahtar yazılır.
-- Defteri yalnız defter.uye listesindeki hesaplar açar.
create table if not exists defter.uye (
  dukkan uuid not null references defter.dukkan on delete cascade,
  eposta text not null check (eposta = lower(btrim(eposta)) and length(eposta) <= 254),
  sahip boolean not null default false, eklendi timestamptz not null default now(),
  primary key (dukkan, eposta));
create unique index if not exists uye_eposta on defter.uye (eposta);
alter table defter.uye enable row level security;
alter table defter.cihaz add column if not exists anahtar bytea unique, add column if not exists eposta text;

drop function if exists public.defter_var();
drop function if exists public.defter_kur(text);
drop function if exists public.defter_kod(text, text);
drop function if exists public.defter_cihazlar(text);
drop function if exists public.defter_esit(text, uuid, text, bigint, jsonb);
alter table defter.dukkan alter column kod drop not null;
update defter.dukkan set kod = null;

-- Anahtarın cihazı; kişi listeden çıkarıldıysa anahtarı da geçmez.
create or replace function defter.bul(p_anahtar text) returns defter.cihaz language sql stable set search_path = '' as $$
  select c from defter.cihaz c join defter.uye u on u.dukkan = c.dukkan and u.eposta = c.eposta where c.anahtar = defter.ozet(p_anahtar) $$;

create or replace function defter.sahip(p_anahtar text) returns uuid language plpgsql stable set search_path = '' as $$
declare c defter.cihaz := defter.bul(p_anahtar);
begin
  if c.id is null then raise exception 'KOD'; end if;
  if not exists (select 1 from defter.uye where dukkan = c.dukkan and eposta = c.eposta and sahip) then raise exception 'SAHIP'; end if;
  return c.dukkan;
end $$;

-- Google ile girmiş kişinin cihazını deftere bağlar.
create or replace function public.defter_giris(p_cihaz uuid, p_anahtar text, p_ad text) returns void language plpgsql security definer set search_path = '' as $$
declare e text; d uuid;
begin
  if p_anahtar !~ '^[0-9a-f]{64}$' then raise exception 'KOD'; end if;
  select lower(btrim(i.identity_data->>'email')) into e from auth.identities i
    where i.user_id = auth.uid() and i.provider = 'google' and (i.identity_data->>'email_verified')::boolean limit 1;
  select dukkan into d from defter.uye where eposta = e;
  if d is null then raise exception 'UYE'; end if;
  insert into defter.cihaz (dukkan, id, ad, anahtar, eposta) values (d, p_cihaz, left(p_ad, 40), defter.ozet(p_anahtar), e)
  on conflict (dukkan, id) do update set ad = excluded.ad, anahtar = excluded.anahtar, eposta = excluded.eposta, gorulme = now();
end $$;

-- Cihazdaki değişiklikleri yazar, o cihazın görmediklerini geri verir.
-- p_liste: [{no, a, p, s}]  s: 0 alan düzelt, 1 sil, 2 bütün olarak yaz
create or replace function public.defter_esit(p_anahtar text, p_ad text, p_ver bigint, p_liste jsonb default '[]')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d defter.dukkan; c defter.cihaz := defter.bul(p_anahtar); o jsonb; yeni bigint; sonno bigint; satirlar jsonb; enson bigint; adet int;
begin
  if c.id is null then raise exception 'KOD'; end if;
  select * into d from defter.dukkan where id = c.dukkan;
  if jsonb_array_length(p_liste) > 500 or length(p_liste::text) > 2000000 then raise exception 'COK'; end if;

  if jsonb_array_length(p_liste) > 0 then
    -- Dükkân satırı kilitlenir: iki cihaz aynı anda yazarsa sırayla işlenir.
    select * into d from defter.dukkan where id = d.id for update;
    select * into c from defter.cihaz where dukkan = d.id and id = c.id;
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
    update defter.cihaz set son = sonno, ad = left(p_ad, 40), gorulme = now() where dukkan = d.id and id = c.id;
  elsif c.gorulme < now() - interval '1 minute' or c.ad <> left(p_ad, 40) then
    update defter.cihaz set ad = left(p_ad, 40), gorulme = now() where dukkan = d.id and id = c.id;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('a', t.a, 'v', t.v, 's', t.sil) order by t.ver), '[]'), max(t.ver), count(*)
    into satirlar, enson, adet
    from (select * from defter.satir where dukkan = d.id and ver > p_ver order by ver limit 1500) t;
  return jsonb_build_object('ver', coalesce(enson, p_ver), 'kanal', d.kanal, 'satirlar', satirlar, 'dahasi', adet = 1500);
end $$;

-- Ayarlar ekranı: girebilen hesaplar ve cihazları
create or replace function public.defter_kisiler(p_anahtar text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c defter.cihaz := defter.bul(p_anahtar);
begin
  if c.id is null then raise exception 'KOD'; end if;
  return jsonb_build_object(
    'sahip', (select sahip from defter.uye where dukkan = c.dukkan and eposta = c.eposta), 'ben', c.eposta,
    'uye', (select jsonb_agg(jsonb_build_object('e', eposta, 's', sahip) order by sahip desc, eklendi) from defter.uye where dukkan = c.dukkan),
    'cihaz', (select jsonb_agg(jsonb_build_object('id', id, 'ad', ad, 'e', eposta, 'z', gorulme) order by gorulme desc) from defter.cihaz where dukkan = c.dukkan and anahtar is not null));
end $$;

create or replace function public.defter_kisi_ekle(p_anahtar text, p_eposta text) returns void language plpgsql security definer set search_path = '' as $$
declare d uuid := defter.sahip(p_anahtar); e text := lower(btrim(p_eposta));
begin
  if e !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' or length(e) > 254 then raise exception 'ADRES'; end if;
  if (select count(*) from defter.uye where dukkan = d) >= 20 then raise exception 'COK'; end if;
  insert into defter.uye (dukkan, eposta) values (d, e) on conflict do nothing;
end $$;

-- Kişiyi ya da tek cihazı çıkarır. Kanal da değişir, çıkan cihaz haber alamaz.
create or replace function public.defter_cikar(p_anahtar text, p_eposta text default null, p_cihaz uuid default null) returns void language plpgsql security definer set search_path = '' as $$
declare d uuid := defter.sahip(p_anahtar); e text := lower(btrim(p_eposta));
begin
  if exists (select 1 from defter.uye where dukkan = d and eposta = e and sahip) then raise exception 'SAHIP'; end if;
  delete from defter.uye where dukkan = d and eposta = e;
  update defter.cihaz set anahtar = null where dukkan = d and (eposta = e or id = p_cihaz);
  update defter.dukkan set kanal = gen_random_uuid() where id = d;
end $$;

revoke all on function defter.ozet(text), defter.bul(text), defter.sahip(text) from public;
do $$ declare f text; begin
  foreach f in array array['defter_esit(text,text,bigint,jsonb)', 'defter_kisiler(text)', 'defter_kisi_ekle(text,text)', 'defter_cikar(text,text,uuid)'] loop
    execute 'revoke all on function public.' || f || ' from public';
    execute 'grant execute on function public.' || f || ' to anon';
  end loop;
end $$;
revoke all on function public.defter_giris(uuid, text, text) from public, anon;
grant execute on function public.defter_giris(uuid, text, text) to authenticated;

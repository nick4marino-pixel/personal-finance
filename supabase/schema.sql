-- Money Hub sync: a blind store for end-to-end encrypted records.
-- Run once in your Supabase project: Dashboard → SQL Editor → New query → paste → Run.
--
-- The server never sees your data or your keys. It only stores:
--   * a household ID and a hash of an access token (derived on your devices from the household key),
--   * your passphrase-locked copy of the household key (useless without the passphrase),
--   * encrypted records with opaque IDs and edit timestamps.
-- The tables have row-level security on and NO policies, so the public anon key cannot read or
-- write them directly. Everything goes through the functions below, which check the token.

create table if not exists public.mh_households (
  id uuid primary key,
  token_hash text not null,
  wrapped_key text not null,          -- household key locked with the passphrase (PBKDF2 + AES-GCM)
  created_at timestamptz not null default now()
);

create table if not exists public.mh_records (
  household_id uuid not null references public.mh_households(id) on delete cascade,
  id text not null,                   -- HMAC of the record's kind and ID: reveals nothing
  hlc text not null,                  -- hybrid logical clock of the last edit (sortable text)
  nonce text not null,
  ciphertext text not null,
  seq bigserial,
  primary key (household_id, id)
);
create index if not exists mh_records_seq on public.mh_records (household_id, seq);

alter table public.mh_households enable row level security;
alter table public.mh_records enable row level security;
revoke all on public.mh_households, public.mh_records from anon, authenticated;

create or replace function public.mh_hash(token text) returns text
language sql immutable as $$ select encode(sha256(convert_to(token, 'UTF8')), 'hex') $$;

create or replace function public.mh_check(hid uuid, token text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from mh_households where id = hid and token_hash = mh_hash(token)) then
    raise exception 'Money Hub: wrong household or key' using errcode = '28000';
  end if;
end $$;

-- Create a household (first device).
create or replace function public.mh_create(hid uuid, token text, wrapped text) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into mh_households (id, token_hash, wrapped_key) values (hid, mh_hash(token), wrapped);
end $$;

-- Passphrase-locked household key, so a device can join with household code + passphrase.
create or replace function public.mh_wrapped(hid uuid) returns text
language sql security definer set search_path = public as $$
  select wrapped_key from mh_households where id = hid
$$;

-- Send changes. A record only replaces the stored one if its edit is newer (last edit wins).
create or replace function public.mh_push(hid uuid, token text, records jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  perform mh_check(hid, token);
  if jsonb_array_length(records) > 2000 then raise exception 'Money Hub: too many records in one push'; end if;
  for r in select * from jsonb_array_elements(records) loop
    insert into mh_records as m (household_id, id, hlc, nonce, ciphertext)
    values (hid, r->>'id', r->>'hlc', r->>'nonce', r->>'ciphertext')
    on conflict (household_id, id) do update
      set hlc = excluded.hlc, nonce = excluded.nonce, ciphertext = excluded.ciphertext,
          seq = nextval(pg_get_serial_sequence('public.mh_records', 'seq'))
      where excluded.hlc > m.hlc;
  end loop;
  return coalesce((select max(seq) from mh_records where household_id = hid), 0);
end $$;

-- Fetch changes after a cursor (server sequence number, never device time).
create or replace function public.mh_pull(hid uuid, token text, since bigint)
returns table (id text, hlc text, nonce text, ciphertext text, seq bigint)
language plpgsql security definer set search_path = public as $$
begin
  perform mh_check(hid, token);
  return query select m.id, m.hlc, m.nonce, m.ciphertext, m.seq from mh_records m
    where m.household_id = hid and m.seq > since order by m.seq limit 1000;
end $$;

-- Change the passphrase (needs the current access token).
create or replace function public.mh_rewrap(hid uuid, token text, wrapped text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform mh_check(hid, token);
  update mh_households set wrapped_key = wrapped where id = hid;
end $$;

grant execute on function public.mh_create(uuid, text, text), public.mh_wrapped(uuid),
  public.mh_push(uuid, text, jsonb), public.mh_pull(uuid, text, bigint),
  public.mh_rewrap(uuid, text, text) to anon;
revoke execute on function public.mh_check(uuid, text) from anon, authenticated, public;

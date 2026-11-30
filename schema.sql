-- Gordex Studio — banco de dados (Supabase). Rode UMA vez em SQL Editor → New query → Run.

create table if not exists public.docs (
  collection text not null,
  id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

create table if not exists public.perfis (
  email text primary key,
  papel text not null check (papel in ('admin', 'recepcao'))
);

-- papel de quem está logado
create or replace function public.meu_papel() returns text
language sql stable security definer set search_path = public as $$
  select papel from public.perfis where lower(email) = lower(auth.jwt() ->> 'email')
$$;

-- mescla recursiva de JSON (usada nas atualizações parciais)
create or replace function public.jmerge(a jsonb, b jsonb) returns jsonb
language plpgsql immutable as $$
declare k text; v jsonb; r jsonb := coalesce(a, '{}'::jsonb);
begin
  if jsonb_typeof(b) <> 'object' or jsonb_typeof(r) <> 'object' then return b; end if;
  for k, v in select * from jsonb_each(b) loop
    if jsonb_typeof(v) = 'object' and v ? '__delete__' then r := r - k;
    elsif jsonb_typeof(v) = 'object' and jsonb_typeof(r -> k) = 'object' then r := jsonb_set(r, array[k], public.jmerge(r -> k, v));
    else r := jsonb_set(r, array[k], v);
    end if;
  end loop;
  return r;
end $$;

create or replace function public.merge_doc(p_coll text, p_id text, p_patch jsonb) returns boolean
language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  update public.docs set data = public.jmerge(data, p_patch), updated_at = now()
   where collection = p_coll and id = p_id;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- segurança por linha
alter table public.docs enable row level security;
alter table public.perfis enable row level security;

drop policy if exists perfis_proprio on public.perfis;
create policy perfis_proprio on public.perfis for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));

drop policy if exists docs_admin on public.docs;
create policy docs_admin on public.docs for all to authenticated
  using (public.meu_papel() = 'admin') with check (public.meu_papel() = 'admin');

drop policy if exists docs_recepcao_ler on public.docs;
create policy docs_recepcao_ler on public.docs for select to authenticated
  using (public.meu_papel() = 'recepcao' and collection in ('planos', 'turmas', 'produtos', 'presencas'));

drop policy if exists docs_recepcao_presenca_ins on public.docs;
create policy docs_recepcao_presenca_ins on public.docs for insert to authenticated
  with check (public.meu_papel() = 'recepcao' and collection = 'presencas');

drop policy if exists docs_recepcao_presenca_upd on public.docs;
create policy docs_recepcao_presenca_upd on public.docs for update to authenticated
  using (public.meu_papel() = 'recepcao' and collection = 'presencas')
  with check (public.meu_papel() = 'recepcao' and collection = 'presencas');

-- a recepção vê apenas nome, apelido, status, modalidades, professores e plano (sem CPF, saúde, endereço ou financeiro)
create or replace view public.alunos_recepcao as
  select id, jsonb_strip_nulls(jsonb_build_object(
    'nome', data -> 'nome', 'apelido', data -> 'apelido', 'status', data -> 'status',
    'modalidades', data -> 'modalidades', 'professores', data -> 'professores', 'planoId', data -> 'planoId',
    'dataInicio', data -> 'dataInicio', 'pausas', data -> 'pausas')) as data
  from public.docs
  where collection = 'alunos' and public.meu_papel() in ('admin', 'recepcao');

revoke all on public.docs, public.perfis, public.alunos_recepcao from anon;
grant select, insert, update, delete on public.docs to authenticated;
grant select on public.perfis, public.alunos_recepcao to authenticated;
grant execute on function public.merge_doc(text, text, jsonb) to authenticated;
revoke execute on function public.merge_doc(text, text, jsonb) from anon;

-- atualização em tempo real
alter publication supabase_realtime add table public.docs;

-- QUEM PODE ENTRAR
insert into public.perfis (email, papel) values
  ('ingriddaralima@gmail.com', 'admin'),
  ('ctgordex@gmail.com', 'admin'),
  ('gordex.studio@gmail.com', 'admin')
on conflict (email) do update set papel = excluded.papel;

-- Para a recepção (quando tiver o e-mail), rode depois:
-- insert into public.perfis (email, papel) values ('EMAIL_DA_RECEPCAO', 'recepcao')
-- on conflict (email) do update set papel = excluded.papel;

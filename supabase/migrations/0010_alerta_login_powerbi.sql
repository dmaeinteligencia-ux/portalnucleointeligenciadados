-- Alerta de login do Power BI.
-- A extensão do navegador "Portal do Núcleo - Entrar no Power BI" (pasta extensao-powerbi) avisa o portal
-- quando o Power BI pede login de novo e a entrada automática não resolve (sessão Microsoft expirada).
-- O portal chama esta função, que registra em "verificacoes" com o slug 'powerbi-login' e aparece na tela Saúde.
-- Qualquer conta autorizada pode registrar, inclusive a da TV (perfil Apresentação), mas só por esta função:
-- a tabela continua sem permissão de escrita direta. Pode ser reaplicada sem problema.
create or replace function public.registrar_login_powerbi(p_situacao text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  ultima record;
begin
  if not public.is_autorizado() then raise exception 'não autorizado'; end if;
  if p_situacao not in ('fora', 'ok') then raise exception 'situação inválida: %', p_situacao; end if;

  select situacao, em into ultima from public.verificacoes
    where slug = 'powerbi-login' order by em desc limit 1;

  -- "ok" só fecha um alerta aberto; "fora" repetido só a cada 30 min (várias telas avisam ao mesmo tempo)
  if p_situacao = 'ok' and (not found or ultima.situacao = 'ok') then return; end if;
  if p_situacao = 'fora' and found and ultima.situacao = 'fora' and ultima.em > now() - interval '30 minutes' then return; end if;

  insert into public.verificacoes (slug, situacao, detalhe) values (
    'powerbi-login', p_situacao,
    case p_situacao
      when 'fora' then 'o Power BI desconectou a conta Microsoft no navegador de ' || coalesce(public.email_atual(), 'conta desconhecida')
        || ' e a entrada automática não resolveu: entre à mão com a senha e marque "Manter conectado"'
      else 'login do Power BI voltou a funcionar no navegador de ' || coalesce(public.email_atual(), 'conta desconhecida')
    end);
end $$;

revoke all on function public.registrar_login_powerbi(text) from public, anon;
grant execute on function public.registrar_login_powerbi(text) to authenticated;

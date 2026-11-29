import { Bell, CalendarDays, CheckCheck, ListTodo, Megaphone, Plus, UserRound, UsersRound, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router';
import { GraficoBarras } from '@/components/Graficos';
import { BotaoLink } from '@/components/ui/Botao';
import { Cartao, CartaoComTitulo } from '@/components/ui/Cartao';
import { Selo } from '@/components/ui/Selo';
import { formatarData, formatarMesCurto, hojeISO, noPeriodo, periodoAtual, tempoRelativo, ultimosPeriodos } from '@/lib/formatacao';
import { situacaoDemanda, tomCadastro, tomDemanda } from '@/lib/regras';
import { usePode, useUsuarioAtual } from '@/store/acesso';
import { useDados } from '@/store/dados';

export default function Painel() {
  const membros = useDados((s) => s.membros);
  const grupos = useDados((s) => s.grupos);
  const comunicados = useDados((s) => s.comunicados);
  const demandas = useDados((s) => s.demandas);
  const notificacoes = useDados((s) => s.notificacoes);
  const usuarios = useDados((s) => s.usuarios);
  const marcarComoLida = useDados((s) => s.marcarComoLida);
  const usuario = useUsuarioAtual();
  const podeCriarMembro = usePode('membros', 'criar');
  const podeCriarDemanda = usePode('demandas', 'criar');
  const veMembros = usePode('membros', 'visualizar');
  const veGrupos = usePode('grupos', 'visualizar');
  const veDemandas = usePode('demandas', 'visualizar');
  const veComunicados = usePode('comunicados', 'visualizar');

  const periodo = periodoAtual();
  const ativos = membros.filter((m) => m.situacao === 'Ativo').length;
  const novos = membros.filter((m) => noPeriodo(m.criadoEm, periodo)).length;
  const gruposAtivos = grupos.filter((g) => g.situacao === 'Ativo');
  const publicados = comunicados.filter((c) => c.situacao === 'Publicado');
  const pendentes = demandas.filter((d) => d.situacao !== 'Concluída');
  const atrasadas = pendentes.filter((d) => situacaoDemanda(d) === 'Atrasada').length;
  const concluidas = demandas.filter((d) => d.situacao === 'Concluída').length;
  const taxaConclusao = demandas.length ? Math.round(concluidas / demandas.length * 100) : 0;
  const prazos = [...pendentes].sort((a, b) => {
    const atrasoA = situacaoDemanda(a) === 'Atrasada' ? 0 : 1;
    const atrasoB = situacaoDemanda(b) === 'Atrasada' ? 0 : 1;
    return atrasoA - atrasoB || (a.prazo || '9999').localeCompare(b.prazo || '9999') || a.titulo.localeCompare(b.titulo);
  }).slice(0, 4);
  const evolucao = ultimosPeriodos(periodo, 6).map((p) => ({
    rotulo: formatarMesCurto(p),
    valor: membros.filter((m) => noPeriodo(m.criadoEm, p)).length,
  }));
  const gruposRecentes = [...grupos].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).slice(0, 4);
  const recentes = notificacoes.slice(0, 4);
  const data = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${hojeISO()}T12:00:00`));
  const situacoes = [
    { rotulo: 'Abertas', valor: demandas.filter((d) => situacaoDemanda(d) === 'Aberta').length, cor: 'bg-icon' },
    { rotulo: 'Em andamento', valor: demandas.filter((d) => situacaoDemanda(d) === 'Em andamento').length, cor: 'bg-primary' },
    { rotulo: 'Concluídas', valor: concluidas, cor: 'bg-success' },
    { rotulo: 'Atrasadas', valor: atrasadas, cor: 'bg-danger' },
  ];

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <div className="flex flex-col justify-between gap-4 pb-1 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 flex items-center gap-2 text-[13px] text-muted"><CalendarDays className="size-4" aria-hidden />{data}</p>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-ink">Olá, {usuario?.nome.trim().split(' ')[0] || 'bem-vindo'}.</h1>
          <p className="mt-2 text-[14px] text-muted">Veja como está a comunidade e o que precisa de atenção.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {podeCriarDemanda && <BotaoLink to="/demandas/nova" variante="secundario" icone={Plus}>Nova demanda</BotaoLink>}
          {podeCriarMembro && <BotaoLink to="/membros/novo" icone={Plus}>Novo membro</BotaoLink>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {veMembros && <Indicador rotulo="Membros ativos" valor={ativos} detalhe={`${novos} ${novos === 1 ? 'cadastro novo' : 'cadastros novos'} neste mês`} icone={UserRound} para="/membros" destaque />}
        {veGrupos && <Indicador rotulo="Grupos comunitários" valor={gruposAtivos.length} detalhe={`${grupos.length} grupos cadastrados no total`} icone={UsersRound} para="/grupos" />}
        {veDemandas && <Indicador rotulo="Demandas pendentes" valor={pendentes.length} detalhe={atrasadas ? `${atrasadas} com prazo vencido` : 'Nenhuma demanda em atraso'} icone={ListTodo} para="/demandas" alerta={atrasadas > 0} />}
        {veComunicados && <Indicador rotulo="Comunicados publicados" valor={publicados.length} detalhe={`${publicados.filter((c) => noPeriodo(c.dataPublicacao, periodo)).length} publicados neste mês`} icone={Megaphone} para="/comunicados" />}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        {veMembros && <CartaoComTitulo titulo="Crescimento da comunidade" acao={<span className="text-[13px] text-muted">Últimos 6 meses</span>}>
          <p className="mt-4 mb-2 text-[13px] text-muted">Novos membros cadastrados por mês</p>
          <GraficoBarras dados={evolucao} nomeValor="novos membros" altura={215} />
        </CartaoComTitulo>}
        {veDemandas && <CartaoComTitulo titulo="Panorama das demandas" acao={<Link to="/demandas" className="text-[13px] font-medium text-primary hover:underline">Ver demandas</Link>}>
          <div className="space-y-4 py-5">
            {situacoes.map((s) => <div key={s.rotulo}>
              <div className="mb-2 flex items-center justify-between text-[13px]"><span className="text-muted">{s.rotulo}</span><span className="font-semibold tabular-nums text-ink">{s.valor}</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-neutral-soft"><div className={`h-full rounded-full ${s.cor}`} style={{ width: `${demandas.length ? s.valor / demandas.length * 100 : 0}%` }} /></div>
            </div>)}
          </div>
          <div className="flex items-center gap-2 border-t border-line pt-3 text-[13px] text-muted"><CheckCheck className="size-4 text-success" aria-hidden />{demandas.length ? `${taxaConclusao}% das demandas foram concluídas` : 'As demandas aparecerão aqui ao serem cadastradas.'}</div>
        </CartaoComTitulo>}
      </div>

      {veDemandas && <CartaoComTitulo titulo="Prazos e prioridades" acao={<span className="text-[13px] text-muted">{pendentes.length} pendentes</span>}>
        {prazos.length === 0 ? <p className="py-7 text-[14px] text-muted">Tudo em dia. Nenhuma demanda pendente.</p> : <div className="grid divide-y divide-line lg:grid-cols-2 lg:divide-y-0">
          {prazos.map((d) => <Link key={d.id} to={`/demandas/${d.id}`} className="flex min-w-0 items-center justify-between gap-4 rounded-lg px-2 py-4 transition-colors hover:bg-subtle lg:even:border-l lg:even:border-line lg:even:pl-5 lg:odd:pr-5">
            <div className="min-w-0"><p className="truncate font-medium text-ink">{d.titulo}</p><p className="mt-1 text-[13px] text-muted">{d.codigo} · {d.prazo ? `Prazo: ${formatarData(d.prazo)}` : 'Sem prazo definido'} · Prioridade {d.prioridade.toLowerCase()}</p></div>
            <Selo tom={tomDemanda[situacaoDemanda(d)]}>{situacaoDemanda(d)}</Selo>
          </Link>)}
        </div>}
      </CartaoComTitulo>}

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        {veGrupos && <CartaoComTitulo titulo="Grupos da comunidade" acao={<Link to="/grupos" className="text-[13px] font-medium text-primary hover:underline">Ver todos</Link>}>
          {gruposRecentes.length === 0 ? <p className="py-8 text-[14px] text-muted">Nenhum grupo cadastrado.</p> : <div className="-mx-5 overflow-x-auto sm:-mx-6">
            <table className="w-full text-left text-[13px]">
              <thead className="border-b border-line bg-subtle text-muted"><tr><th className="px-6 py-3 font-medium">Grupo</th><th className="px-4 py-3 font-medium">Membros</th><th className="px-6 py-3 text-right font-medium">Situação</th></tr></thead>
              <tbody className="divide-y divide-line">{gruposRecentes.map((g) => <tr key={g.id} className="hover:bg-subtle">
                <td className="px-6 py-3"><Link to={`/grupos/${g.id}`} className="font-semibold text-ink hover:text-primary hover:underline">{g.nome}</Link><p className="mt-1 text-[12px] text-muted">{usuarios.find((u) => u.id === g.responsavelId)?.nome || 'Sem responsável'} · {g.bairro || g.municipio || 'Território não informado'}</p></td>
                <td className="px-4 py-3 tabular-nums">{g.membroIds.length}</td><td className="px-6 py-3 text-right"><Selo tom={tomCadastro(g.situacao)}>{g.situacao}</Selo></td>
              </tr>)}</tbody>
            </table>
          </div>}
        </CartaoComTitulo>}
        {veComunicados && <CartaoComTitulo titulo="Últimas atualizações" acao={<Link to="/notificacoes" aria-label="Ver todas as notificações" className="rounded-md p-1 text-muted hover:bg-page hover:text-primary"><Bell className="size-4" /></Link>}>
          {recentes.length === 0 ? <p className="py-8 text-[14px] text-muted">As atualizações da comunidade aparecerão aqui.</p> : <ul className="divide-y divide-line">
            {recentes.map((n) => <li key={n.id}><Link to={n.link} onClick={() => { if (!n.lida) void marcarComoLida(n.id); }} className="-mx-2 flex items-start gap-3 rounded-md px-2 py-3.5 hover:bg-subtle">
              <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.lida ? 'bg-line-strong' : 'bg-primary'}`} aria-label={n.lida ? 'Lida' : 'Não lida'} />
              <div className="min-w-0"><p className="text-[14px] leading-5 font-medium text-ink">{n.titulo}</p><p className="mt-1 text-[12px] text-muted">{tempoRelativo(n.criadaEm)}</p></div>
            </Link></li>)}
          </ul>}
        </CartaoComTitulo>}
      </div>
    </div>
  );
}

function Indicador({ rotulo, valor, detalhe, icone: Icone, para, destaque = false, alerta = false }: {
  rotulo: string; valor: number; detalhe: string; icone: LucideIcon; para: string; destaque?: boolean; alerta?: boolean;
}) {
  return <Link to={para} className="group block rounded-xl focus-visible:outline-primary">
    <Cartao className={`h-full p-5 transition-colors ${destaque ? 'border-primary bg-primary! text-white' : 'group-hover:border-line-strong'}`}>
      <div className="flex items-center justify-between gap-3"><p className={`text-[13px] font-medium ${destaque ? 'text-white/85' : 'text-muted'}`}>{rotulo}</p><Icone className={`size-5 shrink-0 ${destaque ? 'text-white/70' : 'text-primary/70'}`} strokeWidth={1.7} aria-hidden /></div>
      <p className={`mt-4 text-[36px] leading-none font-semibold tracking-tight tabular-nums ${destaque ? 'text-white' : 'text-ink'}`}>{valor}</p>
      <p className={`mt-3 text-[12px] ${destaque ? 'text-white/80' : alerta ? 'text-danger' : 'text-muted'}`}>{detalhe}</p>
    </Cartao>
  </Link>;
}

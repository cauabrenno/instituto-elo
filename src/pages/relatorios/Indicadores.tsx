import { clsx } from 'clsx';
import { Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { colorirCategorias, GraficoBarras, GraficoRosca, type Fatia } from '@/components/Graficos';
import { Abas } from '@/components/ui/Abas';
import { Botao } from '@/components/ui/Botao';
import { CabecalhoPagina } from '@/components/ui/CabecalhoPagina';
import { CartaoComTitulo, CartaoNumero } from '@/components/ui/Cartao';
import { MenuOpcoes } from '@/components/ui/Menus';
import type { Dados } from '@/types';
import {
  formatarMesAno,
  formatarMesCurto,
  limitesDoPeriodo,
  noPeriodo,
  opcoesDePeriodo,
  periodoAtual,
  somarMeses,
  ultimosPeriodos,
  variacaoPercentual,
} from '@/lib/formatacao';
import { BAIRROS, CATEGORIAS_DEMANDA, PRIORIDADES } from '@/lib/opcoes';
import { baixarRelatorio, type TabelaRelatorio } from '@/lib/relatorios';
import { situacaoDemanda } from '@/lib/regras';
import { useDados } from '@/store/dados';

type Aba = 'geral' | 'membros' | 'demandas';

interface Numero {
  rotulo: string;
  valor: string | number;
  detalhe?: string;
  positiva?: boolean;
}

interface Painel {
  numeros: Numero[];
  barras: { titulo: string; nome: string; sufixo?: string; dados: { rotulo: string; valor: number }[] };
  rosca: { titulo: string; nome: string; fatias: Fatia[] };
}

const contar = (itens: string[]) => {
  const mapa = new Map<string, number>();
  itens.forEach((i) => mapa.set(i, (mapa.get(i) ?? 0) + 1));
  return mapa;
};

/** Calcula os números e gráficos de cada aba para o mês escolhido. */
function montarPainel(aba: Aba, periodo: string, d: Dados): Painel {
  const anterior = somarMeses(periodo, -1);
  const fim = (p: string) => limitesDoPeriodo(p).fim;
  const meses = ultimosPeriodos(periodo, 5);
  const delta = (atual: number, antes: number) => {
    const v = variacaoPercentual(atual, antes);
    return { detalhe: v.texto, positiva: v.positiva };
  };

  const membrosAte = (p: string) => d.membros.filter((m) => m.criadoEm <= fim(p));
  const territorio = {
    titulo: 'Membros por território',
    nome: 'membros',
    fatias: colorirCategorias(BAIRROS, contar(membrosAte(periodo).map((m) => m.bairro || 'Não informado'))),
  };

  if (aba === 'geral') {
    const ativos = (p: string) => membrosAte(p).filter((m) => m.situacao === 'Ativo').length;
    const grupos = (p: string) => d.grupos.filter((g) => g.criadoEm <= fim(p) && g.situacao === 'Ativo').length;
    return {
      numeros: [
        { rotulo: 'Membros ativos', valor: ativos(periodo), ...delta(ativos(periodo), ativos(anterior)) },
        { rotulo: 'Demandas abertas', valor: d.demandas.filter((x) => x.criadaEm <= fim(periodo) && x.situacao !== 'Concluída').length },
        { rotulo: 'Comunicados publicados', valor: d.comunicados.filter((x) => x.situacao === 'Publicado' && noPeriodo(x.dataPublicacao, periodo)).length },
        { rotulo: 'Grupos ativos', valor: grupos(periodo), ...delta(grupos(periodo), grupos(anterior)) },
      ],
      barras: { titulo: 'Novos membros por mês', nome: 'novos membros', dados: meses.map((p) => ({ rotulo: formatarMesCurto(p), valor: d.membros.filter((m) => noPeriodo(m.criadoEm, p)).length })) },
      rosca: territorio,
    };
  }

  if (aba === 'membros') {
    const ate = membrosAte(periodo);
    const novos = (p: string) => d.membros.filter((m) => noPeriodo(m.criadoEm, p)).length;
    return {
      numeros: [
        { rotulo: 'Membros cadastrados', valor: ate.length },
        { rotulo: 'Ativos', valor: ate.filter((m) => m.situacao === 'Ativo').length },
        { rotulo: 'Inativos', valor: ate.filter((m) => m.situacao === 'Inativo').length },
        { rotulo: 'Novos no mês', valor: novos(periodo), ...delta(novos(periodo), novos(anterior)) },
      ],
      barras: { titulo: 'Novos membros por mês', nome: 'novos membros', dados: meses.map((p) => ({ rotulo: formatarMesCurto(p), valor: novos(p) })) },
      rosca: territorio,
    };
  }

  const demandas = d.demandas.filter((x) => x.criadaEm <= fim(periodo));
  const situacoes = demandas.map((x) => situacaoDemanda(x));
  return {
    numeros: [
      { rotulo: 'Abertas', valor: situacoes.filter((s) => s === 'Aberta').length },
      { rotulo: 'Em andamento', valor: situacoes.filter((s) => s === 'Em andamento').length },
      { rotulo: 'Concluídas', valor: situacoes.filter((s) => s === 'Concluída').length },
      { rotulo: 'Atrasadas', valor: situacoes.filter((s) => s === 'Atrasada').length },
    ],
    barras: {
      titulo: 'Demandas por categoria',
      nome: 'demandas',
      dados: CATEGORIAS_DEMANDA.map((c) => ({ rotulo: c, valor: demandas.filter((x) => x.categoria === c).length })).filter((x) => x.valor > 0),
    },
    rosca: { titulo: 'Demandas por prioridade', nome: 'demandas', fatias: colorirCategorias(PRIORIDADES, contar(demandas.map((x) => x.prioridade))) },
  };
}

const NOMES_ABA: Record<Aba, string> = {
  geral: 'Visão geral',
  membros: 'Membros',
  demandas: 'Demandas',
};

export default function Indicadores() {
  const estado = useDados();
  const [periodo, setPeriodo] = useState(periodoAtual);
  const [aba, setAba] = useState<Aba>('geral');
  const [exportando, setExportando] = useState(false);

  const painel = useMemo(() => montarPainel(aba, periodo, estado), [aba, periodo, estado]);

  const exportar = async () => {
    setExportando(true);
    try {
      const tabelas: TabelaRelatorio[] = [
        { titulo: painel.barras.titulo, colunas: ['Item', 'Valor'], linhas: painel.barras.dados.map((x) => [x.rotulo, `${x.valor}${painel.barras.sufixo ?? ''}`]) },
        { titulo: painel.rosca.titulo, colunas: ['Item', 'Quantidade'], linhas: painel.rosca.fatias.map((f) => [f.rotulo, f.valor]) },
      ];
      await baixarRelatorio(
        {
          titulo: `Indicadores · ${NOMES_ABA[aba]}`,
          periodo,
          resumo: painel.numeros.map((n) => [n.rotulo, `${n.valor}${n.detalhe ? ` (${n.detalhe})` : ''}`]),
          tabelas,
        },
        'PDF',
        `elo-indicadores-${aba}-${periodo}`,
      );
      toast.success('Relatório exportado em PDF.');
    } catch {
      toast.error('Não foi possível gerar o PDF.');
    } finally {
      setExportando(false);
    }
  };

  return (
    <>
      <CabecalhoPagina
        titulo="Relatórios e indicadores"
        subtitulo="Acompanhe os dados e gere relatórios do sistema."
        acoes={
          <>
            <MenuOpcoes rotulo={formatarMesAno(periodo)} valor={periodo} opcoes={opcoesDePeriodo()} aoMudar={setPeriodo} />
            <Botao icone={Download} onClick={exportar} disabled={exportando}>
              {exportando ? 'Gerando…' : 'Exportar relatório'}
            </Botao>
          </>
        }
      />

      <Abas<Aba>
        ativa={aba}
        aoMudar={setAba}
        itens={(Object.keys(NOMES_ABA) as Aba[]).map((id) => ({ id, rotulo: NOMES_ABA[id] }))}
      />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {painel.numeros.map((n) => (
          <CartaoNumero
            key={n.rotulo}
            numeroAcima
            rotulo={n.rotulo}
            valor={n.valor}
            detalhe={n.detalhe}
            detalheClassName={clsx(n.positiva === false ? 'text-danger' : 'text-success')}
          />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <CartaoComTitulo titulo={painel.barras.titulo}>
          <div className="pt-5">
            <GraficoBarras dados={painel.barras.dados} nomeValor={painel.barras.nome} sufixo={painel.barras.sufixo} />
          </div>
        </CartaoComTitulo>
        <CartaoComTitulo titulo={painel.rosca.titulo}>
          <div className="pt-6">
            <GraficoRosca fatias={painel.rosca.fatias} nomeValor={painel.rosca.nome} />
          </div>
        </CartaoComTitulo>
      </div>
    </>
  );
}

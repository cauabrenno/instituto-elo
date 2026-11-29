import type {
  CategoriaComunicado,
  Demanda,
  Prioridade,
  SituacaoDemandaExibida,
  SituacaoTarefa,
  TipoArquivo,
} from '@/types';
import type { TomSelo } from '@/components/ui/Selo';
import { hojeISO } from '@/lib/formatacao';

// ---------------------------------------------------------------- Cores dos selos
export const tomCadastro = (s: string): TomSelo => (s === 'Ativo' ? 'verde' : 'vermelho');

export const tomCategoriaComunicado: Record<CategoriaComunicado, TomSelo> = {
  Evento: 'azul',
  Organização: 'roxo',
  Aviso: 'laranja',
  Informativo: 'azul',
};

export const tomPrioridade: Record<Prioridade, TomSelo> = { Alta: 'vermelho', Média: 'laranja', Baixa: 'cinza' };

export const tomDemanda: Record<SituacaoDemandaExibida, TomSelo> = {
  Aberta: 'cinza',
  'Em andamento': 'azul',
  Concluída: 'verde',
  Atrasada: 'vermelho',
};

export const tomTarefa: Record<SituacaoTarefa, TomSelo> = {
  Pendente: 'cinza',
  'Em andamento': 'azul',
  Concluída: 'verde',
};

export const tomArquivo: Record<TipoArquivo, TomSelo> = { PDF: 'vermelho', XLSX: 'verde', DOCX: 'azul' };

export function tomPerfil(nome: string): TomSelo {
  if (nome === 'Administrador') return 'roxo';
  if (nome === 'Coordenador') return 'azul';
  return 'cinza';
}

// ---------------------------------------------------------------- Demandas
/** Uma demanda não concluída com prazo vencido aparece como "Atrasada". */
export function situacaoDemanda(d: Demanda, hoje = hojeISO()): SituacaoDemandaExibida {
  if (d.situacao !== 'Concluída' && d.prazo && d.prazo < hoje) return 'Atrasada';
  return d.situacao;
}

/** Percentual de tarefas concluídas (0 a 100). */
export function progressoDemanda(d: Demanda): number {
  if (d.tarefas.length === 0) return d.situacao === 'Concluída' ? 100 : 0;
  const feitas = d.tarefas.filter((t) => t.situacao === 'Concluída').length;
  return Math.round((feitas / d.tarefas.length) * 100);
}

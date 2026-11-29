// Dados fictícios para a apresentação acadêmica. Nunca copia o banco local para o GitHub.
import { writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import { inserir, PASTA_ARQUIVOS, transacao, um } from './banco.ts';
import { hojeISO } from './util.ts';

export const ACESSO_DEMONSTRACAO = { login: 'demo@institutoelo.example', senha: 'DemoElo2026!' };
export const demonstracaoAtiva = () => process.env.SESFA_DEMO !== '0';
export const demonstracaoDisponivel = () => demonstracaoAtiva() && !!um("SELECT 1 FROM usuarios WHERE id = 'demo-admin' AND email = ? AND situacao = 'Ativo'", ACESSO_DEMONSTRACAO.login);

const MEMBROS = [
  ['Francisca Pereira dos Santos', 'Jardim Esperança', 'Juazeiro do Norte'],
  ['Antônio Carlos de Lima', 'São José', 'Juazeiro do Norte'],
  ['Maria das Graças Silva', 'Centro', 'Crato'],
  ['José Ribamar Alencar', 'Vila Nova', 'Barbalha'],
  ['Ana Beatriz Nascimento', 'Parque das Flores', 'Juazeiro do Norte'],
  ['Lucas Gabriel Souza', 'Alto da Boa Vista', 'Crato'],
];
const GRUPOS = [
  { nome: 'Horta Comunitária Esperança', bairro: 'Jardim Esperança', municipio: 'Juazeiro do Norte', objetivo: 'Cultivo sustentável de hortaliças e ervas medicinais, promovendo segurança alimentar e integração comunitária.', membros: [1, 2, 5] },
  { nome: 'Coletivo Cultural Raízes do Cariri', bairro: 'Centro', municipio: 'Crato', objetivo: 'Oficinas de xilogravura, cordel, música popular e valorização do patrimônio cultural da região.', membros: [3, 5, 6] },
  { nome: 'Grupo de Convivência e Saúde da 3ª Idade', bairro: 'Vila Nova', municipio: 'Barbalha', objetivo: 'Práticas de cuidado, rodas de conversa e acolhimento para idosos da comunidade.', membros: [1, 3, 4] },
  { nome: 'Comissão de Moradores do Bairro São José', bairro: 'São José', municipio: 'Juazeiro do Norte', objetivo: 'Acompanhamento de melhorias urbanas, infraestrutura comunitária e mobilização social.', membros: [2, 4, 6] },
];
const DEMANDAS = [
  { titulo: 'Instalação de sistema de irrigação por gotejamento', categoria: 'Meio ambiente', prioridade: 'Alta', situacao: 'Em andamento', grupo: 1, prazo: 7, descricao: 'Organizar a compra de mangueiras e a instalação do sistema na horta comunitária.', tarefas: ['Levantar materiais necessários', 'Solicitar orçamentos', 'Instalar o sistema de irrigação'] },
  { titulo: 'Aquisição de materiais para oficina de xilogravura', categoria: 'Organização', prioridade: 'Média', situacao: 'Aberta', grupo: 2, prazo: 12, descricao: 'Providenciar matrizes, ferramentas, tintas e papel para o coletivo cultural.', tarefas: ['Conferir o estoque', 'Comprar materiais'] },
  { titulo: 'Iluminação e poda de árvores no entorno da praça São José', categoria: 'Infraestrutura', prioridade: 'Alta', situacao: 'Em andamento', grupo: 4, prazo: -3, descricao: 'Acompanhar a solicitação de manutenção da iluminação e poda das árvores da praça.', tarefas: ['Registrar os pontos sem iluminação', 'Encaminhar a solicitação', 'Acompanhar o atendimento'] },
  { titulo: 'Organização do kit de primeiros socorros e aferição de pressão', categoria: 'Saúde', prioridade: 'Baixa', situacao: 'Concluída', grupo: 3, prazo: -7, descricao: 'Montar o kit de primeiros socorros do grupo de convivência e conferir os equipamentos.', tarefas: ['Separar materiais do kit', 'Conferir o aparelho de pressão'] },
];
const COMUNICADOS = [
  { titulo: 'Mutirão Comunitário e Feira Solidária no Jardim Esperança', categoria: 'Evento', mensagem: 'A comunidade está convidada para o mutirão de cuidado dos espaços comuns e a feira solidária. Procure a coordenação para participar.' },
  { titulo: 'Oficina Cultural de Xilogravura na comunidade', categoria: 'Informativo', mensagem: 'O Coletivo Cultural Raízes do Cariri está organizando uma oficina de xilogravura para valorizar a cultura e o patrimônio da região.' },
  { titulo: 'Reunião de Alinhamento das Ações Comunitárias de Fim de Ano', categoria: 'Aviso', mensagem: 'Os responsáveis pelos grupos estão convidados para alinhar as próximas ações, revisar as demandas e compartilhar os resultados da comunidade.' },
];

function dataRelativa(dias: number) {
  const data = new Date(`${hojeISO()}T12:00:00`);
  data.setDate(data.getDate() + dias);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
}
function cadastroDoMes(mesesAtras: number) {
  const data = new Date(`${hojeISO()}T12:00:00`);
  data.setDate(1);
  data.setMonth(data.getMonth() - mesesAtras);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-01`;
}

/** Só preenche bancos vazios; não duplica registros nem sobrescreve cadastros existentes. */
export async function criarDadosDemonstracao(): Promise<boolean> {
  if (!demonstracaoAtiva()) return false;
  for (const tabela of ['membros', 'grupos', 'demandas', 'comunicados', 'documentos', 'usuarios']) {
    if (um(`SELECT 1 FROM ${tabela} LIMIT 1`)) return false;
  }

  const senhaHash = bcrypt.hashSync(ACESSO_DEMONSTRACAO.senha, 10);
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF();
  pdf.setFontSize(18);
  pdf.text('Instituto Elo', 20, 25);
  pdf.setFontSize(12);
  pdf.text('Plano de ações comunitárias - Demonstração', 20, 38);
  pdf.setFontSize(11);
  pdf.text(pdf.splitTextToSize('Documento fictício para avaliação do projeto. As ações incluem o cuidado da horta comunitária, a valorização da cultura do Cariri e o acompanhamento das melhorias da praça São José.', 170), 20, 55);
  pdf.text(`Data: ${hojeISO()}`, 20, 90);
  const arquivo = Buffer.from(pdf.output('arraybuffer'));
  const caminho = join(PASTA_ARQUIVOS, 'demo-documento');
  writeFileSync(caminho, arquivo);
  try {
    transacao(() => {
      for (const [id, nome, email, perfilId] of [
        ['demo-admin', 'Administrador de demonstração', ACESSO_DEMONSTRACAO.login, 'p-admin'],
        ['demo-coord', 'João — Coordenação', 'coordenacao@institutoelo.example', 'p-coord'],
        ['demo-oper', 'Maria — Operação', 'operacao@institutoelo.example', 'p-oper'],
      ]) inserir('usuarios', { id, nome, email, perfilId, senhaHash, situacao: 'Ativo', ultimoAcesso: '' });

      MEMBROS.forEach(([nome, bairro, municipio], i) => inserir('membros', {
        id: `demo-membro-${i + 1}`, codigo: String(i + 1).padStart(3, '0'), nome, bairro, municipio,
        email: `membro${i + 1}@institutoelo.example`, criadoEm: cadastroDoMes(5 - i), situacao: 'Ativo',
      }));
      GRUPOS.forEach(({ membros, ...grupo }, i) => {
        const grupoId = `demo-grupo-${i + 1}`;
        inserir('grupos', { ...grupo, id: grupoId, codigo: String(i + 1).padStart(2, '0'), responsavelId: i % 2 ? 'demo-oper' : 'demo-coord', criadoEm: cadastroDoMes(3 - i), situacao: 'Ativo' });
        membros.forEach((m) => inserir('grupoMembros', { grupoId, membroId: `demo-membro-${m}` }));
      });
      DEMANDAS.forEach(({ grupo, prazo, tarefas, ...demanda }, i) => {
        const demandaId = `demo-demanda-${i + 1}`;
        inserir('demandas', { ...demanda, id: demandaId, codigo: `D-${String(i + 1).padStart(3, '0')}`, responsavelId: 'demo-coord', prazo: dataRelativa(prazo), bairro: GRUPOS[grupo - 1].bairro, grupoId: `demo-grupo-${grupo}`, criadaEm: dataRelativa(-20 + i), concluidaEm: demanda.situacao === 'Concluída' ? dataRelativa(-5) : '' });
        tarefas.forEach((titulo, j) => inserir('tarefas', { id: `demo-tarefa-${i}-${j}`, demandaId, titulo, responsavelId: 'demo-oper', prazo: dataRelativa(prazo), situacao: demanda.situacao === 'Concluída' || (demanda.situacao === 'Em andamento' && j === 0) ? 'Concluída' : 'Pendente' }));
        inserir('historicoDemandas', { id: `demo-historico-${i}`, demandaId, titulo: 'Demanda cadastrada', detalhe: 'Registro fictício para demonstração do sistema.', data: dataRelativa(-20 + i) });
      });
      COMUNICADOS.forEach((comunicado, i) => {
        const id = `demo-comunicado-${i + 1}`;
        inserir('comunicados', { ...comunicado, id, publico: 'Todos os membros', dataPublicacao: dataRelativa(-i), notificar: 1, situacao: 'Publicado', criadoEm: dataRelativa(-i) });
        inserir('notificacoes', { id: `demo-notificacao-${i + 1}`, tipo: 'comunicado', titulo: comunicado.titulo, descricao: 'Novo comunicado para a comunidade.', criadaEm: `${dataRelativa(-i)}T12:00:00.000Z`, link: `/comunicados/${id}/editar` });
      });
      inserir('notificacoes', { id: 'demo-notificacao-demanda', tipo: 'demanda', titulo: 'Manutenção da praça São José', descricao: 'Acompanhe a solicitação com prazo vencido.', criadaEm: `${hojeISO()}T13:00:00.000Z`, link: '/demandas/demo-demanda-3' });
      inserir('documentos', { id: 'demo-documento', nome: 'Plano de ações comunitárias', tipo: 'PDF', vinculoTipo: 'grupo', vinculoId: 'demo-grupo-1', vinculoRotulo: GRUPOS[0].nome, enviadoPor: 'Administrador de demonstração', data: hojeISO(), tamanho: arquivo.length, temArquivo: 1 });
      inserir('relatorios', { id: 'demo-relatorio', tipo: 'membros', periodo: hojeISO().slice(0, 7), formato: 'PDF', geradoPor: 'Administrador de demonstração', geradoEm: `${hojeISO()}T12:00:00.000Z` });
    });
  } catch (erro) { rmSync(caminho, { force: true }); throw erro; }
  return true;
}

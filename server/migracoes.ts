import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

/** Retira os módulos descontinuados de bancos existentes, com cópia antes da alteração. */
export function removerModulosAntigos(banco: DatabaseSync, pasta: string) {
  const legado = banco.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name IN ('atividades', 'inscricoes') LIMIT 1").get();
  if (!legado) return;

  const copia = join(pasta, 'antes-remocao-modulos.db');
  if (!existsSync(copia)) banco.prepare('VACUUM INTO ?').run(copia);

  banco.exec('BEGIN');
  try {
    banco.exec(`
      DELETE FROM notificacoes WHERE tipo IN ('inscricao', 'vaga', 'presenca')
        OR link GLOB '/atividades*' OR link GLOB '/inscricoes*';
      DELETE FROM documentos WHERE vinculoTipo = 'atividade'
        OR (vinculoTipo = 'modulo' AND vinculoId IN ('atividades', 'inscricoes'));
      DELETE FROM relatorios WHERE tipo IN ('atividades', 'inscricoes');
      DELETE FROM permissoes WHERE modulo IN ('atividades', 'inscricoes');
      UPDATE comunicados SET categoria = 'Aviso' WHERE categoria = 'Inscrições';
      UPDATE demandas SET categoria = 'Organização' WHERE categoria = 'Atividades';
      UPDATE perfis SET descricao = 'Gerencia grupos e demandas' WHERE descricao = 'Gerencia grupos e atividades';
      UPDATE perfis SET descricao = 'Cadastros e demandas' WHERE descricao = 'Cadastros e presença';
      DROP TABLE IF EXISTS inscricoes;
      DROP TABLE IF EXISTS atividades;
    `);
    banco.exec('COMMIT');
  } catch (erro) {
    banco.exec('ROLLBACK');
    throw erro;
  }
}

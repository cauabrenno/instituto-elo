import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { Dados } from '../src/types.ts';

const pasta = mkdtempSync(join(tmpdir(), 'elo-demo-'));
process.env.SESFA_DADOS = pasta;
process.env.SESFA_DEMO = '1';
const { app } = await import('./app.ts');
const { banco, inserir, um } = await import('./banco.ts');
const { criarPerfisPadrao } = await import('./perfis.ts');
const { criarDadosDemonstracao, ACESSO_DEMONSTRACAO } = await import('./demonstracao.ts');
let servidor: Server;
let base = '';
let token = '';

before(async () => {
  criarPerfisPadrao();
  servidor = app.listen(0);
  await new Promise((r) => servidor.once('listening', r));
  base = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/api`;
});
after(async () => {
  await new Promise<void>((r, rejeitar) => servidor.close((e) => e ? rejeitar(e) : r()));
  banco.close();
  rmSync(pasta, { recursive: true, force: true });
});
const contar = (tabela: string) => um<{ n: number }>(`SELECT COUNT(*) AS n FROM ${tabela}`)!.n;

test('o modo desativado mantém o banco vazio e não publica credenciais de demonstração', async () => {
  process.env.SESFA_DEMO = '0';
  assert.equal(await criarDadosDemonstracao(), false);
  assert.equal(contar('usuarios'), 0);
  assert.deepEqual(await (await fetch(base + '/auth/situacao')).json(), { primeiroAcesso: true });
  process.env.SESFA_DEMO = '1';
});

test('uma conta já cadastrada impede o preenchimento automático', async () => {
  inserir('usuarios', { id: 'existente', nome: 'Conta existente', email: 'conta@example.test', senhaHash: 'hash-de-teste', perfilId: 'p-admin' });
  assert.equal(await criarDadosDemonstracao(), false);
  assert.equal(contar('membros'), 0);
  assert.equal(contar('usuarios'), 1);
  banco.exec("DELETE FROM usuarios WHERE id = 'existente'");
});

test('um banco vazio recebe os exemplos antigos e um PDF válido com vínculos consistentes', async () => {
  assert.equal(await criarDadosDemonstracao(), true);
  for (const [tabela, n] of Object.entries({ membros: 6, grupos: 4, demandas: 4, comunicados: 3, usuarios: 3, documentos: 1, relatorios: 1, tarefas: 10 })) {
    assert.equal(contar(tabela), n, tabela);
  }
  assert.equal(readFileSync(join(pasta, 'arquivos', 'demo-documento')).subarray(0, 4).toString(), '%PDF');
  assert.deepEqual(banco.prepare('PRAGMA foreign_key_check').all(), []);
  assert.equal(um<{ n: number }>("SELECT COUNT(*) AS n FROM demandas WHERE situacao <> 'Concluída' AND prazo < date('now')")!.n, 1);
});

test('o acesso exibido no login autentica como administrador e permite ler os exemplos', async () => {
  const situacao = await (await fetch(base + '/auth/situacao')).json() as { primeiroAcesso: boolean; demonstracao: typeof ACESSO_DEMONSTRACAO };
  assert.equal(situacao.primeiroAcesso, false);
  assert.deepEqual(situacao.demonstracao, ACESSO_DEMONSTRACAO);
  const resposta = await fetch(base + '/auth/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ACESSO_DEMONSTRACAO) });
  assert.equal(resposta.status, 200);
  const acesso = await resposta.json() as { token: string; usuario: { perfilId: string } };
  token = acesso.token;
  assert.equal(acesso.usuario.perfilId, 'p-admin');
  const dados = await (await fetch(base + '/dados', { headers: { Authorization: `Bearer ${token}` } })).json() as Dados;
  assert.equal(dados.membros.length, 6);
  assert.equal(dados.grupos[0].membroIds.length, 3);
  assert.ok(dados.demandas.every((d) => d.tarefas.length > 0));
  assert.ok(dados.comunicados.every((c) => c.situacao === 'Publicado'));
  const pdf = await fetch(base + '/documentos/demo-documento/arquivo', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
});

test('reinicializar não duplica registros nem sobrescreve alterações feitas na avaliação', async () => {
  banco.exec("UPDATE membros SET nome = 'Nome editado na avaliação' WHERE id = 'demo-membro-1'");
  assert.equal(await criarDadosDemonstracao(), false);
  assert.equal(contar('membros'), 6);
  assert.equal(um<{ nome: string }>("SELECT nome FROM membros WHERE id = 'demo-membro-1'")!.nome, 'Nome editado na avaliação');
});

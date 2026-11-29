import { setTimeout } from 'node:timers/promises';

const endereco = `http://localhost:${process.env.SESFA_PORTA ?? 3333}/api/saude`;
const limite = Date.now() + 30_000;

console.log('Aguardando a API iniciar…');
while (Date.now() < limite) {
  try {
    const resposta = await fetch(endereco, { signal: AbortSignal.timeout(1000) });
    if (resposta.ok && (await resposta.json()).ok === true) {
      console.log('API pronta. Iniciando o front-end.');
      process.exit(0);
    }
  } catch {
    // A API pode estar carregando o banco e os módulos do servidor.
  }
  await setTimeout(200);
}

console.error(`A API não respondeu em 30 segundos (${endereco}). Confira os erros do processo api.`);
process.exit(1);

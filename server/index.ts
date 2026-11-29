// Liga o servidor do SESFA.
import { app } from './app.ts';
import { criarPerfisPadrao } from './perfis.ts';

if (criarPerfisPadrao()) {
  console.log('Banco novo: perfis de acesso criados. Abra o sistema para cadastrar o administrador.');
}

// Em hospedagens, PORT é definida pela plataforma; localmente, usamos 3333.
const porta = Number(process.env.SESFA_PORTA ?? process.env.PORT ?? 3333);
app.listen(porta, '0.0.0.0', () => {
  console.log(`API do SESFA rodando em http://localhost:${porta}/api`);
});

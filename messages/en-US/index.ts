import type { Mensagens } from '../pt-BR';
import auth from './auth.json';
import busca from './busca.json';
import cancelamento from './cancelamento.json';
import cards from './cards.json';
import chat from './chat.json';
import comum from './comum.json';
import comunicacoes from './comunicacoes.json';
import conta from './conta.json';
import home from './home.json';
import institucional from './institucional.json';
import layout from './layout.json';
import legal from './legal.json';
import metadados from './metadados.json';
import minhasReservas from './minhas-reservas.json';
import notificacoes from './notificacoes.json';
import operador from './operador.json';
import passeios from './passeios.json';
import passeiosArtigos from './passeios-artigos.json';
import passeioDeLancha from './passeio-de-lancha.json';
import reserva from './reserva.json';
import roteiro from './roteiro.json';
import vendas from './vendas.json';

const mensagens: Mensagens = {
  ...auth,
  ...busca,
  ...cancelamento,
  ...cards,
  ...chat,
  ...comum,
  ...comunicacoes,
  ...conta,
  ...home,
  ...institucional,
  ...layout,
  ...legal,
  ...metadados,
  ...minhasReservas,
  ...notificacoes,
  ...operador,
  ...passeios,
  ...passeiosArtigos,
  ...passeioDeLancha,
  ...reserva,
  ...roteiro,
  ...vendas,
};

export default mensagens;

/* Ritmo · questionário de primeiro acesso (14/12/2026).
 *
 * Pergunta objetivo, foco, medidas, saúde, dores, mobilidade e rotina, e gera um texto para a pessoa copiar e
 * mandar ao personal. Abre sozinho no primeiro acesso (ver primeiroAcesso no app.js) e sempre pelo menu.
 *
 * Privacidade: as respostas têm dados de saúde, por isso ficam SÓ no aparelho ('bruce-questionario-v1:<uid>').
 * Para a nuvem vai apenas a marca de que foi feito ou pulado (E.meta.questionario), gravada pelo app.js.
 *
 * Para mudar perguntas, edite PASSOS. Cada campo:
 *   id, tipo (texto | area | num | um | varios | simnao | escala), p = pergunta na tela, t = rótulo no texto final
 *   obr = obrigatório · dica = ajuda · op = opções · so = opção que exclui as outras ("Nenhuma")
 *   det = pergunta de detalhe quando a resposta é Sim · se(r) = só aparece se verdadeiro
 *   alerta(r) = texto que sobe para "ATENÇÃO" no topo da mensagem ao personal
 */
(function () {
  'use strict';

  const temDor = (r) => (r.dorOnde || []).some((x) => x !== 'Nenhuma');
  const simDe = (rotulo) => (r, f) => r[f.id] === 'Sim' ? rotulo + (r[f.id + '_det'] ? ': ' + r[f.id + '_det'] : '') : '';

  const PASSOS = [
    { tit: 'Sobre você', sec: 'QUEM SOU', campos: [
      { id: 'nome', tipo: 'texto', p: 'Seu nome', t: 'Nome', obr: 1, max: 40 },
      { id: 'idade', tipo: 'num', p: 'Idade', t: 'Idade', un: 'anos', min: 10, maxV: 100, obr: 1, meio: 1,
        alerta: (r) => r.idade < 18 ? 'Menor de idade (' + r.idade + ' anos): combinar com o responsável' : '' },
      { id: 'altura', tipo: 'num', p: 'Altura', t: 'Altura', un: 'cm', min: 100, maxV: 230, obr: 1, meio: 1 },
      { id: 'peso', tipo: 'num', p: 'Peso atual', t: 'Peso', un: 'kg', min: 30, maxV: 300, obr: 1, meio: 1 },
      { id: 'cintura', tipo: 'num', p: 'Cintura (opcional)', t: 'Cintura', un: 'cm', min: 40, maxV: 200, meio: 1 },
      { id: 'sexo', tipo: 'um', p: 'Sexo', t: 'Sexo', obr: 1, op: ['Masculino', 'Feminino', 'Prefiro não dizer'] },
      { id: 'trabalho', tipo: 'um', p: 'Como é o seu dia?', t: 'Dia a dia', obr: 1,
        op: ['Quase todo sentado', 'Em pé ou andando', 'Trabalho pesado', 'Misturado'] }
    ] },
    { tit: 'Seu objetivo', sec: 'OBJETIVO', campos: [
      { id: 'objetivo', tipo: 'um', p: 'Qual é o objetivo principal?', t: 'Principal', obr: 1, dica: 'Escolha um só. É ele que decide o treino.',
        op: ['Perder gordura', 'Ganhar massa muscular', 'Perder gordura e ganhar massa', 'Ganhar força', 'Melhorar o fôlego', 'Saúde e disposição', 'Voltar de uma lesão', 'Prova física ou esporte'] },
      { id: 'objetivo2', tipo: 'varios', p: 'E o que mais seria bom?', t: 'Também quero',
        op: ['Melhorar a postura', 'Mais flexibilidade', 'Mais força', 'Mais fôlego', 'Aliviar dores', 'Dormir melhor', 'Reduzir o estresse', 'Autoestima'] },
      { id: 'frase', tipo: 'area', p: 'Em uma frase, o que você quer ver mudar?', t: 'Nas minhas palavras', dica: 'Ex.: "quero perder a barriga e subir escada sem cansar".' },
      { id: 'prazo', tipo: 'um', p: 'Em quanto tempo?', t: 'Prazo', obr: 1, op: ['Sem pressa', 'Até 3 meses', 'Até 6 meses', 'Até 1 ano', 'Tenho uma data'] },
      { id: 'prazoData', tipo: 'texto', p: 'Qual data e para quê?', t: 'Data', max: 80, se: (r) => r.prazo === 'Tenho uma data' }
    ] },
    { tit: 'Foco no corpo', sec: 'FOCO', campos: [
      { id: 'foco', tipo: 'varios', p: 'O que você quer priorizar?', t: 'Priorizar', obr: 1, so: 'Corpo todo por igual', dica: 'Até três funciona melhor: prioridade demais vira nenhuma.',
        op: ['Corpo todo por igual', 'Peito', 'Costas', 'Ombros', 'Bíceps', 'Tríceps', 'Abdômen', 'Glúteos', 'Coxa (frente)', 'Coxa (trás)', 'Panturrilha'] },
      { id: 'semFoco', tipo: 'texto', p: 'Tem alguma parte que você não quer aumentar?', t: 'Não quero aumentar', max: 100 }
    ] },
    { tit: 'Sua experiência', sec: 'EXPERIÊNCIA', campos: [
      { id: 'experiencia', tipo: 'um', p: 'Qual é a sua situação hoje?', t: 'Situação', obr: 1,
        op: ['Nunca treinei', 'Voltando depois de mais de 6 meses', 'Voltando depois de uma pausa curta', 'Treino há menos de 6 meses', 'Treino de 6 meses a 2 anos', 'Treino há mais de 2 anos'] },
      { id: 'tecnica', tipo: 'um', p: 'Como está a sua execução dos exercícios?', t: 'Execução', obr: 1,
        op: ['Preciso aprender do zero', 'Sei o básico', 'Faço com segurança'] },
      { id: 'treinoAtual', tipo: 'area', p: 'Como é (ou era) o seu treino?', t: 'Treino atual ou último', dica: 'Divisão, dias por semana e cargas que você lembrar.', se: (r) => r.experiencia !== 'Nunca treinei' },
      { id: 'funcionou', tipo: 'area', p: 'O que já deu certo e o que já fez você parar?', t: 'O que deu certo ou me fez parar' }
    ] },
    { tit: 'Saúde', sec: 'SAÚDE', intro: 'Responda com sinceridade: é isso que deixa o treino seguro. Se não souber, marque Sim e explique.', campos: [
      { id: 'sCoracao', tipo: 'simnao', p: 'Algum médico já disse que você tem problema no coração ou pressão alta?', t: 'Coração ou pressão alta', obr: 1, det: 'Qual? Está controlado?', alerta: simDe('Coração ou pressão alta') },
      { id: 'sPeito', tipo: 'simnao', p: 'Você sente dor ou aperto no peito, parado ou fazendo esforço?', t: 'Dor no peito', obr: 1, det: 'Quando acontece?', alerta: simDe('Dor no peito') },
      { id: 'sTontura', tipo: 'simnao', p: 'Teve desmaio, tontura forte ou falta de ar fora do normal nos últimos 12 meses?', t: 'Desmaio, tontura ou falta de ar', obr: 1, det: 'Conte como foi', alerta: simDe('Desmaio, tontura ou falta de ar') },
      { id: 'sDoenca', tipo: 'simnao', p: 'Tem alguma doença ou condição de saúde?', t: 'Doença ou condição', obr: 1, dica: 'Diabetes, asma, tireoide, colesterol, artrose, hérnia, epilepsia, ansiedade e outras.', det: 'Quais?', alerta: simDe('Doença ou condição') },
      { id: 'sRemedio', tipo: 'simnao', p: 'Usa remédio contínuo, hormônio ou anabolizante?', t: 'Remédio, hormônio ou anabolizante', obr: 1, det: 'Quais?', alerta: simDe('Remédio, hormônio ou anabolizante') },
      { id: 'sCirurgia', tipo: 'simnao', p: 'Já fez alguma cirurgia ou teve fratura que ainda incomoda, ou operou no último ano?', t: 'Cirurgia ou fratura', obr: 1, det: 'Qual e quando?', alerta: simDe('Cirurgia ou fratura') },
      { id: 'sGravidez', tipo: 'simnao', p: 'Está grávida ou teve bebê nos últimos 12 meses?', t: 'Gravidez ou pós-parto', obr: 1, det: 'Quantas semanas, ou há quanto tempo foi o parto?', se: (r) => r.sexo !== 'Masculino', alerta: simDe('Gravidez ou pós-parto') },
      { id: 'sRestricao', tipo: 'simnao', p: 'Algum profissional de saúde já proibiu ou limitou algum exercício?', t: 'Restrição de profissional de saúde', obr: 1, det: 'O que foi proibido ou limitado?', alerta: simDe('Restrição de profissional de saúde') },
      { id: 'checkup', tipo: 'um', p: 'Quando foi o seu último check-up?', t: 'Último check-up', obr: 1, op: ['Menos de 6 meses', 'De 6 meses a 1 ano', 'Mais de 1 ano', 'Nunca fiz'] }
    ] },
    { tit: 'Dores e mobilidade', sec: 'DORES E MOBILIDADE', campos: [
      { id: 'dorOnde', tipo: 'varios', p: 'Sente dor ou tem lesão em algum lugar?', t: 'Dor ou lesão', obr: 1, so: 'Nenhuma',
        op: ['Nenhuma', 'Pescoço', 'Ombro', 'Cotovelo', 'Punho ou mão', 'Coluna (meio)', 'Lombar', 'Quadril', 'Joelho', 'Canela', 'Tornozelo ou pé'] },
      { id: 'dorNota', tipo: 'escala', p: 'No pior momento, quanto dói? (0 a 10)', t: 'Pior dor', obr: 1, se: temDor,
        alerta: (r) => 'Dor ou lesão: ' + (r.dorOnde || []).join(', ') + ' (pior dor ' + r.dorNota + '/10)' + (r.dorComo ? '. ' + r.dorComo : '') },
      { id: 'dorComo', tipo: 'area', p: 'Conte sobre essa dor', t: 'Detalhe da dor', dica: 'Lado direito ou esquerdo, há quanto tempo, o que piora e se já tratou.', se: temDor },
      { id: 'mobilidade', tipo: 'varios', p: 'Tem dificuldade em algum destes movimentos?', t: 'Dificuldade para', obr: 1, so: 'Nenhuma',
        op: ['Nenhuma', 'Agachar até embaixo', 'Levantar os braços acima da cabeça', 'Apoiar o peso nas mãos', 'Encostar a mão nos pés', 'Girar o tronco', 'Equilibrar num pé só', 'Ajoelhar e levantar', 'Subir escada', 'Deitar e levantar do chão'] },
      { id: 'limitacao', tipo: 'simnao', p: 'Tem alguma deficiência, prótese, pino ou limitação permanente?', t: 'Limitação permanente', obr: 1, det: 'Qual? O que ajuda você a treinar?', alerta: simDe('Limitação permanente') }
    ] },
    { tit: 'Sua rotina', sec: 'ROTINA', campos: [
      { id: 'vezes', tipo: 'um', p: 'Quantos dias por semana você consegue treinar de verdade?', t: 'Treinos por semana', obr: 1, dica: 'Conte com a semana ruim, não com a ideal.', op: ['1', '2', '3', '4', '5', '6', '7'] },
      { id: 'dias', tipo: 'varios', p: 'Quais dias são possíveis?', t: 'Dias possíveis', obr: 1, op: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'],
        valida: (r) => (r.dias || []).length < Number(r.vezes || 0) ? 'Marque pelo menos ' + r.vezes + ' dias, ou diminua os treinos por semana.' : '' },
      { id: 'tempo', tipo: 'um', p: 'Quanto tempo por treino?', t: 'Tempo por treino', obr: 1, op: ['Até 30 min', '45 min', '1 hora', '1h15', '1h30 ou mais'] },
      { id: 'horario', tipo: 'varios', p: 'Em que horário?', t: 'Horário', op: ['Cedo', 'Manhã', 'Almoço', 'Tarde', 'Noite', 'Varia'] },
      { id: 'sono', tipo: 'um', p: 'Quantas horas você dorme?', t: 'Sono', obr: 1, op: ['Menos de 5h', '5 a 6h', '6 a 7h', '7 a 8h', 'Mais de 8h'] },
      { id: 'estresse', tipo: 'um', p: 'Como anda o estresse?', t: 'Estresse', obr: 1, op: ['Baixo', 'Médio', 'Alto'] }
    ] },
    { tit: 'Onde e como', sec: 'LOCAL E PREFERÊNCIAS', campos: [
      { id: 'local', tipo: 'varios', p: 'Onde você vai treinar?', t: 'Local', obr: 1, op: ['Academia completa', 'Academia pequena', 'Academia do prédio', 'Em casa', 'Ao ar livre'] },
      { id: 'equip', tipo: 'area', p: 'O que tem, ou o que falta, nesse lugar?', t: 'Equipamentos', dica: 'Ex.: "halteres até 20 kg, sem leg press".' },
      { id: 'pref', tipo: 'um', p: 'Prefere treinar com quê?', t: 'Prefiro', op: ['Máquinas', 'Pesos livres', 'Peso do corpo', 'Tanto faz'] },
      { id: 'cardio', tipo: 'varios', p: 'Que cardio você toparia fazer?', t: 'Cardio que topo', obr: 1, so: 'Nenhum', op: ['Caminhada', 'Corrida', 'Bicicleta', 'Escada', 'Elíptico', 'Natação', 'Corda', 'Nenhum'] },
      { id: 'esporte', tipo: 'texto', p: 'Pratica algum esporte? Quantas vezes por semana?', t: 'Esporte', max: 120 },
      { id: 'gosta', tipo: 'texto', p: 'Exercícios que você gosta', t: 'Gosto de', max: 160 },
      { id: 'odeia', tipo: 'texto', p: 'Exercícios que você detesta ou quer evitar', t: 'Quero evitar', max: 160 }
    ] },
    { tit: 'Hábitos', sec: 'HÁBITOS', campos: [
      { id: 'comida', tipo: 'um', p: 'Como está a alimentação?', t: 'Alimentação', obr: 1, op: ['Sem controle', 'Tento comer bem', 'Sigo um plano', 'Tenho nutricionista'] },
      { id: 'restricaoAlim', tipo: 'texto', p: 'Alergia ou restrição alimentar', t: 'Alergia ou restrição alimentar', max: 120 },
      { id: 'suplemento', tipo: 'texto', p: 'Suplementos que você toma', t: 'Suplementos', max: 120 },
      { id: 'fuma', tipo: 'um', p: 'Você fuma?', t: 'Fumo', obr: 1, op: ['Não', 'Às vezes', 'Sim'] },
      { id: 'alcool', tipo: 'um', p: 'Bebida alcoólica?', t: 'Álcool', obr: 1, op: ['Não bebo', 'De vez em quando', 'Todo fim de semana', 'Quase todo dia'] },
      { id: 'extra', tipo: 'area', p: 'Quer contar mais alguma coisa ao personal?', t: 'Observações' }
    ] }
  ];
  const N = PASSOS.length;
  const SINAIS = ['sCoracao', 'sPeito', 'sTontura', 'sGravidez', 'sRestricao']; // pedem conversa com médico antes

  let C = null;                       // contexto entregue pelo app.js a cada abertura da tela
  let D = { r: {}, passo: 0, feitoEm: null }, donoUid = null;
  const chave = () => 'bruce-questionario-v1:' + C.uid;
  function carregar() {
    if (donoUid === C.uid) return;
    donoUid = C.uid; D = { r: {}, passo: 0, feitoEm: null };
    try { const x = JSON.parse(localStorage.getItem(chave())); if (x && x.r && typeof x.r === 'object') D = { r: x.r, passo: x.passo || 0, feitoEm: x.feitoEm || null }; }
    catch (e) { /* rascunho corrompido: começa do zero */ }
    const s = C.sugestoes || {};
    Object.keys(s).forEach((k) => { if (D.r[k] === undefined && s[k] != null && s[k] !== '') D.r[k] = s[k]; });
  }
  function guardar() {
    try { localStorage.setItem(chave(), JSON.stringify(D)); } catch (e) { C.aviso('Não consegui salvar as respostas no aparelho.'); }
  }

  const visivel = (f) => !f.se || !!f.se(D.r);
  const vazio = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
  const fmt = (n) => String(Math.round(n * 10) / 10).replace('.', ',');

  /* devolve a mensagem de erro do campo, ou '' se estiver tudo certo */
  function erroDe(f) {
    if (!visivel(f)) return '';
    const v = D.r[f.id];
    if (vazio(v)) return f.obr ? (f.tipo === 'texto' || f.tipo === 'num' ? 'Preencha este campo.' : 'Escolha uma opção.') : '';
    if (f.tipo === 'num' && !(v >= f.min && v <= f.maxV)) return 'Confira o valor: de ' + f.min + ' a ' + f.maxV + ' ' + f.un + '.';
    return f.valida ? f.valida(D.r) : '';
  }
  const passoComErro = () => PASSOS.findIndex((p) => p.campos.some((f) => erroDe(f)));

  /* ---------- texto para o personal ---------- */
  function valorTexto(f) {
    const v = D.r[f.id];
    if (vazio(v)) return '';
    if (f.tipo === 'num') return fmt(v) + ' ' + f.un;
    if (f.tipo === 'escala') return v + '/10';
    if (f.tipo === 'varios') return f.op.filter((o) => v.includes(o)).join(', ');
    if (f.tipo === 'simnao') return v === 'Sim' ? 'Sim' + (D.r[f.id + '_det'] ? ' (' + String(D.r[f.id + '_det']).trim() + ')' : ' (não detalhei)') : 'Não';
    return String(v).trim().replace(/\s*\n\s*/g, ' / ');
  }
  function gerarTexto() {
    const hoje = new Date(), pad = (n) => String(n).padStart(2, '0');
    const l = ['RITMO · QUESTIONÁRIO PARA MONTAR TREINO', pad(hoje.getDate()) + '/' + pad(hoje.getMonth() + 1) + '/' + hoje.getFullYear(), '',
      'Olá! Estas são as minhas respostas para você montar o meu treino.'];
    const alertas = [];
    PASSOS.forEach((p) => p.campos.forEach((f) => {
      if (!f.alerta || !visivel(f) || vazio(D.r[f.id])) return;
      const a = f.alerta(D.r, f); if (a) alertas.push(String(a).trim().replace(/\s*\n\s*/g, ' / '));
    }));
    if (alertas.length) l.push('', 'ATENÇÃO ANTES DE MONTAR', ...alertas.map((a) => '! ' + a));
    PASSOS.forEach((p, i) => {
      const linhas = p.campos.filter(visivel).map((f) => [f.t, valorTexto(f)]).filter((x) => x[1]).map((x) => '- ' + x[0] + ': ' + x[1]);
      if (linhas.length) l.push('', (i + 1) + '. ' + p.sec, ...linhas);
    });
    l.push('', 'O QUE EU PRECISO',
      '- Divisão da semana dentro dos dias e do tempo que informei',
      '- Exercícios de cada dia com séries, repetições e descanso',
      '- Como escolher a carga inicial e quando aumentar',
      '- Cardio: qual, quanto tempo e em que intensidade',
      '- Troca para os exercícios que possam piorar alguma dor ou limitação',
      '', 'Se faltar alguma informação, me pergunte antes de montar.');
    return l.join('\n');
  }

  /* ---------- telas ---------- */
  function campoHtml(f) {
    const e = C.esc, v = D.r[f.id], idc = 'q-' + f.id;
    const chip = (o, sel) => '<button type="button" data-q="' + f.id + '" data-v="' + e(o) + '" aria-pressed="' + !!sel + '"' + (sel ? ' class="sel"' : '') + '>' + e(o) + '</button>';
    const livre = ['texto', 'area', 'num'].includes(f.tipo);
    const opcional = !f.obr && !/opcional/.test(f.p) ? ' <small>opcional</small>' : '';
    let h = '<div class="q-campo' + (f.meio ? ' meio' : '') + '" data-campo="' + f.id + '"' + (visivel(f) ? '' : ' hidden') + '>' +
      (livre ? '<label class="q-p" for="' + idc + '">' + e(f.p) + opcional + '</label>' : '<div class="q-p" id="' + idc + '-p">' + e(f.p) + opcional + '</div>') +
      (f.dica ? '<div class="q-dica">' + e(f.dica) + '</div>' : '');
    const grupo = (cls, dentro) => '<div class="' + cls + '" role="group" aria-labelledby="' + idc + '-p">' + dentro + '</div>';
    if (f.tipo === 'texto') h += '<input class="inp" id="' + idc + '" data-qt="' + f.id + '" maxlength="' + (f.max || 120) + '" value="' + e(v) + '">';
    if (f.tipo === 'area') h += '<textarea class="inp" id="' + idc + '" data-qt="' + f.id + '" rows="3" maxlength="600">' + e(v) + '</textarea>';
    if (f.tipo === 'num') h += '<div class="campo"><input id="' + idc + '" data-qn="' + f.id + '" inputmode="decimal" autocomplete="off" value="' + (vazio(v) ? '' : fmt(v)) + '"><span>' + f.un + '</span></div>';
    if (f.tipo === 'um') h += grupo('chips', f.op.map((o) => chip(o, v === o)).join(''));
    if (f.tipo === 'varios') h += grupo('chips', f.op.map((o) => chip(o, (v || []).includes(o))).join(''));
    if (f.tipo === 'escala') h += grupo('escala', Array.from({ length: 11 }, (_, i) => chip(String(i), v === String(i))).join(''));
    if (f.tipo === 'simnao') {
      h += grupo('chips q-sn', chip('Não', v === 'Não') + chip('Sim', v === 'Sim')) +
        '<div data-det="' + f.id + '"' + (v === 'Sim' ? '' : ' hidden') + '><label class="rot" for="' + idc + '-d">' + e(f.det) + '</label>' +
        '<input class="inp" id="' + idc + '-d" data-qt="' + f.id + '_det" maxlength="200" value="' + e(D.r[f.id + '_det']) + '"></div>';
    }
    return h + '<div class="q-erro" role="alert" hidden></div></div>';
  }

  function telaAbertura() {
    const comecou = D.passo > 0 || Object.keys(D.r).some((k) => !(k in (C.sugestoes || {})));
    const botoes = D.feitoEm
      ? '<button class="btn" id="q-ver">Ver meu texto</button><button class="btn sec" id="q-ir">Revisar respostas</button><button class="btn sec" id="q-zerar">Começar do zero</button>'
      : '<button class="btn" id="q-ir">' + (comecou ? 'Continuar' : 'Começar') + '</button>' +
        (comecou ? '<button class="btn sec" id="q-zerar">Começar do zero</button>' : '') + '<button class="btn sec" id="q-pular">Agora não</button>';
    C.app.innerHTML = '<div class="eb">Questionário</div><h1 style="margin-top:8px">Seu treino começa aqui</h1>' +
      '<div class="alfred" style="margin-top:14px">São ' + N + ' etapas curtas sobre objetivo, medidas, saúde, dores e rotina. No fim, o app monta um texto pronto para você copiar e mandar ao seu personal.</div>' +
      '<div class="cartao"><h3>Suas respostas são suas</h3><div class="q-dica" style="margin:8px 0 0">Elas ficam só neste aparelho. O personal só recebe se você mandar.</div></div>' +
      botoes + '<div class="q-dica" style="margin-top:14px">Dá para parar e continuar depois. O questionário fica no Início e em Dados.</div>';
    const $ = (s) => C.app.querySelector(s);
    $('#q-ir').onclick = () => C.ir('questionario/' + (D.feitoEm ? 1 : Math.min(N, (D.passo || 0) + 1)));
    if ($('#q-ver')) $('#q-ver').onclick = () => C.ir('questionario/texto');
    if ($('#q-pular')) $('#q-pular').onclick = () => { C.pular(); C.ir('inicio'); };
    if ($('#q-zerar')) $('#q-zerar').onclick = () => C.modal('Começar do zero?', '<div class="alfred">As respostas deste questionário serão apagadas deste aparelho.</div>',
      [{ rot: 'Apagar e começar', acao: () => { try { localStorage.removeItem(chave()); } catch (e) { /* segue */ } donoUid = null; carregar(); C.ir('questionario/1'); } }, { rot: 'Cancelar', cls: 'sec' }]);
  }

  function telaPasso(k) {
    const p = PASSOS[k];
    D.passo = k; guardar();
    C.app.innerHTML = '<div class="q-prog" role="progressbar" aria-label="Etapa" aria-valuemin="1" aria-valuemax="' + N + '" aria-valuenow="' + (k + 1) + '">' +
      PASSOS.map((_, i) => '<i class="' + (i < k ? 'ok' : i === k ? 'atual' : '') + '"></i>').join('') + '</div>' +
      '<div class="eb">Etapa ' + (k + 1) + ' de ' + N + '</div><h1 style="margin-top:8px">' + C.esc(p.tit) + '</h1>' +
      (p.intro ? '<div class="alfred" style="margin-top:12px">' + C.esc(p.intro) + '</div>' : '') +
      '<div class="q-campos">' + p.campos.map(campoHtml).join('') + '</div>' +
      '<div class="rodape q-rodape"><button class="btn sec" id="q-ant">Voltar</button><button class="btn" id="q-prox">' + (k === N - 1 ? 'Gerar texto' : 'Continuar') + '</button></div>';
    const caixa = (id) => C.app.querySelector('[data-campo="' + id + '"]');
    const mostrarErro = (f, msg) => {
      const c = caixa(f.id), e = c.querySelector('.q-erro');
      e.textContent = msg; e.hidden = !msg; c.classList.toggle('falta', !!msg);
    };
    const mudou = (id) => {
      guardar();
      p.campos.forEach((f) => { caixa(f.id).hidden = !visivel(f); });
      const f = p.campos.find((x) => x.id === id); if (f) mostrarErro(f, '');
    };
    C.app.oninput = (ev) => {
      const t = ev.target.dataset.qt, n = ev.target.dataset.qn;
      if (t) { D.r[t] = ev.target.value; mudou(t.replace(/_det$/, '')); }
      if (n) {
        let v = C.num(ev.target.value);
        if (n === 'altura' && v !== null && v < 3) v = Math.round(v * 100); // aceita 1,78
        D.r[n] = v; mudou(n);
      }
    };
    C.app.onclick = (ev) => {
      const b = ev.target.closest('[data-q]'); if (!b) return;
      const f = p.campos.find((x) => x.id === b.dataset.q), v = b.dataset.v;
      if (f.tipo === 'varios') {
        let l = (D.r[f.id] || []).slice();
        if (l.includes(v)) l = l.filter((x) => x !== v);
        else if (f.so) l = v === f.so ? [v] : l.filter((x) => x !== f.so).concat(v);
        else l.push(v);
        D.r[f.id] = l;
      } else if (D.r[f.id] === v && !f.obr) delete D.r[f.id];
      else D.r[f.id] = v;
      const atual = D.r[f.id];
      caixa(f.id).querySelectorAll('[data-q]').forEach((x) => {
        const s = Array.isArray(atual) ? atual.includes(x.dataset.v) : atual === x.dataset.v;
        x.classList.toggle('sel', s); x.setAttribute('aria-pressed', String(s));
      });
      const det = C.app.querySelector('[data-det="' + f.id + '"]'); if (det) det.hidden = atual !== 'Sim';
      mudou(f.id);
      if (f.id === 'vezes') mostrarErro(p.campos.find((x) => x.id === 'dias'), '');
    };
    C.app.querySelector('#q-ant').onclick = () => C.ir(k ? 'questionario/' + k : 'questionario');
    C.app.querySelector('#q-prox').onclick = () => {
      const ruins = p.campos.filter((f) => { const e = erroDe(f); mostrarErro(f, e); return e; });
      if (ruins.length) {
        caixa(ruins[0].id).scrollIntoView({ behavior: 'smooth', block: 'center' });
        C.aviso(ruins.length === 1 ? 'Falta 1 resposta nesta etapa.' : 'Faltam ' + ruins.length + ' respostas nesta etapa.');
        return;
      }
      C.ir(k === N - 1 ? 'questionario/texto' : 'questionario/' + (k + 2));
    };
  }

  function telaTexto() {
    const falta = passoComErro();
    if (falta >= 0) { telaPasso(falta); C.app.querySelector('#q-prox').click(); return; }
    if (!D.feitoEm) { D.feitoEm = Date.now(); guardar(); C.concluir(D.r); }
    const medico = SINAIS.some((id) => D.r[id] === 'Sim' && (id !== 'sGravidez' || D.r.sexo !== 'Masculino')) || (temDor(D.r) && Number(D.r.dorNota) >= 7);
    C.app.innerHTML = '<div class="eb">Pronto</div><h1 style="margin-top:8px">Texto para o personal</h1>' +
      (medico ? '<div class="q-medico"><b>Fale com um médico antes de começar.</b> Pelas suas respostas, vale uma liberação antes do primeiro treino. O aviso também está no topo do texto.</div>' : '') +
      '<div class="alfred" style="margin-top:14px">Leia, ajuste o que quiser aqui mesmo e copie. Depois é só colar na conversa com o seu personal.</div>' +
      '<textarea class="inp q-texto" id="q-texto" aria-label="Texto para o personal" spellcheck="false"></textarea>' +
      '<button class="btn" id="q-copiar" style="margin-top:12px">Copiar texto</button>' +
      '<div class="rodape" style="margin-top:10px"><button class="btn sec" id="q-comp">Compartilhar</button><button class="btn sec" id="q-rev">Revisar</button></div>' +
      '<h2>Quando o treino chegar</h2><div class="alfred">Coloque no app em "Colar treino" e comece a registrar as suas séries.</div>' +
      '<div class="rodape"><button class="btn sec" id="q-colar">Colar treino</button><button class="btn sec" id="q-inicio">Início</button></div>';
    const $ = (s) => C.app.querySelector(s);
    $('#q-texto').value = gerarTexto(); // .value: o que a pessoa digitou nunca vira HTML
    $('#q-copiar').onclick = async () => { C.aviso(await C.copiar($('#q-texto').value) ? 'Copiado. É só colar na conversa.' : 'Não consegui copiar. Selecione o texto e copie.'); };
    $('#q-comp').onclick = () => C.compartilhar($('#q-texto').value, 'questionario-treino.txt', 'text/plain');
    $('#q-rev').onclick = () => C.ir('questionario/1');
    $('#q-colar').onclick = () => C.ir('colar');
    $('#q-inicio').onclick = () => C.ir('inicio');
  }

  window.Questionario = {
    /* parte: undefined = abertura · '1'..'N' = etapa · 'texto' = resultado */
    tela(contexto, parte) {
      C = contexto; carregar();
      C.app.onclick = null; C.app.oninput = null; C.app.onchange = null;
      if (parte === 'texto') return telaTexto();
      const k = parseInt(parte, 10);
      if (k >= 1 && k <= N) return telaPasso(k - 1);
      return telaAbertura();
    }
  };
})();

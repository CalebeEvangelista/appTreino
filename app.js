/* Ritmo · treino (vanilla JS; dados no aparelho e na nuvem). Visual unificado de 06/12/2026, responsivo. */
(function () {
  'use strict';

  const CHAVE = 'bruce-treino-v1';
  const CHAVE_TIMER = 'bruce-timer-v1';
  const SIG = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  const NOME_DIA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

  const FALAS_DESCANSO = ['Descanso encerrado. Próxima série.', 'Hora da próxima série.', 'Bora: próxima série.'];
  const FALAS_FIM = ['Treino registrado. O resultado fala.', 'Mais um dia na conta.', 'Feito. Descanse: amanhã tem mais.'];

  /* ---------- utilidades ---------- */
  const $ = (s, el = document) => el.querySelector(s);
  const app = $('#app');
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sorteia = (l) => l[Math.floor(Math.random() * l.length)];
  const num = (v) => {
    if (v === null || v === undefined || v === '') return null;
    const n = parseFloat(String(v).replace(',', '.'));
    return isNaN(n) ? null : n;
  };
  const fmt = (n) => (n === null || n === undefined) ? '' : String(Math.round(n * 100) / 100).replace('.', ',');
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const deIso = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
  const addDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const inicioSemana = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const w = x.getDay(); return addDias(x, w === 0 ? -6 : 1 - w); };
  const br = (s) => { const d = deIso(s); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
  const mmss = (ms) => { const t = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(t / 60) + ':' + pad(t % 60); };
  const hojeIso = () => iso(new Date());

  /* ---------- estado ----------
     E = { versao: 2, planos: { id: plano }, planoAtivo, sessoes: [], checkins: [], meta: {} }
     E.plano é só um atalho para o plano ativo (não é salvo separado).
     Cada usuário tem a própria cópia no aparelho ('bruce-treino-v2:<uid>'), espelhada no Firestore por nuvem.js.
     A chave antiga 'bruce-treino-v1' (antes do login) é migrada uma única vez para a primeira conta que entrar. */
  const PLANO_BASE = 'bruce';
  const CHAVE_LEGADO_USADO = 'bruce-legado-migrado';
  let UID = null;
  const chaveLocal = () => 'bruce-treino-v2:' + UID;
  function definirPlano() {
    if (!E.planos[E.planoAtivo]) E.planoAtivo = Object.keys(E.planos)[0];
    if (!E.planoAtivo) { E.planos[PLANO_BASE] = clone(window.PLANO_PADRAO); E.planoAtivo = PLANO_BASE; }
    E.plano = E.planos[E.planoAtivo];
  }
  function normalizar(s) {
    // aceita o formato antigo (um plano só) e o novo
    const n = { versao: 2, planos: s.planos || {}, planoAtivo: s.planoAtivo || null,
      sessoes: Array.isArray(s.sessoes) ? s.sessoes : [], checkins: s.checkins || [], meta: s.meta || {} };
    if (s.plano && !s.planos) {
      const p = (window.PLANO_PADRAO.versao > (s.plano.versao || 0)) ? clone(window.PLANO_PADRAO) : s.plano;
      n.planos[PLANO_BASE] = p; n.planoAtivo = PLANO_BASE;
    }
    Object.keys(n.planos).forEach((id) => { if (!n.planos[id].nome) n.planos[id].nome = 'Meu treino'; });
    E = n; definirPlano();
    E.sessoes.forEach((x) => { if (x.fim) prepararSessao(x); }); // fixa a foto do plano antes de qualquer edição
    migrarPlano();
    return E;
  }
  /* ---------- troca do plano padrão (edicao) ----------
     Quando data.js traz uma edição nova do plano, o plano "bruce" do usuário é trocado por ela (o nome fica).
     Os ids que continuam iguais mantêm o histórico e a carga.
     v2 (14/12/2026): "seg-supino-incl-halter" passou de halter para barra. O registro de halter guarda o valor POR
     halter, e o Calebe já fazia esse supino com barra digitando o total; por isso os registros antigos dobram uma
     vez (marca barraX2) e a foto do treino passa a ser barra: a tela mostra o mesmo número e a progressão continua. */
  let MIGROU = false, AVISO_PLANO = false;
  const MIGRA_BARRA = ['seg-supino-incl-halter'];
  function migrarSessao(s) {
    let mudou = false;
    MIGRA_BARRA.forEach((id) => {
      const r = s && s.ex && s.ex[id];
      if (!r || r.barraX2 || r.var) return;
      const ex = exDe(s).find((x) => x.id === id);
      if (!ex || ex.equip !== 'halter') return;
      r.series.forEach((x) => { const k = num(x.kg); if (k !== null) x.kg = k * 2; });
      if (s.foto) { const fx = s.foto.exercicios.find((x) => x.id === id); if (fx) fx.equip = 'barra'; }
      r.barraX2 = true; s.resumo = null; mudou = true;
    });
    if (mudou) { if (s.fim) prepararSessao(s); MIGROU = true; }
    return mudou;
  }
  function migrarPlano() {
    const P0 = window.PLANO_PADRAO, atual = E.planos[PLANO_BASE];
    E.sessoes.forEach(migrarSessao); // antes da troca: treino sem foto ainda lê o plano antigo
    if (!atual || (atual.edicao || 1) >= (P0.edicao || 1)) return;
    const novo = clone(P0);
    novo.nome = atual.nome || novo.nome; novo.atualizadoEm = Date.now();
    E.planos[PLANO_BASE] = novo; definirPlano();
    MIGROU = true; AVISO_PLANO = true;
  }
  function estadoInicial() { return normalizar({ plano: clone(window.PLANO_PADRAO) }); }
  function lerLegado() {
    // dados de antes do login: mesmo navegador, ou entregues pelo app Android (origem antiga file://)
    try {
      let txt = localStorage.getItem(CHAVE);
      if (!txt && window.AndroidPonte && window.AndroidPonte.legado) txt = window.AndroidPonte.legado();
      const s = txt ? JSON.parse(txt) : null;
      return s && Array.isArray(s.sessoes) ? s : null;
    } catch (e) { return null; }
  }
  function carregarDoUsuario(uid) {
    UID = uid;
    try {
      const s = JSON.parse(localStorage.getItem(chaveLocal()));
      if (s && Array.isArray(s.sessoes)) return normalizar(s);
    } catch (e) { /* cópia local corrompida: a nuvem repõe */ }
    const usado = localStorage.getItem(CHAVE_LEGADO_USADO);
    const leg = (!usado || usado === uid) ? lerLegado() : null;
    if (leg) { localStorage.setItem(CHAVE_LEGADO_USADO, uid); normalizar(leg); salvarLocal(); return E; }
    return estadoInicial();
  }
  let E = { versao: 2, planos: {}, planoAtivo: null, sessoes: [], checkins: [], meta: {} };
  definirPlano();
  function salvarLocal() {
    if (!UID) return;
    const copia = Object.assign({}, E); delete copia.plano;
    try { localStorage.setItem(chaveLocal(), JSON.stringify(copia)); }
    catch (e) { aviso('Não consegui salvar no aparelho. Faça um backup agora.'); }
  }
  function salvar() {
    salvarLocal();
    if (window.Nuvem && UID) window.Nuvem.agendarEnvio();
  }

  /* ---------- ponte com a nuvem: documentos ---------- */
  function documentos() {
    const d = { perfil: { planoAtivo: E.planoAtivo, meta: E.meta, email: (window.Nuvem.usuario() || {}).email || null } };
    Object.keys(E.planos).forEach((id) => { d['p/' + id] = E.planos[id]; });
    E.sessoes.forEach((s) => { prepararSessao(s); d['s/' + s.id] = s; });
    E.checkins.forEach((c) => { d['c/' + c.data] = c; });
    return d;
  }
  function aplicar(chave, dado) {
    const t = chave === 'perfil' ? 'perfil' : chave.slice(0, 1), id = chave.slice(2);
    if (t === 'perfil') {
      if (dado) { if (dado.planoAtivo) E.planoAtivo = dado.planoAtivo; E.meta = dado.meta || {}; }
    } else if (t === 'p') {
      if (dado) E.planos[id] = dado; else delete E.planos[id];
    } else if (t === 's') {
      const i = E.sessoes.findIndex((s) => s.id === id);
      if (!dado) { if (i >= 0) E.sessoes.splice(i, 1); }
      else if (i >= 0) { const s = E.sessoes[i]; Object.keys(s).forEach((k) => { delete s[k]; }); Object.assign(s, dado, { id }); } // mesmo objeto: não perde o treino aberto
      else E.sessoes.push(Object.assign({}, dado, { id }));
    } else if (t === 'c') {
      E.checkins = E.checkins.filter((c) => c.data !== id);
      if (dado) E.checkins.push(Object.assign({}, dado, { data: id }));
      E.checkins.sort((a, b) => (a.data < b.data ? -1 : 1));
    }
    definirPlano();
    // dado vindo de um aparelho com o app antigo: aplica a mesma troca de plano e o ajuste do supino
    if (t === 'p' && id === PLANO_BASE) migrarPlano();
    if (t === 's' && dado) { const x = E.sessoes.find((q) => q.id === id); if (x) migrarSessao(x); }
  }

  const diaPorId = (id) => E.plano.dias.find((d) => d.id === id);
  const diaDaSemana = (w) => E.plano.dias.find((d) => d.dia === w);

  function novaSessao(diaId, data) {
    return {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      dia: diaId, data: data, inicio: null, fim: null,
      cardio: { inicio: { feito: false, min: null, vel: null }, fim: { feito: false, min: null, vel: null } },
      ex: {}, notas: '', canela: null, patrulha: null
    };
  }
  function persistir(sess) {
    if (!E.sessoes.includes(sess)) { sess.inicio = sess.inicio || Date.now(); E.sessoes.push(sess); }
    sess.resumo = null;                // recalculado no próximo envio
    if (!sess.fim) sess.foto = null;   // treino em andamento acompanha o plano atual
    salvar();
  }
  /* "foto" = cópia do dia do plano no momento do treino. Assim, mudar o plano no web não altera o histórico.
     "resumo" = números prontos para as estatísticas. Os dois são fixados quando o treino termina. */
  function prepararSessao(s) {
    const d = diaPorId(s.dia);
    if (!s.foto && d) s.foto = { nome: d.nome, foco: d.foco, exercicios: clone(d.exercicios), cardio: d.cardio ? clone(d.cardio) : null };
    if (!s.resumo || s.resumo.v !== 2) {
      const c = contagem(s), cal = calorias(s);
      s.resumo = { v: 2, kcal: cal ? cal.kcal : 0, indice: cal ? cal.indice : 0, kgMovidos: Math.round(volume(s)), feitas: c.feitas, total: c.tot,
        minutos: s.fim && s.inicio ? Math.round((s.fim - s.inicio) / 60000) : null };
    }
  }
  const exDe = (s) => (s.foto && s.foto.exercicios) || ((diaPorId(s.dia) || {}).exercicios) || [];
  /* ---------- troca de máquina ----------
     r.var = { id: '<exId>~<slug>', nome, equip } quando o exercício foi feito em outra máquina.
     A troca fica no registro do dia; histórico, sugestão de carga e recordes seguem o exercício feito de verdade.
     E.meta.trocas[exId] guarda a troca "sempre nesta academia". */
  const varId = (r) => (r && r.var && r.var.id) || null;
  function altsDe(ex) {
    const l = (window.ALTERNATIVAS && window.ALTERNATIVAS[ex.id]) || ex.alt || [];
    return l.map((a) => ({ id: ex.id + '~' + slug(a.nome), nome: a.nome, equip: a.equip || ex.equip }));
  }
  const exEf = (ex, r) => (r && r.var) ? Object.assign({}, ex, { nome: r.var.nome, equip: r.var.equip || ex.equip, orig: ex.nome }) : ex;
  function regDe(s, chave) {
    const base = chave.split('~')[0], r = s.ex[base];
    return r && (varId(r) || base) === chave ? r : null;
  }
  const chaveDe = (ex, r) => varId(r) || ex.id;
  function reg(sess, ex) {
    if (!sess.ex[ex.id]) {
      sess.ex[ex.id] = { series: [] };
      const fixa = E.meta.trocas && E.meta.trocas[ex.id];
      if (fixa) sess.ex[ex.id].var = clone(fixa);
    }
    const l = sess.ex[ex.id].series;
    while (l.length < ex.series) l.push({ kg: null, reps: null, feito: false });
    return sess.ex[ex.id];
  }
  const temAtividade = (s) => !!(s.fim || s.patrulha || s.cardio && (s.cardio.inicio.feito || s.cardio.fim.feito) ||
    Object.values(s.ex).some((r) => r.series.some((x) => x.feito) || (r.testes || []).length));
  const ordemSessao = (a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : (a.inicio || 0) - (b.inicio || 0));

  function anteriorEx(exId, sess) {
    // mesma máquina: só compara com treinos em que o exercício foi feito do mesmo jeito (original ou a mesma troca)
    const v = varId(sess.ex[exId]);
    const lista = E.sessoes.filter((s) => s !== sess && s.ex[exId] && varId(s.ex[exId]) === v && s.ex[exId].series.some((x) => x.feito) &&
      (s.data < sess.data || (s.data === sess.data && (s.inicio || 0) < (sess.inicio || Date.now()))));
    lista.sort(ordemSessao);
    return lista[lista.length - 1] || null;
  }
  function anteriorDia(sess) {
    const lista = E.sessoes.filter((s) => s !== sess && s.dia === sess.dia && temAtividade(s) &&
      (s.data < sess.data || (s.data === sess.data && (s.inicio || 0) < (sess.inicio || Date.now()))));
    lista.sort(ordemSessao);
    return lista[lista.length - 1] || null;
  }

  /* ---------- regras de progressão (conservadoras) ---------- */
  function degrau(equip, kg) {
    if (equip === 'barra') return 2.5;          // total na barra
    if (equip === 'halter') return 2;           // por halter
    if (equip === 'corpo') return 2.5;          // anilha/colete
    return kg >= 60 ? 5 : 2.5;                  // máquina e polia: próximo pino
  }
  /* Regra (revisada em 09/12/2026, com o painel de juízes):
     - carga de referência = a MAIOR carga em que ele fez ao menos o piso da faixa. Séries mais leves (aquecimento,
       pirâmide) não atrapalham; uma tentativa mais pesada que ficou abaixo do piso fica registrada, mas não vira referência;
     - sobe quando TODAS as séries com a carga de referência bateram o topo; passou 2+ reps do topo = dois degraus (teto);
     - nenhuma série chegou ao piso: manter a maior carga; só reduz 5% se repetir na próxima;
     - sem carga (peso do corpo): progride por reps, depois com anilha. Nada de "0 kg". */
  function referencia(ex, f) {
    const kgDe = (s) => num(s.kg) || 0, repsDe = (s) => num(s.reps) || 0;
    const top = Math.max.apply(null, f.map(kgDe));
    const validas = f.filter((s) => repsDe(s) >= ex.min);
    const ref = validas.length ? Math.max.apply(null, validas.map(kgDe)) : top;
    const naRef = f.filter((s) => kgDe(s) === ref).map(repsDe);
    const acima = f.filter((s) => kgDe(s) > ref);
    return { top, ref, naRef, acima, temValida: validas.length > 0 };
  }
  function sugestao(ex, series) {
    if (!series || ex.tipo === 'check') return null;
    const f = series.filter((s) => s.feito);
    if (!f.length) return null;
    if (f.length < ex.series) return { acao: 'manter', texto: 'Fez ' + f.length + ' de ' + ex.series + ' séries: manter e completar todas.' };
    if (ex.tipo === 'tempo') {
      const t = f.map((s) => num(s.reps) || 0);
      if (t.every((r) => r >= ex.max)) return { acao: 'subir', texto: 'Bateu ' + ex.max + ' s em todas: suba 10 s por série.' };
      return { acao: 'manter', texto: 'Buscar ' + ex.max + ' s em todas.' };
    }
    const unid = ex.tipo === 'distancia' ? ' m' : ' reps';
    const { ref, naRef, acima, temValida } = referencia(ex, f);
    const bateu = naRef.every((r) => r >= ex.max);
    const obs = acima.length ? ' (' + acima.map((s) => fmt(num(s.kg) * fatorKg(ex)) + '×' + fmt(num(s.reps))).join(', ') + ' ficou abaixo da faixa)' : '';
    if (!ref) { // peso do corpo, sem anilha
      if (bateu) return { acao: 'subir', texto: 'Bateu ' + ex.max + unid + ' em todas: acrescente uma anilha leve ou use a versão mais difícil.' };
      return { acao: 'manter', texto: 'Peso do corpo: buscar ' + ex.max + unid + ' em todas.' };
    }
    if (!temValida) return { acao: 'manter', texto: 'Abaixo de ' + ex.min + unid + ' com ' + fmt(ref * fatorKg(ex)) + ' kg: manter. Se repetir na próxima, reduzir 5%.' };
    if (bateu) {
      const folga = Math.min.apply(null, naRef) - ex.max;
      const passos = ex.tipo !== 'distancia' && folga >= 2 ? 2 : 1;
      let novo = ref;
      for (let k = 0; k < passos; k++) novo += degrau(ex.equip, novo);
      const fk = fatorKg(ex);
      const porque = passos > 1 ? 'Passou ' + folga + unid + ' do topo com ' + fmt(ref * fk) + ' kg: subir dois degraus, para ' : 'Bateu ' + ex.max + unid + ' com ' + fmt(ref * fk) + ' kg: subir para ';
      return { acao: 'subir', kg: novo, texto: porque + fmt(novo * fk) + ' kg.' + obs };
    }
    return { acao: 'manter', texto: 'Manter ' + fmt(ref * fatorKg(ex)) + ' kg e buscar ' + ex.max + unid + (naRef.length < f.length ? ' em todas as séries com essa carga.' : ' em todas.') + obs };
  }

  /* CARGA TESTE (14/12/2026): séries de aquecimento ou para achar a carga, guardadas em r.testes = [{ kg, reps, hora }].
     Ficam fora das séries do plano, da progressão, do volume e dos recordes; aparecem no treino, no histórico e no relatório. */
  let MODO = { ex: null, teste: false };
  function textoTestes(ex, r) {
    const l = (r && r.testes) || [];
    return l.map((s) => (ex.tipo === 'distancia' ? (num(s.kg) ? fmt(num(s.kg)) + 'kg×' : '') + fmt(num(s.reps)) + 'm'
      : (num(s.kg) !== null ? fmt(num(s.kg) * fatorKg(ex)) + '×' : '') + fmt(num(s.reps)))).join(' · ');
  }
  function textoSeries(ex, series) {
    const f = (series || []).filter((s) => s.feito);
    if (!f.length) return '';
    return f.map((s) => {
      if (ex.tipo === 'tempo') return fmt(num(s.reps)) + 's';
      if (ex.tipo === 'check') return 'feito';
      if (ex.tipo === 'distancia') return (num(s.kg) ? fmt(num(s.kg)) + 'kg×' : '') + fmt(num(s.reps)) + 'm';
      return (num(s.kg) !== null ? fmt(num(s.kg) * fatorKg(ex)) + '×' : '') + fmt(num(s.reps));
    }).join(' · ');
  }
  const prescricao = (ex) => {
    if (ex.tipo === 'check') return 'marcar quando terminar';
    const faixa = ex.min === ex.max ? String(ex.max) : ex.min + '–' + ex.max;
    const unid = ex.tipo === 'tempo' ? ' s' : ex.tipo === 'distancia' ? ' m' : '';
    return ex.series + ' × ' + faixa + unid + (ex.descanso ? ' · descanso ' + mmss(ex.descanso * 1000) : '');
  };
  const maxKg = (r) => r ? Math.max.apply(null, r.series.filter((s) => s.feito).map((s) => num(s.kg) || 0).concat([0])) : 0;
  const volume = (s) => Object.values(s.ex).reduce((t, r) => t + r.series.filter((x) => x.feito).reduce((a, x) => a + (num(x.kg) || 0) * (num(x.reps) || 0), 0), 0);
  /* ---------- calorias (revisado em 09/12/2026) ----------
     kcal = (MET − 1) × peso × horas: MET líquido, sem contar o que o corpo gasta parado.
     Musculação: MET 3,5 a 5 (Compendium of Physical Activities); cardio pelo tipo anotado no plano.
     O tempo é o do treino; acima de 150 min (cronômetro esquecido) vale a soma de séries + descansos + cardio.
     O "índice do nutricionista" (carga × reps ÷ 40, adotado em 03/12/2026) continua calculado, à parte.
     Halter conta os dois (exceto os feitos com um só); "cada perna/lado" conta os dois lados; peso do corpo fica fora. */
  const UM_HALTER = new Set(['seg-triceps-frances', 'sab-stiff-uni']);
  /* Peso total na tela: o registro continua guardando o valor POR halter (progressão e índice não mudam).
     Halter conta os dois, exceto os feitos com um só. */
  const fatorKg = (ex) => (ex.equip === 'halter' && !ex.umHalter && !UM_HALTER.has(ex.id)) ? 2 : 1;
  const TETO_MIN = 150;
  function indiceNutri(s) {
    let total = 0;
    exDe(s).forEach((ex0) => {
      const r = s.ex[ex0.id], ex = exEf(ex0, r);
      if (ex.tipo !== 'carga' || ex.equip === 'corpo' || !r) return;
      const lados = ex.lados ? ex.lados : (/cada (perna|lado|braço)/i.test(ex.nome) ? 2 : 1);
      r.series.filter((x) => x.feito).forEach((x) => {
        const reps = num(x.reps) || 0;
        if (!reps) return;
        let kg = num(x.kg) || 0;
        if (ex.equip === 'halter' && !ex.umHalter && !UM_HALTER.has(ex0.id)) kg *= 2;
        total += kg * reps * lados;
      });
    });
    return Math.round(total / 40);
  }
  function pesoEm(data) {
    const l = E.checkins.filter((c) => c.peso != null && c.data <= data);
    const c = l.length ? l[l.length - 1] : E.checkins.find((x) => x.peso != null);
    return c ? num(c.peso) : 85;
  }
  const metCardio = (como) => /corrida/i.test(como) ? 9 : /escada/i.test(como) ? 8.8 : /inclinada/i.test(como) ? (/leve/i.test(como) ? 4.5 : 6) : 5;
  function calorias(s) {
    const d = diaPorId(s.dia);
    if (!d || d.patrulha) return null;
    const plCardio = (s.foto && s.foto.cardio) || d.cardio;
    let cardioMin = 0, cardioKcalH = 0;
    ['inicio', 'fim'].forEach((q) => {
      const r = s.cardio && s.cardio[q];
      if (!r || !r.feito) return;
      const m = num(r.min) || (plCardio && plCardio[q] ? plCardio[q].min : 0) || 0;
      cardioMin += m; cardioKcalH += m * (metCardio(plCardio && plCardio[q] ? plCardio[q].como : '') - 1);
    });
    let seriesMin = 0;
    exDe(s).forEach((ex) => { const r = s.ex[ex.id]; if (r) seriesMin += r.series.filter((x) => x.feito).length * ((ex.descanso || 60) + 45) / 60; });
    const fim = s.fim || (s === SESS ? Date.now() : null);
    let total = s.inicio && fim ? (fim - s.inicio) / 60000 : null, estimado = false;
    if (total === null || total > TETO_MIN || total < cardioMin) { total = seriesMin + cardioMin; estimado = true; }
    const muscMin = Math.max(0, total - cardioMin);
    if (!muscMin && !cardioMin) return null;
    const kg = pesoEm(s.data);
    const baixo = (muscMin * (3.5 - 1) + cardioKcalH) / 60 * kg;
    const alto = (muscMin * (5 - 1) + cardioKcalH) / 60 * kg;
    return { kcal: Math.round((baixo + alto) / 2), min: Math.round(baixo), max: Math.round(alto), minutos: Math.round(total), estimado, indice: indiceNutri(s) };
  }
  const kcalTxt = (c) => c ? '≈ ' + fmtMil(c.min) + '–' + fmtMil(c.max) : '–';
  function contagem(sess) {
    const d = diaPorId(sess.dia);
    let tot = 0, feitas = 0;
    exDe(sess).forEach((ex) => { tot += ex.series; const r = sess.ex[ex.id]; if (r) feitas += r.series.filter((x) => x.feito).length; });
    return { tot, feitas };
  }

  /* ---------- avisos e modal ---------- */
  let avisoT = null;
  function aviso(txt) {
    const a = $('#aviso'); a.textContent = txt; a.hidden = false;
    clearTimeout(avisoT); avisoT = setTimeout(() => { a.hidden = true; }, 2600);
  }
  function modal(titulo, corpo, botoes) {
    const m = $('#modal');
    m.innerHTML = '<div class="caixa"><h2>' + esc(titulo) + '</h2>' + corpo +
      '<div style="margin-top:16px">' + botoes.map((b, i) => '<button class="btn ' + (b.cls || '') + '" data-mb="' + i + '">' + esc(b.rot) + '</button>').join('') + '</div></div>';
    m.hidden = false;
    m.onclick = (ev) => {
      const b = ev.target.closest('[data-mb]');
      if (b) { const acao = botoes[+b.dataset.mb].acao; const fechar = acao ? acao(m) : true; if (fechar !== false) fecharModal(); }
      else if (ev.target === m) fecharModal();
    };
  }
  function fecharModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !$('#modal').hidden) fecharModal(); });

  /* ---------- áudio, vibração e tela ligada ---------- */
  let audio = null;
  function desbloquearAudio() {
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { audio = null; }
  }
  document.addEventListener('pointerdown', desbloquearAudio, { passive: true });
  const nativo = () => !!(window.AndroidPonte && window.AndroidPonte.agendar);
  function bip() {
    if (nativo()) return; // no app Android o alerta é nativo (funciona com a tela bloqueada)
    if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 700]);
    if (!audio) return;
    const t0 = audio.currentTime;
    [0, 0.25, 0.5].forEach((d, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sine'; o.frequency.value = i === 2 ? 1175 : 880;
      g.gain.setValueAtTime(0.0001, t0 + d);
      g.gain.exponentialRampToValueAtTime(0.4, t0 + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.2);
      o.connect(g); g.connect(audio.destination); o.start(t0 + d); o.stop(t0 + d + 0.22);
    });
  }
  let trava = null;
  async function manterTela(ligar) {
    try {
      if (ligar && 'wakeLock' in navigator && !trava) { trava = await navigator.wakeLock.request('screen'); trava.addEventListener('release', () => { trava = null; }); }
      if (!ligar && trava) { await trava.release(); trava = null; }
    } catch (e) { trava = null; }
  }

  /* ---------- cronômetro de descanso ---------- */
  let T = null;
  try { T = JSON.parse(localStorage.getItem(CHAVE_TIMER)); } catch (e) { T = null; }
  const salvarT = () => {
    if (T) localStorage.setItem(CHAVE_TIMER, JSON.stringify(T)); else localStorage.removeItem(CHAVE_TIMER);
    if (nativo()) {
      if (T && T.fim > Date.now()) window.AndroidPonte.agendar(Math.round(T.fim - Date.now()));
      else if (!T) window.AndroidPonte.cancelar();
    }
  };
  function iniciarTimer(seg, rotulo) {
    desbloquearAudio();
    T = { fim: Date.now() + seg * 1000, total: seg * 1000, rotulo: rotulo, avisado: false };
    salvarT(); tick();
  }
  function ajustarTimer(d) {
    if (!T) return;
    const agora = Date.now();
    if (T.fim < agora) T.fim = agora;
    T.fim = Math.max(agora, T.fim + d * 1000);
    T.total = Math.max(1000, T.total + d * 1000);
    if (T.fim > agora) T.avisado = false;
    salvarT(); tick();
  }
  function pararTimer() { T = null; salvarT(); tick(); }
  function tick() {
    const dc = document.getElementById('decorrido');
    if (dc && SESS && rotaAtual.v === 'treino') dc.textContent = textoDecorrido();
    const el = $('#timer');
    if (!T) { el.hidden = true; el.classList.remove('fim'); return; }
    const resta = T.fim - Date.now();
    el.hidden = false;
    if (resta <= 0) {
      if (!T.avisado) { T.avisado = true; T.falou = sorteia(FALAS_DESCANSO); salvarT(); bip(); }
      el.classList.add('fim');
      $('#timer-tempo').textContent = '0:00';
      $('#timer-rotulo').textContent = T.falou || 'Próxima série.';
      $('#timer-progresso').style.width = '100%';
      if (-resta > 45000) pararTimer();
      return;
    }
    el.classList.remove('fim');
    $('#timer-tempo').textContent = mmss(resta);
    $('#timer-rotulo').textContent = T.rotulo;
    $('#timer-progresso').style.width = Math.min(100, 100 * (1 - resta / T.total)) + '%';
  }
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', () => { tick(); if (!document.hidden && rotaAtual.v === 'treino') manterTela(true); });
  $('#timer-mais').onclick = () => ajustarTimer(15);
  $('#timer-menos').onclick = () => ajustarTimer(-15);
  $('#timer-pular').onclick = pararTimer;

  /* ---------- compartilhar, copiar, baixar ---------- */
  function baixar(texto, nome, mime) {
    if (window.AndroidPonte && window.AndroidPonte.salvar) { window.AndroidPonte.salvar(texto, nome, mime); return; }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: mime }));
    a.download = nome; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  async function compartilhar(texto, nome, mime) {
    if (window.AndroidPonte && window.AndroidPonte.compartilhar) { window.AndroidPonte.compartilhar(texto, nome, mime); return true; }
    if (navigator.share) {
      try {
        const arq = new File([texto], nome, { type: mime });
        if (navigator.canShare && navigator.canShare({ files: [arq] })) await navigator.share({ files: [arq], title: nome });
        else await navigator.share({ title: nome, text: texto });
        return true;
      } catch (e) { if (e && e.name === 'AbortError') return false; }
    }
    baixar(texto, nome, mime); return true;
  }
  async function copiar(texto) {
    if (window.AndroidPonte && window.AndroidPonte.copiar) { window.AndroidPonte.copiar(texto); return true; }
    try { await navigator.clipboard.writeText(texto); return true; } catch (e) {
      const ta = document.createElement('textarea'); ta.value = texto; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } ta.remove(); return ok;
    }
  }

  /* ---------- rotas ---------- */
  let rotaAtual = { v: 'inicio' };
  let SESS = null;
  function ir(h) {
    if (location.hash !== '#/' + h) history.pushState(null, '', '#/' + h);
    rota();
  }
  window.addEventListener('popstate', rota);
  function marcarNav(v) {
    const sel = { inicio: 'inicio', treino: 'treino', resumo: 'treino', painel: 'painel', estatisticas: 'painel', evolucao: 'painel',
      historico: 'historico', sessao: 'historico', relatorio: 'historico', plano: 'plano', backup: 'backup', questionario: 'questionario' }[v] || 'inicio';
    document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('sel', a.dataset.nav === sel));
  }
  function rota() {
    const partes = location.hash.replace(/^#\/?/, '').split('/');
    const v = partes[0] || 'inicio', a = partes[1], b = partes[2];
    rotaAtual = { v, a, b };
    const cl = document.body.classList;
    cl.remove('em-treino', 'sem-nav', 'estreito', 'tela-login');
    if (!$('#modal').hidden) fecharModal();
    if (!UID) return telaLogin();
    marcarNav(v);
    $('#voltar').hidden = ['inicio', 'painel', 'estatisticas', 'historico', 'plano', 'backup', 'treino'].includes(v) || !partes[0];
    $('#topo-dir').textContent = '';
    if (v !== 'treino') manterTela(false);
    app.onclick = (ev) => { const i = ev.target.closest('[data-ir]'); if (i) ir(i.dataset.ir); };
    app.oninput = null; app.onchange = null;
    window.scrollTo(0, 0);
    if (['resumo', 'sessao', 'relatorio', 'backup', 'evolucao', 'questionario'].includes(v)) cl.add('estreito');
    if (v === 'treino') {
      const dia = a || diaDaSemana(new Date().getDay()).id;
      return telaTreino(dia, b);
    }
    if (v === 'resumo') return telaResumo(a);
    if (v === 'historico') return telaHistorico();
    if (v === 'sessao') return telaSessao(a);
    if (v === 'evolucao') return telaEvolucao(a);
    if (v === 'relatorio') return telaRelatorio(a);
    if (v === 'backup') return telaBackup();
    if (v === 'plano') return telaPlano(a);
    if (v === 'colar') return telaColar();
    if (v === 'questionario') return telaQuestionario(a);
    if (v === 'estatisticas' || v === 'painel') {
      try { return telaEstatisticas(); } catch (e) {
        console.error(e);
        app.innerHTML = '<h1>Evolução</h1><div class="alfred">O painel falhou ao montar. Detalhe técnico: <b>' + esc(String(e && e.stack || e).slice(0, 400)) + '</b></div>';
        return;
      }
    }
    return telaInicio();
  }
  window.addEventListener('hashchange', rota);
  $('#voltar').onclick = () => { if (history.length > 1) history.back(); else ir(''); };

  /* ---------- tela: início ---------- */
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const fmtMil = (n) => Math.round(n || 0).toLocaleString('pt-BR');
  const nomeUsuario = () => String(E.meta.nome || '').trim();
  function saudacao() {
    const h = new Date().getHours();
    const s = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    return s + (nomeUsuario() ? ', ' + nomeUsuario() : '');
  }
  function sessaoHoje(diaId) { return E.sessoes.find((s) => s.dia === diaId && s.data === hojeIso()); }
  const tit = (d) => (d && (d.foco || d.nome)) || '–';
  function minutosEstimados(d) {
    if (!d || d.patrulha) return null;
    let s = 0;
    d.exercicios.forEach((ex) => { s += (ex.series || 0) * (45 + (ex.descanso || 0)); });
    return Math.round(s / 60 + (d.cardio ? (d.cardio.inicio.min || 0) + (d.cardio.fim.min || 0) : 0));
  }
  function semanasSeguidas(todas, semIni, meta) {
    const diasCom = (l) => new Set(l.map((s) => s.data)).size;
    let seq = 0;
    for (let i = 1; i < 105; i++) {
      const a = iso(addDias(semIni, -7 * i)), b = iso(addDias(semIni, -7 * i + 6));
      if (diasCom(todas.filter((s) => s.data >= a && s.data <= b)) >= meta) seq++; else break;
    }
    if (diasCom(todas.filter((s) => s.data >= iso(semIni))) >= meta) seq++;
    return seq;
  }
  function abrirCheckin(depois) {
    const ult = E.checkins[E.checkins.length - 1];
    modal('Check-in de peso e cintura',
      '<div class="alfred">Uma vez por semana, em jejum, sempre do mesmo jeito.</div>' +
      '<div class="grade"><div><label class="rot">Peso</label><div class="campo"><input id="ck-peso" inputmode="decimal" placeholder="' + (ult && ult.peso != null ? fmt(ult.peso) : '0') + '"><span>kg</span></div></div>' +
      '<div><label class="rot">Cintura</label><div class="campo"><input id="ck-cintura" inputmode="decimal" placeholder="' + (ult && ult.cintura != null ? fmt(ult.cintura) : '0') + '"><span>cm</span></div></div></div>',
      [{ rot: 'Registrar', acao: () => {
        const peso = num($('#ck-peso').value), cintura = num($('#ck-cintura').value);
        if (peso === null && cintura === null) { aviso('Informe ao menos o peso.'); return false; }
        E.checkins = E.checkins.filter((c) => c.data !== hojeIso());
        E.checkins.push({ data: hojeIso(), peso, cintura }); E.checkins.sort((a, b) => (a.data < b.data ? -1 : 1));
        salvar(); aviso('Check-in registrado.'); if (depois) depois();
      } }, { rot: 'Cancelar', cls: 'sec' }]);
  }

  function telaInicio() {
    const hoje = new Date(), hojeI = iso(hoje);
    const dHoje = diaDaSemana(hoje.getDay());
    const sHoje = sessaoHoje(dHoje.id);
    const seg = inicioSemana(hoje), segI = iso(seg);
    const todas = E.sessoes.filter(temAtividade).sort(ordemSessao);
    let semana = '';
    for (let i = 0; i < 7; i++) {
      const d = addDias(seg, i), di = iso(d);
      const feito = todas.some((s) => s.data === di);
      semana += '<button class="' + (di === hojeI ? 'hoje ' : '') + (feito ? 'feito' : '') + '" data-ir="treino/' + diaDaSemana(d.getDay()).id + '" aria-label="' + NOME_DIA[d.getDay()] + (feito ? ', treino feito' : '') + '">' + SIG[d.getDay()] + '<i></i></button>';
    }
    let rotBtn = 'Começar treino';
    if (sHoje && sHoje.fim) rotBtn = 'Treino feito · ver';
    else if (sHoje && temAtividade(sHoje)) rotBtn = 'Continuar treino';
    const nSeries = dHoje.exercicios.reduce((t, ex) => t + (ex.series || 0), 0);
    const min = minutosEstimados(dHoje);
    const chips = dHoje.patrulha ? '<span>caminhada</span><span>corrida</span><span>trilha</span>'
      : '<span>' + dHoje.exercicios.length + ' exercícios</span><span>' + nSeries + ' séries</span>' + (min ? '<span>~' + min + ' min</span>' : '');
    const sub = dHoje.patrulha ? 'Ar livre, no seu ritmo.'
      : dHoje.cardio ? textoCardioDia(dHoje.cardio) : '';

    const meta = E.meta.treinosSemana || diasDeTreino();
    const estaSem = todas.filter((s) => s.data >= segI && s.data <= hojeI);
    const nSem = new Set(estaSem.map((s) => s.data)).size;
    const kcalSem = estaSem.reduce((t, s) => { prepararSessao(s); return t + (s.resumo.kcal || 0); }, 0);
    const seq = semanasSeguidas(todas, seg, meta);

    let nota = '';
    const temCheckin = E.checkins.some((c) => c.data >= segI);
    const rec = recordes(todas, catalogoEx(todas), iso(addDias(seg, -7)), hojeI)[0];
    if (!temCheckin) nota = '<div class="alfred" style="margin-top:18px">Falta o check-in de peso e cintura desta semana. <button class="link mini" id="in-ck" style="color:var(--amber)">Registrar agora</button></div>';
    else if (rec) nota = '<div class="alfred" style="margin-top:18px">Recorde de ' + NOME_DIA[deIso(rec.quando).getDay()].toLowerCase() + ': <b>' + esc(rec.ex.nome) + ' · ' + fmt(rec.kg) + ' kg × ' + rec.reps + '</b>.</div>';

    const dias = E.plano.dias.slice().sort((a, b) => ((a.dia + 6) % 7) - ((b.dia + 6) % 7)).map((d) =>
      '<button data-ir="treino/' + d.id + '" class="' + (d.id === dHoje.id ? 'hoje' : '') + '"><span>' + SIG[d.dia] + '</span><b>' + esc(tit(d)) + '</b><em>' +
      (d.patrulha ? 'ar livre' : d.exercicios.length + ' ex.') + '</em></button>').join('');
    const ini = (nomeUsuario() || ((window.Nuvem.usuario() || {}).email) || 'R').slice(0, 1).toUpperCase();

    app.innerHTML =
      '<div class="in-topo"><div><div class="eb">' + NOME_DIA[hoje.getDay()] + ' · ' + pad(hoje.getDate()) + ' ' + MESES[hoje.getMonth()] + '</div>' +
      '<div class="in-ola">' + esc(saudacao()) + '</div></div><a class="avatar" href="#/backup" aria-label="Conta e dados">' + esc(ini) + '</a></div>' +
      '<div class="semana">' + semana + '</div>' +
      '<div class="in-grade"><div>' +
      '<div class="hud hero"><div class="eb">Treino de hoje</div>' +
      '<div class="hero-tit">' + esc(tit(dHoje)) + '</div>' + (sub ? '<div class="hero-sub">' + esc(sub) + '</div>' : '') +
      '<div class="chips">' + chips + '</div>' +
      '<button class="btn" data-ir="treino/' + dHoje.id + '">' + rotBtn + ' <span aria-hidden="true">▸</span></button></div></div>' +
      '<div><div class="stats">' +
      '<div><b>' + seq + '</b><span>semanas<br>seguidas</span></div>' +
      '<div><b>' + nSem + '<small>/' + meta + '</small></b><span>treinos na<br>semana</span></div>' +
      '<div><b>' + fmtMil(kcalSem) + '</b><span>kcal na<br>semana</span></div></div>' +
      nota +
      '<h2>Semana</h2><div class="in-dias">' + dias + '</div>' +
      '<div class="in-atalhos"><button class="btn sec" data-ir="relatorio">Relatório</button><button class="btn sec" data-ir="plano">Planos</button></div>' +
      '<button class="btn sec in-quest" data-ir="questionario">Questionário para o personal</button>' +
      '</div></div>' +
      '<div class="assin">O RESULTADO FALA.</div>';
    const ck = $('#in-ck');
    if (ck) ck.onclick = () => abrirCheckin(telaInicio);
    if (!abrirPrimeiroAcesso()) perguntaSegunda();
  }

  /* ---------- questionário de primeiro acesso (questionario.js) ----------
     Abre sozinho uma vez por abertura do app para conta sem treino registrado que não fez nem pulou o questionário.
     Espera a primeira leitura da nuvem: em aparelho novo, o histórico ainda não chegou e a conta antiga pareceria nova. */
  let NUVEM_LIDA = false, QUEST_ABERTO = false;
  const primeiroAcesso = () => !!(UID && NUVEM_LIDA && !QUEST_ABERTO && window.Questionario && !E.meta.questionario && !E.sessoes.some(temAtividade));
  function abrirPrimeiroAcesso() {
    if (!primeiroAcesso() || !$('#modal').hidden) return false;
    QUEST_ABERTO = true; ir('questionario'); return true;
  }
  function telaQuestionario(parte) {
    try {
      const ult = (k) => { const c = E.checkins.filter((x) => x[k] != null).slice(-1)[0]; return c ? c[k] : null; };
      window.Questionario.tela({ app, uid: UID, esc, num, aviso, modal, copiar, compartilhar, ir,
        sugestoes: { nome: nomeUsuario(), peso: ult('peso'), cintura: ult('cintura') },
        pular: () => { E.meta.questionario = { pulado: hojeIso() }; salvar(); },
        concluir: (r) => {
          E.meta.questionario = { feito: hojeIso() };
          if (!nomeUsuario()) E.meta.nome = String(r.nome || '').trim().slice(0, 24);
          // conta nova: as medidas já valem como o primeiro check-in
          if (!E.checkins.length) E.checkins.push({ data: hojeIso(), peso: r.peso, cintura: r.cintura == null ? null : r.cintura });
          salvar();
        } }, parte);
    } catch (e) {
      console.error(e);
      app.innerHTML = '<h1>Questionário</h1><div class="alfred" style="margin-top:12px">Não consegui abrir o questionário. Feche e abra o app. Ele continua no Início e em Dados.</div>' +
        '<button class="btn sec" id="q-sair">Ir para o início</button>';
      $('#q-sair').onclick = () => ir('inicio');
    }
  }

  /* ---------- pergunta de segunda (relatório da semana anterior) ---------- */
  function perguntaSegunda() {
    const hoje = new Date();
    const semAtual = iso(inicioSemana(hoje));
    const semPassada = iso(addDias(inicioSemana(hoje), -7));
    if (E.meta.perguntado === semAtual || E.meta.adiado === hojeIso()) return;
    const teve = E.sessoes.some((s) => s.data >= semPassada && s.data < semAtual && temAtividade(s));
    if (!teve) return;
    modal('Relatório da semana',
      '<div class="alfred">A semana de ' + br(semPassada) + ' a ' + br(iso(addDias(deIso(semPassada), 6))) +
      ' fechou. Quer exportar o relatório para ajustar as cargas?</div>',
      [
        { rot: 'Exportar relatório', acao: () => { E.meta.perguntado = semAtual; salvar(); ir('relatorio/' + semPassada); } },
        { rot: 'Mais tarde', cls: 'sec', acao: () => { E.meta.adiado = hojeIso(); salvar(); } },
        { rot: 'Pular esta semana', cls: 'sec', acao: () => { E.meta.perguntado = semAtual; salvar(); } }
      ]);
  }

  /* ---------- tela: treino (uma coisa por vez) ----------
     O treino vira uma sequência de passos: cardio do começo, cada exercício, cardio do fim, canela (dias de
     corrida) e o fechamento. A tela mostra um passo e uma série por vez; a lista completa fica ao lado no PC
     e no menu ⋯ no celular. Os dados gravados seguem no mesmo formato de antes. */
  function textoCardioDia(c) {
    const a = c.inicio.min > 0 ? c.inicio.min + ' min no começo' : '', b = c.fim.min > 0 ? c.fim.min + ' min no fim' : '';
    return a || b ? 'Cardio de ' + [a, b].filter(Boolean).join(' e ') : '';
  }
  const diasDeTreino = () => E.plano.dias.filter((d) => !d.descanso).length;
  let PASSO = null; // { sess, dia, k: passo atual, i: série em foco }
  function passosDe(d) {
    const p = [];
    // cardio com 0 min (plano colado em texto só com começo ou só com fim) não vira passo
    if (d.cardio && d.cardio.inicio.min > 0) p.push({ tipo: 'cardio', qual: 'inicio' });
    d.exercicios.forEach((ex) => p.push({ tipo: 'ex', ex }));
    if (d.cardio && d.cardio.fim.min > 0) p.push({ tipo: 'cardio', qual: 'fim' });
    if (d.corrida) p.push({ tipo: 'canela' });
    p.push({ tipo: 'fim' });
    return p;
  }
  function seriesFeitas(ex) { const r = SESS.ex[ex.id]; return r ? r.series.slice(0, ex.series).filter((x) => x.feito).length : 0; }
  function passoFeito(p) {
    if (p.tipo === 'cardio') return !!SESS.cardio[p.qual].feito;
    if (p.tipo === 'ex') return seriesFeitas(p.ex) >= p.ex.series;
    if (p.tipo === 'canela') return SESS.canela != null;
    return !!SESS.fim;
  }
  function passoNome(d, p) {
    if (p.tipo === 'cardio') return 'Cardio · ' + (p.qual === 'inicio' ? 'começo' : 'fim');
    if (p.tipo === 'ex') return SESS ? exEf(p.ex, SESS.ex[p.ex.id]).nome : p.ex.nome;
    if (p.tipo === 'canela') return 'Canela';
    return 'Fechar o treino';
  }
  function passoInfo(d, p) {
    if (p.tipo === 'cardio') return (d.cardio[p.qual].min || '') + ' min';
    if (p.tipo === 'ex') return p.ex.tipo === 'check' ? (passoFeito(p) ? 'feito' : '') : seriesFeitas(p.ex) + '/' + p.ex.series;
    if (p.tipo === 'canela') return SESS.canela != null ? SESS.canela + '/10' : '';
    return '';
  }
  const primeiroAberto = (passos) => { const k = passos.findIndex((p) => p.tipo !== 'fim' && !passoFeito(p)); return k >= 0 ? k : passos.length - 1; };
  function textoDecorrido() {
    if (!SESS) return '';
    if (SESS.fim) return 'Treino de ' + br(SESS.data);
    if (!SESS.inicio) return 'Pronto para começar';
    const t = Math.max(0, Math.floor((Date.now() - SESS.inicio) / 1000));
    const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return 'Em treino · ' + (h ? h + ':' + pad(m) : m) + ':' + pad(s);
  }

  function telaTreino(diaId, sessId) {
    const d = diaPorId(diaId);
    if (!d) return ir('');
    if (sessId) SESS = E.sessoes.find((s) => s.id === sessId) || null;
    else SESS = sessaoHoje(diaId) || null;
    if (!SESS) SESS = novaSessao(diaId, hojeIso());
    if (!d.patrulha) manterTela(true);
    if (d.patrulha) return telaPatrulha(d);
    document.body.classList.add('em-treino');
    const passos = passosDe(d);
    if (!PASSO || PASSO.sess !== SESS.id || PASSO.dia !== d.id) PASSO = { sess: SESS.id, dia: d.id, k: SESS.fim ? passos.length - 1 : primeiroAberto(passos), i: null };
    PASSO.k = Math.min(PASSO.k, passos.length - 1);
    desenharTreino(d, passos);
  }

  function listaPassosHtml(d, passos) {
    return '<div class="lista-passos">' + passos.map((p, k) =>
      '<button data-passo="' + k + '" class="' + (k === PASSO.k ? 'atual ' : '') + (passoFeito(p) ? 'ok' : '') + '"><i></i><span>' + esc(passoNome(d, p)) + '</span><em>' + esc(passoInfo(d, p)) + '</em></button>').join('') + '</div>';
  }

  function desenharTreino(d, passos) {
    const p = passos[PASSO.k];
    const reposicao = deIso(SESS.data).getDay() !== d.dia;
    const seg = passos.map((q, k) => '<button data-passo="' + k + '" class="' + (k === PASSO.k ? 'atual' : passoFeito(q) ? 'ok' : '') + '" aria-label="' + esc(passoNome(d, q)) + '"><i></i></button>').join('');
    let foco;
    if (p.tipo === 'ex') foco = focoExercicio(d, passos, p);
    else if (p.tipo === 'cardio') foco = focoCardio(d, passos, p);
    else if (p.tipo === 'canela') foco = focoCanela(d, passos);
    else foco = focoFim(d);
    app.innerHTML =
      '<div class="tr"><aside class="tr-lista"><div class="eb">' + esc(tit(d)) + (reposicao ? ' · reposição' : '') + '</div>' + listaPassosHtml(d, passos) + '</aside>' +
      '<div class="tr-principal">' +
      '<div class="tr-cab' + (p.tipo === 'ex' ? ' com-aj' : '') + '"><button class="qd" data-ir="inicio" aria-label="Voltar ao início"><svg class="ic"><use href="#i-voltar"/></svg></button>' +
      '<div class="meio" id="decorrido">' + esc(textoDecorrido()) + '</div>' +
      (p.tipo === 'ex' ? '<button class="qd aj" id="tr-ajuda" aria-label="Como fazer este exercício">?</button>' : '') +
      '<button class="qd" id="tr-menu" aria-label="Mais opções"><svg class="ic"><use href="#i-mais"/></svg></button></div>' +
      '<div class="tr-seg">' + seg + '</div>' +
      '<div class="tr-foco">' + foco + '</div></div></div>';
    ligarTreino(d, passos);
  }

  function proximoTexto(d, passos) {
    const q = passos[PASSO.k + 1];
    if (!q) return '';
    const info = q.tipo === 'ex' ? prescricao(q.ex).split(' · ')[0] : q.tipo === 'cardio' ? d.cardio[q.qual].como : '';
    return '<div class="tr-prox"><span class="muted">Próximo ▸</span><span>' + esc(passoNome(d, q)) + (info ? ' · ' + esc(info) : '') + '</span></div>';
  }
  const campoNum = (id, rot, valor, prop, modo) => '<div class="tr-num"><div class="l">' + rot + '</div>' +
    '<input id="' + id + '" inputmode="' + modo + '" autocomplete="off" aria-label="' + rot + '" value="' + (valor != null ? esc(fmt(valor)) : '') + '" placeholder="' + (prop != null ? esc(fmt(prop)) : '—') + '"' + (prop == null && valor == null ? ' class="vago"' : '') + '>' +
    '<div class="tr-step"><button data-step="' + id + '" data-d="-1" aria-label="Diminuir ' + rot + '">−</button><button data-step="' + id + '" data-d="1" aria-label="Aumentar ' + rot + '">+</button></div></div>';

  function focoExercicio(d, passos, p) {
    const ex0 = p.ex, r = reg(SESS, ex0), ex = exEf(ex0, r), antS = anteriorEx(ex0.id, SESS);
    if (PASSO.i == null || PASSO.i >= ex.series) { const a = r.series.slice(0, ex.series).findIndex((x) => !x.feito); PASSO.i = a >= 0 ? a : ex.series - 1; }
    const i = PASSO.i, s = r.series[i];
    const nEx = d.exercicios.indexOf(ex0) + 1;
    let h = '<div class="eb">Exercício ' + pad(nEx) + '/' + pad(d.exercicios.length) + (ex.principal ? ' · principal' : '') + '</div>' +
      '<div class="tr-nome">' + esc(ex.nome) + '</div>' +
      (ex.tipo !== 'check' ? '<div class="tr-troca">' + (ex.orig ? '<span class="muted">no lugar de ' + esc(ex.orig) + '</span> · ' : '') +
        '<button class="link" id="tr-trocar">' + (ex.orig ? 'trocar de novo' : 'trocar máquina') + '</button></div>' : '');
    if (ex.tipo === 'check') {
      return h + '<div class="tr-dica">' + esc(prescricao(ex)) + '</div>' + proximoTexto(d, passos) +
        '<div class="tr-acao"><button class="btn" id="tr-ok">' + (s.feito ? 'Feito ✓ · desmarcar' : 'Marcar como feito <span aria-hidden="true">✓</span>') + '</button></div>';
    }
    if (MODO.ex !== ex0.id) MODO = { ex: ex0.id, teste: false };
    const comTeste = ex.tipo === 'carga' || ex.tipo === 'distancia';
    const teste = comTeste && MODO.teste;
    if (comTeste) h += '<div class="tr-modo"><button data-modo="teste" class="' + (teste ? 'sel' : '') + '">Carga teste</button>' +
      '<button data-modo="trab" class="' + (teste ? '' : 'sel') + '">Carga de trabalho</button></div>';
    const tt = textoTestes(ex, r);
    if (tt) h += '<div class="tr-testes">Teste hoje: ' + (r.testes || []).map((x, j) =>
      '<span>' + esc(textoTestes(ex, { testes: [x] })) + ' <button class="link" data-rmteste="' + j + '" aria-label="apagar teste">✕</button></span>').join(' · ') + '</div>';
    h += '<div class="tr-series' + (teste ? ' apagado' : '') + '">' + r.series.slice(0, ex.series).map((x, j) =>
      '<button data-serie="' + j + '" class="' + (j === i && !teste ? 'atual ' : '') + (x.feito ? 'ok' : '') + '">' + (x.feito ? esc(textoSeries(ex, [x])) + ' ✓' : 'Série ' + (j + 1)) + '</button>').join('') + '</div>';
    if (teste) {
      const ult = (r.testes || []).slice(-1)[0];
      const f = fatorKg(ex);
      h += '<div class="tr-nums">' + campoNum('v-kg', f > 1 ? 'kg teste (total)' : 'kg teste', null, ult && num(ult.kg) !== null ? num(ult.kg) * f : null, 'decimal') +
        campoNum('v-reps', ex.tipo === 'distancia' ? 'metros' : 'reps', null, ult ? num(ult.reps) : null, 'numeric') + '</div>';
      return h + '<div class="tr-dica"><b>Carga teste</b>: aquecimento ou série para achar a carga do dia. Fica anotada, mas não conta nas ' + ex.series +
        ' séries do plano, na progressão nem nos recordes. Achou a carga? Toque em <b>Carga de trabalho</b>.' +
        (ex.obs ? '<br><span class="tr-obs">' + esc(ex.obs) + '</span>' : '') + '</div>' + proximoTexto(d, passos) +
        '<div class="tr-acao"><button class="btn sec" id="tr-ok">Anotar teste</button></div>';
    }
    // proposta: o que já foi anotado; senão a série anterior de hoje, a última vez ou a sugestão de subir
    const ph = placeholders(ex, i, antS);
    const sg = antS ? sugestao(ex, antS.ex[ex0.id].series) : null;
    const kgHoje = r.series.slice(0, i).some((x) => num(x.kg) !== null);
    let kgP = ph.kg;
    if (!kgHoje && sg && sg.acao === 'subir' && sg.kg) kgP = sg.kg;
    const faixa = ex.min === ex.max ? String(ex.max) : ex.min + '–' + ex.max;
    if (ex.tipo === 'tempo') {
      h += '<div class="tr-nums um">' + campoNum('v-reps', 'segundos', num(s.reps), ph.reps != null ? ph.reps : ex.min, 'numeric') + '</div>';
    } else {
      const f = fatorKg(ex);
      h += '<div class="tr-nums">' + campoNum('v-kg', f > 1 ? 'kg (total)' : 'kg', num(s.kg) === null ? null : num(s.kg) * f, kgP == null ? null : kgP * f, 'decimal') +
        campoNum('v-reps', ex.tipo === 'distancia' ? 'metros' : 'reps', num(s.reps), ph.reps, 'numeric') + '</div>';
    }
    let dica = 'Alvo ' + ex.series + ' × ' + faixa + (ex.tipo === 'tempo' ? ' s' : ex.tipo === 'distancia' ? ' m' : '');
    if (antS) dica += ' · última vez ' + esc(textoSeries(ex, antS.ex[ex0.id].series));
    if (sg) dica += '<br><b class="' + (sg.acao === 'subir' ? 'sobe' : '') + '">' + (sg.acao === 'subir' ? '▲ ' : '') + esc(sg.texto) + '</b>';
    else if (!antS) dica += '<br>' + (ex.orig ? 'Primeira vez nesta máquina: hoje você define a carga.' : 'Primeira vez: hoje você define a carga.');
    if (ex.obs) dica += '<br><span class="tr-obs">' + esc(ex.obs) + '</span>';
    return h + '<div class="tr-dica">' + dica + '</div>' + proximoTexto(d, passos) +
      '<div class="tr-acao"><button class="btn" id="tr-ok">' + (s.feito ? 'Atualizar série' : 'Feito <span aria-hidden="true">✓</span>') + '</button>' +
      (s.feito ? '<button class="desfazer" id="tr-desfazer">desmarcar esta série</button>' : '') + '</div>';
  }

  function focoCardio(d, passos, p) {
    const c = d.cardio[p.qual], r = SESS.cardio[p.qual];
    const corrida = /corrida/i.test(c.como);
    return '<div class="eb">Cardio · ' + (p.qual === 'inicio' ? 'começo' : 'fim') + (r.feito ? ' · feito ✓' : '') + '</div>' +
      '<div class="tr-nome">' + esc(c.como) + '</div>' +
      '<div class="tr-nums' + (corrida ? '' : ' um') + '">' + campoNum('v-min', 'minutos', r.min, c.min, 'numeric') +
      (corrida ? campoNum('v-vel', 'km/h', r.vel, null, 'decimal') : '') + '</div>' +
      '<div class="tr-cardio-v"><button class="btn sec peq" id="tr-cron">⏱ Cronometrar</button></div>' +
      proximoTexto(d, passos) +
      '<div class="tr-acao"><button class="btn" id="tr-ok">' + (r.feito ? 'Atualizar' : 'Feito <span aria-hidden="true">✓</span>') + '</button>' +
      (r.feito ? '<button class="desfazer" id="tr-desfazer">desmarcar</button>' : '') + '</div>';
  }

  function focoCanela(d, passos) {
    let b = '';
    for (let i = 0; i <= 10; i++) b += '<button data-canela="' + i + '" class="' + (SESS.canela === i ? 'sel' : '') + '">' + i + '</button>';
    return '<div class="eb">Acompanhar a canela</div><div class="tr-nome">Canela</div>' +
      '<div class="alfred" style="margin-top:14px">Dor na canela hoje, no cardio ou depois dele (0 = nada, 10 = muita).</div>' +
      '<div class="escala">' + b + '</div>' + proximoTexto(d, passos) +
      '<div class="tr-acao"><button class="btn" id="tr-seguir">Continuar <span aria-hidden="true">▸</span></button></div>';
  }

  function focoFim(d) {
    const c = contagem(SESS), cal = calorias(SESS);
    const dur = SESS.inicio ? Math.round(((SESS.fim || Date.now()) - SESS.inicio) / 60000) : null;
    return '<div class="eb">' + (SESS.fim ? 'Treino encerrado' : 'Último passo') + '</div><div class="tr-nome">Fechar o treino</div>' +
      '<div class="tr-fim"><div class="grade">' + st(c.feitas + '/' + c.tot, 'séries') + st(dur != null ? dur + ' min' : '–', 'tempo') +
      st(kcalTxt(cal), 'kcal estimadas') + st(fmtMil(volume(SESS)), 'kg movidos') + '</div></div>' +
      '<label class="rot">Observações (dor, energia, troca de exercício)</label><textarea class="inp" id="notas">' + esc(SESS.notas) + '</textarea>' +
      '<div class="tr-acao"><button class="btn" id="encerrar">' + (SESS.fim ? 'Salvar alterações' : 'Encerrar treino') + '</button></div>';
  }

  function ligarTreino(d, passos) {
    const p = passos[PASSO.k];
    const redesenha = () => desenharTreino(d, passos);
    const avancar = () => {
      let k = passos.findIndex((q, j) => j > PASSO.k && q.tipo !== 'fim' && !passoFeito(q));
      if (k < 0) k = passos.findIndex((q) => q.tipo !== 'fim' && !passoFeito(q));
      PASSO.k = k >= 0 ? k : passos.length - 1; PASSO.i = null;
      redesenha(); window.scrollTo({ top: 0 });
    };
    const valor = (id) => { const el = $('#' + id); if (!el) return null; const v = num(el.value); return v !== null ? v : num(el.placeholder); };
    app.oninput = (ev) => {
      const t = ev.target;
      if (t.id === 'notas') { SESS.notas = t.value; if (E.sessoes.includes(SESS)) salvar(); }
      if (t.closest('.tr-num')) t.classList.remove('vago');
    };
    app.onchange = null;
    app.onclick = (ev) => {
      const t = ev.target;
      const irEl = t.closest('[data-ir]'); if (irEl) { ir(irEl.dataset.ir); return; }
      const ps = t.closest('[data-passo]');
      if (ps) { PASSO.k = +ps.dataset.passo; PASSO.i = null; redesenha(); return; }
      const md = t.closest('[data-modo]');
      if (md) { MODO.teste = md.dataset.modo === 'teste'; redesenha(); return; }
      const rt = t.closest('[data-rmteste]');
      if (rt && p.ex) { const rr = reg(SESS, p.ex); (rr.testes || []).splice(+rt.dataset.rmteste, 1); if (rr.testes && !rr.testes.length) delete rr.testes; persistir(SESS); redesenha(); return; }
      const sr = t.closest('[data-serie]');
      if (sr) { PASSO.i = +sr.dataset.serie; MODO.teste = false; redesenha(); return; }
      const stp = t.closest('[data-step]');
      if (stp) {
        const el = $('#' + stp.dataset.step), dir = +stp.dataset.d;
        let v = num(el.value); if (v === null) v = num(el.placeholder); if (v === null) v = 0;
        let passo = 1;
        if (el.id === 'v-kg' && p.ex) { const exE = exEf(p.ex, SESS.ex[p.ex.id]); passo = degrau(exE.equip, dir > 0 ? v : Math.max(0, v - 0.01)) * fatorKg(exE); }
        else if (el.id === 'v-kg') passo = degrau(undefined, dir > 0 ? v : Math.max(0, v - 0.01));
        if (el.id === 'v-reps' && p.ex && (p.ex.tipo === 'tempo' || p.ex.tipo === 'distancia')) passo = 5;
        if (el.id === 'v-vel') passo = 0.5;
        el.value = fmt(Math.max(0, Math.round((v + dir * passo) * 100) / 100));
        el.classList.remove('vago');
        if (navigator.vibrate) navigator.vibrate(8);
        return;
      }
      const cn = t.closest('[data-canela]');
      if (cn) { SESS.canela = +cn.dataset.canela; persistir(SESS); redesenha(); return; }
      if (t.closest('#tr-ajuda')) { comoFazer(p.ex); return; }
      if (t.closest('#tr-menu')) { menuTreino(d, passos, p); return; }
      if (t.closest('#tr-trocar')) { trocarMaquina(p.ex, redesenha); return; }
      if (t.closest('#tr-seguir')) { avancar(); return; }
      if (t.closest('#tr-cron')) {
        const c = d.cardio[p.qual];
        iniciarTimer((valor('v-min') || c.min) * 60, 'Cardio · ' + c.como); persistir(SESS); return;
      }
      if (t.closest('#tr-desfazer')) {
        if (p.tipo === 'ex') reg(SESS, p.ex).series[PASSO.i].feito = false;
        if (p.tipo === 'cardio') SESS.cardio[p.qual].feito = false;
        persistir(SESS); redesenha(); return;
      }
      if (t.closest('#encerrar')) { encerrar(d); return; }
      if (!t.closest('#tr-ok')) return;
      if (p.tipo === 'cardio') {
        const r = SESS.cardio[p.qual], c = d.cardio[p.qual], ja = r.feito;
        r.min = valor('v-min'); if (r.min === null) r.min = c.min;
        if ($('#v-vel')) r.vel = num($('#v-vel').value);
        r.feito = true; persistir(SESS);
        if (ja) { aviso('Atualizado.'); redesenha(); } else avancar();
        return;
      }
      const ex = p.ex, r = reg(SESS, ex), i = PASSO.i, s = r.series[i], ja = s.feito;
      if (ex.tipo === 'check') { s.feito = !s.feito; s.hora = Date.now(); persistir(SESS); if (s.feito) avancar(); else redesenha(); return; }
      if (MODO.teste && MODO.ex === ex.id && (ex.tipo === 'carga' || ex.tipo === 'distancia')) {
        const rT = valor('v-reps');
        if (rT === null) { aviso(ex.tipo === 'distancia' ? 'Informe os metros.' : 'Informe as repetições.'); $('#v-reps').focus(); return; }
        const kT = valor('v-kg');
        r.testes = r.testes || [];
        r.testes.push({ kg: kT === null ? null : kT / fatorKg(exEf(ex, r)), reps: rT, hora: Date.now() });
        persistir(SESS); redesenha();
        aviso('Teste anotado: ' + textoTestes(exEf(ex, r), { testes: r.testes.slice(-1) }) + '.');
        return;
      }
      const reps = valor('v-reps');
      if (reps === null) {
        const el = $('.tr-nums'); el.classList.add('treme'); setTimeout(() => el.classList.remove('treme'), 400);
        aviso(ex.tipo === 'tempo' ? 'Informe os segundos.' : 'Informe as repetições.'); $('#v-reps').focus(); return;
      }
      if (ex.tipo !== 'tempo') { const vk = valor('v-kg'); s.kg = vk === null ? null : vk / fatorKg(exEf(ex, r)); }
      s.reps = reps; s.feito = true; s.hora = Date.now();
      persistir(SESS);
      if (ja) { aviso('Série atualizada.'); redesenha(); return; }
      const prox = r.series.slice(0, ex.series).findIndex((x) => !x.feito);
      if (ex.descanso) iniciarTimer(ex.descanso, exEf(ex, r).nome + ' · série ' + (i + 1) + '/' + ex.series + (prox < 0 ? ' · próximo exercício' : ''));
      if (prox >= 0) { PASSO.i = prox; redesenha(); } else avancar();
      if (d.exercicios.every((x) => seriesFeitas(x) >= x.series)) aviso('Todas as séries feitas.' + (d.cardio && d.cardio.fim.min > 0 && !SESS.cardio.fim.feito ? ' Falta o cardio do fim.' : ''));
    };
  }

  // "?" do treino: explicação do exercício (guia.js). Se a máquina foi trocada, explica a troca;
  // o aviso do plano (obs) vale só para o exercício original.
  function comoFazer(ex0) {
    const r = SESS.ex[ex0.id], ex = exEf(ex0, r);
    modal(ex.nome, window.Guia.corpo(ex.nome, varId(r) || ex0.id, ex.orig ? '' : ex0.obs, esc), [{ rot: 'Fechar', cls: 'sec' }]);
    $('#modal .caixa').insertAdjacentHTML('afterbegin', '<div class="eb" style="margin-bottom:6px">Como fazer</div>');
  }

  function trocarMaquina(ex, depois) {
    const r = reg(SESS, ex), atual = varId(r), alts = altsDe(ex);
    const fixa = E.meta.trocas && E.meta.trocas[ex.id];
    const feitas = r.series.filter((x) => x.feito).length;
    const op = (id, nome, nota) => '<button data-var="' + esc(id) + '" class="' + ((id || '') === (atual || '') ? 'sel' : '') + '">' + esc(nome) + (nota ? ' <span class="muted">· ' + esc(nota) + '</span>' : '') + '</button>';
    let lista = op('', ex.nome, 'original do plano');
    alts.forEach((a) => { lista += op(a.id, a.nome); });
    if (atual && !alts.some((a) => a.id === atual)) lista += op(atual, r.var.nome, 'sua');
    modal('Trocar máquina', '<div class="alfred">Máquina ocupada ou que não existe aqui? Escolha a troca. A carga e o histórico passam a ser os dessa máquina.' +
      (feitas ? ' As ' + feitas + ' séries já feitas hoje ficam com a escolha nova.' : '') + '</div>' +
      '<div class="menu-l troca-l">' + lista + '</div>' +
      '<label class="rot">Outra (digite o nome)</label><input class="inp" id="tr-outra" placeholder="Ex.: Supino articulado">' +
      '<label class="chk"><input type="checkbox" id="tr-sempre"' + (fixa ? ' checked' : '') + '> Usar sempre nesta academia</label>',
      [{ rot: 'Cancelar', cls: 'sec' }]);
    const aplicarVar = (v) => {
      if (v) r.var = v; else delete r.var;
      E.meta.trocas = E.meta.trocas || {};
      if ($('#tr-sempre').checked) { if (v) E.meta.trocas[ex.id] = clone(v); else delete E.meta.trocas[ex.id]; }
      else if (fixa && varId({ var: fixa }) === varId(r)) delete E.meta.trocas[ex.id];
      fecharModal(); persistir(SESS); depois();
      aviso(v ? 'Trocado: ' + v.nome + '.' : 'Voltou para ' + ex.nome + '.');
    };
    $('#modal .caixa').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-var]'); if (!b) return;
      const id = b.dataset.var;
      if (!id) return aplicarVar(null);
      const a = alts.find((x) => x.id === id) || (atual === id ? r.var : null);
      aplicarVar({ id: a.id, nome: a.nome, equip: a.equip });
    });
    $('#tr-outra').addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return;
      const nome = ev.target.value.trim(); if (!nome) return;
      aplicarVar({ id: ex.id + '~' + slug(nome), nome, equip: ex.equip });
    });
    $('#tr-outra').insertAdjacentHTML('afterend', '<button class="btn sec peq" id="tr-outra-ok" style="margin-top:8px">Usar esta</button>');
    $('#tr-outra-ok').onclick = () => { const nome = $('#tr-outra').value.trim(); if (nome) aplicarVar({ id: ex.id + '~' + slug(nome), nome, equip: ex.equip }); else $('#tr-outra').focus(); };
  }

  function menuTreino(d, passos, p) {
    modal('Treino de hoje', '<div class="menu-l">' +
      (p.tipo === 'ex' && p.ex.tipo !== 'check' ? '<button data-m="evo">Evolução deste exercício</button>' : '') +
      '<button data-m="notas">Observações e encerrar</button>' +
      '<button data-m="inicio">Voltar ao início</button></div>' +
      '<h2 style="margin-top:20px">Roteiro</h2>' + listaPassosHtml(d, passos), [{ rot: 'Fechar', cls: 'sec' }]);
    $('#modal .caixa').addEventListener('click', (ev) => {
      const ps = ev.target.closest('[data-passo]'), m = ev.target.closest('[data-m]');
      if (!ps && !m) return;
      fecharModal();
      if (ps) { PASSO.k = +ps.dataset.passo; PASSO.i = null; desenharTreino(d, passos); return; }
      if (m.dataset.m === 'evo') ir('evolucao/' + p.ex.id);
      if (m.dataset.m === 'notas') { PASSO.k = passos.length - 1; desenharTreino(d, passos); }
      if (m.dataset.m === 'inicio') ir('inicio');
    });
  }

  function canelaHtml() {
    let b = '';
    for (let i = 0; i <= 10; i++) b += '<button data-canela="' + i + '" class="' + (SESS.canela === i ? 'sel' : '') + '">' + i + '</button>';
    return '<h2>Canela</h2><div class="alfred">Dor na canela hoje, no cardio ou depois dele (0 = nada, 10 = muita).</div><div class="escala">' + b + '</div>';
  }

  function placeholders(ex, i, ant) {
    const r = SESS.ex[ex.id];
    let kg = null, reps = null;
    if (r) for (let j = i - 1; j >= 0; j--) { if (num(r.series[j].kg) !== null) { kg = num(r.series[j].kg); break; } }
    if (ant) {
      const ls = ant.ex[ex.id].series;
      const s = ls[i] && ls[i].feito ? ls[i] : ls.filter((x) => x.feito).slice(-1)[0];
      if (s) { if (kg === null) kg = num(s.kg); reps = num(s.reps); }
    }
    return { kg, reps };
  }

  function encerrar(d) {
    const c = contagem(SESS);
    const fechar = () => {
      if (!SESS.fim) SESS.fim = Date.now();
      persistir(SESS);
      pararTimer();
      ir('resumo/' + SESS.id);
    };
    if (!temAtividade(SESS)) { aviso('Nada registrado ainda.'); return; }
    if (!SESS.fim && c.feitas < c.tot) {
      modal('Encerrar o treino?', '<div class="alfred">Faltam ' + (c.tot - c.feitas) + ' séries. Encerrar assim mesmo?</div>',
        [{ rot: 'Encerrar', acao: fechar }, { rot: 'Voltar ao treino', cls: 'sec' }]);
      return;
    }
    fechar();
  }

  /* ---------- tela: ar livre (domingo) ---------- */
  function telaPatrulha(d) {
    const p = SESS.patrulha || {};
    const chips = E.plano.patrulha.map((x) => '<button data-tipo="' + x.id + '" class="' + (p.tipo === x.id ? 'sel' : '') + '">' + esc(x.nome) + '</button>').join('');
    const alvo = E.plano.patrulha.find((x) => x.id === p.tipo);
    document.body.classList.add('estreito');
    app.innerHTML =
      '<div class="tr-cab"><button class="qd" data-ir="inicio" aria-label="Voltar ao início"><svg class="ic"><use href="#i-voltar"/></svg></button>' +
      '<div class="meio">' + SIG[d.dia] + ' · ' + br(SESS.data) + '</div><span class="qd" style="visibility:hidden"></span></div>' +
      '<div class="eb" style="margin-top:18px">Ar livre</div><div class="tr-nome">' + esc(tit(d)) + '</div>' +
      '<div class="alfred" style="margin-top:12px">' + (d.descanso ? 'Dia livre. Se quiser se mexer, registre aqui uma caminhada, corrida ou trilha.' : 'Canela doendo: só caminhada ou trilha. Liberada (2 semanas com dor ≤ 2): corrida leve e, uma vez por mês, tiros.') + '</div>' +
      '<label class="rot">Atividade</label><div class="chips">' + chips + '</div>' +
      '<div class="alfred" id="alvo" style="margin-top:12px">' + (alvo ? 'Alvo: ' + esc(alvo.alvo) : 'Escolha a atividade.') + '</div>' +
      '<div class="grade"><div><label class="rot">Distância</label><div class="campo"><input id="p-km" inputmode="decimal" value="' + (p.km != null ? fmt(p.km) : '') + '" placeholder="0"><span>km</span></div></div>' +
      '<div><label class="rot">Tempo</label><div class="campo"><input id="p-min" inputmode="numeric" value="' + (p.min != null ? fmt(p.min) : '') + '" placeholder="0"><span>min</span></div></div></div>' +
      (d.descanso ? '' : canelaHtml()) +
      '<label class="rot">Observações</label><textarea class="inp" id="notas">' + esc(SESS.notas) + '</textarea>' +
      '<button class="btn" id="encerrar" style="margin-top:18px">' + (SESS.fim ? 'Salvar alterações' : 'Encerrar') + '</button>';
    const pat = () => { SESS.patrulha = SESS.patrulha || {}; return SESS.patrulha; };
    app.oninput = (ev) => {
      const t = ev.target;
      if (t.id === 'p-km') { pat().km = num(t.value); persistir(SESS); }
      if (t.id === 'p-min') { pat().min = num(t.value); persistir(SESS); }
      if (t.id === 'notas') { SESS.notas = t.value; if (E.sessoes.includes(SESS)) salvar(); }
    };
    app.onchange = null;
    app.onclick = (ev) => {
      const t = ev.target;
      const irEl = t.closest('[data-ir]'); if (irEl) { ir(irEl.dataset.ir); return; }
      const tp = t.closest('[data-tipo]');
      if (tp) { pat().tipo = tp.dataset.tipo; persistir(SESS); telaPatrulha(d); return; }
      const cn = t.closest('[data-canela]');
      if (cn) { SESS.canela = +cn.dataset.canela; persistir(SESS); app.querySelectorAll('[data-canela]').forEach((b) => b.classList.toggle('sel', +b.dataset.canela === SESS.canela)); return; }
      if (t.id === 'encerrar') {
        if (!SESS.patrulha || !SESS.patrulha.tipo) { aviso('Escolha a atividade.'); return; }
        if (!SESS.fim) SESS.fim = Date.now();
        persistir(SESS); ir('resumo/' + SESS.id);
      }
    };
  }

  /* ---------- tela: resumo ---------- */
  const focoDe = (s) => (s.foto && (s.foto.foco || s.foto.nome)) || tit(diaPorId(s.dia));
  function telaResumo(id) {
    const s = E.sessoes.find((x) => x.id === id);
    if (!s) return ir('');
    const d = diaPorId(s.dia);
    const dur = s.fim && s.inicio ? Math.round((s.fim - s.inicio) / 60000) : null;
    let stats = '', extra = '';
    if (d.patrulha) {
      const p = s.patrulha || {};
      const pace = p.km && p.min ? (p.min / p.km) : null;
      stats = st(p.km != null ? fmt(p.km) : '–', 'km') + st(p.min != null ? fmt(p.min) : '–', 'minutos') +
        st(pace ? Math.floor(pace) + ':' + pad(Math.round((pace % 1) * 60)) : '–', 'min/km') + st(s.canela != null ? s.canela : '–', 'canela (0–10)');
    } else {
      const c = contagem(s);
      const vol = volume(s);
      const ant = anteriorDia(s);
      const volAnt = ant ? volume(ant) : null;
      const delta = volAnt ? Math.round(100 * (vol - volAnt) / volAnt) : null;
      stats = st(c.feitas + '/' + c.tot, 'séries') + st(dur != null ? dur : '–', 'minutos') +
        st(fmtMil(vol), 'kg movidos') + st(delta === null ? '–' : (delta > 0 ? '+' : '') + delta + '%', 'vs. treino anterior');
      const cal = calorias(s);
      if (cal) stats = '<div class="stat kcal"><div class="v">' + kcalTxt(cal) + ' kcal</div><div class="l">estimativa por tempo e intensidade' + (cal.estimado ? ' · tempo estimado (' + cal.minutos + ' min)' : '') + ' · índice do nutricionista ' + fmtMil(cal.indice) + '</div></div>' + stats;
      const recs = exDe(s).filter((ex) => {
        const atual = maxKg(s.ex[ex.id]); if (!atual) return false;
        const ch = chaveDe(ex, s.ex[ex.id]);
        const ants = E.sessoes.filter((o) => o !== s && regDe(o, ch) && (o.data < s.data || (o.data === s.data && (o.inicio || 0) < (s.inicio || 0))));
        if (!ants.length) return false;
        return atual > Math.max.apply(null, ants.map((o) => maxKg(regDe(o, ch))));
      });
      if (recs.length) extra += '<h2>Recordes de carga</h2>' + recs.map((ex) => '<div class="rl"><span>' + esc((exEf(ex, s.ex[ex.id]).orig ? exEf(ex, s.ex[ex.id]).nome + ' (no lugar de ' + ex.nome + ')' : ex.nome)) + '</span><span><b>' + fmt(maxKg(s.ex[ex.id]) * fatorKg(exEf(ex, s.ex[ex.id]))) + ' kg</b></span></div>').join('');
    }
    app.innerHTML = '<div class="eb">Treino concluído · ' + SIG[deIso(s.data).getDay()] + ' ' + br(s.data) + '</div>' +
      '<h1 style="margin-top:8px">' + esc(focoDe(s)) + '</h1><div class="alfred" style="margin-top:12px">' + esc(sorteia(FALAS_FIM)) + '</div>' +
      '<div class="grade">' + stats + '</div>' + extra +
      '<div class="rodape" style="margin-top:20px"><button class="btn sec" data-ir="treino/' + d.id + '/' + s.id + '">Editar</button><button class="btn" data-ir="inicio">Início</button></div>' +
      '<div class="assin">O RESULTADO FALA.</div>';
  }
  const st = (v, l) => '<div class="stat"><div class="v">' + esc(v) + '</div><div class="l">' + esc(l) + '</div></div>';

  /* ---------- tela: histórico ---------- */
  function todosExercicios() {
    const l = [];
    E.plano.dias.forEach((d) => d.exercicios.forEach((ex) => { if (ex.tipo !== 'check') l.push({ d, ex }); }));
    return l;
  }
  function telaHistorico() {
    const ss = E.sessoes.filter(temAtividade).slice().sort(ordemSessao).reverse();
    const trocas = {};
    E.sessoes.forEach((s) => Object.keys(s.ex).forEach((id) => { const r = s.ex[id]; if (r.var && r.series.some((x) => x.feito)) trocas[r.var.id] = r.var.nome; }));
    const opcoes = todosExercicios().map((o) => '<option value="' + o.ex.id + '">' + SIG[o.d.dia] + ' · ' + esc(o.ex.nome) + '</option>' +
      Object.keys(trocas).filter((k) => k.split('~')[0] === o.ex.id).map((k) => '<option value="' + esc(k) + '">' + SIG[o.d.dia] + ' · ' + esc(trocas[k]) + ' (troca)</option>').join('')).join('');
    let lista = ss.map((s) => {
      const d = diaPorId(s.dia);
      let info;
      if (!d || d.patrulha) { const p = s.patrulha || {}; info = 'ar livre' + (p.km != null ? ' · ' + fmt(p.km) + ' km' : '') + (p.min != null ? ' · ' + fmt(p.min) + ' min' : ''); }
      else { const c = contagem(s); info = c.feitas + '/' + c.tot + ' séries' + (s.fim && s.inicio ? ' · ' + Math.round((s.fim - s.inicio) / 60000) + ' min' : ''); }
      return '<button class="item" data-ir="sessao/' + s.id + '"><div><div><b>' + SIG[deIso(s.data).getDay()] + ' ' + br(s.data) + '</b> · ' + esc(focoDe(s)) + '</div><div class="s">' + esc(info) + (s.fim ? '' : ' · em aberto') + '</div></div><span class="muted">›</span></button>';
    }).join('');
    if (!lista) lista = '<div class="vazio">Nenhum treino registrado ainda. O primeiro pode ser hoje.</div>';
    const ck = E.checkins.slice().reverse().slice(0, 8).map((c) => '<tr><td>' + br(c.data) + '</td><td>' + (c.peso != null ? fmt(c.peso) + ' kg' : '–') + '</td><td>' + (c.cintura != null ? fmt(c.cintura) + ' cm' : '–') + '</td></tr>').join('');
    app.innerHTML = '<div class="pn-topo"><h1>Histórico</h1><div class="pn-acoes"><button class="btn sec peq" data-ir="relatorio">Relatório</button><button class="btn sec peq" id="h-ck">Check-in</button></div></div>' +
      '<div class="pn p2 hist" style="margin-top:18px"><div><h2 style="margin-top:0">Treinos</h2>' + lista + '</div>' +
      '<div><h2 style="margin-top:0">Evolução de um exercício</h2><select class="sel-ex" id="sel-ex"><option value="">Escolha…</option>' + opcoes + '</select>' +
      (ck ? '<h2>Check-ins</h2><table class="tabela"><tr><th>Data</th><th>Peso</th><th>Cintura</th></tr>' + ck + '</table>' : '') + '</div></div>';
    $('#sel-ex').onchange = (ev) => { if (ev.target.value) ir('evolucao/' + ev.target.value); };
    $('#h-ck').onclick = () => abrirCheckin(telaHistorico);
  }

  function telaSessao(id) {
    const s = E.sessoes.find((x) => x.id === id);
    if (!s) return ir('historico');
    const d = diaPorId(s.dia);
    let h = '<div class="eb">' + SIG[deIso(s.data).getDay()] + ' · ' + br(s.data) + '</div><h1 style="margin-top:8px">' + esc(focoDe(s)) + '</h1>';
    if (d.patrulha) {
      const p = s.patrulha || {}; const tp = E.plano.patrulha.find((x) => x.id === p.tipo);
      h += '<table class="tabela" style="margin-top:14px"><tr><td>Atividade</td><td>' + esc(tp ? tp.nome : '–') + '</td></tr><tr><td>Distância</td><td>' + (p.km != null ? fmt(p.km) + ' km' : '–') + '</td></tr><tr><td>Tempo</td><td>' + (p.min != null ? fmt(p.min) + ' min' : '–') + '</td></tr><tr><td>Canela</td><td>' + (s.canela != null ? s.canela + '/10' : '–') + '</td></tr></table>';
    } else {
      h += '<table class="tabela" style="margin-top:14px"><tr><th>Exercício</th><th>Séries</th></tr>';
      if (d.cardio && d.cardio.inicio.min > 0) h += '<tr><td>Cardio começo</td><td>' + textoCardio(s.cardio.inicio) + '</td></tr>';
      exDe(s).forEach((ex) => { h += '<tr><td>' + esc((exEf(ex, s.ex[ex.id]).orig ? exEf(ex, s.ex[ex.id]).nome + ' (no lugar de ' + ex.nome + ')' : ex.nome)) + '</td><td>' + (textoTestes(exEf(ex, s.ex[ex.id]), s.ex[ex.id]) ? '<span class="muted">teste ' + esc(textoTestes(exEf(ex, s.ex[ex.id]), s.ex[ex.id])) + '</span><br>' : '') + (esc(textoSeries(ex, s.ex[ex.id] && s.ex[ex.id].series)) || '–') + '</td></tr>'; });
      if (d.cardio && d.cardio.fim.min > 0) h += '<tr><td>Cardio fim</td><td>' + textoCardio(s.cardio.fim) + '</td></tr>';
      if (s.canela != null) h += '<tr><td>Canela</td><td>' + s.canela + '/10</td></tr>';
      h += '</table>';
    }
    if (s.notas) h += '<h2>Observações</h2><div class="alfred">' + esc(s.notas) + '</div>';
    h += '<div class="rodape" style="margin-top:20px"><button class="btn sec" id="apagar">Apagar</button><button class="btn" data-ir="treino/' + d.id + '/' + s.id + '">Editar</button></div>';
    app.innerHTML = h;
    app.onclick = (ev) => {
      const i = ev.target.closest('[data-ir]'); if (i) { ir(i.dataset.ir); return; }
      if (ev.target.id === 'apagar') modal('Apagar este treino?', '<div class="alfred">Os registros de ' + br(s.data) + ' serão apagados. Não dá para desfazer, a não ser por um backup.</div>',
        [{ rot: 'Apagar', acao: () => { E.sessoes = E.sessoes.filter((x) => x !== s); salvar(); ir('historico'); } }, { rot: 'Cancelar', cls: 'sec' }]);
    };
  }
  const textoCardio = (r) => r && r.feito ? (r.min != null ? fmt(r.min) + ' min' : 'feito') + (r.vel != null ? ' a ' + fmt(r.vel) + ' km/h' : '') : '–';

  function telaEvolucao(exId) {
    const o = todosExercicios().find((x) => x.ex.id === exId.split('~')[0]);
    if (!o) return ir('historico');
    const ss = E.sessoes.filter((s) => regDe(s, exId) && regDe(s, exId).series.some((x) => x.feito)).sort(ordemSessao);
    const ex = ss.length ? exEf(o.ex, regDe(ss[0], exId)) : o.ex;
    const R = (s) => regDe(s, exId);
    const val = (s) => ex.tipo === 'tempo' ? Math.max.apply(null, R(s).series.filter((x) => x.feito).map((x) => num(x.reps) || 0)) : maxKg(R(s)) * fatorKg(ex);
    const unid = ex.tipo === 'tempo' ? 's' : 'kg';
    const pts = ss.map((s) => ({ d: s.data, v: val(s) }));
    let topo = '';
    if (pts.length) {
      const a = pts[0].v, b = pts[pts.length - 1].v, p = a ? Math.round(100 * (b - a) / a) : 0;
      topo = '<div class="evo-v">' + fmt(b) + ' ' + unid + (pts.length > 1 ? '<em class="' + (p < 0 ? 'neg' : '') + '">' + (p >= 0 ? '▲ +' : '▼ ') + p + '% desde ' + br(pts[0].d) + '</em>' : '') + '</div>';
    }
    const linhas = ss.slice().reverse().map((s) => '<tr><td>' + br(s.data) + '</td><td>' + esc(textoSeries(ex, R(s).series)) + '</td></tr>').join('');
    app.innerHTML = '<div class="eb">' + SIG[o.d.dia] + ' · ' + esc(tit(o.d)) + '</div><h1 style="margin-top:8px">' + esc(ex.nome) + '</h1>' +
      '<div class="alfred" style="margin-top:12px">' + prescricao(ex) + ' · ' + (ex.tipo === 'tempo' ? 'maior tempo' : 'maior carga') + ' por treino</div>' +
      '<div class="hud cartao" style="padding:18px">' + topo + linha(pts, unid) + '</div>' +
      (linhas ? '<table class="tabela" style="margin-top:14px"><tr><th>Data</th><th>Séries</th></tr>' + linhas + '</table>' : '');
  }

  /* ---------- relatório semanal ---------- */
  function gerarRelatorio(iniIso) {
    const ini = deIso(iniIso), fimIso = iso(addDias(ini, 6));
    const ss = E.sessoes.filter((s) => s.data >= iniIso && s.data <= fimIso && temAtividade(s)).sort(ordemSessao);
    const L = [];
    L.push('RITMO · RELATÓRIO SEMANAL DE TREINO');
    L.push('Semana: ' + br(iniIso) + ' a ' + br(fimIso) + '/' + ini.getFullYear());
    const feitos = E.plano.dias.filter((d) => ss.some((s) => s.dia === d.id));
    const faltou = E.plano.dias.filter((d) => !d.descanso && !ss.some((s) => s.dia === d.id));
    L.push('Treinos feitos: ' + feitos.length + ' de ' + diasDeTreino() + (faltou.length ? ' · faltou: ' + faltou.map((d) => SIG[d.dia] + ' ' + tit(d)).join(', ') : ''));

    const ckSem = E.checkins.filter((c) => c.data <= fimIso);
    if (ckSem.length) {
      const a = ckSem[ckSem.length - 1], b = ckSem[ckSem.length - 2];
      let t = 'Check-in (' + br(a.data) + '): ' + (a.peso != null ? fmt(a.peso) + ' kg' : 'peso –') + ' · ' + (a.cintura != null ? fmt(a.cintura) + ' cm de cintura' : 'cintura –');
      if (b) t += ' | anterior (' + br(b.data) + '): ' + (b.peso != null ? fmt(b.peso) + ' kg' : '–') + ' · ' + (b.cintura != null ? fmt(b.cintura) + ' cm' : '–');
      L.push(t);
    }
    const canelas = ss.filter((s) => s.canela != null);
    if (canelas.length) L.push('Canela (dor 0–10): ' + canelas.map((s) => SIG[deIso(s.data).getDay()] + ' ' + s.canela).join(' · '));

    const subir = [];
    let kcalSemana = 0, indiceSemana = 0;
    ss.forEach((s) => {
      const d = diaPorId(s.dia);
      const wd = deIso(s.data).getDay();
      const dur = s.fim && s.inicio ? ' · ' + Math.round((s.fim - s.inicio) / 60000) + ' min' : '';
      L.push('');
      L.push('== ' + SIG[wd] + ' ' + br(s.data) + ' · ' + tit(d) + (wd !== d.dia ? ' · reposição de ' + NOME_DIA[d.dia] : '') + dur + (s.fim ? '' : ' · não encerrado'));
      if (d.patrulha) {
        const p = s.patrulha || {}; const tp = E.plano.patrulha.find((x) => x.id === p.tipo);
        const pace = p.km && p.min ? p.min / p.km : null;
        L.push('Atividade: ' + (tp ? tp.nome : '–') + ' · ' + (p.km != null ? fmt(p.km) + ' km' : '– km') + ' · ' + (p.min != null ? fmt(p.min) + ' min' : '– min') +
          (pace ? ' · ritmo ' + Math.floor(pace) + ':' + pad(Math.round((pace % 1) * 60)) + ' min/km' : ''));
      } else {
        const cal = calorias(s);
        if (cal) { kcalSemana += cal.kcal; indiceSemana += cal.indice; L.push('Calorias: ' + kcalTxt(cal) + ' kcal' + (cal.estimado ? ' (tempo estimado: ' + cal.minutos + ' min; o cronômetro passou de ' + TETO_MIN + ' min ou não foi encerrado)' : '') + ' · índice do nutricionista: ' + cal.indice); }
        if (d.cardio) L.push('Cardio: começo ' + textoCardio(s.cardio.inicio) + ' (' + d.cardio.inicio.como + ') · fim ' + textoCardio(s.cardio.fim) + ' (' + d.cardio.fim.como + ')');
        exDe(s).forEach((ex0) => {
          const r = s.ex[ex0.id], ex = exEf(ex0, r);
          const nomeL = ex.orig ? ex.nome + ' (no lugar de ' + ex.orig + ')' : ex.nome;
          const feito = textoSeries(ex, r && r.series), tt = textoTestes(ex, r);
          if (ex.tipo === 'check') { L.push('- ' + nomeL + ': ' + (feito ? 'feito' : 'não feito')); return; }
          if (!feito) { L.push('- ' + nomeL + ' [' + prescricao(ex).split(' · ')[0] + ']: ' + (tt ? 'só carga teste ' + tt : 'não feito')); return; }
          const ant = anteriorEx(ex0.id, s);
          const sg = sugestao(ex, r.series);
          let linha = '- ' + nomeL + ' [' + prescricao(ex).split(' · ')[0] + ']: ' + (tt ? 'teste ' + tt + ' | trabalho ' : '') + feito;
          if (ant) linha += ' (antes, ' + br(ant.data) + ': ' + textoSeries(ex, ant.ex[ex0.id].series) + ')';
          if (sg) linha += ' → ' + sg.texto;
          L.push(linha);
          if (sg && sg.acao === 'subir') subir.push(ex.nome + ': ' + sg.texto);
        });
      }
      if (s.notas) L.push('Obs.: ' + s.notas.replace(/\s+/g, ' ').trim());
    });
    if (!ss.length) L.push('', 'Nenhum treino registrado nesta semana.');
    if (kcalSemana) L.push('', 'CALORIAS DOS TREINOS DA SEMANA: cerca de ' + fmtMil(kcalSemana) + ' kcal (estimativa: MET líquido × peso × tempo; musculação MET 3,5–5, cardio pelo tipo)', 'Índice do nutricionista na semana (carga × reps ÷ 40): ' + fmtMil(indiceSemana));
    L.push('');
    L.push('PRONTOS PARA SUBIR CARGA (' + subir.length + '):');
    L.push(subir.length ? subir.map((x) => '• ' + x).join('\n') : '• nenhum nesta semana');
    L.push('');
    L.push('Regra usada: referência = a maior carga em que você bateu o piso da faixa (séries mais leves contam como aquecimento; as marcadas como CARGA TESTE ficam fora da conta). Sobe quando todas as séries com essa carga batem o topo; 2+ reps acima do topo = dois degraus (barra +2,5 kg, halter +2 kg, máquina/polia +1 pino).');
    L.push('O resultado fala.');
    return L.join('\n');
  }

  function telaRelatorio(semIso) {
    const base = semIso ? deIso(semIso) : addDias(inicioSemana(new Date()), -7);
    const ini = iso(inicioSemana(base));
    const texto = gerarRelatorio(ini);
    const nome = 'relatorio-treino-' + ini + '.txt';
    app.innerHTML = '<h1>Relatório</h1><div class="alfred" style="margin-top:12px">Semana de ' + br(ini) + ' a ' + br(iso(addDias(deIso(ini), 6))) + '. Compartilhe com quem ajusta as suas cargas.</div>' +
      '<div class="rodape" style="margin-bottom:10px"><button class="btn sec" id="ant">‹ Semana</button><button class="btn sec" id="prox">Semana ›</button></div>' +
      '<pre class="rel">' + esc(texto) + '</pre>' +
      '<button class="btn" id="compartilhar" style="margin-top:12px">Compartilhar</button>' +
      '<div class="rodape" style="margin-top:10px"><button class="btn sec" id="copiar">Copiar texto</button><button class="btn sec" id="baixar">Salvar .txt</button></div>';
    const marcar = () => { E.meta.perguntado = iso(inicioSemana(new Date())); salvar(); };
    $('#ant').onclick = () => ir('relatorio/' + iso(addDias(deIso(ini), -7)));
    $('#prox').onclick = () => ir('relatorio/' + iso(addDias(deIso(ini), 7)));
    $('#compartilhar').onclick = async () => { if (await compartilhar(texto, nome, 'text/plain')) marcar(); };
    $('#copiar').onclick = async () => { if (await copiar(texto)) { aviso('Copiado. É só colar na conversa.'); marcar(); } else aviso('Não consegui copiar.'); };
    $('#baixar').onclick = () => { baixar(texto, nome, 'text/plain'); marcar(); aviso('Arquivo salvo.'); };
    app.onclick = null; app.oninput = null; app.onchange = null;
  }

  /* ---------- painel web: editor de plano ----------
     Edita um rascunho (RASC) e só grava ao tocar em "Salvar plano". O rascunho sobrevive a trocar de tela. */
  let RASC = null, DIA_ED = 'seg';
  const TIPOS = [['carga', 'Carga × reps'], ['tempo', 'Tempo (s)'], ['distancia', 'Carga × metros'], ['check', 'Só marcar']];
  const EQUIPS = [['barra', 'Barra'], ['halter', 'Halter'], ['maquina', 'Máquina'], ['polia', 'Polia'], ['corpo', 'Peso do corpo']];
  const NOME_EQUIP = Object.fromEntries(EQUIPS);
  /* grupo muscular: o campo `grupo` do exercício manda; sem ele, deduz pelo nome (só para o painel) */
  const GRUPOS = [['peito', 'Peito'], ['costas', 'Costas'], ['ombros', 'Ombros'], ['biceps', 'Bíceps'], ['triceps', 'Tríceps'],
    ['pernas', 'Pernas'], ['gluteos', 'Glúteos'], ['core', 'Core'], ['outros', 'Outros']];
  const NOME_GRUPO = Object.fromEntries(GRUPOS);
  function grupoDe(ex) {
    if (ex.grupo && NOME_GRUPO[ex.grupo]) return ex.grupo;
    const n = String(ex.nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (/triceps/.test(n)) return 'triceps';
    if (/rosca/.test(n)) return 'biceps';
    if (/crucifixo inverso|face pull|desenvolvimento|elevacao (lateral|frontal)/.test(n)) return 'ombros';
    if (/supino|crucifixo|crossover|peck|flexao/.test(n)) return 'peito';
    if (/puxada|remada|pulldown|barra fixa|serrote|hiperextensao|lombar/.test(n)) return 'costas';
    if (/pelvica|gluteo|abdutora/.test(n)) return 'gluteos';
    if (/abdominal|prancha|pallof|elevacao de pernas|farmer/.test(n)) return 'core';
    if (/agachamento|leg|bulgaro|stiff|extensora|flexora|adutora|gemeos|panturrilha|tibial|afundo|passada|terra/.test(n)) return 'pernas';
    return 'outros';
  }
  const slug = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
  const novoId = (p) => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  const opts = (l, v) => l.map(([k, r]) => '<option value="' + k + '"' + (k === v ? ' selected' : '') + '>' + r + '</option>').join('');

  function telaPlano(planoId) {
    if (!RASC || (planoId && RASC.id !== planoId)) {
      const id = planoId && E.planos[planoId] ? planoId : E.planoAtivo;
      RASC = { id, plano: clone(E.planos[id]), sujo: false };
    }
    const P = RASC.plano;
    const d = P.dias.find((x) => x.id === DIA_ED) || P.dias[0]; DIA_ED = d.id;
    const ativo = RASC.id === E.planoAtivo;
    const planos = Object.keys(E.planos).map((id) => '<option value="' + esc(id) + '"' + (id === RASC.id ? ' selected' : '') + '>' + esc(E.planos[id].nome) + (id === E.planoAtivo ? ' (ativo)' : '') + '</option>').join('');
    const dias = P.dias.slice().sort((a, b) => ((a.dia + 6) % 7) - ((b.dia + 6) % 7))
      .map((x) => '<button data-dia="' + x.id + '" class="' + (x.id === d.id ? 'sel' : '') + '">' + SIG[x.dia] + ' · ' + esc(tit(x)) + '</button>').join('');
    let h = '<h1>Planos</h1><div class="alfred" style="margin-top:12px">Monte o treino aqui. Os outros aparelhos recebem sozinhos quando o plano ativo é salvo.</div>' +
      '<div class="ed-barra"><select class="inp" id="ed-plano">' + planos + '</select>' +
      (ativo ? '<span class="selo">PLANO ATIVO</span>' : '<button class="btn peq" id="ed-ativar">Ativar este plano</button>') +
      '<button class="btn sec peq" id="ed-duplicar">Duplicar</button>' +
      '<button class="btn sec peq" id="ed-colar">Colar treino em texto</button>' +
      (!ativo ? '<button class="btn sec peq" id="ed-excluir">Excluir</button>' : '') + '</div>' +
      '<label class="rot">Nome do plano</label><input class="inp" data-p="nome" value="' + esc(P.nome || '') + '">' +
      '<h2>Dia</h2><div class="chips">' + dias + '</div>' +
      '<div class="grade" style="margin-top:12px"><div><label class="rot">Nome do dia</label><input class="inp" data-d="nome" value="' + esc(d.nome) + '"></div>' +
      '<div><label class="rot">Foco (título do treino)</label><input class="inp" data-d="foco" value="' + esc(d.foco) + '"></div></div>';
    if (d.patrulha) {
      h += '<div class="alfred" style="margin-top:14px">Dia de ar livre: registra atividade, distância e tempo, sem exercícios.</div>';
    } else {
      if (d.cardio) {
        h += '<h2>Cardio</h2><div class="ed-cardio">' + ['inicio', 'fim'].map((q) =>
          '<div><label class="rot">' + (q === 'inicio' ? 'Começo' : 'Fim') + '</label><div class="ed-linha">' +
          '<input class="inp" data-c="' + q + '" data-k="como" value="' + esc(d.cardio[q].como) + '">' +
          '<div class="campo"><input data-c="' + q + '" data-k="min" inputmode="numeric" value="' + esc(d.cardio[q].min) + '"><span>min</span></div></div></div>').join('') + '</div>';
      }
      h += '<h2>Exercícios</h2>';
      d.exercicios.forEach((ex, i) => {
        h += '<div class="ed-ex" data-i="' + i + '">' +
          '<div class="ed-topo"><span class="ed-n">' + (i + 1) + '</span><input class="inp" data-k="nome" value="' + esc(ex.nome) + '" placeholder="Nome do exercício">' +
          '<button class="ed-b" data-acao="subir" title="Subir"' + (i ? '' : ' disabled') + '>↑</button>' +
          '<button class="ed-b" data-acao="descer" title="Descer"' + (i < d.exercicios.length - 1 ? '' : ' disabled') + '>↓</button>' +
          '<button class="ed-b perigo" data-acao="tirar" title="Remover">✕</button></div>' +
          '<div class="ed-campos">' +
          '<label>Séries<input class="inp" data-k="series" inputmode="numeric" value="' + esc(ex.series) + '"></label>' +
          '<label>Mín.<input class="inp" data-k="min" inputmode="numeric" value="' + esc(ex.min) + '"></label>' +
          '<label>Máx.<input class="inp" data-k="max" inputmode="numeric" value="' + esc(ex.max) + '"></label>' +
          '<label>Descanso (s)<input class="inp" data-k="descanso" inputmode="numeric" value="' + esc(ex.descanso) + '"></label>' +
          '<label>Tipo<select class="inp" data-k="tipo">' + opts(TIPOS, ex.tipo) + '</select></label>' +
          (ex.tipo === 'check' || ex.tipo === 'tempo' ? '' : '<label>Equipamento<select class="inp" data-k="equip">' + opts(EQUIPS, ex.equip) + '</select></label>') +
          '<label>Grupo muscular<select class="inp" data-k="grupo">' + opts(GRUPOS, grupoDe(ex)) + '</select></label>' +
          '</div><div class="ed-marcas">' +
          '<label><input type="checkbox" data-k="principal"' + (ex.principal ? ' checked' : '') + '> Principal</label>' +
          (ex.equip === 'halter' && ex.tipo === 'carga' ? '<label><input type="checkbox" data-k="umHalter"' + (ex.umHalter || UM_HALTER.has(ex.id) ? ' checked' : '') + '> Feito com um halter só</label>' : '') +
          (ex.tipo === 'carga' ? '<label><input type="checkbox" data-k="lados"' + ((ex.lados ? ex.lados === 2 : /\bcada (perna|lado|braço)\b/i.test(ex.nome)) ? ' checked' : '') + '> Reps contadas por lado</label>' : '') +
          '</div></div>';
      });
      h += '<button class="btn sec" id="ed-novo">+ Adicionar exercício</button>';
    }
    h += '<div class="ed-rodape' + (RASC.sujo ? ' sujo' : '') + '"><span>' + (RASC.sujo ? 'Alterações não salvas' : 'Nada alterado') + '</span>' +
      '<button class="btn sec peq" id="ed-descartar"' + (RASC.sujo ? '' : ' disabled') + '>Descartar</button>' +
      '<button class="btn peq" id="ed-salvar"' + (RASC.sujo ? '' : ' disabled') + '>Salvar plano</button></div>';
    app.innerHTML = h;
    ligarEditor(d);
  }

  function ligarEditor(d) {
    const sujar = () => { if (!RASC.sujo) { RASC.sujo = true; const r = app.querySelector('.ed-rodape'); r.classList.add('sujo'); r.querySelector('span').textContent = 'Alterações não salvas'; r.querySelectorAll('button').forEach((b) => { b.disabled = false; }); } };
    const NUMS = ['series', 'min', 'max', 'descanso'];
    app.oninput = (ev) => {
      const t = ev.target;
      if (t.dataset.p) { RASC.plano[t.dataset.p] = t.value; sujar(); return; }
      if (t.dataset.d) { d[t.dataset.d] = t.value; sujar(); return; }
      if (t.dataset.c) { d.cardio[t.dataset.c][t.dataset.k] = t.dataset.k === 'min' ? (num(t.value) || 0) : t.value; sujar(); return; }
      const card = t.closest('[data-i]');
      if (card && t.dataset.k && t.type !== 'checkbox' && t.tagName !== 'SELECT') {
        const ex = d.exercicios[+card.dataset.i];
        ex[t.dataset.k] = NUMS.includes(t.dataset.k) ? num(t.value) : t.value; sujar();
      }
    };
    app.onchange = (ev) => {
      const t = ev.target, card = t.closest('[data-i]');
      if (t.id === 'ed-plano') {
        if (RASC.sujo) { t.value = RASC.id; aviso('Salve ou descarte as alterações antes de trocar de plano.'); return; }
        RASC = null; telaPlano(t.value); return;
      }
      if (!card || !t.dataset.k) return;
      const ex = d.exercicios[+card.dataset.i];
      if (t.type === 'checkbox') {
        if (t.dataset.k === 'lados') ex.lados = t.checked ? 2 : 1;
        else ex[t.dataset.k] = t.checked;
      } else if (t.tagName === 'SELECT') {
        ex[t.dataset.k] = t.value;
        if (ex.tipo !== 'carga' && ex.tipo !== 'distancia') delete ex.equip; else if (!ex.equip) ex.equip = 'maquina';
        sujar(); telaPlano(); return;
      }
      sujar();
    };
    app.onclick = (ev) => {
      const t = ev.target;
      const dia = t.closest('[data-dia]');
      if (dia) { DIA_ED = dia.dataset.dia; telaPlano(); return; }
      const ac = t.closest('[data-acao]');
      if (ac) {
        const i = +ac.closest('[data-i]').dataset.i, l = d.exercicios;
        if (ac.dataset.acao === 'subir' && i > 0) [l[i - 1], l[i]] = [l[i], l[i - 1]];
        if (ac.dataset.acao === 'descer' && i < l.length - 1) [l[i + 1], l[i]] = [l[i], l[i + 1]];
        if (ac.dataset.acao === 'tirar') {
          modal('Remover ' + (l[i].nome || 'exercício') + '?', '<div class="alfred">Sai do plano. Os treinos já feitos continuam no histórico.</div>',
            [{ rot: 'Remover', acao: () => { l.splice(i, 1); sujar(); telaPlano(); } }, { rot: 'Cancelar', cls: 'sec' }]);
          return;
        }
        sujar(); telaPlano(); return;
      }
      if (t.id === 'ed-novo') {
        d.exercicios.push({ id: novoId(d.id + '-ex'), nome: '', series: 3, min: 8, max: 12, descanso: 90, tipo: 'carga', equip: 'maquina' });
        sujar(); telaPlano();
        const ult = app.querySelectorAll('.ed-ex'); if (ult.length) ult[ult.length - 1].querySelector('[data-k="nome"]').focus();
        return;
      }
      if (t.id === 'ed-colar') {
        if (RASC.sujo) { aviso('Salve ou descarte as alterações antes.'); return; }
        ir('colar'); return;
      }
      if (t.id === 'ed-descartar') { RASC = null; telaPlano(); aviso('Alterações descartadas.'); return; }
      if (t.id === 'ed-salvar') { salvarPlano(); return; }
      if (t.id === 'ed-ativar') {
        if (RASC.sujo) { aviso('Salve o plano antes de ativar.'); return; }
        E.planoAtivo = RASC.id; definirPlano(); salvar(); aviso('Plano ativo em todos os aparelhos.'); telaPlano(); return;
      }
      if (t.id === 'ed-duplicar') {
        const id = novoId('plano'), copia = clone(RASC.plano);
        copia.nome = (copia.nome || 'Plano') + ' (cópia)'; copia.atualizadoEm = Date.now();
        E.planos[id] = copia; salvar(); RASC = null; telaPlano(id); aviso('Cópia criada. Edite à vontade: o plano ativo não muda.'); return;
      }
      if (t.id === 'ed-excluir') {
        modal('Excluir o plano ' + (RASC.plano.nome || '') + '?', '<div class="alfred">O histórico de treinos não é afetado.</div>',
          [{ rot: 'Excluir', acao: () => { delete E.planos[RASC.id]; salvar(); RASC = null; telaPlano(E.planoAtivo); } }, { rot: 'Cancelar', cls: 'sec' }]);
      }
    };
  }

  function salvarPlano() {
    const P = RASC.plano;
    for (const d of P.dias) {
      for (const ex of d.exercicios) {
        const onde = SIG[d.dia] + ' · ' + (ex.nome || 'exercício sem nome');
        if (!String(ex.nome || '').trim()) { aviso('Falta o nome de um exercício em ' + SIG[d.dia] + '.'); DIA_ED = d.id; telaPlano(); return; }
        if (!(ex.series >= 1)) { aviso(onde + ': séries precisa ser 1 ou mais.'); return; }
        if (ex.tipo !== 'check' && !(ex.min >= 1 && ex.max >= ex.min)) { aviso(onde + ': o mínimo precisa ser ≤ máximo.'); return; }
        if (!(ex.descanso >= 0)) ex.descanso = 0;
        ex.nome = ex.nome.trim();
      }
    }
    E.sessoes.forEach(prepararSessao); // o histórico guarda o plano antigo antes da troca
    P.atualizadoEm = Date.now();
    P.versao = (P.versao || 0) + 1;
    E.planos[RASC.id] = P; definirPlano(); salvar();
    RASC = { id: RASC.id, plano: clone(P), sujo: false };
    aviso(RASC.id === E.planoAtivo ? 'Plano salvo. Os outros aparelhos recebem na hora ou na próxima abertura.' : 'Plano salvo.');
    telaPlano();
  }

  /* ---------- colar treino em texto (feito à mão ou por uma IA) ----------
     O texto vira um plano NOVO: o plano atual e o histórico ficam como estão. Leitor em texto-plano.js. */
  let COLAR = '';
  function linhaPrevia(ex) {
    const r = ex.min === ex.max ? ex.min : ex.min + '-' + ex.max;
    const q = ex.tipo === 'tempo' ? r + ' s' : ex.tipo === 'check' ? 'marcar' : ex.tipo === 'distancia' ? r + ' m' : r + ' reps';
    const eq = ex.equip ? NOME_EQUIP[ex.equip] || ex.equip : '';
    return (ex.principal ? '★ ' : '') + ex.nome + ' · ' + ex.series + ' × ' + q + (ex.descanso ? ' · ' + ex.descanso + ' s' : '') + (eq ? ' · ' + eq : '');
  }
  function telaColar() {
    const TP = window.TextoPlano;
    app.innerHTML = '<h1>Colar treino</h1>' +
      '<div class="alfred" style="margin-top:12px">Escreva ou cole o treino no formato do exemplo. Com uma IA (ChatGPT, Gemini, Claude): ' +
      'copie a instrução abaixo, cole na IA junto com a foto ou o texto do treino e traga a resposta para cá.</div>' +
      '<button class="btn sec" id="c-ia">Copiar instrução para a IA</button>' +
      '<label class="rot" for="c-txt">Treino em texto</label>' +
      '<textarea class="inp colar-txt" id="c-txt" rows="14" spellcheck="false" autocapitalize="off" placeholder="' + esc(TP.MODELO) + '">' + esc(COLAR) + '</textarea>' +
      '<div class="rodape"><button class="btn sec" id="c-exemplo">Ver exemplo</button><button class="btn" id="c-ler">Ler treino</button></div>' +
      '<div id="c-prev"></div>';
    app.onclick = null; app.onchange = null;
    app.oninput = (ev) => { if (ev.target.id === 'c-txt') { COLAR = ev.target.value; $('#c-prev').innerHTML = ''; } };
    $('#c-ia').onclick = async () => { aviso(await copiar(TP.INSTRUCAO_IA) ? 'Instrução copiada. Cole na IA e mande o treino junto.' : 'Não consegui copiar.'); };
    $('#c-exemplo').onclick = () => { if (COLAR.trim()) { aviso('Apague o texto para ver o exemplo.'); return; } COLAR = TP.MODELO; telaColar(); };
    $('#c-ler').onclick = () => {
      const r = TP.ler(COLAR, window.PLANO_PADRAO.patrulha);
      const prev = $('#c-prev');
      if (r.erros.length) {
        prev.innerHTML = '<div class="erro">' + r.erros.map(esc).join('<br>') + '</div>' +
          '<div class="alfred" style="margin-top:10px">Corrija essas linhas e toque de novo em "Ler treino". Nada foi salvo.</div>';
        prev.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const P = r.plano;
      let h = '<h2>' + esc(P.nome) + '</h2><div class="alfred">' + esc(r.resumo) + '. Confira antes de salvar.' +
        (r.ignoradas.length ? ' Ignorei ' + r.ignoradas.length + ' linha' + (r.ignoradas.length > 1 ? 's' : '') + ' de texto antes do primeiro dia.' : '') + '</div>';
      P.dias.slice().sort((a, b) => ((a.dia + 6) % 7) - ((b.dia + 6) % 7)).forEach((d) => {
        if (d.descanso) { h += '<div class="colar-dia folga"><b>' + SIG[d.dia] + '</b> descanso ou ar livre</div>'; return; }
        h += '<div class="colar-dia"><b>' + SIG[d.dia] + ' · ' + esc(tit(d)) + '</b><ol>' +
          (d.cardio && d.cardio.inicio.min ? '<li class="cardio">Cardio ' + d.cardio.inicio.min + ' min · ' + esc(d.cardio.inicio.como) + '</li>' : '') +
          d.exercicios.map((ex) => '<li>' + esc(linhaPrevia(ex)) + '</li>').join('') +
          (d.cardio && d.cardio.fim.min ? '<li class="cardio">Cardio ' + d.cardio.fim.min + ' min · ' + esc(d.cardio.fim.como) + '</li>' : '') + '</ol></div>';
      });
      h += '<button class="btn" id="c-usar">Salvar e usar este plano</button><button class="btn sec" id="c-guardar">Salvar sem ativar</button>' +
        '<div class="alfred" style="margin-top:10px">Vira um plano novo. O plano de agora e os treinos já feitos continuam guardados em Planos.</div>';
      prev.innerHTML = h;
      const gravar = (ativar) => {
        const id = novoId('plano');
        P.atualizadoEm = Date.now();
        if (ativar) E.sessoes.forEach(prepararSessao); // o histórico guarda a foto do plano antigo
        E.planos[id] = P;
        if (ativar) E.planoAtivo = id;
        definirPlano(); salvar();
        COLAR = ''; RASC = null;
        aviso(ativar ? 'Plano salvo e ativo. Bom treino.' : 'Plano salvo em Planos.');
        ir('plano/' + id);
      };
      $('#c-usar').onclick = () => gravar(true);
      $('#c-guardar').onclick = () => gravar(false);
      prev.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  }

  /* ---------- painel web: estatísticas ---------- */
  let PERIODO = 12;
  function barras(itens, unidade, destacarUltima) {
    // série única: barras com topo arredondado, base no zero, dica ao passar o mouse e rótulos só nas pontas
    const W = 620, H = 170, PB = 22, PT = 14, n = itens.length;
    const mx = Math.max(1, ...itens.map((x) => x.v));
    const gap = 2, bw = Math.max(3, (W - gap * (n - 1)) / n), r = Math.min(4, bw / 2);
    const y = (v) => H - PB - (v / mx) * (H - PB - PT);
    const barra = (x, v, cor) => {
      const top = y(v), base = H - PB;
      if (v <= 0) return '';
      const rr = Math.min(r, base - top);
      return '<path d="M' + x + ',' + base + 'V' + (top + rr) + 'Q' + x + ',' + top + ' ' + (x + rr) + ',' + top + 'H' + (x + bw - rr) + 'Q' + (x + bw) + ',' + top + ' ' + (x + bw) + ',' + (top + rr) + 'V' + base + 'Z" fill="' + cor + '"/>';
    };
    let g = '<line x1="0" x2="' + W + '" y1="' + (H - PB) + '" y2="' + (H - PB) + '" stroke="var(--linha)"/>' +
      '<line x1="0" x2="' + W + '" y1="' + y(mx) + '" y2="' + y(mx) + '" stroke="var(--linha)" stroke-dasharray="3 4"/>';
    itens.forEach((it, i) => {
      const x = i * (bw + gap);
      g += '<g class="alvo"><rect x="' + x + '" y="0" width="' + (bw + gap) + '" height="' + (H - PB) + '" fill="transparent"/>' +
        barra(x, it.v, !destacarUltima || i === n - 1 ? 'var(--sinal)' : 'var(--barra-apagada)') +
        '<title>' + esc(it.dica + ': ' + fmt(Math.round(it.v)) + ' ' + unidade) + '</title></g>';
    });
    // rótulos em HTML (não encolhem com o gráfico): topo = máximo; base = primeira, do meio e última semana
    const meio = Math.floor((n - 1) / 2);
    return '<div class="eixo-topo">máx. ' + fmt(Math.round(mx)) + ' ' + unidade + '</div>' +
      '<svg class="grafico est" viewBox="0 0 ' + W + ' ' + (H - PB + 2) + '" role="img">' + g + '</svg>' +
      '<div class="pontas"><span>' + esc(itens[0].rot) + '</span>' + (n > 2 ? '<span>' + esc(itens[meio].rot) + '</span>' : '') + '<span>' + esc(itens[n - 1].rot) + '</span></div>';
  }
  function linha(pts, unidade) {
    if (pts.length < 2) return '<div class="vazio">' + (pts.length ? 'Um registro só: ' + fmt(pts[0].v) + ' ' + unidade + ' em ' + br(pts[0].d) + '.' : 'Sem registros ainda.') + '</div>';
    const W = 620, H = 160, P = 16;
    const vs = pts.map((p) => p.v), mn = Math.min(...vs), mx = Math.max(...vs);
    const x = (i) => P + i * (W - 2 * P) / (pts.length - 1);
    const y = (v) => mx === mn ? H / 2 : H - P - (v - mn) * (H - 2 * P) / (mx - mn);
    return '<svg class="grafico est" viewBox="0 0 ' + W + ' ' + H + '" role="img">' +
      '<polyline points="' + pts.map((p, i) => x(i).toFixed(1) + ',' + y(p.v).toFixed(1)).join(' ') + '" fill="none" stroke="var(--sinal)" stroke-width="2" vector-effect="non-scaling-stroke"/>' +
      pts.map((p, i) => '<g class="alvo"><circle cx="' + x(i) + '" cy="' + y(p.v) + '" r="12" fill="transparent"/><circle cx="' + x(i) + '" cy="' + y(p.v) + '" r="4" fill="var(--texto)" stroke="var(--navy)" stroke-width="2"/><title>' + br(p.d) + ': ' + fmt(p.v) + ' ' + unidade + '</title></g>').join('') +
      '</svg><div class="pontas"><span>' + br(pts[0].d) + ' · ' + fmt(pts[0].v) + ' ' + unidade + '</span><span>' + br(pts[pts.length - 1].d) + ' · ' + fmt(pts[pts.length - 1].v) + ' ' + unidade + '</span></div>';
  }

  /* ---------- painel web: controle geral (03/12/2026) ----------
     Semana = segunda a domingo. Comparações da semana são "até o mesmo dia da semana passada", para não punir
     a semana em andamento. Recorde = maior carga de sempre num exercício (ou mais reps com a carga recorde). */
  let EVO_EX = null;
  const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const kgsFeitos = (r) => r ? r.series.filter((x) => x.feito && num(x.kg) > 0).map((x) => ({ kg: num(x.kg), reps: num(x.reps) || 0 })) : [];
  function catalogoEx(todas) {
    const m = new Map();
    todas.forEach((s) => exDe(s).forEach((ex) => { m.set(ex.id, ex); const r = s.ex[ex.id]; if (varId(r)) m.set(varId(r), exEf(ex, r)); }));
    E.plano.dias.forEach((d) => d.exercicios.forEach((ex) => m.set(ex.id, ex)));   // nome atual do plano prevalece
    return m;
  }
  function recordes(todas, cat, iniI, fimI) {
    const out = [];
    cat.forEach((ex, id) => {
      if (ex.tipo !== 'carga') return;
      let antes = 0, repsAntes = 0, agora = 0, repsAgora = 0, quando = null;
      todas.forEach((s) => {
        if (s.data > fimI) return;
        kgsFeitos(regDe(s, id)).forEach((x) => {
          if (s.data < iniI) { if (x.kg > antes) { antes = x.kg; repsAntes = x.reps; } else if (x.kg === antes) repsAntes = Math.max(repsAntes, x.reps); }
          else if (x.kg > agora || (x.kg === agora && x.reps > repsAgora)) { agora = x.kg; repsAgora = x.reps; quando = s.data; }
        });
      });
      if (!antes || !agora) return;
      if (agora > antes) out.push({ ex, kg: agora, reps: repsAgora, txt: '+' + fmt(agora - antes) + ' kg', quando, peso: (agora - antes) / antes });
      else if (agora === antes && repsAgora > repsAntes) out.push({ ex, kg: agora, reps: repsAgora, txt: '+' + (repsAgora - repsAntes) + ' reps', quando, peso: 0 });
    });
    return out.sort((a, b) => b.peso - a.peso);
  }
  function parados(todas, hoje) {
    const lim21 = iso(addDias(hoje, -21)), lim28 = iso(addDias(hoje, -28));
    const out = [];
    E.plano.dias.forEach((d) => d.exercicios.forEach((ex) => {
      if (ex.tipo !== 'carga' || ex.equip === 'corpo') return;
      const l = todas.filter((s) => kgsFeitos(regDe(s, ex.id)).length);
      if (l.length < 3 || l[l.length - 1].data < lim28) return;          // pouco histórico ou não treina mais
      let mx = 0, desde = null;
      l.forEach((s) => { const k = Math.max(...kgsFeitos(regDe(s, ex.id)).map((x) => x.kg)); if (k > mx) { mx = k; desde = s.data; } });
      if (desde < lim21) out.push({ ex, kg: mx, sem: Math.floor((hoje - deIso(desde)) / 6048e5) });
    }));
    return out.sort((a, b) => b.sem - a.sem);
  }
  const deltaTxt = (a, b, sufixo) => {
    if (!b) return a ? '<div class="dl">sem base na semana passada</div>' : '<div class="dl neutro">nada ainda nesta semana</div>';
    const p = Math.round(100 * (a - b) / b);
    return '<div class="dl' + (p < 0 ? ' neg' : '') + '">' + (p >= 0 ? '+' : '') + p + '% ' + sufixo + '</div>';
  };

  function telaEstatisticas() {
    const hoje = new Date(), hojeI = iso(hoje);
    const semIni = inicioSemana(hoje), semIniI = iso(semIni);
    const iniSem = addDias(semIni, -7 * (PERIODO - 1)), iniIso = iso(iniSem);
    const todas = E.sessoes.filter(temAtividade).sort(ordemSessao);
    const ss = todas.filter((s) => s.data >= iniIso);
    const res = (s) => { prepararSessao(s); return s.resumo; };
    const somar = (l, k) => l.reduce((t, s) => t + (res(s)[k] || 0), 0);
    const diasCom = (l) => new Set(l.map((s) => s.data)).size;
    const meta = E.meta.treinosSemana || diasDeTreino();
    const cat = catalogoEx(todas);

    // ---- semana atual x mesmo ponto da semana passada
    const estaSem = todas.filter((s) => s.data >= semIniI && s.data <= hojeI);
    const pasIni = iso(addDias(semIni, -7)), pasAte = iso(addDias(hoje, -7)), pasFim = iso(addDias(semIni, -1));
    const pasSem = todas.filter((s) => s.data >= pasIni && s.data <= pasAte);
    const ateDia = 'vs semana passada até ' + DIAS_CURTOS[hoje.getDay()];
    const nSem = diasCom(estaSem), kcalSem = somar(estaSem, 'kcal'), kgSem = somar(estaSem, 'kgMovidos');
    let seq = 0;
    for (let i = 1; i < 105; i++) {
      const a = iso(addDias(semIni, -7 * i)), b = iso(addDias(semIni, -7 * i + 6));
      if (diasCom(todas.filter((s) => s.data >= a && s.data <= b)) >= meta) seq++; else break;
    }
    if (nSem >= meta) seq++;
    const kpis = '<div class="kpi">' +
      '<div class="kp"><div class="l">Treinos na semana</div><div class="v">' + nSem + '<small>/' + meta + '</small></div>' +
      '<div class="trilho"><i style="width:' + Math.min(100, Math.round(100 * nSem / meta)) + '%"></i></div>' +
      '<button class="link mini" id="pn-meta">mudar meta</button></div>' +
      '<div class="kp"><div class="l">Kcal na semana</div><div class="v">' + fmt(kcalSem) + '</div>' + deltaTxt(kcalSem, somar(pasSem, 'kcal'), ateDia) + '</div>' +
      '<div class="kp"><div class="l">Carga movida</div><div class="v">' + fmt(Math.round(kgSem / 100) / 10) + ' t</div>' + deltaTxt(kgSem, somar(pasSem, 'kgMovidos'), ateDia) + '</div>' +
      '<div class="kp"><div class="l">Sequência</div><div class="v">' + seq + ' sem</div><div class="dl neutro">batendo a meta de ' + meta + ' treinos</div></div></div>';

    // ---- recordes
    let rec = recordes(todas, cat, semIniI, hojeI), recTit = 'Recordes da semana';
    if (!rec.length) { const rp = recordes(todas, cat, pasIni, pasFim); if (rp.length) { rec = rp; recTit = 'Recordes da semana passada'; } }
    const maiorKcal = estaSem.reduce((m, s) => (res(s).kcal > (m ? res(m).kcal : 0) ? s : m), null);
    const par = parados(todas, hoje);
    const linhaR = (a, b, cls) => '<div class="rl' + (cls ? ' ' + cls : '') + '"><span>' + a + '</span><span>' + b + '</span></div>';
    const cartaoRec = '<div class="cartao"><h3>' + recTit + '</h3>' +
      (rec.length ? rec.slice(0, 6).map((r) => linhaR(esc(r.ex.nome), '<b>' + fmt(r.kg) + ' kg</b> × ' + r.reps + ' <span class="up">' + r.txt + '</span>')).join('')
        : '<div class="rl apagado"><span>Nenhum recorde ainda. A semana não acabou.</span></div>') +
      (maiorKcal && res(maiorKcal).kcal ? linhaR('Maior treino em kcal', '<b>' + fmt(res(maiorKcal).kcal) + '</b> · ' + NOME_DIA[deIso(maiorKcal.data).getDay()].toLowerCase()) : '') +
      (par.length ? linhaR('Parados há 3+ semanas sem subir carga', par.slice(0, 4).map((p) => esc(p.ex.nome) + ' (' + p.sem + ' sem)').join(', '), 'apagado bloco') : '') +
      '</div>';

    // ---- evolução de carga por exercício
    const comCarga = [];
    cat.forEach((ex, id) => {
      if (ex.tipo !== 'carga') return;
      const pts = ss.filter((s) => kgsFeitos(regDe(s, id)).length).map((s) => ({ d: s.data, v: Math.max(...kgsFeitos(regDe(s, id)).map((x) => x.kg)), s }));
      if (pts.length) comCarga.push({ ex, id, pts });
    });
    comCarga.sort((a, b) => (b.ex.principal ? 1 : 0) - (a.ex.principal ? 1 : 0) || b.pts.length - a.pts.length);
    const evo = comCarga.find((c) => c.id === EVO_EX) || comCarga[0];
    let cartaoEvo = '<div class="cartao"><h3>Evolução de carga</h3><div class="vazio">Sem cargas registradas neste período.</div></div>';
    if (evo) {
      EVO_EX = evo.id;
      const a = evo.pts[0].v, b = evo.pts[evo.pts.length - 1].v, mx = Math.max(...evo.pts.map((p) => p.v));
      const quandoMx = evo.pts.find((p) => p.v === mx).d;
      const ult = evo.pts[evo.pts.length - 1].s, sg = sugestao(evo.ex, regDe(ult, evo.id) && regDe(ult, evo.id).series);
      const diaDe = {}; E.plano.dias.forEach((d) => d.exercicios.forEach((ex) => { diaDe[ex.id] = SIG[d.dia]; }));
      const repet = {}; comCarga.forEach((c) => { repet[c.ex.nome] = (repet[c.ex.nome] || 0) + 1; });
      const rotEx = (c) => c.ex.nome + (repet[c.ex.nome] > 1 && diaDe[c.id.split('~')[0]] ? ' · ' + diaDe[c.id.split('~')[0]] : '');
      const lista = comCarga.slice().sort((x, y2) => rotEx(x).localeCompare(rotEx(y2), 'pt'))
        .map((c) => '<option value="' + esc(c.id) + '"' + (c.id === evo.id ? ' selected' : '') + '>' + esc(rotEx(c)) + '</option>').join('');
      cartaoEvo = '<div class="cartao"><div class="cab"><h3>Evolução de carga</h3><select class="inp" id="pn-ex">' + lista + '</select></div>' +
        linha(evo.pts.map((p) => ({ d: p.d, v: p.v })), 'kg') +
        '<div class="nota">' + (a ? (b >= a ? '+' : '') + Math.round(100 * (b - a) / a) + '% no período · ' : '') +
        'recorde ' + fmt(mx) + ' kg em ' + br(quandoMx) + (sg ? '<br>Próximo treino: ' + esc(sg.texto) : '') + '</div></div>';
    }

    // ---- calorias por semana
    const semanas = [];
    for (let i = 0; i < PERIODO; i++) {
      const a = addDias(iniSem, 7 * i), ai = iso(a), bi = iso(addDias(a, 6));
      const doS = ss.filter((s) => s.data >= ai && s.data <= bi);
      semanas.push({ rot: i === PERIODO - 1 ? 'esta semana' : br(ai), dica: 'Semana de ' + br(ai), v: somar(doS, 'kcal') });
    }
    const cartaoKcal = '<div class="cartao"><h3>Calorias por semana</h3>' + barras(semanas, 'kcal', true) + '</div>';

    // ---- frequência (cada coluna é uma semana, de segunda a domingo)
    const porData = {};
    ss.forEach((s) => { (porData[s.data] = porData[s.data] || []).push(focoDe(s)); });
    const rec3 = iso(addDias(semIni, -21));
    let cel = '';
    for (let i = 0; i < PERIODO * 7; i++) {
      const dt = addDias(iniSem, i), di = iso(dt), l = porData[di];
      const cls = di > hojeI ? 'fut' : l ? (di >= rec3 ? 'on rec' : 'on') : '';
      cel += '<i class="' + cls + '" title="' + DIAS_CURTOS[dt.getDay()] + ' ' + br(di) + (l ? ' · ' + esc(l.join(', ')) : di > hojeI ? '' : ' · descanso') + '"></i>';
    }
    const nDias = Object.keys(porData).length;
    const semanasPassadas = PERIODO - 1 + (hoje.getDay() === 0 ? 7 : hoje.getDay()) / 7;
    const contaDia = [0, 0, 0, 0, 0, 0, 0];
    Object.keys(porData).forEach((d) => contaDia[deIso(d).getDay()]++);
    const forte = contaDia.indexOf(Math.max(...contaDia));
    const cartaoFreq = '<div class="cartao"><h3>Frequência</h3><div class="mapa" style="grid-template-columns:repeat(' + PERIODO + ',minmax(0,18px))">' + cel + '</div>' +
      '<div class="pontas" style="margin-top:8px"><span>' + nDias + ' dias de treino · ' + Math.round(100 * nDias / (meta * semanasPassadas)) + '% da meta</span>' +
      (nDias ? '<span>' + NOME_DIA[forte] + ' é o dia mais forte</span>' : '') + '</div></div>';

    // ---- corpo
    const ckAll = E.checkins.slice().sort((a, b) => (a.data < b.data ? -1 : 1));
    const medida = (k, un, rot) => {
      const l = ckAll.filter((c) => c[k] != null), noP = l.filter((c) => c.data >= iniIso);
      if (!l.length) return '<div class="cartao"><div class="l">' + rot + '</div><div class="vazio" style="padding:14px 0">Sem registros.</div></div>';
      const ult = l[l.length - 1][k], d = noP.length > 1 ? Math.round((ult - noP[0][k]) * 10) / 10 : null;
      return '<div class="cartao"><div class="l">' + rot + '</div><div class="v">' + fmt(ult) + ' ' + un + '</div>' +
        (d !== null ? '<div class="dl' + (d > 0 ? ' neg' : '') + '">' + (d > 0 ? '+' : d < 0 ? '−' : '') + fmt(Math.abs(d)) + ' ' + un + ' no período</div>' : '<div class="dl neutro">um registro no período</div>') +
        (noP.length > 1 ? linha(noP.map((c) => ({ d: c.data, v: c[k] })), un) : '') + '</div>';
    };
    // ---- volume por grupo (séries feitas nesta semana; a média é das semanas cheias do período)
    const series = (l) => { const g = {}; l.forEach((s) => exDe(s).forEach((ex) => { const r = s.ex[ex.id]; if (!r || ex.tipo === "check") return; const n = r.series.filter((x) => x.feito).length; if (n) g[grupoDe(ex)] = (g[grupoDe(ex)] || 0) + n; })); return g; };
    const gSem = series(estaSem), cheias = Math.max(1, PERIODO - 1), gMed = series(ss.filter((s) => s.data < semIniI));
    const gruposVis = GRUPOS.map(([k, r]) => ({ k, r, v: gSem[k] || 0, m: (gMed[k] || 0) / cheias })).filter((g) => g.v || g.m >= 0.5);
    const gmx = Math.max(1, ...gruposVis.map((g) => Math.max(g.v, g.m)));
    const cartaoGrupo = '<div class="cartao"><div class="l">Séries por grupo · esta semana</div>' +
      (gruposVis.length ? gruposVis.map((g) => '<div class="gr" title="' + g.r + ': ' + g.v + ' séries nesta semana, média ' + fmt(Math.round(g.m * 10) / 10) + '"><span>' + g.r + '</span>' +
        '<div class="trilho"><i style="width:' + Math.round(100 * g.v / gmx) + '%"></i><b style="left:' + Math.round(100 * g.m / gmx) + '%"></b></div><em>' + g.v + '</em></div>').join('') +
        '<div class="nota">Traço = sua média semanal no período.</div>' : '<div class="vazio" style="padding:14px 0">Sem séries registradas.</div>') + '</div>';

    // ---- tabela de evolução (todas as cargas, mantida do painel anterior)
    const prog = comCarga.filter((c) => c.ex.equip !== 'corpo').map((c) => {
      const a = c.pts[0].v, b = c.pts[c.pts.length - 1].v;
      return { ex: c.ex, id: c.id, a, b, n: c.pts.length, pct: a ? Math.round(100 * (b - a) / a) : 0 };
    }).sort((x, y2) => y2.pct - x.pct);

    const periodos = [[4, '4 sem'], [12, '12 sem'], [26, '6 meses'], [52, '1 ano']].map(([p, r]) => '<button data-per="' + p + '" class="' + (p === PERIODO ? 'sel' : '') + '">' + r + '</button>').join('');
    app.innerHTML = '<div class="pn-topo"><div><div class="eb">Semana de segunda a domingo</div><h1>Evolução</h1></div>' +
      '<div class="pn-acoes"><div class="chips">' + periodos + '</div><button class="btn sec peq" id="pn-ck">Check-in</button></div></div>' + kpis +
      '<div class="pn p2">' + cartaoEvo + cartaoRec + '</div>' +
      '<div class="pn p11">' + cartaoKcal + cartaoFreq + '</div>' +
      '<div class="pn p3">' + medida('peso', 'kg', 'Peso') + medida('cintura', 'cm', 'Cintura') + cartaoGrupo + '</div>' +
      '<h2>Evolução de carga no período</h2>' +
      (prog.length ? '<table class="tabela"><tr><th>Exercício</th><th>Início</th><th>Agora</th><th>Variação</th><th>Treinos</th></tr>' +
        prog.map((p) => '<tr><td><button class="link" data-evo="' + esc(p.id) + '">' + esc(p.ex.nome) + '</button></td><td>' + fmt(p.a) + ' kg</td><td>' + fmt(p.b) + ' kg</td><td>' + (p.pct > 0 ? '▲ +' : p.pct < 0 ? '▼ ' : '■ ') + p.pct + '%</td><td>' + p.n + '</td></tr>').join('') + '</table>'
        : '<div class="vazio">Sem cargas registradas neste período.</div>') +
      '<div class="alfred" style="margin-top:14px">Calorias: estimativa do nutricionista (carga × reps ÷ 40), sem exercícios com o peso do corpo. ' +
      'Grupo muscular: ajuste em Planos, em cada exercício.</div>';
    app.onclick = (ev) => {
      const p = ev.target.closest('[data-per]'); if (p) { PERIODO = +p.dataset.per; telaEstatisticas(); return; }
      const e = ev.target.closest('[data-evo]'); if (e) { EVO_EX = e.dataset.evo; telaEstatisticas(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      if (ev.target.closest('#pn-ck')) { abrirCheckin(telaEstatisticas); return; }
      if (ev.target.id === 'pn-meta') {
        modal('Meta de treinos por semana', '<div class="alfred">Quantos dias de treino por semana contam como semana cumprida?</div>' +
          '<input class="inp" id="pn-meta-n" inputmode="numeric" value="' + meta + '">', [
          { rot: 'Salvar', acao: () => { const n = Math.round(num($('#pn-meta-n').value)); if (!(n >= 1 && n <= 7)) { aviso('Use um número de 1 a 7.'); return false; } E.meta.treinosSemana = n; salvar(); telaEstatisticas(); } },
          { rot: 'Cancelar', cls: 'sec' }]);
      }
    };
    app.onchange = (ev) => { if (ev.target.id === 'pn-ex') { EVO_EX = ev.target.value; telaEstatisticas(); } };
    app.oninput = null;
  }

  /* ---------- backup ---------- */
  function telaBackup() {
    const n = E.sessoes.filter(temAtividade).length;
    const u = window.Nuvem.usuario();
    const pend = window.Nuvem.pendentes();
    const est = { ok: 'Tudo salvo na nuvem.', enviando: 'Enviando para a nuvem…', conectando: 'Conectando à nuvem…',
      offline: 'Sem internet: fica salvo no aparelho e sobe sozinho quando a conexão voltar.',
      erro: 'A nuvem recusou (' + window.Nuvem.erro() + '). Os dados seguem salvos no aparelho.' }[window.Nuvem.status()] || '';
    app.innerHTML = '<h1>Backup e dados</h1>' +
      '<div class="cartao"><h3>Conta</h3><div class="alfred" style="margin-bottom:8px">' + esc(u ? u.email : '') + '<br>' + esc(est) +
      (pend ? ' <b>' + pend + ' pendente' + (pend > 1 ? 's' : '') + '.</b>' : '') + '</div>' +
      '<div class="rodape"><button class="btn sec" id="sinc">Sincronizar agora</button><button class="btn sec" id="sair">Sair da conta</button></div></div>' +
      '<div class="cartao"><h3>Seu nome</h3><div class="alfred" style="margin-bottom:10px">Aparece na saudação do início.</div>' +
      '<div class="ed-linha"><input class="inp" id="b-nome" maxlength="24" value="' + esc(E.meta.nome || '') + '" placeholder="Como quer ser chamado"><button class="btn peq" id="b-nome-ok" style="margin:0">Salvar</button></div></div>' +
      '<div class="alfred">Seus treinos ficam no aparelho e na nuvem. O backup em arquivo é a garantia extra.</div>' +
      '<div class="grade" style="margin-bottom:12px">' + st(n, 'treinos salvos') + st(E.checkins.length, 'check-ins') + '</div>' +
      '<button class="btn" id="exp">Exportar backup</button>' +
      '<button class="btn sec" id="b-quest">Questionário para o personal</button>' +
      '<button class="btn sec" id="b-colar">Colar treino em texto</button>' +
      '<button class="btn sec" id="imp">Importar backup ou plano</button><input type="file" id="arq" accept=".json,application/json" hidden>' +
      '<h2>Sobre as cargas</h2><div class="alfred">Halter: anote a carga de <b>um</b> halter. Barra: o total com as anilhas. Máquina e polia: o número do pino ou a carga indicada, sempre do mesmo jeito.</div>' +
      '<div class="assin">RITMO · ' + esc(E.plano.nome || 'PLANO') + '</div>';
    $('#b-colar').onclick = () => ir('colar');
    $('#b-quest').onclick = () => ir('questionario');
    $('#b-nome-ok').onclick = () => { E.meta.nome = $('#b-nome').value.trim().slice(0, 24); salvar(); aviso('Nome salvo.'); };
    $('#sinc').onclick = async () => { await window.Nuvem.enviarAgora(); telaBackup(); };
    $('#sair').onclick = () => modal('Sair da conta?', '<div class="alfred">Os dados ficam guardados na nuvem. Para voltar, basta entrar de novo.' +
      (window.Nuvem.pendentes() ? ' <b>Atenção: há alterações ainda não enviadas; elas ficam neste aparelho até você entrar de novo.</b>' : '') + '</div>',
      [{ rot: 'Sair', acao: () => { window.Nuvem.sair(); } }, { rot: 'Cancelar', cls: 'sec' }]);
    $('#exp').onclick = () => {
      const txt = JSON.stringify({ app: 'treino-do-bruce', exportado: new Date().toISOString(), dados: E }, null, 1);
      compartilhar(txt, 'backup-ritmo-' + hojeIso() + '.json', 'application/json');
      E.meta.ultimoBackup = hojeIso(); salvar();
    };
    $('#imp').onclick = () => $('#arq').click();
    $('#arq').onchange = (ev) => {
      const f = ev.target.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const j = JSON.parse(rd.result);
          if (j.dias && j.versao) { // arquivo de plano
            modal('Atualizar o plano?', '<div class="alfred">Plano versão ' + esc(j.versao) + '. Os treinos já registrados continuam.</div>',
              [{ rot: 'Atualizar plano', acao: () => { j.nome = j.nome || E.plano.nome; E.planos[E.planoAtivo] = j; definirPlano(); salvar(); aviso('Plano atualizado.'); telaBackup(); } }, { rot: 'Cancelar', cls: 'sec' }]);
            return;
          }
          const dados = j.dados || j;
          if (!Array.isArray(dados.sessoes)) throw new Error('formato');
          modal('Restaurar backup?', '<div class="alfred">' + dados.sessoes.length + ' treinos no arquivo. Os dados atuais da conta (aparelho e nuvem) serão substituídos pelos do arquivo.</div>',
            [{ rot: 'Restaurar', acao: () => { normalizar(dados); salvar(); aviso('Backup restaurado.'); ir(''); } }, { rot: 'Cancelar', cls: 'sec' }]);
        } catch (e) { aviso('Arquivo inválido.'); }
      };
      rd.readAsText(f);
      ev.target.value = '';
    };
  }

  /* ---------- offline (PWA) ---------- */
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }

  // expõe para o app Android (botão voltar) e para testes
  window.BruceApp = {
    voltar: () => { if (location.hash && location.hash !== '#/' && location.hash !== '#/inicio') { history.back(); return true; } return false; },
    relatorio: gerarRelatorio, estado: () => E
  };

  /* ---------- login ---------- */
  let nomeNovaConta = '';   // nome digitado no cadastro, gravado em meta.nome quando a conta nova abre
  function telaLogin(msg, modo) {
    const criar = modo === 'criar';
    document.body.classList.add('tela-login');
    $('#voltar').hidden = true; $('#topo-dir').textContent = '';
    const lembrado = criar ? '' : (localStorage.getItem('bruce-ultimo-email') || '');
    app.innerHTML =
      '<div class="login">' +
      '<div class="login-marca"><span class="marca-q"><i></i><i></i><i></i><i></i></span>RITMO</div><div class="login-sub">TREINO</div>' +
      '<div class="login-abas" role="tablist">' +
      '<button type="button" role="tab" id="l-aba-entrar" aria-selected="' + !criar + '"' + (criar ? '' : ' class="sel"') + '>Entrar</button>' +
      '<button type="button" role="tab" id="l-aba-criar" aria-selected="' + criar + '"' + (criar ? ' class="sel"' : '') + '>Criar conta</button></div>' +
      '<form id="f-login" autocomplete="on">' +
      (criar ? '<label class="rot" for="l-nome">Seu nome</label><input class="inp" id="l-nome" maxlength="24" autocomplete="given-name" placeholder="Como quer ser chamado(a)" required>' : '') +
      '<label class="rot" for="l-email">E-mail</label><input class="inp" id="l-email" type="email" autocomplete="username" inputmode="email" autocapitalize="off" value="' + esc(lembrado) + '" required>' +
      '<label class="rot" for="l-senha">Senha' + (criar ? ' (mínimo 6 caracteres)' : '') + '</label><input class="inp" id="l-senha" type="password" autocomplete="' + (criar ? 'new-password' : 'current-password') + '"' + (criar ? ' minlength="6"' : '') + ' required>' +
      (criar ? '<label class="rot" for="l-senha2">Repita a senha</label><input class="inp" id="l-senha2" type="password" autocomplete="new-password" minlength="6" required>' : '') +
      '<label class="lembrar"><input type="checkbox" id="l-lembrar" checked> Manter conectado neste aparelho</label>' +
      '<div class="erro" id="l-erro"' + (msg ? '' : ' hidden') + '>' + esc(msg || '') + '</div>' +
      '<button class="btn" id="l-entrar" type="submit">' + (criar ? 'Criar conta' : 'Entrar') + '</button>' +
      '</form>' +
      (criar ? '' : '<button class="link" id="l-esqueci">Esqueci a senha</button>') +
      '<div class="assin">O RESULTADO FALA.</div></div>';
    app.onclick = null; app.oninput = null; app.onchange = null;
    const erro = (t) => { const e = $('#l-erro'); e.textContent = t; e.hidden = !t; };
    $('#l-aba-entrar').onclick = () => { if (criar) telaLogin('', 'entrar'); };
    $('#l-aba-criar').onclick = () => { if (!criar) telaLogin('', 'criar'); };
    $('#f-login').onsubmit = async (ev) => {
      ev.preventDefault();
      const email = $('#l-email').value, senha = $('#l-senha').value;
      const rotulo = criar ? 'Criar conta' : 'Entrar';
      if (criar) {
        const nome = $('#l-nome').value.trim();
        if (!nome) { erro('Escreva seu nome.'); return; }
        if (senha.length < 6) { erro('A senha precisa de pelo menos 6 caracteres.'); return; }
        if (senha !== $('#l-senha2').value) { erro('As duas senhas não são iguais.'); return; }
        nomeNovaConta = nome.slice(0, 24);
      }
      const b = $('#l-entrar'); b.disabled = true; b.textContent = criar ? 'Criando…' : 'Entrando…'; erro('');
      const falha = criar ? await window.Nuvem.criarConta(email, senha, $('#l-lembrar').checked)
        : await window.Nuvem.entrar(email, senha, $('#l-lembrar').checked);
      if (falha) { nomeNovaConta = ''; erro(falha); b.disabled = false; b.textContent = rotulo; return; }
      localStorage.setItem('bruce-ultimo-email', email.trim());
    };
    if (criar) return;
    $('#l-esqueci').onclick = async () => {
      const email = $('#l-email').value;
      if (!email) { erro('Escreva seu e-mail acima e toque de novo em "Esqueci a senha".'); return; }
      const falha = await window.Nuvem.redefinirSenha(email);
      if (falha) erro(falha); else { erro(''); aviso('Enviei um link de nova senha para ' + email.trim() + '.'); }
    };
  }

  /* ---------- partida: espera o login, carrega os dados do usuário e liga a nuvem ---------- */
  let redesenho = null;
  function aposMudancaRemota() {
    if (MIGROU) { MIGROU = false; salvar(); } else salvarLocal(); // migração feita aqui sobe para a nuvem
    // não redesenha no meio de um treino ou de uma edição: os dados já estão no lugar, só a tela espera
    if (['treino', 'plano', 'questionario'].includes(rotaAtual.v) || !$('#modal').hidden) return;
    clearTimeout(redesenho); redesenho = setTimeout(rota, 150);
  }
  function partida() {
    if (!window.Nuvem || !window.Nuvem.disponivel()) { app.innerHTML = '<div class="vazio">Não consegui carregar o Firebase. Feche e abra o app de novo.</div>'; return; }
    window.Nuvem.iniciar();
    app.innerHTML = '<div class="vazio">Carregando…</div>';
    window.Nuvem.aoMudarUsuario((u) => {
      fecharModal();
      if (!u) { window.Nuvem.desconectar(); UID = null; E.sessoes = []; E.checkins = []; telaLogin(); return; }
      if (UID === u.uid) return;
      carregarDoUsuario(u.uid);
      NUVEM_LIDA = false; QUEST_ABERTO = false;
      if (nomeNovaConta && !E.meta.nome) { E.meta.nome = nomeNovaConta; salvarLocal(); }
      nomeNovaConta = '';
      window.Nuvem.conectar(u.uid, { documentos, aplicar, aoMudarRemoto: aposMudancaRemota,
        aoStatus: (s) => {
          if (s === 'ok') { NUVEM_LIDA = true; if (rotaAtual.v === 'inicio') abrirPrimeiroAcesso(); } // 'ok' só vem depois de ler a nuvem
          if (rotaAtual.v === 'backup') telaBackup();
        } });
      if (MIGROU) { MIGROU = false; salvar(); }
      rota();
      if (AVISO_PLANO) { AVISO_PLANO = false; aviso('Ficha atualizada para o v2. Seu histórico continua.'); }
    });
  }
  partida();
  tick();
})();

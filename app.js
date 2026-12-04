/* Treino do Bruce · app offline (vanilla JS, dados no localStorage do aparelho) */
(function () {
  'use strict';

  const CHAVE = 'bruce-treino-v1';
  const CHAVE_TIMER = 'bruce-timer-v1';
  const SIG = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  const NOME_DIA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

  const FALAS_DESCANSO = [
    'Próxima série, senhor.',
    'O descanso acabou, Mestre Bruce.',
    'De volta ao ferro, senhor.',
    'A cidade não espera. Próxima série.'
  ];
  const FALAS_FIM = [
    'Missão cumprida, senhor. Vou providenciar o jantar.',
    'Registrado. O resultado fala.',
    'Mais um dia que ninguém viu e todo mundo vai notar.',
    'Excelente trabalho, Mestre Bruce. Descanse: amanhã tem mais.'
  ];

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
    Object.keys(n.planos).forEach((id) => { if (!n.planos[id].nome) n.planos[id].nome = 'Treino do Bruce'; });
    E = n; definirPlano();
    E.sessoes.forEach((x) => { if (x.fim) prepararSessao(x); }); // fixa a foto do plano antes de qualquer edição
    return E;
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
    if (!s.resumo) {
      const c = contagem(s), cal = calorias(s);
      s.resumo = { kcal: cal ? cal.kcal : 0, kgMovidos: Math.round(volume(s)), feitas: c.feitas, total: c.tot,
        minutos: s.fim && s.inicio ? Math.round((s.fim - s.inicio) / 60000) : null };
    }
  }
  const exDe = (s) => (s.foto && s.foto.exercicios) || ((diaPorId(s.dia) || {}).exercicios) || [];
  const nomeDe = (s) => (s.foto && s.foto.nome) || ((diaPorId(s.dia) || {}).nome) || '–';
  function reg(sess, ex) {
    if (!sess.ex[ex.id]) sess.ex[ex.id] = { series: [] };
    const l = sess.ex[ex.id].series;
    while (l.length < ex.series) l.push({ kg: null, reps: null, feito: false });
    return sess.ex[ex.id];
  }
  const temAtividade = (s) => !!(s.fim || s.patrulha || s.cardio && (s.cardio.inicio.feito || s.cardio.fim.feito) ||
    Object.values(s.ex).some((r) => r.series.some((x) => x.feito)));
  const ordemSessao = (a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : (a.inicio || 0) - (b.inicio || 0));

  function anteriorEx(exId, sess) {
    const lista = E.sessoes.filter((s) => s !== sess && s.ex[exId] && s.ex[exId].series.some((x) => x.feito) &&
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
  function sugestao(ex, series) {
    if (!series || ex.tipo === 'check') return null;
    const f = series.filter((s) => s.feito);
    if (!f.length) return null;
    if (f.length < ex.series) return { acao: 'manter', texto: 'Fez ' + f.length + ' de ' + ex.series + ' séries: manter e completar todas.' };
    const reps = f.map((s) => num(s.reps) || 0);
    if (ex.tipo === 'tempo') {
      if (reps.every((r) => r >= ex.max)) return { acao: 'subir', texto: 'Bateu ' + ex.max + ' s em todas: suba 10 s por série.' };
      return { acao: 'manter', texto: 'Buscar ' + ex.max + ' s em todas.' };
    }
    const kgs = f.map((s) => num(s.kg) || 0);
    const kgMin = Math.min.apply(null, kgs);
    const unid = ex.tipo === 'distancia' ? ' m' : ' reps';
    if (reps.every((r) => r >= ex.max)) {
      if (!kgMin && ex.equip === 'corpo') return { acao: 'subir', texto: 'Bateu o topo em todas: acrescente 2,5 kg (anilha) ou 2 reps.' };
      const novo = kgMin + degrau(ex.equip, kgMin);
      return { acao: 'subir', kg: novo, texto: 'Bateu ' + ex.max + unid + ' em todas com ' + fmt(kgMin) + ' kg: subir para ' + fmt(novo) + ' kg.' };
    }
    if (reps.some((r) => r < ex.min)) return { acao: 'manter', texto: 'Abaixo de ' + ex.min + unid + ': manter ' + fmt(kgMin) + ' kg. Se repetir, reduzir 5%.' };
    return { acao: 'manter', texto: 'Manter ' + fmt(kgMin) + ' kg e buscar ' + ex.max + unid + ' em todas.' };
  }

  function textoSeries(ex, series) {
    const f = (series || []).filter((s) => s.feito);
    if (!f.length) return '';
    return f.map((s) => {
      if (ex.tipo === 'tempo') return fmt(num(s.reps)) + 's';
      if (ex.tipo === 'check') return 'feito';
      if (ex.tipo === 'distancia') return (num(s.kg) ? fmt(num(s.kg)) + 'kg×' : '') + fmt(num(s.reps)) + 'm';
      return (num(s.kg) !== null ? fmt(num(s.kg)) + '×' : '') + fmt(num(s.reps));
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
  /* ---------- calorias (fórmula do nutricionista: carga × reps ÷ 40) ----------
     Ajustes: halter conta os dois halteres (exceto os feitos com um só); "cada perna/lado" conta os dois lados;
     peso do corpo (equip 'corpo'), tempo, distância e check ficam fora (decisão do Calebe, 03/12/2026). */
  const UM_HALTER = new Set(['seg-triceps-frances', 'sab-stiff-uni']);
  function calorias(s) {
    const d = diaPorId(s.dia);
    if (!d || d.patrulha) return null;
    let total = 0;
    exDe(s).forEach((ex) => {
      const r = s.ex[ex.id];
      if (ex.tipo !== 'carga' || ex.equip === 'corpo' || !r) return;
      const lados = ex.lados ? ex.lados : (/\bcada (perna|lado|braço)\b/i.test(ex.nome) ? 2 : 1);
      r.series.filter((x) => x.feito).forEach((x) => {
        const reps = num(x.reps) || 0;
        if (!reps) return;
        let kg = num(x.kg) || 0;
        if (ex.equip === 'halter' && !ex.umHalter && !UM_HALTER.has(ex.id)) kg *= 2;
        total += kg * reps * lados;
      });
    });
    return { kcal: Math.round(total / 40) };
  }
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
    const el = $('#timer');
    if (!T) { el.hidden = true; el.classList.remove('fim'); return; }
    const resta = T.fim - Date.now();
    el.hidden = false;
    if (resta <= 0) {
      if (!T.avisado) { T.avisado = true; T.falou = sorteia(FALAS_DESCANSO); salvarT(); bip(); }
      el.classList.add('fim');
      $('#timer-tempo').textContent = '0:00';
      $('#timer-rotulo').textContent = T.falou || 'Próxima série, senhor.';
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
  function rota() {
    const partes = location.hash.replace(/^#\/?/, '').split('/');
    const WEB = !window.AndroidPonte;   // no site, a página inicial é o painel; o treino fica em #/inicio
    const v = partes[0] || (WEB ? 'painel' : 'inicio'), a = partes[1], b = partes[2];
    rotaAtual = { v, a, b };
    if (!UID) return telaLogin();
    $('#voltar').hidden = WEB || v === 'inicio';
    $('#topo-dir').textContent = '';
    if (WEB) {
      const sel = v === 'painel' || v === 'estatisticas' ? 'painel' : v === 'plano' ? 'plano' : 'inicio';
      $('#topo-dir').innerHTML = '<nav class="nav-web">' + [['painel', 'Painel'], ['plano', 'Planos'], ['inicio', 'Treino']]
        .map(([k, t]) => '<a href="#/' + k + '"' + (k === sel ? ' class="sel"' : '') + '>' + t + '</a>').join('') + '</nav>';
    }
    if (v !== 'treino') manterTela(false);
    app.onclick = (ev) => { const i = ev.target.closest('[data-ir]'); if (i) ir(i.dataset.ir); };
    app.oninput = null; app.onchange = null;
    window.scrollTo(0, 0);
    document.body.classList.remove('largo');
    if (v === 'treino') return telaTreino(a, b);
    if (v === 'resumo') return telaResumo(a);
    if (v === 'historico') return telaHistorico();
    if (v === 'sessao') return telaSessao(a);
    if (v === 'evolucao') return telaEvolucao(a);
    if (v === 'relatorio') return telaRelatorio(a);
    if (v === 'backup') return telaBackup();
    if (v === 'plano') return telaPlano(a);
    if (v === 'estatisticas' || v === 'painel') {
      try { return telaEstatisticas(); } catch (e) {
        console.error(e);
        app.innerHTML = '<h1>Painel</h1><div class="alfred">O painel falhou ao montar, senhor. Mande este texto ao Alfred: <b>' + esc(String(e && e.stack || e).slice(0, 400)) + '</b></div>';
        return;
      }
    }
    return telaInicio();
  }
  window.addEventListener('hashchange', rota);
  $('#voltar').onclick = () => { if (history.length > 1) history.back(); else ir(''); };

  /* ---------- tela: início (Batcaverna) ---------- */
  function saudacao() {
    const h = new Date().getHours();
    if (h < 5) return 'Ainda acordado, Mestre Bruce?';
    if (h < 12) return 'Bom dia, Mestre Bruce.';
    if (h < 18) return 'Boa tarde, Mestre Bruce.';
    return 'Boa noite, Mestre Bruce.';
  }
  function sessaoHoje(diaId) { return E.sessoes.find((s) => s.dia === diaId && s.data === hojeIso()); }

  function telaInicio() {
    const hoje = new Date();
    const dHoje = diaDaSemana(hoje.getDay());
    const sHoje = sessaoHoje(dHoje.id);
    const seg = inicioSemana(hoje);
    let semana = '';
    for (let i = 0; i < 7; i++) {
      const d = addDias(seg, i), di = iso(d);
      const feito = E.sessoes.some((s) => s.data === di && temAtividade(s));
      semana += '<button class="' + (di === iso(hoje) ? 'hoje ' : '') + (feito ? 'feito' : '') + '" data-ir="treino/' + diaDaSemana(d.getDay()).id + '">' +
        '<div class="sig">' + SIG[d.getDay()] + '</div><div class="marc">' + (feito ? '✓' : '·') + '</div></button>';
    }
    let botaoMissao = 'Iniciar missão';
    if (sHoje && sHoje.fim) botaoMissao = 'Missão cumprida · ver';
    else if (sHoje && temAtividade(sHoje)) botaoMissao = 'Continuar missão';
    const resumoDia = dHoje.patrulha ? 'Ar livre · caminhada, corrida ou trilha'
      : dHoje.exercicios.length + ' exercícios · cardio ' + (dHoje.cardio.inicio.min + dHoje.cardio.fim.min) + ' min';

    const semanaIso = iso(seg);
    const temCheckin = E.checkins.some((c) => c.data >= semanaIso);
    const ultimoCk = E.checkins[E.checkins.length - 1];
    const checkin = temCheckin ? '' :
      '<div class="cartao"><h3>Check-in da semana</h3><div class="alfred">Para acompanhar a barriga, senhor: peso e cintura, uma vez por semana, em jejum.</div>' +
      '<div class="grade"><div class="campo"><input id="ck-peso" inputmode="decimal" placeholder="' + (ultimoCk && ultimoCk.peso ? fmt(ultimoCk.peso) : 'peso') + '"><span>kg</span></div>' +
      '<div class="campo"><input id="ck-cintura" inputmode="decimal" placeholder="' + (ultimoCk && ultimoCk.cintura ? fmt(ultimoCk.cintura) : 'cintura') + '"><span>cm</span></div></div>' +
      '<button class="btn sec" id="ck-salvar" style="margin-top:10px">Registrar</button></div>';

    const outros = E.plano.dias.slice().sort((a, b) => ((a.dia + 6) % 7) - ((b.dia + 6) % 7)).map((d) =>
      '<button data-ir="treino/' + d.id + '"><div><div class="n">' + SIG[d.dia] + ' · ' + esc(d.nome) + '</div><div class="f">' + esc(d.foco) + '</div></div><div>›</div></button>').join('');

    app.innerHTML =
      '<div class="alfred">' + saudacao() + ' <b>' + esc(frasesDoDia(dHoje)) + '</b></div>' +
      '<div class="semana">' + semana + '</div>' +
      '<div class="cartao missao"><div class="dia">' + NOME_DIA[hoje.getDay()].toUpperCase() + ' · MISSÃO DE HOJE</div>' +
      '<h1>' + esc(dHoje.nome) + '</h1><div class="foco">' + esc(dHoje.foco) + ' · ' + resumoDia + '</div>' +
      '<button class="btn" data-ir="treino/' + dHoje.id + '">' + botaoMissao + '</button></div>' +
      checkin +
      '<div class="grade" style="margin-bottom:12px"><button class="btn sec" data-ir="historico">Evolução</button><button class="btn sec" style="margin-top:0" data-ir="relatorio">Relatório</button></div>' +
      (window.AndroidPonte ? '' : '<div class="grade" style="margin-bottom:12px"><button class="btn sec" data-ir="plano">Planos</button><button class="btn sec" style="margin-top:0" data-ir="painel">Painel</button></div>') +
      '<h2>Todos os dias</h2><div class="lista-dias">' + outros + '</div>' +
      '<button class="btn sec" data-ir="backup" style="margin-top:14px">Backup e dados</button>' +
      '<div class="assin">O RESULTADO FALA.</div>';

    const ck = $('#ck-salvar');
    if (ck) ck.onclick = () => {
      const peso = num($('#ck-peso').value), cintura = num($('#ck-cintura').value);
      if (peso === null && cintura === null) { aviso('Informe ao menos o peso, senhor.'); return; }
      E.checkins.push({ data: hojeIso(), peso, cintura }); salvar(); aviso('Check-in registrado.'); telaInicio();
    };
    perguntaSegunda();
  }
  function frasesDoDia(d) {
    const f = {
      seg: 'Hoje é dia de vestir a armadura.', ter: 'Dia de puxar o mundo para perto.', qua: 'A base sustenta o resto.',
      qui: 'O preparo que ninguém vê.', sex: 'De volta à Batcaverna.', sab: 'Pernas para a fuga.', dom: 'Patrulha na cidade, senhor. Ar livre.'
    };
    return f[d.id] || '';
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
      '<div class="alfred">Senhor, a semana de ' + br(semPassada) + ' a ' + br(iso(addDias(deIso(semPassada), 6))) +
      ' está fechada. Deseja exportar o relatório para o Alfred ajustar as cargas?</div>',
      [
        { rot: 'Exportar relatório', acao: () => { E.meta.perguntado = semAtual; salvar(); ir('relatorio/' + semPassada); } },
        { rot: 'Mais tarde', cls: 'sec', acao: () => { E.meta.adiado = hojeIso(); salvar(); } },
        { rot: 'Pular esta semana', cls: 'sec', acao: () => { E.meta.perguntado = semAtual; salvar(); } }
      ]);
  }

  /* ---------- tela: treino ---------- */
  function telaTreino(diaId, sessId) {
    const d = diaPorId(diaId);
    if (!d) return ir('');
    if (sessId) SESS = E.sessoes.find((s) => s.id === sessId) || null;
    else SESS = sessaoHoje(diaId) || null;
    if (!SESS) SESS = novaSessao(diaId, hojeIso());
    if (!d.patrulha) manterTela(true);
    $('#topo-dir').textContent = br(SESS.data);
    if (d.patrulha) return telaPatrulha(d);

    const ant = anteriorDia(SESS);
    const reposicao = deIso(SESS.data).getDay() !== d.dia;
    let h = '<div class="dia" style="font-family:var(--cond);letter-spacing:.3em;font-size:12px;color:var(--sinal)">' + SIG[d.dia] + ' · MISSÃO' + (reposicao ? ' (REPOSIÇÃO)' : '') + '</div>' +
      '<h1>' + esc(d.nome) + '</h1><div class="alfred">' + esc(d.foco) + (ant ? ' · última vez em ' + br(ant.data) : ' · primeira vez, senhor. Hoje definimos as cargas.') + '</div>';
    h += cardioHtml(d, 'inicio');
    d.exercicios.forEach((ex) => { h += exHtml(ex); });
    h += cardioHtml(d, 'fim');
    if (d.corrida) h += canelaHtml();
    h += '<label class="rot">Observações do treino (dor, energia, troca de exercício)</label><textarea class="inp" id="notas">' + esc(SESS.notas) + '</textarea>';
    h += '<button class="btn" id="encerrar" style="margin-top:16px">' + (SESS.fim ? 'Salvar alterações' : 'Encerrar missão') + '</button>';
    app.innerHTML = h;
    ligarTreino(d);
  }

  function cardioHtml(d, qual) {
    if (!d.cardio) return '';
    const c = d.cardio[qual], r = SESS.cardio[qual];
    const corrida = /corrida/i.test(c.como);
    return '<div class="cardio ' + (r.feito ? 'feita' : '') + '" data-cardio="' + qual + '">' +
      '<div class="txt"><div class="t1">CARDIO · ' + (qual === 'inicio' ? 'COMEÇO' : 'FIM') + '</div><div class="t2">' + esc(c.como) + '</div></div>' +
      '<input data-cmin inputmode="numeric" placeholder="' + c.min + '" value="' + (r.min != null ? esc(r.min) : '') + '" aria-label="minutos">' +
      (corrida ? '<input data-cvel inputmode="decimal" placeholder="km/h" value="' + (r.vel != null ? esc(fmt(r.vel)) : '') + '" aria-label="velocidade">' : '') +
      '<button class="check" data-cronometro title="Cronometrar">⏱</button>' +
      '<button class="check" data-ccheck>✓</button></div>';
  }

  function canelaHtml() {
    let b = '';
    for (let i = 0; i <= 10; i++) b += '<button data-canela="' + i + '" class="' + (SESS.canela === i ? 'sel' : '') + '">' + i + '</button>';
    return '<div class="cartao"><h3>Canela</h3><div class="alfred">Dor na canela durante ou depois da corrida (0 = nada, 10 = muita).</div><div class="escala">' + b + '</div></div>';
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

  function exHtml(ex) {
    const r = reg(SESS, ex);
    const antS = anteriorEx(ex.id, SESS);
    const completo = r.series.every((s) => s.feito);
    let h = '<div class="ex ' + (completo ? 'completo' : '') + '" data-ex="' + ex.id + '">' +
      '<div class="ex-top"><div><div class="ex-nome">' + esc(ex.nome) + '</div><div class="ex-presc">' + prescricao(ex) + '</div></div>' +
      (ex.tipo !== 'check' ? '<button class="ex-hist" data-ir="evolucao/' + ex.id + '">Evolução</button>' : '') + '</div>';
    if (antS) {
      h += '<div class="ex-ant">Última (' + br(antS.data) + '): ' + esc(textoSeries(ex, antS.ex[ex.id].series)) + '</div>';
      const sg = sugestao(ex, antS.ex[ex.id].series);
      if (sg) h += '<div class="ex-dica">' + (sg.acao === 'subir' ? '▲ ' : '■ ') + esc(sg.texto) + '</div>';
    }
    r.series.forEach((s, i) => {
      const ph = placeholders(ex, i, antS);
      if (ex.tipo === 'check') {
        h += '<div class="serie uma ' + (s.feito ? 'feita' : '') + '" data-i="' + i + '"><div class="num">✓</div><div class="f" style="color:var(--apagado);font-size:14px">Feito</div><button class="check" data-check>✓</button></div>';
        return;
      }
      if (ex.tipo === 'tempo') {
        h += '<div class="serie uma ' + (s.feito ? 'feita' : '') + '" data-i="' + i + '"><div class="num">' + (i + 1) + '</div>' +
          '<div class="campo"><input data-campo="reps" inputmode="numeric" placeholder="' + (ph.reps != null ? fmt(ph.reps) : ex.min) + '" value="' + (s.reps != null ? esc(fmt(num(s.reps))) : '') + '"><span>seg</span></div>' +
          '<button class="check" data-check>✓</button></div>';
        return;
      }
      const u2 = ex.tipo === 'distancia' ? 'm' : 'reps';
      h += '<div class="serie ' + (s.feito ? 'feita' : '') + '" data-i="' + i + '"><div class="num">' + (i + 1) + '</div>' +
        '<div class="campo"><input data-campo="kg" inputmode="decimal" placeholder="' + (ph.kg != null ? fmt(ph.kg) : 'carga') + '" value="' + (s.kg != null ? esc(fmt(num(s.kg))) : '') + '"><span>kg</span></div>' +
        '<div class="campo"><input data-campo="reps" inputmode="numeric" placeholder="' + (ph.reps != null ? fmt(ph.reps) : (ex.min === ex.max ? ex.max : ex.min + '–' + ex.max)) + '" value="' + (s.reps != null ? esc(fmt(num(s.reps))) : '') + '"><span>' + u2 + '</span></div>' +
        '<button class="check" data-check>✓</button></div>';
    });
    return h + '</div>';
  }

  function redesenharEx(d, exId) {
    const ex = d.exercicios.find((x) => x.id === exId);
    const el = app.querySelector('[data-ex="' + exId + '"]');
    if (ex && el) el.outerHTML = exHtml(ex);
  }

  function ligarTreino(d) {
    app.oninput = (ev) => {
      const t = ev.target;
      if (t.id === 'notas') { SESS.notas = t.value; if (E.sessoes.includes(SESS)) salvar(); return; }
      const card = t.closest('[data-ex]');
      if (card && t.dataset.campo) {
        const ex = d.exercicios.find((x) => x.id === card.dataset.ex);
        const i = +t.closest('[data-i]').dataset.i;
        const r = reg(SESS, ex);
        r.series[i][t.dataset.campo] = num(t.value);
        persistir(SESS);
        return;
      }
      const cd = t.closest('[data-cardio]');
      if (cd) {
        const r = SESS.cardio[cd.dataset.cardio];
        if (t.hasAttribute('data-cmin')) r.min = num(t.value);
        if (t.hasAttribute('data-cvel')) r.vel = num(t.value);
        persistir(SESS);
      }
    };
    app.onchange = (ev) => {
      const card = ev.target.closest('[data-ex]');
      if (card && ev.target.dataset.campo === 'kg') {
        // atualiza as dicas das séries seguintes sem perder o campo que vai receber foco
        const ex = d.exercicios.find((x) => x.id === card.dataset.ex);
        const i = +ev.target.closest('[data-i]').dataset.i;
        const r = reg(SESS, ex);
        card.querySelectorAll('[data-i]').forEach((row) => {
          const j = +row.dataset.i;
          if (j > i) { const inp = row.querySelector('[data-campo="kg"]'); if (inp && r.series[i].kg != null) inp.placeholder = fmt(r.series[i].kg); }
        });
      }
    };
    app.onclick = (ev) => {
      const t = ev.target;
      const irEl = t.closest('[data-ir]');
      if (irEl) { ir(irEl.dataset.ir); return; }
      if (t.closest('[data-check]')) {
        const card = t.closest('[data-ex]');
        const ex = d.exercicios.find((x) => x.id === card.dataset.ex);
        const row = t.closest('[data-i]');
        const i = +row.dataset.i;
        const r = reg(SESS, ex);
        const s = r.series[i];
        if (s.feito) { s.feito = false; persistir(SESS); redesenharEx(d, ex.id); return; }
        if (ex.tipo !== 'check') {
          const kgIn = row.querySelector('[data-campo="kg"]'), repIn = row.querySelector('[data-campo="reps"]');
          if (kgIn && num(kgIn.value) === null && num(kgIn.placeholder) !== null) s.kg = num(kgIn.placeholder);
          else if (kgIn) s.kg = num(kgIn.value);
          if (num(repIn.value) !== null) s.reps = num(repIn.value);
          else if (num(repIn.placeholder) !== null && !/–/.test(repIn.placeholder)) s.reps = num(repIn.placeholder);
          else { row.classList.add('treme'); setTimeout(() => row.classList.remove('treme'), 400); aviso('Informe as repetições, senhor.'); repIn.focus(); return; }
        }
        s.feito = true; s.hora = Date.now();
        persistir(SESS);
        redesenharEx(d, ex.id);
        const ultimaDoEx = r.series.every((x) => x.feito);
        if (ex.descanso) iniciarTimer(ex.descanso, ex.nome + ' · série ' + (i + 1) + '/' + ex.series + (ultimaDoEx ? ' · próximo exercício' : ''));
        if (d.exercicios.every((x) => SESS.ex[x.id] && SESS.ex[x.id].series.every((y) => y.feito))) aviso('Todas as séries feitas. Falta o cardio do fim, senhor.');
        return;
      }
      const cd = t.closest('[data-cardio]');
      if (cd) {
        const qual = cd.dataset.cardio, r = SESS.cardio[qual], c = d.cardio[qual];
        if (t.closest('[data-ccheck]')) {
          r.feito = !r.feito;
          if (r.feito && r.min == null) r.min = c.min;
          persistir(SESS);
          cd.outerHTML = cardioHtml(d, qual);
          return;
        }
        if (t.closest('[data-cronometro]')) {
          const min = r.min != null ? r.min : c.min;
          iniciarTimer(min * 60, 'Cardio · ' + c.como);
          persistir(SESS);
          return;
        }
      }
      const cn = t.closest('[data-canela]');
      if (cn) {
        SESS.canela = +cn.dataset.canela; persistir(SESS);
        app.querySelectorAll('[data-canela]').forEach((b) => b.classList.toggle('sel', +b.dataset.canela === SESS.canela));
        return;
      }
      if (t.id === 'encerrar') encerrar(d);
    };
  }

  function encerrar(d) {
    const c = contagem(SESS);
    const fechar = () => {
      if (!SESS.fim) SESS.fim = Date.now();
      persistir(SESS);
      pararTimer();
      ir('resumo/' + SESS.id);
    };
    if (!temAtividade(SESS)) { aviso('Nada registrado ainda, senhor.'); return; }
    if (!SESS.fim && c.feitas < c.tot) {
      modal('Encerrar a missão?', '<div class="alfred">Faltam ' + (c.tot - c.feitas) + ' séries. Encerro assim mesmo, senhor?</div>',
        [{ rot: 'Encerrar', acao: fechar }, { rot: 'Voltar ao treino', cls: 'sec' }]);
      return;
    }
    fechar();
  }

  /* ---------- tela: patrulha (domingo) ---------- */
  function telaPatrulha(d) {
    const p = SESS.patrulha || {};
    const chips = E.plano.patrulha.map((x) => '<button data-tipo="' + x.id + '" class="' + (p.tipo === x.id ? 'sel' : '') + '">' + esc(x.nome) + '</button>').join('');
    const alvo = E.plano.patrulha.find((x) => x.id === p.tipo);
    app.innerHTML =
      '<div style="font-family:var(--cond);letter-spacing:.3em;font-size:12px;color:var(--sinal)">DOM · PATRULHA</div><h1>Patrulha</h1>' +
      '<div class="alfred">Ar livre, senhor. Uma vez por mês os tiros; nos outros domingos, ritmo de conversa.</div>' +
      '<label class="rot">Atividade</label><div class="chips">' + chips + '</div>' +
      '<div class="alfred" id="alvo" style="margin-top:10px">' + (alvo ? 'Alvo: ' + esc(alvo.alvo) : 'Escolha a atividade.') + '</div>' +
      '<div class="grade"><div><label class="rot">Distância</label><div class="campo"><input id="p-km" inputmode="decimal" value="' + (p.km != null ? fmt(p.km) : '') + '" placeholder="0"><span>km</span></div></div>' +
      '<div><label class="rot">Tempo</label><div class="campo"><input id="p-min" inputmode="numeric" value="' + (p.min != null ? fmt(p.min) : '') + '" placeholder="0"><span>min</span></div></div></div>' +
      canelaHtml() +
      '<label class="rot">Observações</label><textarea class="inp" id="notas">' + esc(SESS.notas) + '</textarea>' +
      '<button class="btn" id="encerrar" style="margin-top:16px">' + (SESS.fim ? 'Salvar alterações' : 'Encerrar patrulha') + '</button>';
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
      const tp = t.closest('[data-tipo]');
      if (tp) { pat().tipo = tp.dataset.tipo; persistir(SESS); telaPatrulha(d); return; }
      const cn = t.closest('[data-canela]');
      if (cn) { SESS.canela = +cn.dataset.canela; persistir(SESS); app.querySelectorAll('[data-canela]').forEach((b) => b.classList.toggle('sel', +b.dataset.canela === SESS.canela)); return; }
      if (t.id === 'encerrar') {
        if (!SESS.patrulha || !SESS.patrulha.tipo) { aviso('Escolha a atividade, senhor.'); return; }
        if (!SESS.fim) SESS.fim = Date.now();
        persistir(SESS); ir('resumo/' + SESS.id);
      }
    };
  }

  /* ---------- tela: resumo ---------- */
  function telaResumo(id) {
    const s = E.sessoes.find((x) => x.id === id);
    if (!s) return ir('');
    const d = diaPorId(s.dia);
    app.onclick = (ev) => { const i = ev.target.closest('[data-ir]'); if (i) ir(i.dataset.ir); };
    app.oninput = null; app.onchange = null;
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
        st(fmt(Math.round(vol)), 'kg movidos') + st(delta === null ? '–' : (delta > 0 ? '+' : '') + delta + '%', 'vs. último ' + d.nome.toLowerCase());
      const cal = calorias(s);
      if (cal) stats = '<div class="stat kcal"><div class="v">' + esc(cal.kcal) + ' kcal</div><div class="l">gastas no treino · carga × reps ÷ 40</div></div>' + stats;
      const recordes = exDe(s).filter((ex) => {
        const atual = maxKg(s.ex[ex.id]); if (!atual) return false;
        const ants = E.sessoes.filter((o) => o !== s && o.ex[ex.id] && (o.data < s.data || (o.data === s.data && (o.inicio || 0) < (s.inicio || 0))));
        if (!ants.length) return false;
        return atual > Math.max.apply(null, ants.map((o) => maxKg(o.ex[ex.id])));
      });
      if (recordes.length) extra += '<h2>Recordes de carga</h2>' + recordes.map((ex) => '<div class="item"><span>' + esc(ex.nome) + '</span><b>' + fmt(maxKg(s.ex[ex.id])) + ' kg</b></div>').join('');
    }
    app.innerHTML = '<div style="font-family:var(--cond);letter-spacing:.3em;font-size:12px;color:var(--sinal)">' + SIG[d.dia] + ' · ' + br(s.data) + '</div>' +
      '<h1>' + esc(d.nome) + ' concluída</h1><div class="alfred">' + esc(sorteia(FALAS_FIM)) + '</div>' +
      '<div class="grade">' + stats + '</div>' + extra +
      '<div class="rodape" style="margin-top:18px"><button class="btn sec" data-ir="treino/' + d.id + '/' + s.id + '">Editar</button><button class="btn" data-ir="">Batcaverna</button></div>' +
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
    const opcoes = todosExercicios().map((o) => '<option value="' + o.ex.id + '">' + SIG[o.d.dia] + ' · ' + esc(o.ex.nome) + '</option>').join('');
    let lista = ss.map((s) => {
      const d = diaPorId(s.dia);
      let info;
      if (d.patrulha) { const p = s.patrulha || {}; info = (p.km != null ? fmt(p.km) + ' km' : '') + (p.min != null ? ' · ' + fmt(p.min) + ' min' : ''); }
      else { const c = contagem(s); info = c.feitas + '/' + c.tot + ' séries' + (s.fim && s.inicio ? ' · ' + Math.round((s.fim - s.inicio) / 60000) + ' min' : ''); }
      return '<button class="item" data-ir="sessao/' + s.id + '"><div><div><b>' + SIG[deIso(s.data).getDay()] + ' ' + br(s.data) + '</b> · ' + esc(d.nome) + '</div><div class="s">' + esc(info) + (s.fim ? '' : ' · em aberto') + '</div></div><div>›</div></button>';
    }).join('');
    if (!lista) lista = '<div class="vazio">Nenhum treino registrado ainda, senhor. A primeira página da história é hoje.</div>';
    const ck = E.checkins.slice().reverse().slice(0, 8).map((c) => '<tr><td>' + br(c.data) + '</td><td>' + (c.peso != null ? fmt(c.peso) + ' kg' : '–') + '</td><td>' + (c.cintura != null ? fmt(c.cintura) + ' cm' : '–') + '</td></tr>').join('');
    app.innerHTML = '<h1>Evolução</h1><div class="alfred">Os arquivos da Wayne Enterprises, senhor.</div>' +
      '<label class="rot">Evolução de um exercício</label><select class="sel-ex" id="sel-ex"><option value="">Escolha…</option>' + opcoes + '</select>' +
      (ck ? '<h2>Check-ins</h2><table class="tabela"><tr><th>Data</th><th>Peso</th><th>Cintura</th></tr>' + ck + '</table>' : '') +
      '<h2>Treinos</h2>' + lista;
    $('#sel-ex').onchange = (ev) => { if (ev.target.value) ir('evolucao/' + ev.target.value); };
    app.onclick = (ev) => { const i = ev.target.closest('[data-ir]'); if (i) ir(i.dataset.ir); };
    app.oninput = null; app.onchange = null;
  }

  function telaSessao(id) {
    const s = E.sessoes.find((x) => x.id === id);
    if (!s) return ir('historico');
    const d = diaPorId(s.dia);
    let h = '<div style="font-family:var(--cond);letter-spacing:.3em;font-size:12px;color:var(--sinal)">' + SIG[deIso(s.data).getDay()] + ' · ' + br(s.data) + '</div><h1>' + esc(d.nome) + '</h1>';
    if (d.patrulha) {
      const p = s.patrulha || {}; const tp = E.plano.patrulha.find((x) => x.id === p.tipo);
      h += '<table class="tabela"><tr><td>Atividade</td><td>' + esc(tp ? tp.nome : '–') + '</td></tr><tr><td>Distância</td><td>' + (p.km != null ? fmt(p.km) + ' km' : '–') + '</td></tr><tr><td>Tempo</td><td>' + (p.min != null ? fmt(p.min) + ' min' : '–') + '</td></tr><tr><td>Canela</td><td>' + (s.canela != null ? s.canela + '/10' : '–') + '</td></tr></table>';
    } else {
      h += '<table class="tabela"><tr><th>Exercício</th><th>Séries</th></tr>';
      if (d.cardio) h += '<tr><td>Cardio começo</td><td>' + textoCardio(s.cardio.inicio) + '</td></tr>';
      exDe(s).forEach((ex) => { h += '<tr><td>' + esc(ex.nome) + '</td><td>' + (esc(textoSeries(ex, s.ex[ex.id] && s.ex[ex.id].series)) || '–') + '</td></tr>'; });
      if (d.cardio) h += '<tr><td>Cardio fim</td><td>' + textoCardio(s.cardio.fim) + '</td></tr>';
      if (s.canela != null) h += '<tr><td>Canela</td><td>' + s.canela + '/10</td></tr>';
      h += '</table>';
    }
    if (s.notas) h += '<h2>Observações</h2><div class="alfred">' + esc(s.notas) + '</div>';
    h += '<div class="rodape" style="margin-top:18px"><button class="btn sec" id="apagar">Apagar</button><button class="btn" data-ir="treino/' + d.id + '/' + s.id + '">Editar</button></div>';
    app.innerHTML = h;
    app.onclick = (ev) => {
      const i = ev.target.closest('[data-ir]'); if (i) { ir(i.dataset.ir); return; }
      if (ev.target.id === 'apagar') modal('Apagar este treino?', '<div class="alfred">Os registros de ' + br(s.data) + ' serão apagados do aparelho. Não dá para desfazer, a não ser por um backup.</div>',
        [{ rot: 'Apagar', acao: () => { E.sessoes = E.sessoes.filter((x) => x !== s); salvar(); ir('historico'); } }, { rot: 'Cancelar', cls: 'sec' }]);
    };
    app.oninput = null; app.onchange = null;
  }
  const textoCardio = (r) => r && r.feito ? (r.min != null ? fmt(r.min) + ' min' : 'feito') + (r.vel != null ? ' a ' + fmt(r.vel) + ' km/h' : '') : '–';

  function telaEvolucao(exId) {
    const o = todosExercicios().find((x) => x.ex.id === exId);
    if (!o) return ir('historico');
    const ex = o.ex;
    const ss = E.sessoes.filter((s) => s.ex[exId] && s.ex[exId].series.some((x) => x.feito)).sort(ordemSessao);
    const val = (s) => ex.tipo === 'tempo' ? Math.max.apply(null, s.ex[exId].series.filter((x) => x.feito).map((x) => num(x.reps) || 0)) : maxKg(s.ex[exId]);
    const unid = ex.tipo === 'tempo' ? 's' : 'kg';
    let graf = '<div class="vazio">Sem registros ainda.</div>';
    if (ss.length) {
      const vs = ss.map(val), mn = Math.min.apply(null, vs), mx = Math.max.apply(null, vs);
      const W = 320, H = 150, P = 18;
      const x = (i) => ss.length === 1 ? W / 2 : P + i * (W - 2 * P) / (ss.length - 1);
      const y = (v) => mx === mn ? H / 2 : H - P - (v - mn) * (H - 2 * P) / (mx - mn);
      const pts = vs.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ');
      graf = '<svg class="grafico" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' +
        '<polyline points="' + pts + '" fill="none" stroke="#e3b04b" stroke-width="2.5" vector-effect="non-scaling-stroke"/>' +
        vs.map((v, i) => '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3.5" fill="#ece7dd"/>').join('') + '</svg>' +
        '<div style="display:flex;justify-content:space-between;font-size:12px;color:var(--apagado)"><span>' + br(ss[0].data) + ' · ' + fmt(vs[0]) + ' ' + unid + '</span><span>' + br(ss[ss.length - 1].data) + ' · ' + fmt(vs[vs.length - 1]) + ' ' + unid + '</span></div>';
    }
    const linhas = ss.slice().reverse().map((s) => '<tr><td>' + br(s.data) + '</td><td>' + esc(textoSeries(ex, s.ex[exId].series)) + '</td></tr>').join('');
    app.innerHTML = '<div style="font-family:var(--cond);letter-spacing:.3em;font-size:12px;color:var(--sinal)">' + SIG[o.d.dia] + ' · ' + esc(o.d.nome) + '</div><h1>' + esc(ex.nome) + '</h1>' +
      '<div class="alfred">' + prescricao(ex) + ' · ' + (ex.tipo === 'tempo' ? 'maior tempo' : 'maior carga') + ' por treino</div>' +
      '<div class="cartao">' + graf + '</div>' +
      (linhas ? '<table class="tabela"><tr><th>Data</th><th>Séries</th></tr>' + linhas + '</table>' : '');
    app.onclick = null; app.oninput = null; app.onchange = null;
  }

  /* ---------- relatório semanal ---------- */
  function gerarRelatorio(iniIso) {
    const ini = deIso(iniIso), fimIso = iso(addDias(ini, 6));
    const ss = E.sessoes.filter((s) => s.data >= iniIso && s.data <= fimIso && temAtividade(s)).sort(ordemSessao);
    const L = [];
    L.push('TREINO DO BRUCE · RELATÓRIO SEMANAL');
    L.push('Semana: ' + br(iniIso) + ' a ' + br(fimIso) + '/' + ini.getFullYear());
    const feitos = E.plano.dias.filter((d) => ss.some((s) => s.dia === d.id));
    const faltou = E.plano.dias.filter((d) => !ss.some((s) => s.dia === d.id));
    L.push('Treinos feitos: ' + feitos.length + ' de 7' + (faltou.length ? ' · faltou: ' + faltou.map((d) => SIG[d.dia] + ' ' + d.nome).join(', ') : ''));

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
    let kcalSemana = 0;
    ss.forEach((s) => {
      const d = diaPorId(s.dia);
      const wd = deIso(s.data).getDay();
      const dur = s.fim && s.inicio ? ' · ' + Math.round((s.fim - s.inicio) / 60000) + ' min' : '';
      L.push('');
      L.push('== ' + SIG[wd] + ' ' + br(s.data) + ' · ' + d.nome + ' (' + d.foco + ')' + (wd !== d.dia ? ' · reposição de ' + NOME_DIA[d.dia] : '') + dur + (s.fim ? '' : ' · não encerrado'));
      if (d.patrulha) {
        const p = s.patrulha || {}; const tp = E.plano.patrulha.find((x) => x.id === p.tipo);
        const pace = p.km && p.min ? p.min / p.km : null;
        L.push('Atividade: ' + (tp ? tp.nome : '–') + ' · ' + (p.km != null ? fmt(p.km) + ' km' : '– km') + ' · ' + (p.min != null ? fmt(p.min) + ' min' : '– min') +
          (pace ? ' · ritmo ' + Math.floor(pace) + ':' + pad(Math.round((pace % 1) * 60)) + ' min/km' : ''));
      } else {
        const cal = calorias(s);
        if (cal) { kcalSemana += cal.kcal; L.push('Calorias (carga × reps ÷ 40): ' + cal.kcal + ' kcal'); }
        if (d.cardio) L.push('Cardio: começo ' + textoCardio(s.cardio.inicio) + ' (' + d.cardio.inicio.como + ') · fim ' + textoCardio(s.cardio.fim) + ' (' + d.cardio.fim.como + ')');
        exDe(s).forEach((ex) => {
          const r = s.ex[ex.id];
          const feito = textoSeries(ex, r && r.series);
          if (ex.tipo === 'check') { L.push('- ' + ex.nome + ': ' + (feito ? 'feito' : 'não feito')); return; }
          if (!feito) { L.push('- ' + ex.nome + ' [' + prescricao(ex).split(' · ')[0] + ']: não feito'); return; }
          const ant = anteriorEx(ex.id, s);
          const sg = sugestao(ex, r.series);
          let linha = '- ' + ex.nome + ' [' + prescricao(ex).split(' · ')[0] + ']: ' + feito;
          if (ant) linha += ' (antes, ' + br(ant.data) + ': ' + textoSeries(ex, ant.ex[ex.id].series) + ')';
          if (sg) linha += ' → ' + sg.texto;
          L.push(linha);
          if (sg && sg.acao === 'subir') subir.push(ex.nome + ': ' + sg.texto);
        });
      }
      if (s.notas) L.push('Obs.: ' + s.notas.replace(/\s+/g, ' ').trim());
    });
    if (!ss.length) L.push('', 'Nenhum treino registrado nesta semana.');
    if (kcalSemana) L.push('', 'CALORIAS NA MUSCULAÇÃO DA SEMANA: ' + kcalSemana + ' kcal (estimativa carga × reps ÷ 40)');
    L.push('');
    L.push('PRONTOS PARA SUBIR CARGA (' + subir.length + '):');
    L.push(subir.length ? subir.map((x) => '• ' + x).join('\n') : '• nenhum nesta semana');
    L.push('');
    L.push('Regra usada: só sobe quando bate o topo da faixa em todas as séries; degrau conservador (barra +2,5 kg, halter +2 kg, máquina/polia +1 pino).');
    L.push('O resultado fala.');
    return L.join('\n');
  }

  function telaRelatorio(semIso) {
    const base = semIso ? deIso(semIso) : addDias(inicioSemana(new Date()), -7);
    const ini = iso(inicioSemana(base));
    const texto = gerarRelatorio(ini);
    const nome = 'relatorio-treino-' + ini + '.txt';
    app.innerHTML = '<h1>Relatório</h1><div class="alfred">Envie para o Alfred, senhor. Ajustamos as cargas com calma.</div>' +
      '<div class="rodape" style="margin-bottom:10px"><button class="btn sec" id="ant">‹ Semana</button><button class="btn sec" id="prox">Semana ›</button></div>' +
      '<pre class="rel">' + esc(texto) + '</pre>' +
      '<button class="btn" id="compartilhar" style="margin-top:12px">Compartilhar</button>' +
      '<div class="rodape" style="margin-top:10px"><button class="btn sec" id="copiar">Copiar texto</button><button class="btn sec" id="baixar">Salvar .txt</button></div>';
    const marcar = () => { E.meta.perguntado = iso(inicioSemana(new Date())); salvar(); };
    $('#ant').onclick = () => ir('relatorio/' + iso(addDias(deIso(ini), -7)));
    $('#prox').onclick = () => ir('relatorio/' + iso(addDias(deIso(ini), 7)));
    $('#compartilhar').onclick = async () => { if (await compartilhar(texto, nome, 'text/plain')) marcar(); };
    $('#copiar').onclick = async () => { if (await copiar(texto)) { aviso('Copiado. É só colar na conversa com o Alfred.'); marcar(); } else aviso('Não consegui copiar.'); };
    $('#baixar').onclick = () => { baixar(texto, nome, 'text/plain'); marcar(); aviso('Arquivo salvo.'); };
    app.onclick = null; app.oninput = null; app.onchange = null;
  }

  /* ---------- painel web: editor de plano ----------
     Edita um rascunho (RASC) e só grava ao tocar em "Salvar plano". O rascunho sobrevive a trocar de tela. */
  let RASC = null, DIA_ED = 'seg';
  const TIPOS = [['carga', 'Carga × reps'], ['tempo', 'Tempo (s)'], ['distancia', 'Carga × metros'], ['check', 'Só marcar']];
  const EQUIPS = [['barra', 'Barra'], ['halter', 'Halter'], ['maquina', 'Máquina'], ['polia', 'Polia'], ['corpo', 'Peso do corpo']];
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
    document.body.classList.add('largo');
    if (!RASC || (planoId && RASC.id !== planoId)) {
      const id = planoId && E.planos[planoId] ? planoId : E.planoAtivo;
      RASC = { id, plano: clone(E.planos[id]), sujo: false };
    }
    const P = RASC.plano;
    const d = P.dias.find((x) => x.id === DIA_ED) || P.dias[0]; DIA_ED = d.id;
    const ativo = RASC.id === E.planoAtivo;
    const planos = Object.keys(E.planos).map((id) => '<option value="' + esc(id) + '"' + (id === RASC.id ? ' selected' : '') + '>' + esc(E.planos[id].nome) + (id === E.planoAtivo ? ' (ativo)' : '') + '</option>').join('');
    const dias = P.dias.slice().sort((a, b) => ((a.dia + 6) % 7) - ((b.dia + 6) % 7))
      .map((x) => '<button data-dia="' + x.id + '" class="' + (x.id === d.id ? 'sel' : '') + '">' + SIG[x.dia] + ' · ' + esc(x.nome) + '</button>').join('');
    let h = '<h1>Planos</h1><div class="alfred">Monte o treino aqui, senhor. O celular recebe sozinho quando o plano ativo é salvo.</div>' +
      '<div class="ed-barra"><select class="inp" id="ed-plano">' + planos + '</select>' +
      (ativo ? '<span class="selo">ATIVO NO CELULAR</span>' : '<button class="btn peq" id="ed-ativar">Ativar no celular</button>') +
      '<button class="btn sec peq" id="ed-duplicar">Duplicar</button>' +
      (!ativo ? '<button class="btn sec peq" id="ed-excluir">Excluir</button>' : '') + '</div>' +
      '<label class="rot">Nome do plano</label><input class="inp" data-p="nome" value="' + esc(P.nome || '') + '">' +
      '<h2>Dia</h2><div class="chips">' + dias + '</div>' +
      '<div class="grade" style="margin-top:12px"><div><label class="rot">Nome do dia</label><input class="inp" data-d="nome" value="' + esc(d.nome) + '"></div>' +
      '<div><label class="rot">Foco</label><input class="inp" data-d="foco" value="' + esc(d.foco) + '"></div></div>';
    if (d.patrulha) {
      h += '<div class="alfred" style="margin-top:14px">Dia de ar livre (patrulha): registra atividade, distância e tempo, sem exercícios.</div>';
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
      if (t.id === 'ed-descartar') { RASC = null; telaPlano(); aviso('Alterações descartadas.'); return; }
      if (t.id === 'ed-salvar') { salvarPlano(); return; }
      if (t.id === 'ed-ativar') {
        if (RASC.sujo) { aviso('Salve o plano antes de ativar.'); return; }
        E.planoAtivo = RASC.id; definirPlano(); salvar(); aviso('Plano ativo. O celular passa a abrir este treino.'); telaPlano(); return;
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
    aviso(RASC.id === E.planoAtivo ? 'Plano salvo. O celular recebe na próxima abertura (ou na hora, se estiver aberto).' : 'Plano salvo.');
    telaPlano();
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
    todas.forEach((s) => exDe(s).forEach((ex) => m.set(ex.id, ex)));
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
        kgsFeitos(s.ex[id]).forEach((x) => {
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
      const l = todas.filter((s) => kgsFeitos(s.ex[ex.id]).length);
      if (l.length < 3 || l[l.length - 1].data < lim28) return;          // pouco histórico ou não treina mais
      let mx = 0, desde = null;
      l.forEach((s) => { const k = Math.max(...kgsFeitos(s.ex[ex.id]).map((x) => x.kg)); if (k > mx) { mx = k; desde = s.data; } });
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
    document.body.classList.add('largo');
    const hoje = new Date(), hojeI = iso(hoje);
    const semIni = inicioSemana(hoje), semIniI = iso(semIni);
    const iniSem = addDias(semIni, -7 * (PERIODO - 1)), iniIso = iso(iniSem);
    const todas = E.sessoes.filter(temAtividade).sort(ordemSessao);
    const ss = todas.filter((s) => s.data >= iniIso);
    const res = (s) => { prepararSessao(s); return s.resumo; };
    const somar = (l, k) => l.reduce((t, s) => t + (res(s)[k] || 0), 0);
    const diasCom = (l) => new Set(l.map((s) => s.data)).size;
    const meta = E.meta.treinosSemana || E.plano.dias.length;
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
        : '<div class="rl apagado"><span>Nenhum recorde ainda. A semana não acabou, senhor.</span></div>') +
      (maiorKcal && res(maiorKcal).kcal ? linhaR('Maior treino em kcal', '<b>' + fmt(res(maiorKcal).kcal) + '</b> · ' + NOME_DIA[deIso(maiorKcal.data).getDay()].toLowerCase()) : '') +
      (par.length ? linhaR('Parados há 3+ semanas sem subir carga', par.slice(0, 4).map((p) => esc(p.ex.nome) + ' (' + p.sem + ' sem)').join(', '), 'apagado bloco') : '') +
      '</div>';

    // ---- evolução de carga por exercício
    const comCarga = [];
    cat.forEach((ex, id) => {
      if (ex.tipo !== 'carga') return;
      const pts = ss.filter((s) => kgsFeitos(s.ex[id]).length).map((s) => ({ d: s.data, v: Math.max(...kgsFeitos(s.ex[id]).map((x) => x.kg)), s }));
      if (pts.length) comCarga.push({ ex, id, pts });
    });
    comCarga.sort((a, b) => (b.ex.principal ? 1 : 0) - (a.ex.principal ? 1 : 0) || b.pts.length - a.pts.length);
    const evo = comCarga.find((c) => c.id === EVO_EX) || comCarga[0];
    let cartaoEvo = '<div class="cartao"><h3>Evolução de carga</h3><div class="vazio">Sem cargas registradas neste período.</div></div>';
    if (evo) {
      EVO_EX = evo.id;
      const a = evo.pts[0].v, b = evo.pts[evo.pts.length - 1].v, mx = Math.max(...evo.pts.map((p) => p.v));
      const quandoMx = evo.pts.find((p) => p.v === mx).d;
      const ult = evo.pts[evo.pts.length - 1].s, sg = sugestao(evo.ex, ult.ex[evo.id] && ult.ex[evo.id].series);
      const diaDe = {}; E.plano.dias.forEach((d) => d.exercicios.forEach((ex) => { diaDe[ex.id] = SIG[d.dia]; }));
      const repet = {}; comCarga.forEach((c) => { repet[c.ex.nome] = (repet[c.ex.nome] || 0) + 1; });
      const rotEx = (c) => c.ex.nome + (repet[c.ex.nome] > 1 && diaDe[c.id] ? ' · ' + diaDe[c.id] : '');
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
    ss.forEach((s) => { (porData[s.data] = porData[s.data] || []).push(nomeDe(s)); });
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
    app.innerHTML = '<div class="pn-topo"><h1>Painel</h1><div class="chips">' + periodos + '</div></div>' +
      '<div class="alfred">Os números da campanha, senhor. A semana conta de segunda a domingo.</div>' + kpis +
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
      '<div class="alfred">Seus treinos ficam no aparelho e na nuvem, senhor. O backup em arquivo é a garantia extra.</div>' +
      '<div class="grade" style="margin-bottom:12px">' + st(n, 'treinos salvos') + st(E.checkins.length, 'check-ins') + '</div>' +
      '<button class="btn" id="exp">Exportar backup</button>' +
      '<button class="btn sec" id="imp">Importar backup ou plano</button><input type="file" id="arq" accept=".json,application/json" hidden>' +
      '<h2>Sobre as cargas</h2><div class="alfred">Halter: anote a carga de <b>um</b> halter. Barra: o total com as anilhas. Máquina e polia: o número do pino ou a carga indicada, sempre do mesmo jeito.</div>' +
      '<div class="assin">TREINO DO BRUCE · ' + esc(E.plano.nome || 'PLANO') + '</div>';
    $('#sinc').onclick = async () => { await window.Nuvem.enviarAgora(); telaBackup(); };
    $('#sair').onclick = () => modal('Sair da conta?', '<div class="alfred">Os dados ficam guardados na nuvem. Para voltar, basta entrar de novo.' +
      (window.Nuvem.pendentes() ? ' <b>Atenção: há alterações ainda não enviadas; elas ficam neste aparelho até você entrar de novo.</b>' : '') + '</div>',
      [{ rot: 'Sair', acao: () => { window.Nuvem.sair(); } }, { rot: 'Cancelar', cls: 'sec' }]);
    $('#exp').onclick = () => {
      const txt = JSON.stringify({ app: 'treino-do-bruce', exportado: new Date().toISOString(), dados: E }, null, 1);
      compartilhar(txt, 'backup-treino-bruce-' + hojeIso() + '.json', 'application/json');
      E.meta.ultimoBackup = hojeIso(); salvar();
    };
    $('#imp').onclick = () => $('#arq').click();
    $('#arq').onchange = (ev) => {
      const f = ev.target.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        try {
          const j = JSON.parse(rd.result);
          if (j.dias && j.versao) { // arquivo de plano enviado pelo Alfred
            modal('Atualizar o plano?', '<div class="alfred">Plano versão ' + esc(j.versao) + '. Os treinos já registrados continuam.</div>',
              [{ rot: 'Atualizar plano', acao: () => { j.nome = j.nome || E.plano.nome; E.planos[E.planoAtivo] = j; definirPlano(); salvar(); aviso('Plano atualizado.'); telaBackup(); } }, { rot: 'Cancelar', cls: 'sec' }]);
            return;
          }
          const dados = j.dados || j;
          if (!Array.isArray(dados.sessoes)) throw new Error('formato');
          modal('Restaurar backup?', '<div class="alfred">' + dados.sessoes.length + ' treinos no arquivo. Os dados atuais da conta (aparelho e nuvem) serão substituídos pelos do arquivo.</div>',
            [{ rot: 'Restaurar', acao: () => { normalizar(dados); salvar(); aviso('Backup restaurado.'); ir(''); } }, { rot: 'Cancelar', cls: 'sec' }]);
        } catch (e) { aviso('Arquivo inválido, senhor.'); }
      };
      rd.readAsText(f);
      ev.target.value = '';
    };
    app.onclick = null; app.oninput = null; app.onchange = null;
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
  function telaLogin(msg) {
    $('#voltar').hidden = true; $('#topo-dir').textContent = '';
    const lembrado = localStorage.getItem('bruce-ultimo-email') || '';
    app.innerHTML =
      '<div class="login">' +
      '<div class="login-marca">BRUCE</div><div class="login-sub">TREINO</div>' +
      '<div class="alfred">Identifique-se, senhor.</div>' +
      '<form id="f-login" autocomplete="on">' +
      '<label class="rot" for="l-email">E-mail</label><input class="inp" id="l-email" type="email" autocomplete="username" inputmode="email" value="' + esc(lembrado) + '" required>' +
      '<label class="rot" for="l-senha">Senha</label><input class="inp" id="l-senha" type="password" autocomplete="current-password" required>' +
      '<label class="lembrar"><input type="checkbox" id="l-lembrar" checked> Manter conectado neste aparelho</label>' +
      '<div class="erro" id="l-erro"' + (msg ? '' : ' hidden') + '>' + esc(msg || '') + '</div>' +
      '<button class="btn" id="l-entrar" type="submit">Entrar</button>' +
      '</form>' +
      '<button class="link" id="l-esqueci">Esqueci a senha</button>' +
      '<div class="assin">O RESULTADO FALA.</div></div>';
    app.onclick = null; app.oninput = null; app.onchange = null;
    const erro = (t) => { const e = $('#l-erro'); e.textContent = t; e.hidden = !t; };
    $('#f-login').onsubmit = async (ev) => {
      ev.preventDefault();
      const email = $('#l-email').value, senha = $('#l-senha').value;
      const b = $('#l-entrar'); b.disabled = true; b.textContent = 'Entrando…'; erro('');
      const falha = await window.Nuvem.entrar(email, senha, $('#l-lembrar').checked);
      if (falha) { erro(falha); b.disabled = false; b.textContent = 'Entrar'; return; }
      localStorage.setItem('bruce-ultimo-email', email.trim());
    };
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
    salvarLocal();
    // não redesenha no meio de um treino ou de uma edição: os dados já estão no lugar, só a tela espera
    if (['treino', 'plano'].includes(rotaAtual.v) || !$('#modal').hidden) return;
    clearTimeout(redesenho); redesenho = setTimeout(rota, 150);
  }
  function partida() {
    if (!window.Nuvem || !window.Nuvem.disponivel()) { app.innerHTML = '<div class="vazio">Não consegui carregar o Firebase. Feche e abra o app de novo.</div>'; return; }
    window.Nuvem.iniciar();
    app.innerHTML = '<div class="vazio">Abrindo a Batcaverna…</div>';
    window.Nuvem.aoMudarUsuario((u) => {
      fecharModal();
      if (!u) { window.Nuvem.desconectar(); UID = null; E.sessoes = []; E.checkins = []; telaLogin(); return; }
      if (UID === u.uid) return;
      carregarDoUsuario(u.uid);
      window.Nuvem.conectar(u.uid, { documentos, aplicar, aoMudarRemoto: aposMudancaRemota,
        aoStatus: () => { if (rotaAtual.v === 'backup') telaBackup(); } });
      rota();
    });
  }
  partida();
  tick();
})();

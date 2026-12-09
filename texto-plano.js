/* Ritmo · lê um treino escrito em texto (feito à mão ou por uma IA) e devolve um plano no formato do app.
 *
 *   PLANO: Treino da Ana
 *   SEG | A | Pernas e glúteo
 *   Cardio início: 10 min | Esteira inclinada
 *   *Agachamento livre | 4 | 8-12 | 90 | barra
 *   Prancha | 3 | 30-45 | 45 | tempo
 *   Cardio fim: 15 min | Escada
 *
 * Exercício: nome | séries | reps (10 ou 8-12) | descanso em segundos | equipamento | grupo (opcional).
 * Equipamento: barra, halter, maquina, polia, corpo; "tempo" para segundos; "marcar" para só marcar feito.
 * * antes do nome = exercício principal. Também aceita a forma curta "Agachamento 4x10" ou "Leg press 3x8-12".
 * Dias que não aparecem viram descanso (ar livre), porque o app precisa dos 7 dias da semana.
 */
(function () {
  'use strict';
  const DIAS = [['dom', 0, 'DOM'], ['seg', 1, 'SEG'], ['ter', 2, 'TER'], ['qua', 3, 'QUA'], ['qui', 4, 'QUI'], ['sex', 5, 'SEX'], ['sab', 6, 'SÁB']];
  const sem = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const slug = (t) => sem(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28) || 'ex';
  const EQUIP = { barra: 'barra', smith: 'barra', halter: 'halter', halteres: 'halter', haltere: 'halter', anilha: 'halter', kettlebell: 'halter',
    maquina: 'maquina', aparelho: 'maquina', polia: 'polia', cabo: 'polia', crossover: 'polia', corpo: 'corpo', 'peso do corpo': 'corpo',
    'peso corporal': 'corpo', livre: 'corpo', elastico: 'corpo' };
  const GRUPO = { peito: 'peito', costas: 'costas', ombro: 'ombros', ombros: 'ombros', biceps: 'biceps', triceps: 'triceps', perna: 'pernas',
    pernas: 'pernas', quadriceps: 'pernas', posterior: 'pernas', panturrilha: 'pernas', gluteo: 'gluteos', gluteos: 'gluteos',
    core: 'core', abdomen: 'core', abdominal: 'core', outros: 'outros' };

  // só a palavra inteira do dia: "Terra romeno" ou "Quadríceps" não podem virar TER/QUA
  const NOMES_DIA = { dom: 0, domingo: 0, seg: 1, segunda: 1, ter: 2, terca: 2, qua: 3, quarta: 3, qui: 4, quinta: 4,
    sex: 5, sexta: 5, sab: 6, sabado: 6 };
  function diaDe(palavra) {
    const n = NOMES_DIA[sem(palavra).replace(/[^a-z]/g, '')];
    return n == null ? null : DIAS.find((d) => d[1] === n);
  }
  function faixa(t) {
    const m = sem(t).replace(/s(eg)?\b/g, '').match(/^(\d+)\s*(?:-|a|ate|–|\/)?\s*(\d+)?$/);
    if (!m) return null;
    const a = +m[1], b = m[2] ? +m[2] : a;
    return a >= 1 ? { min: Math.min(a, b), max: Math.max(a, b) } : null;
  }
  function segundos(t) {
    const s = sem(t);
    if (!s) return null;
    let m = s.match(/^(\d+(?:[.,]\d+)?)\s*(min|m|')$/);
    if (m) return Math.round(parseFloat(m[1].replace(',', '.')) * 60);
    m = s.match(/^(\d+)\s*(s|seg|segundos|")?$/);
    return m ? +m[1] : null;
  }
  function equipPeloNome(nome) {
    const n = sem(nome);
    if (/halter|haltere/.test(n)) return 'halter';
    if (/polia|cabo|crossover|corda/.test(n)) return 'polia';
    if (/barra|smith|terra|stiff/.test(n)) return 'barra';
    if (/prancha|flexao de braco|abdominal|ponte|polichinelo/.test(n)) return 'corpo';
    return 'maquina';
  }

  function linhaExercicio(txt) {
    let principal = false;
    let t = txt.replace(/^\s*(?:[-•·]|\d+[.)-])\s*/, '').trim();
    if (t.startsWith('*')) { principal = true; t = t.replace(/^\*+\s*/, ''); }
    if (t.includes('|')) {
      const c = t.split('|').map((x) => x.trim());
      const nome = c[0], series = parseInt(c[1], 10), r = faixa(c[2] || '');
      if (!nome || !(series >= 1) || !r) return null;
      const descanso = c[3] ? segundos(c[3]) : 90;
      if (descanso == null) return null;
      const q = sem(c[4] || '');
      const ex = { nome, series, min: r.min, max: r.max, descanso };
      if (/^tempo|segundo/.test(q)) ex.tipo = 'tempo';
      else if (/^marcar|^check|^so marcar/.test(q)) { ex.tipo = 'check'; ex.min = ex.max = r.min; }
      else if (/^(distancia|metros)/.test(q)) { ex.tipo = 'distancia'; ex.equip = 'halter'; }
      else { ex.tipo = 'carga'; ex.equip = EQUIP[q] || (q ? null : equipPeloNome(nome)); if (!ex.equip) return null; }
      const g = GRUPO[sem(c[5] || '')];
      if (g) ex.grupo = g;
      if (principal) ex.principal = true;
      return ex;
    }
    // forma curta: "Agachamento 4x10" ou "Leg press 3x8-12"
    const m = t.match(/^(.+?)\s*[-:–]?\s+(\d+)\s*[x×]\s*(\d+)(?:\s*(?:-|a|até)\s*(\d+))?\s*$/i);
    if (!m) return null;
    const a = +m[3], b = m[4] ? +m[4] : a;
    const ex = { nome: m[1].trim(), series: +m[2], min: Math.min(a, b), max: Math.max(a, b), descanso: 90, tipo: 'carga', equip: equipPeloNome(m[1]) };
    if (principal) ex.principal = true;
    return ex;
  }

  function linhaCardio(txt) {
    const m = txt.match(/^\s*cardio\s*(in[ií]cio|come[cç]o|antes|fim|final|depois)\s*[:\-–]?\s*(\d+)\s*(?:min(?:utos)?)?\s*(?:[|,\-–]\s*)?(.*)$/i);
    if (!m) return null;
    return { qual: /^(in|co|an)/i.test(m[1]) ? 'inicio' : 'fim', min: +m[2], como: (m[3] || '').trim() || 'Cardio' };
  }

  /* devolve { plano, erros: [texto], ignoradas: [texto], resumo } */
  function ler(texto, patrulhaPadrao) {
    const linhas = String(texto || '').replace(/\r/g, '').split('\n');
    const erros = [], ignoradas = [], dias = {};
    let nomePlano = '', atual = null;
    linhas.forEach((bruta, i) => {
      const l = bruta.replace(/\*\*/g, '').replace(/`/g, '').trim();
      if (!l || /^(#|\/\/|```)/.test(l) || /^[-=_]{3,}$/.test(l)) return;
      const mp = l.match(/^plano\s*[:\-–]\s*(.+)$/i);
      if (mp) { nomePlano = mp[1].trim().slice(0, 40); return; }
      const partes = l.split('|').map((x) => x.trim());
      const cab = partes[0].match(/^([A-Za-zÀ-ú]+)(?:[-\s]feira)?\.?\s*(?:[:\-–]\s*(.*))?$/);
      const d = cab && diaDe(cab[1]);
      if (d && (partes.length > 1 || cab[2] !== undefined || /^[A-Za-zÀ-ú]{3,13}\.?$/.test(partes[0]))) {
        if (dias[d[0]]) { erros.push('Linha ' + (i + 1) + ': ' + d[2] + ' aparece duas vezes.'); atual = dias[d[0]]; return; }
        const nome = (partes[1] || cab[2] || '').trim(), foco = (partes[2] || '').trim();
        const folga = /^(descanso|folga|livre|off)$/i.test(sem(nome));
        atual = { id: d[0], dia: d[1], nome: (folga ? 'DESCANSO' : nome || 'TREINO ' + d[2]).toUpperCase().slice(0, 24),
          foco: folga ? 'Descanso ou ar livre' : (foco || nome || 'Treino'), cardio: null, exercicios: [], folga };
        dias[d[0]] = atual;
        return;
      }
      if (!atual) { ignoradas.push(l); return; }
      const c = linhaCardio(l);
      if (c) {
        if (!atual.cardio) atual.cardio = { inicio: { min: 0, como: '' }, fim: { min: 0, como: '' } };
        atual.cardio[c.qual] = { min: c.min, como: c.como };
        return;
      }
      const ex = linhaExercicio(l);
      if (!ex) { erros.push('Linha ' + (i + 1) + ' não entendi: "' + l.slice(0, 60) + '"'); return; }
      ex.nome = ex.nome.slice(0, 60);
      const base = atual.id + '-' + slug(ex.nome);
      let id = base, n = 2;
      while (atual.exercicios.some((x) => x.id === id)) id = base + '-' + (n++);
      ex.id = id;
      atual.exercicios.push(ex);
    });
    const comTreino = Object.values(dias).filter((d) => !d.folga && d.exercicios.length);
    if (!comTreino.length && !erros.length) erros.push('Não achei nenhum dia com exercícios. Cada dia começa com SEG, TER, QUA, QUI, SEX, SAB ou DOM.');
    Object.values(dias).forEach((d) => { if (!d.folga && !d.exercicios.length) erros.push(SIG(d.dia) + ' está sem exercícios. Apague o dia ou escreva "' + SIG(d.dia) + ' | DESCANSO".'); });
    const plano = {
      versao: 1, nome: nomePlano || 'Meu treino', importadoEm: Date.now(),
      dias: DIAS.map(([id, dia]) => {
        const d = dias[id];
        if (!d || d.folga) return { id, dia, nome: 'DESCANSO', foco: 'Descanso ou ar livre', patrulha: true, descanso: true, cardio: null, exercicios: [] };
        return { id, dia, nome: d.nome, foco: d.foco, cardio: d.cardio, exercicios: d.exercicios };
      }),
      patrulha: JSON.parse(JSON.stringify(patrulhaPadrao || []))
    };
    const nEx = comTreino.reduce((t, d) => t + d.exercicios.length, 0);
    return { plano, erros, ignoradas, resumo: comTreino.length + ' dia' + (comTreino.length === 1 ? '' : 's') + ' de treino · ' + nEx + ' exercícios' };
  }
  function SIG(n) { return DIAS.find((d) => d[1] === n)[2]; }

  const MODELO = [
    'PLANO: Meu treino',
    '',
    'SEG | A | Pernas e glúteo',
    'Cardio início: 10 min | Esteira inclinada',
    '*Agachamento livre | 4 | 8-12 | 90 | barra',
    'Cadeira extensora | 3 | 12-15 | 60 | maquina',
    'Afundo (cada perna) | 3 | 10 | 60 | halter',
    'Prancha | 3 | 30-45 | 45 | tempo',
    '',
    'QUA | B | Costas e braços',
    '*Puxada alta | 4 | 8-12 | 90 | maquina',
    'Remada baixa | 3 | 10-12 | 60 | polia',
    'Rosca direta | 3 | 10-12 | 60 | barra',
    'Cardio fim: 15 min | Escada'
  ].join('\n');

  const INSTRUCAO_IA = [
    'Transforme o treino que vou mandar (texto ou foto) neste formato exato, para eu colar no meu app de treino.',
    'Responda SÓ com a lista, sem nenhum texto antes ou depois.',
    '',
    'Formato:',
    'PLANO: <nome do plano>',
    '<DIA> | <nome curto do treino, ex.: A> | <foco, ex.: Pernas e glúteo>',
    'Cardio início: <minutos> min | <como>   (só se o treino tiver)',
    '<Exercício> | <séries> | <repetições> | <descanso em segundos> | <equipamento> | <grupo muscular>',
    'Cardio fim: <minutos> min | <como>   (só se o treino tiver)',
    '',
    'Regras:',
    '- DIA é SEG, TER, QUA, QUI, SEX, SAB ou DOM. Um bloco por dia de treino; dias sem treino ficam de fora.',
    '- Se o treino vier como A, B, C sem dia da semana, distribua em dias alternados (ex.: SEG, QUA, SEX) e me diga isso numa linha começando com #.',
    '- Repetições: um número (10) ou uma faixa (8-12).',
    '- Descanso em segundos (60, 90). Se o treino não disser, use 90.',
    '- Equipamento: barra, halter, maquina, polia ou corpo. Use "tempo" quando o exercício é em segundos (ex.: prancha; aí as repetições são os segundos, como 30-45) e "marcar" quando é só para marcar feito (ex.: alongamento).',
    '- Grupo muscular: peito, costas, ombros, biceps, triceps, pernas, gluteos, core ou outros.',
    '- Se o exercício for feito de um lado por vez, escreva "(cada perna)" ou "(cada lado)" no nome.',
    '- Coloque * antes do nome do exercício principal de cada dia (o mais pesado, normalmente o primeiro).',
    '- Não invente exercício, série ou carga que não esteja no treino.',
    '',
    'Exemplo:',
    MODELO,
    '',
    'Meu treino:'
  ].join('\n');

  const api = { ler, MODELO, INSTRUCAO_IA };
  if (typeof window !== 'undefined') window.TextoPlano = api;
  if (typeof module !== 'undefined') module.exports = api;
})();

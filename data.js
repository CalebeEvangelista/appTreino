// Plano "Treino do Bruce" v2 (2026-12-14). Fonte: Treino/TREINO-DO-BRUCE-v2.md
// tipo: carga (kg x reps) | tempo (segundos) | distancia (kg x metros) | check (só marcar)
// equip define o degrau de carga sugerido no relatório. obs = aviso de execução mostrado no treino.
// edicao: sobe quando o plano padrão muda; o app troca o plano "bruce" do usuário e ajusta o histórico (app.js, migrarPlano).
// Ids mantidos quando o exercício é o mesmo ou equivalente (o histórico de carga continua); id novo quando a carga não é comparável.
const TRAVAS = 'Barra sozinho: travas do rack na altura do peito, 2 séries de CARGA TESTE antes e parar com 2 repetições sobrando.';
const CANELA_CARDIO = 'Esteira inclinada, caminhada'; // no lugar dos 10 min correndo até a canela liberar (2 semanas com dor ≤ 2)
window.PLANO_PADRAO = {
  versao: 2,
  edicao: 2,
  dias: [
    {
      id: "seg", dia: 1, nome: "ARMADURA", foco: "Peito, ombro e tríceps",
      cardio: { inicio: { min: 15, como: "Esteira inclinada (caminhada rápida)" }, fim: { min: 15, como: "Escada" } },
      exercicios: [
        { id: "seg-supino-incl-halter", nome: "Supino inclinado com barra", series: 3, min: 8, max: 10, descanso: 120, tipo: "carga", equip: "barra", principal: true, obs: TRAVAS },
        { id: "seg-supino-reto-maq", nome: "Supino reto com barra", series: 2, min: 8, max: 10, descanso: 120, tipo: "carga", equip: "barra", obs: 'Travas do rack. Se o inclinado deixou o peito no limite, tire 2,5 a 5 kg em vez de pular.' },
        { id: "seg-crucifixo-incl", nome: "Crucifixo reto com halteres", series: 2, min: 10, max: 12, descanso: 75, tipo: "carga", equip: "halter", obs: 'Descer só até a linha do ombro.' },
        { id: "seg-crossover", nome: "Crossover polia alta (de cima pra baixo)", series: 2, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "polia" },
        { id: "seg-crossover-baixo", nome: "Crossover polia baixa (de baixo pra cima)", series: 2, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "polia" },
        { id: "seg-desenv-maq", nome: "Desenvolvimento na máquina", series: 2, min: 8, max: 10, descanso: 90, tipo: "carga", equip: "maquina" },
        { id: "seg-lateral-incl-polia", nome: "Elevação lateral inclinada na polia (cada lado)", series: 3, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "polia", obs: 'Começar leve: carga que caiba em 12 a 15.' },
        { id: "seg-triceps-corda", nome: "Tríceps corda", series: 2, min: 10, max: 12, descanso: 60, tipo: "carga", equip: "polia" },
        { id: "seg-triceps-frances", nome: "Tríceps francês", series: 2, min: 10, max: 12, descanso: 60, tipo: "carga", equip: "halter" }
      ]
    },
    {
      id: "ter", dia: 2, nome: "BATGANCHO", foco: "Costas e bíceps", corrida: true,
      cardio: { inicio: { min: 10, como: CANELA_CARDIO }, fim: { min: 10, como: CANELA_CARDIO } },
      exercicios: [
        { id: "ter-puxada-alta", nome: "Puxada alta (pela frente)", series: 3, min: 8, max: 10, descanso: 120, tipo: "carga", equip: "maquina", principal: true },
        { id: "ter-remada-curvada", nome: "Remada curvada com barra", series: 3, min: 8, max: 10, descanso: 120, tipo: "carga", equip: "barra", principal: true },
        { id: "ter-puxada-nuca", nome: "Puxada atrás da nuca (pegada aberta)", series: 2, min: 10, max: 12, descanso: 90, tipo: "carga", equip: "maquina",
          obs: '1ª vez: teste com a barra vazia. Descer só até a base da nuca, sem tranco, 2 repetições sobrando; ~35 kg e sem subir carga nas 2 primeiras semanas. Dor na frente do ombro ou no pescoço, formigamento ou estalo com dor: troque de vez pela puxada supinada.' },
        { id: "ter-remada-baixa", nome: "Remada baixa ou serrote", series: 2, min: 10, max: 12, descanso: 90, tipo: "carga", equip: "maquina" },
        { id: "ter-pulldown", nome: "Pulldown (braço estendido)", series: 2, min: 12, max: 15, descanso: 75, tipo: "carga", equip: "polia" },
        { id: "ter-crucifixo-inverso", nome: "Crucifixo inverso", series: 3, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "maquina" },
        { id: "ter-rosca-direta", nome: "Rosca direta", series: 2, min: 8, max: 10, descanso: 75, tipo: "carga", equip: "barra" },
        { id: "ter-rosca-martelo", nome: "Rosca martelo", series: 2, min: 10, max: 12, descanso: 60, tipo: "carga", equip: "halter" }
      ]
    },
    {
      id: "qua", dia: 3, nome: "BASE", foco: "Inferiores, foco em quadríceps",
      cardio: { inicio: { min: 10, como: "Esteira inclinada leve (aquecer o joelho)" }, fim: { min: 10, como: "Esteira inclinada" } },
      exercicios: [
        { id: "qua-agachamento", nome: "Agachamento livre", series: 3, min: 8, max: 10, descanso: 150, tipo: "carga", equip: "barra", principal: true },
        { id: "qua-leg-press", nome: "Leg press", series: 3, min: 10, max: 12, descanso: 120, tipo: "carga", equip: "maquina", principal: true },
        { id: "qua-bulgaro", nome: "Búlgaro (cada perna)", series: 2, min: 8, max: 10, descanso: 90, tipo: "carga", equip: "halter" },
        { id: "qua-extensora", nome: "Extensora", series: 3, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "maquina" },
        { id: "qua-adutora", nome: "Cadeira adutora", series: 2, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "maquina" },
        { id: "qua-flexora", nome: "Cadeira flexora", series: 2, min: 10, max: 12, descanso: 60, tipo: "carga", equip: "maquina" },
        { id: "qua-gemeos-pe", nome: "Gêmeos em pé com carga (máquina ou Smith)", series: 3, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "maquina" },
        { id: "qua-tibial", nome: "Elevação de tibial", series: 2, min: 15, max: 20, descanso: 45, tipo: "carga", equip: "corpo" }
      ]
    },
    {
      id: "qui", dia: 4, nome: "LIGA DAS SOMBRAS", foco: "Core, pegada e recuperação",
      cardio: { inicio: { min: 15, como: "Esteira inclinada" }, fim: { min: 15, como: "Escada" } },
      exercicios: [
        { id: "qui-abdominal-maq", nome: "Abdominal na máquina", series: 3, min: 10, max: 12, descanso: 60, tipo: "carga", equip: "maquina" },
        { id: "qui-elev-pernas", nome: "Elevação de pernas suspenso", series: 3, min: 10, max: 12, descanso: 60, tipo: "carga", equip: "corpo" },
        { id: "qui-pallof", nome: "Pallof press (cada lado)", series: 2, min: 10, max: 10, descanso: 45, tipo: "carga", equip: "polia" },
        { id: "qui-prancha", nome: "Prancha", series: 2, min: 40, max: 60, descanso: 45, tipo: "tempo" },
        { id: "qui-farmer", nome: "Farmer walk", series: 3, min: 30, max: 40, descanso: 90, tipo: "distancia", equip: "halter" },
        { id: "qui-face-pull", nome: "Face pull", series: 3, min: 15, max: 15, descanso: 60, tipo: "carga", equip: "polia" },
        { id: "qui-mobilidade", nome: "Alongamento e mobilidade (10 min)", series: 1, min: 10, max: 10, descanso: 0, tipo: "check" }
      ]
    },
    {
      id: "sex", dia: 5, nome: "BATCAVERNA", foco: "Upper body", corrida: true,
      cardio: { inicio: { min: 10, como: CANELA_CARDIO }, fim: { min: 10, como: CANELA_CARDIO } },
      exercicios: [
        { id: "sex-supino-maq", nome: "Supino reto com barra", series: 3, min: 8, max: 10, descanso: 120, tipo: "carga", equip: "barra", principal: true, obs: TRAVAS },
        { id: "sex-remada-maq", nome: "Remada na máquina", series: 3, min: 8, max: 10, descanso: 120, tipo: "carga", equip: "maquina", principal: true },
        { id: "sex-desenv-halter", nome: "Desenvolvimento com halteres", series: 2, min: 8, max: 10, descanso: 90, tipo: "carga", equip: "halter" },
        { id: "sex-puxada-neutra", nome: "Puxada pegada neutra (triângulo)", series: 2, min: 10, max: 12, descanso: 90, tipo: "carga", equip: "maquina" },
        { id: "sex-elev-lat-polia", nome: "Elevação lateral na polia", series: 3, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "polia" },
        { id: "sex-rosca-w", nome: "Rosca direta (barra W)", series: 2, min: 10, max: 12, descanso: 60, tipo: "carga", equip: "barra" },
        { id: "sex-triceps-testa", nome: "Tríceps testa", series: 2, min: 10, max: 12, descanso: 60, tipo: "carga", equip: "barra" }
      ]
    },
    {
      id: "sab", dia: 6, nome: "FUGA", foco: "Posterior e glúteo",
      cardio: { inicio: { min: 10, como: "Esteira inclinada leve" }, fim: { min: 10, como: "Esteira inclinada" } },
      exercicios: [
        { id: "sab-stiff", nome: "Stiff com barra", series: 4, min: 8, max: 10, descanso: 150, tipo: "carga", equip: "barra", principal: true, obs: 'Parar com 2 repetições sobrando. Lombar reclamou: volta a 3 séries.' },
        { id: "sab-leg-press-alto", nome: "Leg press com pés altos e afastados", series: 3, min: 10, max: 12, descanso: 120, tipo: "carga", equip: "maquina", principal: true, obs: 'Descer só até o quadril começar a sair do banco.' },
        { id: "sab-gemeos-sentado", nome: "Gêmeos sentado", series: 3, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "maquina" },
        { id: "sab-tibial", nome: "Elevação de tibial", series: 2, min: 15, max: 20, descanso: 45, tipo: "carga", equip: "corpo" },
        { id: "sab-cadeira-flexora", nome: "Cadeira flexora", series: 3, min: 10, max: 12, descanso: 60, tipo: "carga", equip: "maquina" },
        { id: "sab-abdutora", nome: "Cadeira abdutora", series: 2, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "maquina" },
        { id: "sab-hiperextensao", nome: "Hiperextensão lombar", series: 2, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "corpo", obs: 'Leve, sem chegar à falha.' }
      ]
    },
    {
      id: "dom", dia: 0, nome: "PATRULHA", foco: "Ar livre", patrulha: true, corrida: true,
      cardio: null,
      exercicios: []
    }
  ],
  patrulha: [
    { id: "caminhada", nome: "Caminhada longa", alvo: "6 a 8 km, ritmo de conversa" },
    { id: "corrida", nome: "Corrida leve", alvo: "5 km em corre-anda; só com a canela liberada (2 semanas com dor ≤ 2)" },
    { id: "trilha", nome: "Trilha", alvo: "1 h ou mais" },
    { id: "tiros", nome: "Corrida com tiros", alvo: "só com a canela liberada: 2 km leves + 6 x (1 min forte / 2 min andando) + 1 km leve" }
  ]
};

// Trocas de máquina (09/12/2026; chaves revistas no v2, 14/12/2026): 2 a 3 equivalentes por exercício, revisadas pelo painel de juízes.
// equip define o degrau de carga da troca. O histórico de cada troca é separado do original.
window.ALTERNATIVAS = (function () {
  const A = (nome, equip) => ({ nome, equip });
  const supinoReto = [A('Supino reto no Smith', 'barra'), A('Supino reto com halteres', 'halter'), A('Supino reto na máquina', 'maquina')];
  const lateral = [A('Elevação lateral com halteres', 'halter'), A('Elevação lateral na polia (unilateral)', 'polia'), A('Elevação lateral na máquina', 'maquina')];
  const roscaDireta = [A('Rosca alternada com halteres', 'halter'), A('Rosca na polia', 'polia'), A('Rosca Scott', 'barra')];
  const puxada = [A('Puxada supinada', 'maquina'), A('Puxada na máquina articulada', 'maquina'), A('Barra fixa assistida', 'maquina')];
  const flexora = [A('Flexora deitada', 'maquina'), A('Flexora em pé (unilateral)', 'maquina'), A('Mesa flexora', 'maquina')];
  const panturrilha = [A('Panturrilha no leg press', 'maquina'), A('Panturrilha no Smith', 'barra'), A('Panturrilha unilateral com halter', 'halter')];
  const tibial = [A('Tibial com anilha sentado', 'halter'), A('Tibial na parede', 'corpo'), A('Dorsiflexão na polia ou elástico', 'polia')];
  return {
    'seg-supino-incl-halter': [A('Supino inclinado no Smith', 'barra'), A('Supino inclinado na máquina', 'maquina'), A('Supino inclinado com halteres', 'halter')],
    'seg-supino-reto-maq': supinoReto,
    'seg-crucifixo-incl': [A('Peck deck', 'maquina'), A('Crossover da polia baixa para cima', 'polia'), A('Crucifixo reto com halteres', 'halter')],
    'seg-crossover': [A('Peck deck', 'maquina'), A('Crucifixo com halteres', 'halter'), A('Crossover unilateral', 'polia')],
    'seg-desenv-maq': [A('Desenvolvimento com halteres sentado', 'halter'), A('Desenvolvimento no Smith', 'barra'), A('Desenvolvimento com barra sentado', 'barra')],
    'seg-crossover-baixo': [A('Crossover baixo unilateral', 'polia'), A('Crucifixo inclinado com halteres', 'halter'), A('Supino inclinado com halteres', 'halter')],
    'seg-lateral-incl-polia': [A('Elevação lateral na polia (unilateral)', 'polia'), A('Elevação lateral inclinada no banco', 'halter'), A('Elevação lateral na máquina', 'maquina')],
    'seg-triceps-corda': [A('Tríceps na polia com barra reta ou V', 'polia'), A('Tríceps na máquina', 'maquina'), A('Coice na polia', 'polia')],
    'seg-triceps-frances': [A('Tríceps francês na polia (corda)', 'polia'), A('Tríceps testa com barra W', 'barra'), A('Tríceps francês unilateral com halter', 'halter')],
    'ter-puxada-alta': puxada,
    'ter-puxada-nuca': [A('Puxada supinada', 'maquina'), A('Puxada pegada aberta pela frente', 'maquina'), A('Puxada unilateral na polia', 'polia')],
    'ter-remada-curvada': [A('Remada cavalinho (T-bar)', 'barra'), A('Remada curvada com halteres', 'halter'), A('Remada no Smith', 'barra')],
    'ter-remada-baixa': [A('Serrote com halter', 'halter'), A('Remada na máquina', 'maquina'), A('Remada unilateral na polia', 'polia')],
    'ter-pulldown': [A('Pullover com halter', 'halter'), A('Pulldown com corda', 'polia'), A('Pullover na máquina', 'maquina')],
    'ter-crucifixo-inverso': [A('Peck deck invertido', 'maquina'), A('Crucifixo inverso com halteres no banco inclinado', 'halter'), A('Crucifixo inverso na polia', 'polia')],
    'ter-rosca-direta': roscaDireta,
    'ter-rosca-martelo': [A('Rosca martelo na corda (polia)', 'polia'), A('Rosca martelo cruzada', 'halter'), A('Rosca inversa com barra W', 'barra')],
    'qua-agachamento': [A('Agachamento no Smith', 'barra'), A('Hack machine', 'maquina'), A('Agachamento goblet', 'halter')],
    'qua-leg-press': [A('Hack machine', 'maquina'), A('Leg press horizontal', 'maquina'), A('Agachamento no Smith, pés à frente', 'barra')],
    'qua-bulgaro': [A('Afundo com halteres', 'halter'), A('Passada (afundo andando)', 'halter'), A('Step-up no banco', 'halter')],
    'qua-extensora': [A('Extensora unilateral', 'maquina'), A('Sissy squat assistido', 'corpo'), A('Leg press com pés baixos', 'maquina')],
    'qua-adutora': [A('Adução na polia', 'polia'), A('Agachamento sumô com halter', 'halter'), A('Adução com elástico', 'corpo')],
    'qua-flexora': flexora,
    'qua-gemeos-pe': [A('Panturrilha no Smith', 'barra'), A('Panturrilha no leg press', 'maquina'), A('Panturrilha unilateral com halter', 'halter')],
    'qua-tibial': tibial,
    'qui-abdominal-maq': [A('Abdominal na polia', 'polia'), A('Crunch declinado curto com anilha', 'halter'), A('Canivete', 'corpo')],
    'qui-elev-pernas': [A('Elevação de pernas na paralela (cadeira do capitão)', 'corpo'), A('Abdominal reverso no banco declinado', 'corpo'), A('Elevação de pernas no solo', 'corpo')],
    'qui-pallof': [A('Pallof com elástico', 'corpo'), A('Pallof ajoelhado na polia', 'polia'), A('Lenhador na polia', 'polia')],
    'qui-prancha': [A('Prancha lateral', 'corpo'), A('Dead bug', 'corpo'), A('Roda abdominal', 'corpo')],
    'qui-farmer': [A('Farmer com anilhas', 'halter'), A('Suitcase carry (um lado)', 'halter'), A('Farmer com barra hexagonal', 'barra')],
    'qui-face-pull': [A('Crucifixo inverso na polia', 'polia'), A('Peck deck invertido', 'maquina'), A('Face pull com elástico', 'corpo')],
    'sex-supino-maq': supinoReto,
    'sex-remada-maq': [A('Remada baixa com triângulo', 'polia'), A('Remada cavalinho (T-bar)', 'barra'), A('Remada apoiada com halter', 'halter')],
    'sex-desenv-halter': [A('Desenvolvimento na máquina', 'maquina'), A('Desenvolvimento Arnold', 'halter'), A('Desenvolvimento no Smith', 'barra')],
    'sex-puxada-neutra': [A('Remada sentada pegada neutra', 'polia'), A('Puxada supinada', 'maquina'), A('Barra fixa neutra assistida', 'maquina')],
    'sex-elev-lat-polia': lateral.filter((a) => a.equip !== 'polia'),
    'sex-rosca-w': roscaDireta,
    'sex-triceps-testa': [A('Tríceps francês com halter', 'halter'), A('Tríceps testa na polia', 'polia'), A('Supino fechado', 'barra')],
    'sab-stiff': [A('Stiff com halteres', 'halter'), A('Stiff no Smith', 'barra'), A('Good morning leve', 'barra')],
    'sab-leg-press-alto': [A('Hack machine com pés altos', 'maquina'), A('Agachamento no Smith, pés à frente', 'barra'), A('Agachamento goblet profundo', 'halter')],
    'sab-cadeira-flexora': flexora,
    'sab-abdutora': [A('Abdução na polia', 'polia'), A('Abdução com elástico', 'corpo'), A('Passada lateral com elástico', 'corpo')],
    'sab-hiperextensao': [A('Hiperextensão 45° com anilha', 'halter'), A('Pull-through na polia', 'polia'), A('Superman no solo', 'corpo')],
    'sab-gemeos-sentado': [A('Panturrilha no leg press', 'maquina'), A('Panturrilha unilateral com halter', 'halter'), A('Panturrilha no Smith', 'barra')],
    'sab-tibial': tibial
  };
})();

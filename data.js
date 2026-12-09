// Plano "Treino do Bruce" v1 (2026-11-24). Fonte: treino/TREINO-DO-BRUCE.md
// tipo: carga (kg x reps) | tempo (segundos) | distancia (kg x metros) | check (só marcar)
// equip define o degrau de carga sugerido no relatório.
window.PLANO_PADRAO = {
  versao: 1,
  dias: [
    {
      id: "seg", dia: 1, nome: "ARMADURA", foco: "Peito, ombro e tríceps",
      cardio: { inicio: { min: 15, como: "Esteira inclinada (caminhada rápida)" }, fim: { min: 15, como: "Escada" } },
      exercicios: [
        { id: "seg-supino-incl-halter", nome: "Supino inclinado com halteres", series: 3, min: 8, max: 10, descanso: 120, tipo: "carga", equip: "halter", principal: true },
        { id: "seg-supino-reto-maq", nome: "Supino reto na máquina", series: 2, min: 10, max: 12, descanso: 90, tipo: "carga", equip: "maquina" },
        { id: "seg-crucifixo-incl", nome: "Crucifixo inclinado", series: 2, min: 10, max: 12, descanso: 75, tipo: "carga", equip: "halter" },
        { id: "seg-crossover", nome: "Crossover", series: 2, min: 12, max: 15, descanso: 75, tipo: "carga", equip: "polia" },
        { id: "seg-desenv-maq", nome: "Desenvolvimento na máquina", series: 2, min: 8, max: 10, descanso: 90, tipo: "carga", equip: "maquina" },
        { id: "seg-elev-lateral", nome: "Elevação lateral", series: 3, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "halter" },
        { id: "seg-triceps-corda", nome: "Tríceps corda", series: 2, min: 10, max: 12, descanso: 60, tipo: "carga", equip: "polia" },
        { id: "seg-triceps-frances", nome: "Tríceps francês", series: 2, min: 10, max: 12, descanso: 60, tipo: "carga", equip: "halter" }
      ]
    },
    {
      id: "ter", dia: 2, nome: "BATGANCHO", foco: "Costas e bíceps", corrida: true,
      cardio: { inicio: { min: 10, como: "Corrida na esteira, sem inclinação" }, fim: { min: 10, como: "Corrida na esteira, sem inclinação" } },
      exercicios: [
        { id: "ter-puxada-alta", nome: "Puxada alta", series: 3, min: 8, max: 10, descanso: 120, tipo: "carga", equip: "maquina", principal: true },
        { id: "ter-remada-curvada", nome: "Remada curvada com barra", series: 3, min: 8, max: 10, descanso: 120, tipo: "carga", equip: "barra", principal: true },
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
        { id: "qua-gemeos-pe", nome: "Gêmeos em pé", series: 3, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "maquina" },
        { id: "qua-tibial", nome: "Elevação de tibial", series: 2, min: 15, max: 20, descanso: 45, tipo: "carga", equip: "corpo" }
      ]
    },
    {
      id: "qui", dia: 4, nome: "LIGA DAS SOMBRAS", foco: "Core, pegada e recuperação",
      cardio: { inicio: { min: 15, como: "Esteira inclinada" }, fim: { min: 15, como: "Escada" } },
      exercicios: [
        { id: "qui-crunch-polia", nome: "Abdominal na polia", series: 3, min: 10, max: 12, descanso: 60, tipo: "carga", equip: "polia" },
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
      cardio: { inicio: { min: 10, como: "Corrida na esteira, sem inclinação" }, fim: { min: 10, como: "Corrida na esteira, sem inclinação" } },
      exercicios: [
        { id: "sex-supino-maq", nome: "Supino na máquina", series: 3, min: 8, max: 10, descanso: 120, tipo: "carga", equip: "maquina", principal: true },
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
        { id: "sab-stiff", nome: "Stiff", series: 3, min: 8, max: 10, descanso: 150, tipo: "carga", equip: "barra", principal: true },
        { id: "sab-hip-thrust", nome: "Elevação pélvica", series: 3, min: 8, max: 10, descanso: 120, tipo: "carga", equip: "barra", principal: true },
        { id: "sab-stiff-uni", nome: "Stiff unilateral com halter (cada perna)", series: 3, min: 10, max: 12, descanso: 90, tipo: "carga", equip: "halter" },
        { id: "sab-cadeira-flexora", nome: "Cadeira flexora", series: 2, min: 10, max: 12, descanso: 60, tipo: "carga", equip: "maquina" },
        { id: "sab-abdutora", nome: "Cadeira abdutora", series: 2, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "maquina" },
        { id: "sab-hiperextensao", nome: "Hiperextensão lombar", series: 2, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "corpo" },
        { id: "sab-gemeos-sentado", nome: "Gêmeos sentado", series: 3, min: 12, max: 15, descanso: 60, tipo: "carga", equip: "maquina" },
        { id: "sab-tibial", nome: "Elevação de tibial", series: 2, min: 15, max: 20, descanso: 45, tipo: "carga", equip: "corpo" }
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
    { id: "corrida", nome: "Corrida leve", alvo: "5 km, frases curtas" },
    { id: "trilha", nome: "Trilha", alvo: "1 h ou mais" },
    { id: "tiros", nome: "Corrida com tiros", alvo: "2 km leves + 6 x (1 min forte / 2 min andando) + 1 km leve" }
  ]
};

// Trocas de máquina (09/12/2026): 2 a 3 equivalentes por exercício, revisadas pelo painel de juízes.
// equip define o degrau de carga da troca. O histórico de cada troca é separado do original.
window.ALTERNATIVAS = (function () {
  const A = (nome, equip) => ({ nome, equip });
  const supinoReto = [A('Supino reto com halteres', 'halter'), A('Supino reto no Smith', 'barra'), A('Supino reto com barra', 'barra')];
  const lateral = [A('Elevação lateral com halteres', 'halter'), A('Elevação lateral na polia (unilateral)', 'polia'), A('Elevação lateral na máquina', 'maquina')];
  const roscaDireta = [A('Rosca alternada com halteres', 'halter'), A('Rosca na polia', 'polia'), A('Rosca Scott', 'barra')];
  const puxada = [A('Puxada supinada', 'maquina'), A('Puxada na máquina articulada', 'maquina'), A('Barra fixa assistida', 'maquina')];
  const flexora = [A('Flexora deitada', 'maquina'), A('Flexora em pé (unilateral)', 'maquina'), A('Mesa flexora', 'maquina')];
  const panturrilha = [A('Panturrilha no leg press', 'maquina'), A('Panturrilha no Smith', 'barra'), A('Panturrilha unilateral com halter', 'halter')];
  const tibial = [A('Tibial com anilha sentado', 'halter'), A('Tibial na parede', 'corpo'), A('Dorsiflexão na polia ou elástico', 'polia')];
  return {
    'seg-supino-incl-halter': [A('Supino inclinado no Smith', 'barra'), A('Supino inclinado na máquina', 'maquina'), A('Supino inclinado com barra', 'barra')],
    'seg-supino-reto-maq': supinoReto,
    'seg-crucifixo-incl': [A('Peck deck', 'maquina'), A('Crossover da polia baixa para cima', 'polia'), A('Crucifixo reto com halteres', 'halter')],
    'seg-crossover': [A('Peck deck', 'maquina'), A('Crucifixo com halteres', 'halter'), A('Crossover unilateral', 'polia')],
    'seg-desenv-maq': [A('Desenvolvimento com halteres sentado', 'halter'), A('Desenvolvimento no Smith', 'barra'), A('Desenvolvimento com barra sentado', 'barra')],
    'seg-elev-lateral': lateral.filter((a) => a.equip !== 'halter').concat([A('Elevação lateral inclinada no banco', 'halter')]),
    'seg-triceps-corda': [A('Tríceps na polia com barra reta ou V', 'polia'), A('Tríceps na máquina', 'maquina'), A('Coice na polia', 'polia')],
    'seg-triceps-frances': [A('Tríceps francês na polia (corda)', 'polia'), A('Tríceps testa com barra W', 'barra'), A('Tríceps francês unilateral com halter', 'halter')],
    'ter-puxada-alta': puxada,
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
    'qua-gemeos-pe': panturrilha,
    'qua-tibial': tibial,
    'qui-crunch-polia': [A('Abdominal na máquina', 'maquina'), A('Abdominal declinado com anilha', 'halter'), A('Canivete', 'corpo')],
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
    'sab-hip-thrust': [A('Elevação pélvica na máquina', 'maquina'), A('Elevação pélvica no Smith', 'barra'), A('Ponte de glúteo com halter', 'halter')],
    'sab-stiff-uni': [A('Stiff unilateral na polia', 'polia'), A('Stiff com pés escalonados', 'halter'), A('Stiff unilateral no Smith', 'barra')],
    'sab-cadeira-flexora': flexora,
    'sab-abdutora': [A('Abdução na polia', 'polia'), A('Abdução com elástico', 'corpo'), A('Passada lateral com elástico', 'corpo')],
    'sab-hiperextensao': [A('Hiperextensão 45° com anilha', 'halter'), A('Pull-through na polia', 'polia'), A('Superman no solo', 'corpo')],
    'sab-gemeos-sentado': [A('Panturrilha no leg press', 'maquina'), A('Panturrilha unilateral com halter', 'halter'), A('Panturrilha no Smith', 'barra')],
    'sab-tibial': tibial
  };
})();

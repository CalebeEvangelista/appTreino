/* Atualização pelo próprio app (só no APK).
   Lê versao.json no site. Se houver versão maior que a instalada, mostra um aviso.
   Ao tocar em Atualizar, o APK baixa o arquivo e abre a instalação do Android.
   A assinatura é a mesma, então instala por cima e os dados ficam no aparelho. */
(() => {
  const URL_VERSAO = 'https://calebeevangelista.github.io/appTreino/versao.json';
  const PREFIXO_APK = 'https://calebeevangelista.github.io/appTreino/';
  const PAUSA_MIN = 30 * 60 * 1000;   // no máximo uma checagem a cada 30 min
  let ultimaChecagem = 0, versaoNova = null, box = null;

  const ponte = () => (window.AndroidPonte && typeof window.AndroidPonte.versao === 'function') ? window.AndroidPonte : null;

  function caixa() {
    if (box) return box;
    box = document.createElement('div');
    box.id = 'atualizacao';
    box.hidden = true;
    box.innerHTML = '<div class="at-texto"></div><button type="button" class="at-botao">Atualizar</button>';
    document.body.appendChild(box);
    box.querySelector('.at-botao').addEventListener('click', atualizar);
    return box;
  }

  function texto(msg) {
    caixa().querySelector('.at-texto').textContent = msg;
    caixa().hidden = false;
  }

  function botao(ativo) {
    const b = caixa().querySelector('.at-botao');
    b.disabled = !ativo;
    b.hidden = !ativo;
  }

  async function verificar(forcar) {
    const p = ponte();
    if (!p) return;
    if (!forcar && Date.now() - ultimaChecagem < PAUSA_MIN) return;
    ultimaChecagem = Date.now();
    try {
      const r = await fetch(URL_VERSAO + '?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const v = await r.json();
      const instalada = p.versao();
      if (!v || !(Number(v.codigo) > instalada) || typeof v.apk !== 'string' || !v.apk.startsWith(PREFIXO_APK)) return;
      versaoNova = v;
      texto('Nova versão ' + (v.nome || v.codigo) + ' disponível' + (v.notas ? ': ' + v.notas : '.'));
      botao(true);
    } catch (_) { /* sem internet: segue sem aviso */ }
  }

  function atualizar() {
    const p = ponte();
    if (!p || !versaoNova) return;
    botao(false);
    texto('Baixando a atualização…');
    p.baixarEInstalar(versaoNova.apk);
  }

  // chamado pelo APK (MainActivity) durante o download e a instalação
  window.BruceAtualizacao = {
    progresso: (pct) => texto('Baixando a atualização… ' + pct + '%'),
    pronto: () => texto('Download pronto. Confirme a instalação na tela do Android.'),
    permitir: () => { texto('Ative "Instalar apps desconhecidos" para o Ritmo e toque em Atualizar de novo.'); botao(true); },
    erro: (msg) => { texto('Não consegui atualizar: ' + (msg || 'tente de novo.')); botao(true); }
  };

  if (ponte()) {
    setTimeout(() => verificar(true), 4000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) verificar(false); });
  }
})();

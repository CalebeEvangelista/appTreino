/* Treino do Bruce · nuvem (Firebase Auth + Firestore)
 *
 * Modelo: o aparelho continua sendo a fonte de trabalho (localStorage, funciona sem internet).
 * Este módulo espelha os documentos locais no Firestore e traz as mudanças feitas em outro aparelho.
 *
 *   usuarios/{uid}                    perfil  (planoAtivo, meta, email)
 *   usuarios/{uid}/planos/{id}        um plano de treino
 *   usuarios/{uid}/sessoes/{id}       um treino feito
 *   usuarios/{uid}/checkins/{data}    peso e cintura de um dia
 *
 * Chaves internas: 'perfil', 'p/<id>', 's/<id>', 'c/<data>'.
 * "sincronizado[chave]" guarda o hash da última versão que local e nuvem tinham em comum. Com ele:
 *   - local mudou e nuvem não  -> envia;
 *   - nuvem mudou e local não  -> adota a da nuvem;
 *   - documento que só existe aqui e nunca subiu (ex.: dados antigos do aparelho) -> envia;
 *   - mesmo documento novo dos dois lados -> vale o da nuvem (ex.: plano editado no web).
 * Nada é enviado antes de ler a nuvem uma vez nesta abertura do app (evita sobrescrever o que veio do web).
 */
(function () {
  'use strict';
  const FB = window.FB;
  let app = null, auth = null, db = null;
  let uid = null, ctx = null, sinc = {}, prontos = {}, desligar = [], timer = null, enviando = false;
  let status = 'desconectado', ultimoErro = '';
  const COLECOES = { p: 'planos', s: 'sessoes', c: 'checkins' };

  function estavel(v) {
    if (Array.isArray(v)) return '[' + v.map(estavel).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + estavel(v[k])).join(',') + '}';
    }
    return JSON.stringify(v === undefined ? null : v);
  }
  const hash = (d) => estavel(d);

  const chaveSinc = () => 'bruce-sinc-v1:' + uid;
  function carregarSinc() { try { sinc = JSON.parse(localStorage.getItem(chaveSinc())) || {}; } catch (e) { sinc = {}; } }
  function salvarSinc() { try { localStorage.setItem(chaveSinc(), JSON.stringify(sinc)); } catch (e) { /* cheio: tenta de novo depois */ } }

  function ref(chave) {
    if (chave === 'perfil') return FB.doc(db, 'usuarios', uid);
    const [t, id] = [chave.slice(0, 1), chave.slice(2)];
    return FB.doc(db, 'usuarios', uid, COLECOES[t], id);
  }
  const prefixo = (chave) => chave === 'perfil' ? 'perfil' : chave.slice(0, 1);
  const tudoPronto = () => ['perfil', 'p', 's', 'c'].every((k) => prontos[k]);

  function mudarStatus(s) { status = s; if (ctx && ctx.aoStatus) ctx.aoStatus(s); }

  /* recebe o que está na nuvem para um grupo ('perfil', 'p', 's', 'c') */
  function receber(grupo, remotos) {
    const locais = ctx.documentos();
    let mudou = false;
    Object.keys(remotos).forEach((chave) => {
      const dado = remotos[chave], hR = hash(dado);
      if (sinc[chave] === hR) return;
      const local = locais[chave];
      const hL = local !== undefined ? hash(local) : null;
      let adotar = false;
      if (local === undefined) adotar = !(chave in sinc);          // apagado aqui e ainda não enviado: mantém apagado
      else if (hL === hR) { sinc[chave] = hR; return; }
      else if (!(chave in sinc)) adotar = true;                     // novo dos dois lados: vale a nuvem
      else if (hL === sinc[chave]) adotar = true;                   // só a nuvem mudou
      // senão: os dois mudaram -> vale o aparelho (será enviado)
      if (adotar) { ctx.aplicar(chave, dado); sinc[chave] = hR; mudou = true; }
    });
    Object.keys(sinc).forEach((chave) => {
      if (prefixo(chave) !== grupo || chave in remotos) return;
      const local = locais[chave];
      if (local !== undefined && hash(local) === sinc[chave]) { ctx.aplicar(chave, null); mudou = true; } // apagado em outro aparelho
      delete sinc[chave];
    });
    salvarSinc();
    prontos[grupo] = true;
    if (mudou && ctx.aoMudarRemoto) ctx.aoMudarRemoto();
    agendarEnvio(300);
  }

  function erroOuvir(e) { ultimoErro = (e && e.code) || String(e); mudarStatus('erro'); }

  function ouvir() {
    const base = ['usuarios', uid];
    desligar.push(FB.onSnapshot(FB.doc(db, ...base), (snap) => {
      if (snap.metadata.fromCache) return;
      receber('perfil', snap.exists() ? { perfil: snap.data() } : {});
    }, erroOuvir));
    Object.keys(COLECOES).forEach((t) => {
      desligar.push(FB.onSnapshot(FB.collection(db, ...base, COLECOES[t]), (snap) => {
        if (snap.metadata.fromCache) return;
        const r = {};
        snap.forEach((d) => { r[t + '/' + d.id] = d.data(); });
        receber(t, r);
      }, erroOuvir));
    });
  }

  function agendarEnvio(ms) {
    clearTimeout(timer);
    timer = setTimeout(enviar, ms == null ? 800 : ms);
  }

  async function enviar() {
    if (!uid || !ctx || !tudoPronto()) return;
    if (enviando) { agendarEnvio(); return; }
    const locais = ctx.documentos();
    const ops = [];
    Object.keys(locais).forEach((chave) => {
      const h = hash(locais[chave]);
      if (sinc[chave] !== h) ops.push({ chave, dado: locais[chave], h });
    });
    Object.keys(sinc).forEach((chave) => { if (!(chave in locais)) ops.push({ chave, apagar: true }); });
    if (!ops.length) { mudarStatus(navigator.onLine === false ? 'offline' : 'ok'); return; }
    enviando = true; mudarStatus('enviando');
    try {
      for (let i = 0; i < ops.length; i += 400) {             // lote do Firestore: até 500 operações
        const lote = FB.writeBatch(db);
        ops.slice(i, i + 400).forEach((o) => { if (o.apagar) lote.delete(ref(o.chave)); else lote.set(ref(o.chave), o.dado); });
        await lote.commit();
        ops.slice(i, i + 400).forEach((o) => { if (o.apagar) delete sinc[o.chave]; else sinc[o.chave] = o.h; });
        salvarSinc();
      }
      mudarStatus('ok');
    } catch (e) {
      ultimoErro = (e && e.code) || String(e);
      mudarStatus(navigator.onLine === false ? 'offline' : 'erro');
      agendarEnvio(15000);
    } finally { enviando = false; }
  }

  function traduzir(e) {
    const c = (e && e.code) || '';
    if (/invalid-email/.test(c)) return 'E-mail inválido. Confira o endereço.';
    if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return 'E-mail ou senha incorretos.';
    if (/too-many-requests/.test(c)) return 'Muitas tentativas. Espere alguns minutos.';
    if (/network-request-failed/.test(c)) return 'Sem internet. O primeiro acesso precisa de conexão.';
    if (/user-disabled/.test(c)) return 'Esta conta foi desativada.';
    if (/email-already-in-use/.test(c)) return 'Já existe uma conta com este e-mail. Use "Entrar".';
    if (/weak-password/.test(c)) return 'Senha fraca. Use pelo menos 6 caracteres.';
    if (/operation-not-allowed|admin-restricted-operation/.test(c)) return 'Cadastro fechado no momento. Peça ao Calebe para abrir.';
    return 'Não consegui entrar (' + (c || 'erro') + ').';
  }

  window.Nuvem = {
    disponivel: () => !!(FB && window.FIREBASE_CONFIG),
    iniciar() {
      app = FB.initializeApp(window.FIREBASE_CONFIG);
      auth = FB.getAuth(app);
      db = FB.initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: FB.memoryLocalCache() });
      window.addEventListener('online', () => agendarEnvio(500));
    },
    aoMudarUsuario: (cb) => FB.onAuthStateChanged(auth, cb),
    async entrar(email, senha, lembrar) {
      try {
        await FB.setPersistence(auth, lembrar ? FB.browserLocalPersistence : FB.browserSessionPersistence);
        await FB.signInWithEmailAndPassword(auth, email.trim(), senha);
        return null;
      } catch (e) { return traduzir(e); }
    },
    async criarConta(email, senha, lembrar) {
      try {
        await FB.setPersistence(auth, lembrar ? FB.browserLocalPersistence : FB.browserSessionPersistence);
        await FB.createUserWithEmailAndPassword(auth, email.trim(), senha);
        return null;
      } catch (e) { return traduzir(e); }
    },
    async redefinirSenha(email) {
      try { await FB.sendPasswordResetEmail(auth, email.trim()); return null; } catch (e) { return traduzir(e); }
    },
    usuario: () => auth && auth.currentUser,
    /* liga a sincronização para um usuário. contexto: { documentos(), aplicar(chave, dado|null), aoMudarRemoto(), aoStatus(s) } */
    conectar(novoUid, contexto) {
      this.desconectar();
      uid = novoUid; ctx = contexto; prontos = {}; carregarSinc();
      mudarStatus(navigator.onLine === false ? 'offline' : 'conectando');
      ouvir();
    },
    desconectar() {
      desligar.forEach((f) => { try { f(); } catch (e) { /* já desligado */ } });
      desligar = []; clearTimeout(timer); uid = null; ctx = null; prontos = {};
    },
    async sair() { this.desconectar(); await FB.signOut(auth); },
    agendarEnvio: () => agendarEnvio(),
    enviarAgora: () => enviar(),
    status: () => status,
    pendentes() {
      if (!ctx) return 0;
      const l = ctx.documentos(); let n = 0;
      Object.keys(l).forEach((k) => { if (sinc[k] !== hash(l[k])) n++; });
      Object.keys(sinc).forEach((k) => { if (!(k in l)) n++; });
      return n;
    },
    erro: () => ultimoErro,
    hash
  };
})();

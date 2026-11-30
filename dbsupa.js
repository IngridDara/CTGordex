/* Camada de dados (Supabase) + login. Substitui o banco do Claude. */
const SB_URL = 'https://yubvhsigntiewifignzs.supabase.co';
const SB_KEY = 'sb_publishable_JSI0WitTjy7vvHv1_RmcFA_c3aYGsQw'; // chave pública: a proteção está nas regras (RLS) do banco
let sb = null, ROLE = null, EMAIL = null;
const DB_POLL_MS = 45000;

function mkDb() {
  const listeners = {};
  const timers = {};
  async function load(name) {
    const l = listeners[name]; if (!l) return;
    const view = name === 'alunos' && ROLE === 'recepcao';
    let q = sb.from(view ? 'alunos_recepcao' : 'docs').select('id,data');
    if (!view) q = q.eq('collection', name);
    const { data, error } = await q;
    if (error) { l.err && l.err(error); return; }
    l.cb({ docs: (data || []).map(r => ({ id: r.id, data: () => r.data })) });
  }
  function reload(name) { clearTimeout(timers[name]); timers[name] = setTimeout(() => load(name), 150); }
  sb.channel('docs-all').on('postgres_changes', { event: '*', schema: 'public', table: 'docs' }, p => {
    const c = (p.new && p.new.collection) || (p.old && p.old.collection); if (c) reload(c);
  }).subscribe();
  setInterval(() => Object.keys(listeners).forEach(load), DB_POLL_MS);
  const fail = e => { const x = new Error(e.message || 'erro'); x.code = e.code; throw x; };
  return {
    collection(name) {
      return {
        onSnapshot(cb, err) { listeners[name] = { cb, err }; load(name); },
        doc(id) {
          return {
            async set(data) { const { error } = await sb.from('docs').upsert({ collection: name, id, data, updated_at: new Date().toISOString() }); if (error) fail(error); reload(name); },
            async update(patch) {
              const { data, error } = await sb.rpc('merge_doc', { p_coll: name, p_id: id, p_patch: patch });
              if (error) fail(error);
              if (!data) { const x = new Error('documento não existe'); x.code = 'invalid_argument'; throw x; }
              reload(name);
            },
            async delete() { const { error } = await sb.from('docs').delete().eq('collection', name).eq('id', id); if (error) fail(error); reload(name); }
          };
        }
      };
    },
    markReady(name) { S.ready[name] = true; }
  };
}

async function bulkUpsert(rows, progress) {
  const now = new Date().toISOString();
  for (let i = 0; i < rows.length; i += 100) {
    const part = rows.slice(i, i + 100).map(r => Object.assign({ updated_at: now }, r));
    const { error } = await sb.from('docs').upsert(part);
    if (error) throw error;
    progress && progress(Math.min(i + 100, rows.length));
  }
}

function telaLogin(msg, mostrarForm) {
  let ov = document.getElementById('login-ov');
  if (!ov) { ov = h('div', { id: 'login-ov', style: 'position:fixed;inset:0;z-index:50;background:var(--bg,#111);display:flex;align-items:center;justify-content:center;padding:20px' }); document.body.append(ov); }
  ov.replaceChildren();
  const em = h('input', { type: 'email', placeholder: 'E-mail', autocomplete: 'username', style: 'width:100%' });
  const pw = h('input', { type: 'password', placeholder: 'Senha', autocomplete: 'current-password', style: 'width:100%' });
  const err = h('div', { class: 'note', style: 'color:#e5484d;min-height:18px' }, msg || '');
  const entrar = async () => {
    err.textContent = ''; btn.disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email: em.value.trim(), password: pw.value });
    btn.disabled = false;
    if (error) { err.textContent = 'E-mail ou senha incorretos.'; return; }
    iniciarSessao();
  };
  const btn = h('button', { class: 'btn pri big', onclick: entrar }, 'Entrar');
  pw.addEventListener('keydown', e => { if (e.key === 'Enter') entrar(); });
  const sair = h('button', { class: 'btn', onclick: async () => { await sb.auth.signOut(); location.reload(); } }, 'Sair');
  ov.append(h('div', { class: 'card', style: 'width:100%;max-width:360px;display:flex;flex-direction:column;gap:12px' },
    h('div', { style: 'text-align:center' }, h('img', { src: 'logo.png', alt: 'Gordex', style: 'height:64px' }), h('h2', null, 'Gordex Studio')),
    mostrarForm ? [em, pw, err, btn] : [h('p', null, msg), sair]));
}

async function iniciarSessao() {
  if (!window.supabase) { telaLogin('Não foi possível carregar o sistema. Verifique a internet.', false); return; }
  if (!sb) sb = window.supabase.createClient(SB_URL, SB_KEY);
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { telaLogin('', true); return; }
  EMAIL = session.user.email;
  const { data: perfil, error } = await sb.from('perfis').select('papel').maybeSingle();
  if (error || !perfil) { telaLogin('O e-mail ' + EMAIL + ' não tem permissão de acesso. Fale com a administração.', false); return; }
  ROLE = perfil.papel;
  const ov = document.getElementById('login-ov'); if (ov) ov.remove();
  if (!document.getElementById('btn-sair')) {
    const b = h('button', { id: 'btn-sair', class: 'btn sm', style: 'margin-left:10px', onclick: async () => { await sb.auth.signOut(); location.reload(); } }, 'Sair');
    $('#dbchip').after(b);
  }
  if (ROLE === 'recepcao') {
    document.querySelectorAll('#nav a').forEach(a => { if (a.dataset.r !== 'checkin') a.style.display = 'none'; });
    window.addEventListener('hashchange', () => { if (location.hash !== '#checkin') location.hash = '#checkin'; });
    if (location.hash !== '#checkin') location.hash = '#checkin';
  }
  db = mkDb();
  const visiveis = ROLE === 'admin' ? Object.keys(KIND) : ['alunos', 'planos', 'turmas', 'produtos', 'presencas'];
  Object.keys(KIND).forEach(k => { if (visiveis.includes(k)) subscribe(k); else { S.ready[k] = true; } });
  setTimeout(() => { if (!allReady()) { setChip('bad'); toast('Os dados demoram a responder. Verifique a conexão.', 'bad'); } }, 10000);
}

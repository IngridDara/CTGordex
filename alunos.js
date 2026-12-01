'use strict';

/* ===== ajudantes de exibição ===== */
const isMenor = a => (a.nascimento ? idade(a.nascimento) < 18 : !!a.menor);
function primeiroFone(txt) { const m = (txt || '').match(/(?:\+?55\s?)?\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}/); return m ? m[0].replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '') : ''; }
const respTexto = a => [a.responsavelNome ? a.responsavelNome + (a.responsavelParentesco ? ' (' + a.responsavelParentesco + ')' : '') : '', a.responsavelTelefone ? fone(a.responsavelTelefone) : '', a.responsavel || ''].filter(Boolean).join(' · ');
const temMod = (a, k) => (a.modalidades || []).some(m => norm(m).includes(k));
function modPills(a) {
  const k = temMod(a, 'kick'), j = temMod(a, 'jiu'), p = temMod(a, 'personal');
  const out = [];
  if (k && j) out.push(pill('Kickboxing + Jiu-Jitsu', 'red'));
  else { if (k) out.push(pill('Kickboxing', 'mut')); if (j) out.push(pill('Jiu-Jitsu', 'mut')); }
  if (p) out.push(pill('Personal', 'mut'));
  return out.length ? out.flatMap(x => [x, ' ']) : ['—'];
}
const faixaNome = g => (!g ? '' : /inici/i.test(g) ? 'Iniciante' : g.replace(/^Iniciante - sem graduação,\s*/i, ''));
function faixaTxt(a) {
  const k = temMod(a, 'kick') ? faixaNome(a.gradKick) : '', j = temMod(a, 'jiu') ? faixaNome(a.gradJJ) : '';
  if (k && j) return 'Kick: ' + k + ' · Jiu: ' + j;
  return k || j || faixaNome(a.gradKick) || faixaNome(a.gradJJ) || '—';
}
function tempoCasa(a) {
  if (!a.dataInicio) return '—';
  const d = new Date(a.dataInicio + 'T12:00:00'), n = new Date();
  let m = (n.getFullYear() - d.getFullYear()) * 12 + n.getMonth() - d.getMonth(); if (n.getDate() < d.getDate()) m--;
  if (m < 0) return 'começa ' + fmtDate(a.dataInicio);
  if (m < 1) return 'menos de 1 mês';
  const y = Math.floor(m / 12), r = m % 12;
  const ys = y ? y + (y > 1 ? ' anos' : ' ano') : '', ms = r ? r + (r > 1 ? ' meses' : ' mês') : '';
  return [ys, ms].filter(Boolean).join(' e ');
}
const anivDM = a => (a.nascimento ? a.nascimento.slice(8, 10) + '/' + a.nascimento.slice(5, 7) : '');
const anivNoMes = a => a.nascimento && a.nascimento.slice(5, 7) === curMonth().slice(5, 7);
const zapLink = (a, txt) => { const d = (a.celular || '').replace(/\D/g, ''); return d.length >= 10 ? h('a', { href: 'https://wa.me/55' + d, target: '_blank', rel: 'noopener', style: 'color:var(--red)' }, txt || 'WhatsApp') : null; };

/* ===== Painel ===== */
function receberMensalidade() {
  const mk = curMonth();
  const body = h('div', { style: 'display:flex;flex-direction:column;gap:10px' }, h('div', { class: 'note' }, 'Busque o aluno para abrir a cobrança de ' + monthLabel(mk) + '.'),
    alunoPicker(al => {
      const its = pagItens(mk).filter(i => i.alunoId === al.id && i.status !== 'cancelado').sort((x, y) => (x.status === 'pago') - (y.status === 'pago'));
      if (!its.length) { toast(al.nome + ' não tem cobrança em ' + monthLabel(mk) + '. Veja a tela Pagamentos.', 'bad'); return; }
      mm.close(); abrirCobranca(mk, its[0].key);
    }));
  const mm = openModal('Receber mensalidade', body, { actions: [{ label: 'Fechar' }] });
}
const atalho = (titulo, sub, acao) => { const at = { class: 'chip', style: 'min-width:170px;text-decoration:none;color:inherit;display:block' }; if (typeof acao === 'string') at.href = acao; else at.onclick = acao; return h(typeof acao === 'string' ? 'a' : 'button', at, h('b', null, titulo), h('span', null, sub)); };
VIEWS.painel = function (root) {
  const box = h('div', { style: 'display:flex;flex-direction:column;gap:18px' });
  root.append(h('div', { class: 'head' }, h('h1', null, 'Painel')), box);
  return () => {
    box.replaceChildren();
    const t = todayISO();
    if (S.ready.alunos && !S.alunos.length) box.append(importCallout());
    const ativos = S.alunos.filter(a => a.status === 'ativo');
    const hoje = presList().filter(p => p.data === t).sort((a, b) => (b.hora || '').localeCompare(a.hora || ''));
    const aniv = S.alunos.filter(x => x.status !== 'inativo' && anivNoMes(x)).sort((x, y) => x.nascimento.slice(8, 10) - y.nascimento.slice(8, 10));
    box.append(h('div', { class: 'tiles' },
      tile('Alunos ativos', ativos.length, `${S.alunos.filter(a => statusEfetivo(a) === 'pausado').length} pausados · ${S.alunos.filter(a => a.status === 'pre-cadastro').length} pré-cadastros`),
      tile('Presenças hoje', hoje.length, DIAS[new Date().getDay()]),
      tile('Aniversariantes do mês', aniv.length, MESES[+curMonth().slice(5, 7) - 1]),
      tile('Cadastros incompletos', S.alunos.filter(a => a.status !== 'inativo' && calcPend(a).length).length, 'com dados faltando')));
    box.append(h('div', { class: 'card' }, h('h2', null, 'Ações rápidas'), h('div', { class: 'chips' },
      atalho('Check-in', 'registrar presença', '#checkin'),
      atalho('Vender produto', 'bebidas, uniforme, equipamentos', () => abrirVenda()),
      atalho('Receber mensalidade', 'abrir a cobrança do aluno', receberMensalidade),
      atalho('Novo aluno', 'cadastrar', () => abrirAluno(null)),
      atalho('Despesas e contas', 'lançar, pagar aluguel e IPTU', '#despesas'),
      atalho('Agendar personal', 'grade da semana', '#personal'),
      atalho('⚙ Configurações', 'taxas, professores, planos, aulas', '#config'))));

    const k = curMonth(), itens = pagItens(k).filter(i => i.status !== 'cancelado');
    const alertas = [];
    const atr = []; for (const mk in S.pagamentos) for (const it of Object.values(S.pagamentos[mk])) if (pagStatus(it) === 'atrasado') atr.push(it);
    if (atr.length) alertas.push(['Mensalidades em atraso', atr.length, '#pagamentos']);
    const em5 = itens.filter(i => pagStatus(i) === 'pendente' && i.vencimento <= iso(new Date(Date.now() + 5 * 864e5))).length;
    if (em5) alertas.push(['Mensalidades vencendo em até 5 dias', em5, '#pagamentos']);
    const contas = S.lancamentos.filter(l => l.tipo === 'despesa' && l.pago === false && (l.vencimento || l.data) <= iso(new Date(Date.now() + 5 * 864e5))).length;
    if (contas) alertas.push(['Contas a pagar vencidas ou vencendo em até 5 dias', contas, '#despesas']);
    const fixPend = lancMes(k, 'despesa').filter(x => x.l.recorrente && !((S.fixas[k] || {})[x.l.id] || {}).pago).length;
    if (fixPend) alertas.push(['Despesas fixas do mês ainda não pagas', fixPend, '#despesas']);
    const pre = S.alunos.filter(a => a.status === 'pre-cadastro').length;
    if (pre) alertas.push(['Pré-cadastros para aprovar', pre, '#alunos']);
    const inc = S.alunos.filter(a => a.status === 'ativo' && calcPend(a).length).length;
    if (inc) alertas.push(['Alunos ativos com cadastro incompleto', inc, '#pendencias']);
    const baixo = S.produtos.filter(p => p.ativo !== false && p.minimo > 0 && p.estoque <= p.minimo).length;
    if (baixo) alertas.push(['Produtos com estoque baixo', baixo, '#produtos']);
    if (presList().length) {
      const ult = {}; presList().forEach(p => { if (!ult[p.alunoId] || ult[p.alunoId] < p.data) ult[p.alunoId] = p.data; });
      const lim = iso(new Date(Date.now() - 30 * 864e5));
      const sumidos = ativos.filter(a => (a.dataInicio || '0') < lim && (!ult[a.id] || ult[a.id] < lim)).length;
      if (sumidos) alertas.push(['Ativos sem treinar há mais de 30 dias', sumidos, '#checkin']);
    }
    /* Lembretes: contas a pagar e pendências para resolver */
    const abertas = S.lancamentos.filter(l => l.tipo === 'despesa' && l.pago === false && !l.recorrente).sort((x, y) => (x.vencimento || x.data || '').localeCompare(y.vencimento || y.data || ''));
    const fixasAbertas = lancMes(k, 'despesa').filter(x => x.l.recorrente && !((S.fixas[k] || {})[x.l.id] || {}).pago);
    const totAbertas = abertas.reduce((t, l) => t + (+l.valor || 0), 0) + fixasAbertas.reduce((t, x) => t + x.valor, 0);
    const pendDesp = S.lancamentos.filter(l => l.tipo === 'despesa' && /PENDENTE DE DESCRI|CONFIRMAR COM/i.test(l.descricao || ''));
    const comConferir = S.alunos.filter(a => a.status !== 'inativo' && (a.verificar || []).length).length;
    const preCad = S.alunos.filter(a => a.status === 'pre-cadastro').length;
    const incAtivos = S.alunos.filter(a => a.status === 'ativo' && calcPend(a).length).length;
    const linha = (txt, valor, href, tom) => h('div', { class: 'it' }, h('a', { href, style: 'color:inherit' }, txt), valor != null ? pill(String(valor), tom || 'warn') : null);
    const cardLemb = h('div', { class: 'card', style: 'grid-column:1/-1' }, h('h2', null, 'Lembretes'),
      h('div', { class: 'cols' },
        h('div', null, h('div', { class: 'note' }, 'Contas a pagar' + (totAbertas ? ' · total ' + brl(totAbertas) : '')),
          h('div', { class: 'list' }, abertas.slice(0, 6).map(l => linha((l.descricao || 'Despesa') + ' · vence ' + fmtDate(l.vencimento || l.data), brl(l.valor), '#despesas', (l.vencimento || l.data) < hoje ? 'bad' : 'warn'))
            .concat(fixasAbertas.map(x => linha(x.l.descricao + ' (fixa do mês)', brl(x.valor), '#despesas')))
            .concat(!abertas.length && !fixasAbertas.length ? [h('div', { class: 'empty' }, 'Nenhuma conta em aberto.')] : []))),
        h('div', null, h('div', { class: 'note' }, 'Pendências para resolver'),
          h('div', { class: 'list' },
            pendDesp.length ? linha('Despesas para descrever ou confirmar', pendDesp.length, '#despesas') : null,
            comConferir ? linha('Alunos com algo a conferir', comConferir, '#pendencias') : null,
            preCad ? linha('Pré-cadastros para identificar', preCad, '#alunos') : null,
            incAtivos ? linha('Alunos ativos com cadastro incompleto', incAtivos, '#pendencias') : null,
            atr.length ? linha('Mensalidades em atraso', atr.length, '#pagamentos', 'bad') : null,
            !pendDesp.length && !comConferir && !preCad && !incAtivos && !atr.length ? h('div', { class: 'empty' }, 'Nada pendente.') : null))));
    const cardAl = h('div', { class: 'card' }, h('h2', null, 'Atenção'));
    if (alertas.length) cardAl.append(h('div', { class: 'list' }, alertas.map(x => h('div', { class: 'it' }, h('a', { href: x[2], style: 'color:inherit' }, x[0]), pill(String(x[1]), 'warn')))));
    else cardAl.append(h('div', { class: 'empty' }, 'Nada pendente por enquanto.'));
    const cardHoje = h('div', { class: 'card' }, h('h2', null, 'Presenças de hoje', h('a', { href: '#checkin', class: 'note' }, 'fazer check-in')));
    if (hoje.length) cardHoje.append(h('div', { class: 'list' }, hoje.slice(0, 6).map(p => h('div', { class: 'it' }, h('span', null, (M.aluno[p.alunoId] || {}).nome || p.alunoId), h('span', { class: 'note' }, (p.hora || '') + ' · ' + (p.turmaId === 'personal' ? 'Personal' : turmaNome(M.turma[p.turmaId])))))), h('div', { class: 'note' }, hoje.length + ' presença(s) hoje'));
    else cardHoje.append(h('div', { class: 'empty' }, 'Nenhuma presença registrada hoje.'));
    const cardAniv = h('div', { class: 'card' }, h('h2', null, 'Aniversariantes de ' + MESES[+curMonth().slice(5, 7) - 1], h('a', { href: '#alunos', class: 'note' }, 'ver alunos')));
    if (aniv.length) cardAniv.append(h('div', { class: 'list' }, aniv.slice(0, 12).map(x => h('div', { class: 'it' }, h('span', null, anivDM(x) + ' · ' + x.nome, x.nascimento.slice(5, 10) === t.slice(5, 10) ? h('span', null, ' ', pill('hoje! 🎂', 'warn')) : null), (() => { const lk = linkParabens(x); return lk ? h('a', { class: 'btn sm', href: lk, target: '_blank', rel: 'noopener' }, 'Dar parabéns') : h('span', { class: 'note' }, 'sem celular'); })()))), aniv.length > 12 ? h('div', { class: 'note' }, '+ ' + (aniv.length - 12) + ' outros') : '');
    else cardAniv.append(h('div', { class: 'empty' }, 'Nenhum aniversariante neste mês.'));
    box.append(cardLemb, h('div', { class: 'cols' }, cardAl, cardHoje, cardAniv));
  };
};

/* ===== Alunos ===== */
VIEWS.alunos = function (root) {
  const f = { q: '', status: '', mod: '', pend: false, aniv: false, menor: false, prof: '' };
  const q = h('input', { type: 'search', placeholder: 'Buscar por nome, CPF ou celular', oninput: e => { f.q = e.target.value; render(); } });
  const st = sel([['', 'Todos (menos inativos)'], ...STATUS], '', { onchange: e => { f.status = e.target.value; render(); } });
  const md = sel([['', 'Todas as modalidades'], ['Kickboxing', 'Kickboxing'], ['Jiu', 'Jiu-Jitsu'], ['Ambas', 'Kickboxing + Jiu-Jitsu (2 modalidades)'], ['Personal', 'Personal']], '', { onchange: e => { f.mod = e.target.value; render(); } });
  const pf = sel([['', 'Todos os professores'], ...cfg().professores.map(p => [p, 'Prof. ' + p]), ['_sem', 'Sem professor definido']], '', { onchange: e => { f.prof = e.target.value; render(); } });
  const pe = h('input', { type: 'checkbox', onchange: e => { f.pend = e.target.checked; render(); } });
  const me = h('input', { type: 'checkbox', onchange: e => { f.menor = e.target.checked; render(); } });
  const av = h('input', { type: 'checkbox', onchange: e => { f.aniv = e.target.checked; render(); } });
  const info = h('span', { class: 'note' });
  const wrap = h('div', { class: 'tw' });
  root.append(
    h('div', { class: 'head' }, h('h1', null, 'Alunos'), h('div', { class: 'tools' }, q, st, md, pf, h('label', { class: 'note', style: 'display:flex;gap:6px;align-items:center' }, pe, 'só com pendências'), h('label', { class: 'note', style: 'display:flex;gap:6px;align-items:center' }, av, 'aniversariantes do mês'), h('label', { class: 'note', style: 'display:flex;gap:6px;align-items:center' }, me, 'só menores de idade'), h('button', { class: 'btn pri', onclick: () => abrirAluno(null) }, '+ Novo aluno'))),
    h('div', { class: 'card' }, info, wrap));
  function render() {
    const t = norm(f.q), d = f.q.replace(/\D/g, '');
    const list = S.alunos.filter(a => {
      if (t && !(norm(a.nome).includes(t) || (d.length >= 3 && ((a.cpf || '').includes(d) || (a.celular || '').includes(d))))) return false;
      if (f.status ? statusEfetivo(a) !== f.status : a.status === 'inativo') return false;
      if (f.mod === 'Ambas') { if (!(temMod(a, 'kick') && temMod(a, 'jiu'))) return false; }
      else if (f.mod && !temMod(a, norm(f.mod))) return false;
      if (f.aniv && !anivNoMes(a)) return false;
      if (f.menor && !isMenor(a)) return false;
      if (f.prof === '_sem' ? (a.professores || []).length : f.prof && !(a.professores || []).includes(f.prof)) return false;
      if (f.pend && !calcPend(a).length) return false;
      return true;
    }).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    info.textContent = list.length + ' de ' + S.alunos.length + ' aluno(s)';
    wrap.replaceChildren();
    if (!list.length) { wrap.append(h('div', { class: 'empty' }, S.alunos.length ? 'Nenhum aluno com esses filtros.' : 'Nenhum aluno cadastrado ainda.')); return; }
    const dev = devedores();
    if (f.menor) {
      wrap.append(h('table', { class: 'tbl' },
        h('thead', null, h('tr', null, ['Aluno', 'Idade', 'Nascimento', 'Responsável (pais)', 'Contato de emergência', 'Celular do aluno', 'Situação', 'Cadastro'].map(c => h('th', null, c)))),
        h('tbody', null, list.map(a => { const tel = primeiroFone(a.responsavelTelefone || a.responsavel); return h('tr', { class: 'click' + (dev.has(a.id) ? ' dev' : ''), title: dev.has(a.id) ? 'Mensalidade em aberto' : null, onclick: () => abrirAluno(a.id) },
          h('td', null, a.nome), h('td', null, a.nascimento ? idade(a.nascimento) + ' anos' : '—'), h('td', { class: 'mut' }, fmtDate(a.nascimento)),
          h('td', { onclick: e => e.stopPropagation() }, respTexto(a) || pill('sem responsável', 'warn'), tel ? h('div', null, zapLink({ celular: tel }, 'WhatsApp do responsável')) : null),
          h('td', { class: 'mut' }, a.emergencia || '—'), h('td', { class: 'mut' }, fone(a.celular)), h('td', null, statusPill(a)),
          h('td', null, calcPend(a).length ? pill(calcPend(a).length + ' pendência(s)', 'warn') : pill('completo', 'ok'))); }))));
      return;
    }
    const planoOpts = [['', '— sem plano —']].concat(S.planos.filter(p => p.ativo !== false && p.tipo === 'mensalidade').sort((x, y) => (x.ordem || 0) - (y.ordem || 0)).map(p => [p.id, p.nome + ' · ' + brl(p.valor)]));
    const avatar = x => h('span', { class: 'av' }, x.foto ? h('img', { src: x.foto, alt: '' }) : (x.nome || '?').trim().charAt(0).toUpperCase());
    const dias = [['', '—']].concat(Array.from({ length: 31 }, (_, i) => [String(i + 1), String(i + 1)]));
    wrap.append(h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, ['Nome', 'Situação', 'Modalidade', 'Faixa', 'Plano', 'Valor (R$)', 'Venc.', 'Cadastro'].map(c => h('th', null, c)))),
      h('tbody', null, list.map(a => h('tr', { class: 'click' + (dev.has(a.id) ? ' dev' : ''), title: dev.has(a.id) ? 'Mensalidade em aberto' : null, onclick: () => abrirAluno(a.id) },
        h('td', null, avatar(a), a.nome, isMenor(a) ? h('span', { style: 'margin-left:6px' }, pill('menor', 'mut')) : null, a.turmaParceiro ? h('span', { style: 'margin-left:6px' }, pill('parceiro', 'mut')) : null),
        h('td', { onclick: e => e.stopPropagation() }, sel(STATUS, a.status, { onchange: e => act(patch('alunos', a.id, { status: e.target.value }), a.nome + ': ' + (STATUS.find(x => x[0] === e.target.value) || [])[1]) }), statusEfetivo(a) === 'pausado' && a.status === 'ativo' ? h('div', { class: 'note' }, 'em pausa agora') : null),
        h('td', null, modPills(a)),
        h('td', { class: 'mut' }, faixaTxt(a)),
        h('td', { onclick: e => e.stopPropagation() }, sel(planoOpts, a.planoId || '', { style: 'max-width:200px', title: 'Plano', onchange: e => mudarPlano(a, e.target.value) }), condDe(a) !== 'normal' ? h('div', null, pill(condDe(a) === 'desconto' ? 'Desconto ' + (a.descontoPct || 0) + '%' : condDe(a) === 'bolsista' ? 'Bolsista' : 'Isento', condDe(a) === 'desconto' ? 'warn' : 'mut')) : null),
        h('td', { class: 'r', onclick: e => e.stopPropagation() }, h('input', { type: 'text', inputmode: 'decimal', value: valorMensal(a) ? String(valorMensal(a)).replace('.', ',') : '', placeholder: '—', style: 'width:78px;text-align:right', title: 'Valor da mensalidade deste aluno. Apague para voltar ao valor do plano.', onchange: e => mudarValor(a, e.target.value) })),
        h('td', { onclick: e => e.stopPropagation() }, sel(dias, a.vencimentoDia || '', { style: 'width:64px', title: 'Dia do vencimento', onchange: e => mudarVencimento(a, e.target.value) })),
        h('td', null, calcPend(a).length ? pill(calcPend(a).length + ' pendência(s)', 'warn') : pill('completo', 'ok')))))));
  }
  return render;
};

async function mudarPlano(a, id) {
  const o = Object.assign({}, a, { planoId: id || null });
  o.pendencias = calcPend(o);
  const r = await act(patch('alunos', a.id, { planoId: id || null, pendencias: o.pendencias }), a.nome + ': plano ' + ((M.plano[id] || {}).nome || 'removido'));
  if (r !== false) { M.aluno[a.id] = o; await sincronizaCobranca(o); }
}
async function mudarValor(a, txt) {
  const t = String(txt).trim().replace(/[^0-9,.]/g, '').replace(',', '.'), v = t === '' ? null : +t;
  if (v !== null && !(v >= 0)) { toast('Valor inválido.', 'bad'); return; }
  const o = Object.assign({}, a, { valorEspecial: v });
  o.pendencias = calcPend(o);
  const r = await act(patch('alunos', a.id, { valorEspecial: v, pendencias: o.pendencias }), a.nome + ': ' + (v === null ? 'valor do plano' : 'valor ' + brl(v)));
  if (r !== false) { M.aluno[a.id] = o; await sincronizaCobranca(o); }
}
async function mudarVencimento(a, v) {
  const dia = v ? +v : undefined;
  const r = await act(patch('alunos', a.id, { vencimentoDia: dia === undefined ? null : dia }), 'Vencimento de ' + a.nome + (dia ? ': dia ' + dia : ' removido'));
  if (r === false || !dia) return;
  const mk = curMonth(), it = (S.pagamentos[mk] || {})[a.id];
  if (it && it.status === 'pendente') await act(putItem('pagamentos', mk, a.id, Object.assign(itemSemKey(Object.assign({}, it)), { vencimento: vencimentoISO(Object.assign({}, a, { vencimentoDia: dia }), mk) })));
}
function novoAlunoId() {
  let max = 0; S.alunos.forEach(a => { const n = parseInt(String(a.id).slice(1), 10); if (!isNaN(n) && n > max) max = n; });
  return 'a' + String(max + 1).padStart(3, '0');
}
const ALUNO_SEC = [
  ['Dados pessoais', [['foto', 'Foto do aluno', 'foto', 'wide'], ['nome', 'Nome completo', 'text'], ['cpf', 'CPF', 'text'], ['nascimento', 'Aniversário (data de nascimento)', 'date'], ['genero', 'Gênero', 'select', ['', 'Feminino', 'Masculino', 'Outro']], ['celular', 'Celular', 'text'], ['email', 'E-mail', 'text'], ['instagram', 'Instagram', 'text'], ['endereco', 'Endereço', 'text', 'wide']]],
  ['Contatos', [['emergencia', 'Contato de emergência (nome e telefone)', 'text', 'wide'], ['responsavelNome', 'Responsável legal (menor de 18) — nome', 'text'], ['responsavelParentesco', 'Parentesco', 'text'], ['responsavelCpf', 'CPF do responsável', 'text'], ['responsavelTelefone', 'Telefone do responsável', 'text'], ['responsavelEmail', 'E-mail do responsável', 'text'], ['responsavel', 'Dados dos pais/responsáveis (texto original do formulário)', 'text', 'wide']]],
  ['Treino', [['modalidades', 'Modalidades (marque as duas para o pacote de 2 modalidades)', 'multi', ['Kickboxing', 'Jiu-Jitsu', 'Personal Fight'], 'wide'], ['professores', 'Professor(es) das aulas do aluno (base da comissão)', 'multi', () => cfg().professores, 'wide'], ['frequencia', 'Frequência por semana', 'select', ['', '1', '2', '3', '4', '5']], ['periodos', 'Período preferido', 'multi', ['manhã', 'tarde', 'noite']], ['gradKick', 'Faixa no kickboxing', 'text'], ['gradJJ', 'Faixa no jiu-jitsu', 'text'], ['turmaParceiro', 'Aluno da turma do parceiro (jiu-jitsu)', 'check'], ['motivacao', 'Objetivos', 'multi', OBJ, 'wide'], ['atividadesAnteriores', 'Atividades anteriores', 'text', 'wide']]],
  ['Plano e cobrança', [['status', 'Situação', 'status'], ['dataInicio', 'Início na academia', 'date'], ['planoId', 'Plano', 'plano'], ['valorEspecial', 'Valor da mensalidade (R$/mês) — bolsista: deixe vazio se não paga nada', 'number'], ['condicao', 'Condição de pagamento', 'cond'], ['descontoPct', 'Desconto (%) — só se tiver desconto', 'number'], ['motivoCondicao', 'Motivo da bolsa, isenção ou desconto', 'text', 'wide'], ['planoCasal', 'Plano casal', 'check'], ['vencimentoDia', 'Dia do vencimento', 'select', [''].concat(Array.from({ length: 31 }, (_, i) => String(i + 1)))], ['formasPagamento', 'Forma de pagamento preferida', 'multi', FORMAS, 'wide'], ['pagadorNome', 'Responsável pelo pagamento (se não for o aluno)', 'text', 'wide'], ['pagadorParentesco', 'Parentesco / relação (mãe, pai, empresa…)', 'text'], ['pagadorCpf', 'CPF ou CNPJ de quem paga', 'text'], ['pagadorEmail', 'E-mail de quem paga (o da assinatura no cartão)', 'text'], ['pagadorContato', 'Telefone ou outro contato de quem paga', 'text']]],
  ['Saúde', [['convenio', 'Convênio médico', 'tri'], ['fumante', 'Fumante', 'tri'], ['cirurgia', 'Já fez cirurgia', 'tri'], ['cirurgiaDesc', 'Qual cirurgia', 'text', 'wide'], ['saudeProblemas', 'Problemas de saúde (separe por vírgula)', 'csv', null, 'wide'], ['saudeRestricoes', 'Dores, lesões ou restrições (separe por vírgula)', 'csv', null, 'wide'], ['observacoes', 'Observações', 'textarea', null, 'wide'], ['usoImagem', 'Autoriza uso de imagem', 'tri']]],
];
function mkField(a, def, F) {
  const [name, label, type, extra, wide] = def;
  const w = type === 'select' || type === 'multi' || type === 'csv' || type === 'textarea' ? (wide || (type === 'multi' || type === 'textarea' || type === 'csv' ? 'wide' : '')) : (extra === 'wide' ? 'wide' : '');
  const cls = (extra === 'wide' || wide === 'wide') ? 'wide' : '';
  const v = a[name];
  let el;
  if (type === 'foto') {
    let atual = v || null; const prev = h('div', { class: 'av big' });
    const pinta = () => { prev.replaceChildren(atual ? h('img', { src: atual, alt: '' }) : (a.nome || '?').trim().charAt(0).toUpperCase()); };
    pinta();
    const inp = h('input', { type: 'file', accept: 'image/*', onchange: e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => { const im = new Image(); im.onload = () => {
        const S0 = 256, c = document.createElement('canvas'); c.width = c.height = S0; const g = c.getContext('2d');
        const m = Math.min(im.width, im.height), sx = (im.width - m) / 2, sy = (im.height - m) / 2;
        g.drawImage(im, sx, sy, m, m, 0, 0, S0, S0); atual = c.toDataURL('image/jpeg', 0.72); pinta(); };
        im.onerror = () => toast('Não consegui abrir essa imagem.', 'bad'); im.src = rd.result; };
      rd.readAsDataURL(f); } });
    const rem = h('button', { class: 'btn sm', type: 'button', onclick: () => { atual = null; inp.value = ''; pinta(); } }, 'Remover foto');
    F[name] = () => atual || undefined;
    return h('div', { class: 'f wide', style: 'display:flex;align-items:center;gap:14px' }, prev, h('div', { style: 'display:flex;flex-direction:column;gap:6px' }, h('span', { style: 'font-size:13px;color:var(--muted)' }, label + ' (recortada em quadrado e reduzida automaticamente)'), inp, rem));
  }
  if (type === 'text') { el = h('input', { type: 'text', value: v == null ? '' : v }); F[name] = () => el.value.trim() || undefined; return fld(label, el, cls); }
  if (type === 'date') { el = h('input', { type: 'date', value: v || '' }); F[name] = () => el.value || undefined; return fld(label, el, cls); }
  if (type === 'number') { el = h('input', { type: 'number', step: '0.01', min: '0', value: v || '' }); F[name] = () => (el.value ? num(el.value) : undefined); return fld(label, el, cls); }
  if (type === 'textarea') { el = h('textarea', { value: v || '' }); F[name] = () => el.value.trim() || undefined; return fld(label, el, 'wide'); }
  if (type === 'csv') { el = h('input', { type: 'text', value: (v || []).join(', ') }); F[name] = () => { const r = el.value.split(',').map(x => x.trim()).filter(Boolean); return r.length ? r : undefined; }; return fld(label, el, 'wide'); }
  if (type === 'select') {
    const opts = extra.slice(); if (v != null && !opts.includes(String(v))) opts.push(String(v));
    el = sel(opts.map(o => [o, o || '—']), v == null ? '' : v);
    F[name] = () => (el.value === '' ? undefined : (name === 'frequencia' || name === 'vencimentoDia') ? +el.value : el.value);
    return fld(label, el, cls);
  }
  if (type === 'status') { el = sel(STATUS, v || 'ativo'); F[name] = () => el.value; return fld(label, el, cls); }
  if (type === 'plano') {
    const ps = S.planos.filter(p => p.tipo === 'mensalidade').sort((x, y) => (x.ordem || 0) - (y.ordem || 0));
    el = sel([['', '— sem plano —'], ...ps.map(p => [p.id, `${p.nome} — ${brl(p.valor)}`])], v || '');
    F[name] = () => el.value || undefined; return fld(label, el, cls);
  }
  if (type === 'cond') { el = sel(CONDS, condDe(a)); F[name] = () => el.value; return fld(label, el, cls); }
  if (type === 'tri') { el = sel([['', '—'], ['Sim', 'Sim'], ['Não', 'Não']], v === true ? 'Sim' : v === false ? 'Não' : ''); F[name] = () => (el.value === 'Sim' ? true : el.value === 'Não' ? false : undefined); return fld(label, el, cls); }
  if (type === 'check') { el = h('input', { type: 'checkbox', checked: !!v }); F[name] = () => (el.checked ? true : undefined); return h('label', { class: 'ck ' + cls }, el, label); }
  if (type === 'multi') {
    const opts = (typeof extra === 'function' ? extra() : extra).slice(); (v || []).forEach(x => { if (!opts.includes(x)) opts.push(x); });
    const cks = opts.map(o => ({ o, el: h('input', { type: 'checkbox', checked: (v || []).includes(o) }) }));
    F[name] = () => { const r = cks.filter(c => c.el.checked).map(c => c.o); return r.length ? r : undefined; };
    return h('div', { class: 'f wide', style: 'display:flex;flex-direction:column;gap:2px' }, h('span', { style: 'font-size:13px;color:var(--muted)' }, label), h('div', { class: 'multi' }, cks.map(c => h('label', null, c.el, c.o))));
  }
}
function abrirAluno(id) {
  const novo = !id;
  const a0 = novo ? { status: 'ativo', dataInicio: todayISO(), pausas: [] } : Object.assign({}, M.aluno[id]);
  if (!novo && !M.aluno[id]) return;
  const F = {};
  const form = h('div', { style: 'display:flex;flex-direction:column;gap:14px' },
    ALUNO_SEC.map(([t, defs]) => h('fieldset', null, h('legend', null, t), h('div', { class: 'grid2' }, defs.map(d => mkField(a0, d, F))))));
  const pend = h('div', { class: 'note' });
  if (!novo && calcPend(a0).length) pend.append('Pendências no cadastro: ', calcPend(a0).map(p => pill(p, 'warn')).flatMap(x => [x, ' ']));
  const panels = h('div', { style: 'display:flex;flex-direction:column;gap:14px' });
  const body = h('div', { style: 'display:flex;flex-direction:column;gap:14px' }, pend, form, novo ? null : panels);
  const actions = [{ label: 'Cancelar' }];
  if (!novo) actions.push({ label: 'Excluir', cls: 'danger', stay: true, fn: () => { confirmBox('Excluir ' + a0.nome + '? Isto não pode ser desfeito. Para manter o histórico, prefira mudar a situação para Inativo.', 'Excluir', async () => { const ok = await act(del('alunos', id), 'Aluno excluído'); if (ok !== false) mm.close(); return ok; }); return false; } });
  actions.push({ label: 'Salvar', cls: 'pri', fn: async () => {
    const o = Object.assign({}, a0); delete o.id;
    for (const n in F) { const v = F[n](); if (v === undefined) delete o[n]; else o[n] = v; }
    if (!o.nome) { toast('Informe o nome do aluno.', 'bad'); return false; }
    if (o.cpf) o.cpf = o.cpf.replace(/\D/g, '');
    if (o.celular) o.celular = o.celular.replace(/\D/g, '');
    if (o.responsavelTelefone) o.responsavelTelefone = o.responsavelTelefone.replace(/\D/g, '');
    if (o.responsavelCpf) o.responsavelCpf = o.responsavelCpf.replace(/\D/g, '');
    if (o.pagadorCpf) o.pagadorCpf = o.pagadorCpf.replace(/\D/g, '');
    if (o.nascimento && idade(o.nascimento) < 18) o.menor = true; else delete o.menor;
    o.bolsista = o.condicao === 'bolsista' ? true : null;
    if (o.condicao !== 'desconto') o.descontoPct = null;
    if (o.condicao === 'desconto' && !(o.descontoPct > 0)) { toast('Informe o percentual de desconto.', 'bad'); return false; }
    o.pausas = o.pausas || [];
    o.pendencias = calcPend(o);
    if (novo && !o.cadastradoEm) o.cadastradoEm = todayISO();
    const nid = id || novoAlunoId();
    const r = await act(put('alunos', nid, o), 'Aluno salvo');
    if (r !== false) { M.aluno[nid] = Object.assign({ id: nid }, o); await sincronizaCobranca(Object.assign({ id: nid }, o)); }
    return r;
  } });
  const mm = openModal(novo ? 'Novo aluno' : a0.nome, body, { wide: true, sticky: true, actions });
  if (!novo) { renderPanelsAluno(panels, id); mm.onRefresh(() => renderPanelsAluno(panels, id)); }
}
function renderPanelsAluno(box, id) {
  const a = M.aluno[id]; if (!a) return;
  box.replaceChildren();
  // pausas
  const tipo = sel(['Férias', 'Pausa', 'Lesão', 'Viagem', 'Outro'], 'Férias');
  const de = h('input', { type: 'date', value: todayISO() }), ate = h('input', { type: 'date' }), mot = h('input', { type: 'text', placeholder: 'Motivo (opcional)' });
  const pausas = (a.pausas || []).slice().sort((x, y) => (y.de || '').localeCompare(x.de || ''));
  box.append(h('fieldset', null, h('legend', null, 'Pausas e férias'),
    pausas.length ? h('div', { class: 'list' }, pausas.map(p => h('div', { class: 'it' },
      h('span', null, pill(p.tipo || 'Pausa', 'warn'), ' ', fmtDate(p.de) + ' até ' + (p.ate ? fmtDate(p.ate) : 'sem data de volta'), p.motivo ? ' · ' + p.motivo : ''),
      h('span', { style: 'display:flex;gap:6px' },
        (!p.ate || p.ate >= todayISO()) ? h('button', { class: 'btn sm', onclick: () => act(patch('alunos', id, { pausas: a.pausas.map(x => (x.id === p.id ? Object.assign({}, x, { ate: todayISO() }) : x)) }), 'Pausa encerrada hoje') }, 'Encerrar hoje') : null,
        h('button', { class: 'btn sm danger', onclick: () => act(patch('alunos', id, { pausas: a.pausas.filter(x => x.id !== p.id) }), 'Removido') }, 'Remover'))))) : h('div', { class: 'note' }, 'Nenhuma pausa registrada.'),
    h('div', { class: 'grid2' }, fld('Tipo', tipo), fld('De', de), fld('Até (deixe vazio se não souber)', ate), fld('Motivo', mot)),
    h('div', null, h('button', { class: 'btn', onclick: () => { if (!de.value) { toast('Informe a data de início.', 'bad'); return; } act(patch('alunos', id, { pausas: (a.pausas || []).concat([{ id: uid(), tipo: tipo.value, de: de.value, ate: ate.value || null, motivo: mot.value.trim() || null }]) }), 'Pausa registrada'); } }, 'Adicionar pausa')),
    h('div', { class: 'note' }, 'Meses inteiros dentro de uma pausa não geram mensalidade.')));
  // pagamentos
  const rows = [];
  for (let i = 0; i < 12; i++) { const mk = addMonth(curMonth(), -i); const it = (S.pagamentos[mk] || {})[id]; if (it) rows.push([mk, it]); }
  box.append(h('fieldset', null, h('legend', null, 'Pagamentos (últimos 12 meses)'),
    rows.length ? h('div', { class: 'tw' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Mês', 'Vencimento', 'Valor', 'Pago em', 'Forma', 'Situação'].map(c => h('th', null, c)))),
      h('tbody', null, rows.map(([mk, it]) => h('tr', null, h('td', null, monthLabel(mk)), h('td', null, fmtDate(it.vencimento)), h('td', null, brl(it.valor)), h('td', { class: 'mut' }, fmtDate(it.pagoEm)), h('td', { class: 'mut' }, it.forma || ''), h('td', null, pagPill(pagStatus(it)))))))) : h('div', { class: 'note' }, 'Sem cobranças geradas para este aluno ainda.')));
  // frequência
  const ps = presList().filter(p => p.alunoId === id);
  const d30 = iso(new Date(Date.now() - 30 * 864e5)), d90 = iso(new Date(Date.now() - 90 * 864e5));
  const cont = {}; ps.forEach(p => { cont[p.turmaId] = (cont[p.turmaId] || 0) + 1; });
  const top = Object.entries(cont).sort((x, y) => y[1] - x[1]).slice(0, 3);
  const ult = ps.reduce((m, p) => (p.data > m ? p.data : m), '');
  box.append(h('fieldset', null, h('legend', null, 'Frequência'),
    ps.length ? h('div', { class: 'list' },
      h('div', { class: 'it' }, h('span', null, 'Presenças (30 dias / 90 dias / total)'), h('b', null, `${ps.filter(p => p.data >= d30).length} / ${ps.filter(p => p.data >= d90).length} / ${ps.length}`)),
      h('div', { class: 'it' }, h('span', null, 'Última presença'), h('b', null, fmtDate(ult))),
      top.map(([tid, n]) => h('div', { class: 'it' }, h('span', null, tid === 'personal' ? 'Personal' : turmaNome(M.turma[tid])), h('b', null, n + 'x')))) : h('div', { class: 'note' }, 'Ainda não há presenças registradas.')));
}

function importCallout() {
  return h('div', { class: 'callout' }, h('span', null, 'Ainda não há alunos no sistema. Importe os 84 cadastros que vieram do formulário.'), h('a', { class: 'btn pri', href: '#config', style: 'text-decoration:none' }, 'Ir para Configurações'));
}


/* ===== Pendências de cadastro: completar tudo numa tela ===== */
VIEWS.pendencias = function (root) {
  let campo = '', q = '';
  const CAMPOS = [['cpf', 'CPF'], ['nascimento', 'Nascimento'], ['celular', 'Celular'], ['emergencia', 'Emergência'], ['forma', 'Forma pgto'], ['venc', 'Vencimento'], ['plano', 'Plano'], ['resp', 'Responsável'], ['verif', 'Conferir']];
  const qual = p => /^Verificar/.test(p) ? 'verif' : /CPF/.test(p) ? 'cpf' : /nascimento/.test(p) ? 'nascimento' : /celular/i.test(p) ? 'celular' : /emerg/.test(p) ? 'emergencia' : /forma/.test(p) ? 'forma' : /vencimento/.test(p) ? 'venc' : /plano/.test(p) ? 'plano' : /respons/.test(p) ? 'resp' : null;
  const wrap = h('div', { class: 'tw' }), info = h('div', { class: 'note' });
  const fSel = sel([['', 'Todas as pendências']].concat(CAMPOS.map(c => [c[0], 'Falta: ' + c[1]])), '', { onchange: e => { campo = e.target.value; render(); } });
  const qIn = h('input', { type: 'search', placeholder: 'Buscar aluno', oninput: e => { q = e.target.value.toLowerCase(); render(); } });
  root.append(h('div', { class: 'head' }, h('h1', null, 'Pendências de cadastro'), h('div', { class: 'tools' }, qIn, fSel)), h('div', { class: 'card' }, info, wrap));
  async function salva(a, mud, extra) {
    const o = Object.assign({}, a, mud);
    const r = await act(patch('alunos', a.id, Object.assign({}, mud, { pendencias: calcPend(o) })), 'Salvo: ' + a.nome);
    if (r !== false) { M.aluno[a.id] = o; if (extra) await sincronizaCobranca(o); }
  }
  const txt = (a, key, ph, norm, valid) => h('input', { type: 'text', placeholder: ph, style: 'min-width:130px', onchange: e => {
    let v = e.target.value.trim(); if (!v) return; if (norm) v = norm(v);
    if (valid && !valid(v)) { toast('Valor inválido para ' + ph + '.', 'bad'); return; }
    salva(a, { [key]: v }); } });
  const digitos = v => v.replace(/\D/g, '');
  function celula(a, c, pend) {
    if (c === 'verif') { const v = a.verificar || []; return v.length ? h('div', null, v.map((t, i) => h('div', { class: 'note', style: 'min-width:220px' }, t + ' ', h('button', { class: 'btn ghost sm', onclick: () => salva(a, { verificar: v.filter((_, j) => j !== i) }) }, 'Resolvido')))) : h('span', { class: 'mut' }, '✓'); }
    if (!pend.some(p => qual(p) === c)) return h('span', { class: 'mut' }, '✓');
    if (c === 'cpf') return txt(a, 'cpf', 'CPF', digitos, v => cpfOk(v));
    if (c === 'celular') return txt(a, 'celular', 'Celular com DDD', digitos, v => [10, 11].includes(v.length));
    if (c === 'emergencia') return txt(a, 'emergencia', 'Nome e telefone');
    if (c === 'resp') return txt(a, 'responsavel', 'Nome e telefone');
    if (c === 'nascimento') return h('input', { type: 'date', onchange: e => e.target.value && salva(a, { nascimento: e.target.value, menor: idade(e.target.value) < 18 ? true : null }) });
    if (c === 'forma') return sel([['', 'escolher']].concat(MEIOS.filter(m => !/\(|Link|QR/.test(m)).concat(['Cartão de crédito', 'Cartão de débito'])), '', { onchange: e => e.target.value && salva(a, { formasPagamento: [e.target.value] }) });
    if (c === 'venc') return sel([['', 'dia']].concat(Array.from({ length: 31 }, (_, i) => [String(i + 1), String(i + 1)])), '', { onchange: e => e.target.value && salva(a, { vencimentoDia: +e.target.value }, true) });
    if (c === 'plano') return sel([['', 'escolher']].concat(S.planos.filter(p => p.ativo !== false && p.tipo === 'mensalidade').sort((x, y) => (x.ordem || 0) - (y.ordem || 0)).map(p => [p.id, p.nome + ' · ' + brl(p.valor)])), '', { onchange: e => e.target.value && salva(a, { planoId: e.target.value }, true) });
    return '';
  }
  function render() {
    const lista = S.alunos.filter(a => a.status !== 'inativo').map(a => [a, calcPend(a)]).filter(([a, p]) => p.length && (!campo || p.some(x => qual(x) === campo)) && (!q || (a.nome || '').toLowerCase().includes(q)))
      .sort((x, y) => y[1].length - x[1].length || (x[0].nome || '').localeCompare(y[0].nome || '', 'pt'));
    const tot = S.alunos.filter(a => a.status !== 'inativo' && calcPend(a).length).length;
    info.textContent = tot + ' aluno(s) com pendência. Preencha direto nos campos; só aparece campo onde falta dado e o ✓ marca o que já está completo.';
    wrap.replaceChildren();
    if (!lista.length) { wrap.append(h('div', { class: 'empty' }, S.ready.alunos ? 'Nenhuma pendência. Cadastros completos!' : 'Carregando…')); return; }
    wrap.append(h('table', { class: 'tbl' }, h('thead', null, h('tr', null, [['Aluno']].concat(CAMPOS).map(c => h('th', null, c[1] || c[0])))),
      h('tbody', null, lista.map(([a, p]) => h('tr', null, h('td', null, h('a', { href: '#alunos', onclick: e => { e.preventDefault(); abrirAluno(a.id); } }, a.nome), a.status === 'pre-cadastro' ? h('span', { style: 'margin-left:6px' }, pill('pré', 'mut')) : null), CAMPOS.map(c => h('td', null, celula(a, c[0], p))))))));
  }
  render();
  return render;
};

/* ===== Revisar: tudo o que precisa de conferência, numa tela só ===== */
VIEWS.revisar = function (root) {
  let mes = curMonth();
  const box = h('div');
  root.append(h('div', { class: 'head' }, h('h1', null, 'Revisar'), h('div', { class: 'tools' }, monthBar(() => mes, v => { mes = v; render(); }))), box);
  const sec = (titulo, nota, conteudo, n) => h('div', { class: 'card' }, h('h2', null, titulo + (n != null ? ' (' + n + ')' : '')), nota ? h('div', { class: 'note' }, nota) : null, conteudo);
  const tabela = (cols, linhas) => linhas.length ? h('div', { class: 'tw' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, cols.map(c => h('th', null, c)))),
    h('tbody', null, linhas.map(l => h('tr', { class: l.cls || 'click', onclick: l.fn }, l.cells.map(c => h('td', null, c))))))) : h('div', { class: 'empty' }, 'Nada a revisar aqui. ✓');
  const nomeProf = a => (a.professores || []).join(', ') || '—';
  function render() {
    box.replaceChildren();
    const ativos = S.alunos.filter(a => a.status === 'ativo').sort((x, y) => (x.nome || '').localeCompare(y.nome || '', 'pt'));
    const porAluno = {};
    pagItensTodos(mes).filter(i => i.status !== 'cancelado' && (i.tipo || 'mensalidade') === 'mensalidade').forEach(i => { (porAluno[i.alunoId] = porAluno[i.alunoId] || []).push(i); });
    let pagos = 0, isentos = 0; const falta = [];
    ativos.forEach(a => {
      const its = porAluno[a.id] || [];
      if (its.some(i => i.status === 'pago')) { pagos++; return; }
      if (its.length && its.every(i => i.status === 'isento') || (!its.length && isentoCond(a))) { isentos++; return; }
      const it = its[0];
      falta.push({ a, it, st: it ? (pagStatus(it) === 'atrasado' ? 'Atrasado' : 'A receber') : 'Sem cobrança no mês' });
    });
    box.append(sec('1. Quem ainda não pagou em ' + monthLabel(mes), pagos + ' ativos pagaram · ' + isentos + ' isentos/bolsistas/permuta · alunos pausados, inativos e pré-cadastros não entram aqui. Clique na linha para abrir a cobrança e registrar o pagamento.',
      tabela(['Aluno', 'Plano', 'Valor', 'Vencimento', 'Situação', 'Professor', ''], falta.map(({ a, it, st }) => ({
        fn: () => (it ? abrirCobranca(mes, it.key) : abrirAluno(a.id)),
        cells: [a.nome, (M.plano[a.planoId] || {}).nome || '— sem plano', brl(it ? it.valor : valorMensal(a)), it && it.vencimento ? fmtDate(it.vencimento) : '—', pill(st, st === 'Atrasado' ? 'bad' : st === 'A receber' ? 'warn' : 'red'), nomeProf(a), (it && (st === 'Atrasado' || st === 'A receber')) ? (() => { const lk = linkCobranca(a, it, mes); return lk ? h('a', { class: 'btn sm', href: lk, target: '_blank', rel: 'noopener', onclick: e => e.stopPropagation() }, 'Cobrar no WhatsApp') : h('span', { class: 'note' }, 'sem celular'); })() : ''] }))), falta.length));
    const pre = S.alunos.filter(a => a.status === 'pre-cadastro').sort((x, y) => (x.nome || '').localeCompare(y.nome || '', 'pt'));
    box.append(sec('2. Pré-cadastros para identificar', 'Pessoas que pagaram mas não achei no cadastro (ou só tinham o primeiro nome). Abra, corrija o nome e a situação.',
      tabela(['Nome', 'Pagou no mês', 'Observação'], pre.map(a => { const its = pagItensTodos(mes).filter(i => i.alunoId === a.id && i.status === 'pago'); return { fn: () => abrirAluno(a.id), cells: [a.nome, its.length ? its.map(i => brl(i.valorPago != null ? i.valorPago : i.valor) + (i.pagoEm ? ' em ' + fmtDate(i.pagoEm) : '')).join(' + ') : '—', a.observacoes || a.obs || ''] }; })), pre.length));
    const dif = pagItensTodos(mes).filter(i => i.status === 'pago' && (i.tipo || 'mensalidade') === 'mensalidade' && i.valorPago != null && Math.abs(+i.valorPago - +i.valor) > 0.009);
    box.append(sec('3. Valor pago diferente do valor da mensalidade', 'Confirme o plano certo do aluno ou se foi desconto/acerto.',
      tabela(['Aluno', 'Valor da mensalidade', 'Pagou', 'Data', 'Observação'], dif.map(i => { const a = M.aluno[i.alunoId] || {}; return { fn: () => abrirCobranca(mes, i.key), cells: [a.nome || i.alunoId, brl(i.valor), brl(i.valorPago), fmtDate(i.pagoEm), (i.obs || '').slice(0, 90)] }; })), dif.length));
    const sp = ativos.filter(a => !a.planoId && !isentoCond(a) && !(a.valorEspecial > 0));
    const um = ativos.filter(a => (a.nome || '').trim().split(/\s+/).length < 2);
    const sprof = ativos.filter(a => !(a.professores || []).length);
    const problemas = [];
    sp.forEach(a => problemas.push({ a, p: 'Sem plano / valor' }));
    um.forEach(a => problemas.push({ a, p: 'Nome incompleto (só um nome)' }));
    sprof.forEach(a => problemas.push({ a, p: 'Sem professor' }));
    box.append(sec('4. Alunos ativos com cadastro a corrigir', 'Plano, nome e professor (o professor define a comissão).',
      tabela(['Aluno', 'O que falta'], problemas.map(x => ({ fn: () => abrirAluno(x.a.id), cells: [x.a.nome, x.p] }))), problemas.length));
    const cont = {};
    ativos.forEach(a => calcPend(a).forEach(p => { const k = p.replace(/^Verificar:.*/, 'Conferir'); cont[k] = (cont[k] || 0) + 1; }));
    box.append(sec('5. Dados que faltam nos cadastros dos ativos', 'Preencha na tela Pendências (campos direto na linha).',
      h('div', null, Object.entries(cont).sort((x, y) => y[1] - x[1]).map(([k, n]) => h('div', { class: 'it', style: 'display:flex;justify-content:space-between;padding:4px 0' }, h('span', null, k), h('b', null, n))),
        h('div', { style: 'margin-top:8px' }, h('a', { class: 'btn pri', href: '#pendencias', style: 'text-decoration:none' }, 'Abrir Pendências')))));
    const ver = S.alunos.filter(a => (a.verificar || []).length);
    box.append(sec('6. Anotações “conferir”', null, tabela(['Aluno', 'O que conferir'], ver.map(a => ({ fn: () => abrirAluno(a.id), cells: [a.nome, a.verificar.join(' · ')] }))), ver.length));
    const dsp = S.lancamentos.filter(l => l.tipo === 'despesa' && (/PENDENTE DE DESCRI|CONFIRMAR COM/i.test(l.descricao || '') || l.pago === false && !l.recorrente));
    box.append(sec('7. Despesas para descrever, confirmar ou pagar', null,
      tabela(['Despesa', 'Valor', 'Data / vencimento', 'Situação'], dsp.map(l => ({ fn: () => { location.hash = '#despesas'; }, cells: [l.descricao, brl(l.valor), fmtDate(l.vencimento || l.data), l.pago === false ? pill('a pagar', 'warn') : pill('confirmar', 'red')] }))), dsp.length));
  }
  render();
  return render;
};

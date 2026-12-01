'use strict';
/* ===== Pagamentos ===== */
const itemSemKey = it => { const o = Object.assign({}, it); delete o.key; delete o.mk; return o; };
const setPag = (mk, it, mud) => { const n = Object.assign(itemSemKey(it), mud); aplicaTaxa(n, n.status === 'pago', n.valorPago != null ? n.valorPago : n.valor); return act(putItem('pagamentos', mk, it.key, n)); };
function mudarSituacao(mk, it, a, v) {
  if (v === 'pago') return setPag(mk, it, { status: 'pago', pagoEm: it.pagoEm || todayISO(), valorPago: it.valorPago != null ? it.valorPago : it.valor, forma: it.forma || (a.formasPagamento || [])[0] || 'Pix' });
  if (v === 'aberto') return setPag(mk, it, { status: 'pendente', pagoEm: null, valorPago: null, forma: null, caiEm: null, liberado: null });
  if (v === 'isento') return setPag(mk, it, { status: 'isento', pagoEm: null, valorPago: null, forma: null });
  confirmBox('Cancelar esta cobrança?', 'Cancelar cobrança', () => setPag(mk, it, { status: 'cancelado' }));
  scheduleUpdate();
}

VIEWS.pagamentos = function (root) {
  let mes = curMonth(), fStatus = '';
  const tiles = h('div', { class: 'tiles' });
  const wrap = h('div', { class: 'tw' });
  const aviso = h('div');
  const st = sel([['', 'Todas'], ['pendente', 'A receber'], ['atrasado', 'Atrasadas'], ['pago', 'Pagas'], ['isento', 'Isentas'], ['inativo', 'Alunos inativos (fora da previsão)']], '', { onchange: e => { fStatus = e.target.value; render(); } });
  const bar = monthBar(() => mes, v => { mes = v; render(); });
  root.append(
    h('div', { class: 'head' }, h('h1', null, 'Pagamentos'), h('div', { class: 'tools' }, bar, st,
      h('button', { class: 'btn', onclick: () => cobrancaAvulsa(() => mes) }, '+ Cobrança avulsa'),
      h('button', { class: 'btn', onclick: () => gerarMensalidades(mes) }, 'Gerar mensalidades de outro mês'))),
    tiles, aviso, h('div', { class: 'card' }, wrap));

  function render() {
    const todos = pagItens(mes).filter(i => i.status !== 'cancelado');
    const prev = todos.filter(i => i.status !== 'isento').reduce((s, i) => s + (+i.valor || 0), 0);
    const rec = todos.filter(i => i.status === 'pago').reduce((s, i) => s + (+(i.valorPago != null ? i.valorPago : i.valor) || 0), 0);
    const atr = todos.filter(i => pagStatus(i) === 'atrasado').reduce((s, i) => s + (+i.valor || 0), 0);
    const pen = todos.filter(i => pagStatus(i) === 'pendente').reduce((s, i) => s + (+i.valor || 0), 0);
    tiles.replaceChildren(tile('Previsto', brl(prev), todos.length + ' cobrança(s)'), tile('Recebido', brl(rec), prev ? Math.round(rec / prev * 100) + '% do previsto' : '', 'ok'), tile('A receber', brl(pen)), tile('Em atraso', brl(atr), '', atr ? 'bad' : ''), tile('Descontos e isenções', brl(todos.reduce((s, i) => s + (i.valorBase ? Math.max(0, i.valorBase - (i.status === 'isento' ? 0 : i.valor)) : 0), 0)), todos.filter(i => i.condicao).length + ' aluno(s) com condição especial'));
    aviso.replaceChildren();
    const faltam = S.alunos.filter(a => a.status === 'ativo' && !a.turmaParceiro && pausaNoMes(a, mes) !== 'total' && !(S.pagamentos[mes] || {})[a.id]).length;
    if (S.ready.pagamentos && faltam && mes !== curMonth()) aviso.append(h('div', { class: 'callout' }, h('span', null, faltam + ' aluno(s) ativo(s) ainda sem mensalidade em ' + monthLabel(mes) + '.'), h('button', { class: 'btn', onclick: () => gerarMensalidades(mes) }, 'Gerar mensalidades de outro mês')));
    const list = (fStatus === 'inativo' ? pagItensInativos(mes) : todos).filter(i => !fStatus || fStatus === 'inativo' || pagStatus(i) === fStatus).sort((a, b) => ((M.aluno[a.alunoId] || {}).nome || '').localeCompare((M.aluno[b.alunoId] || {}).nome || '', 'pt'));
    wrap.replaceChildren();
    if (!list.length) { wrap.append(h('div', { class: 'empty' }, 'Nenhuma cobrança para mostrar neste mês.')); return; }
    wrap.append(h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, ['Aluno', 'Descrição', 'Vencimento', 'Valor', 'Situação', 'Forma', 'Pago em', ''].map(c => h('th', null, c)))),
      h('tbody', null, list.map(i => {
        const a = M.aluno[i.alunoId] || {};
        const st = pagStatus(i);
        const cd = i.condicao ? i.condicao : null;
        const cor = { pago: '#2e9d62', atrasado: '#d4262c', pendente: '#c9a227', isento: '#8a8a96' }[st] || '#8a8a96';
        const sSel = sel([['aberto', st === 'atrasado' ? 'Atrasado' : 'A receber'], ['pago', 'Pago'], ['isento', 'Isento'], ['cancelado', 'Cancelar']], st === 'pago' || st === 'isento' ? st : 'aberto', { style: 'border-color:' + cor + ';min-width:110px', onchange: e => mudarSituacao(mes, i, a, e.target.value) });
        const fSel = sel([['', '—'], ...meiosOpts(i.forma)], i.forma || '', { disabled: i.status !== 'pago', onchange: e => setPag(mes, i, { forma: e.target.value || null }) });
        const dIn = h('input', { type: 'date', value: i.pagoEm || '', disabled: i.status !== 'pago', onchange: e => e.target.value && setPag(mes, i, { pagoEm: e.target.value }) });
        return h('tr', null,
          h('td', null, h('a', { href: 'javascript:void(0)', style: 'color:inherit', onclick: () => abrirCobranca(mes, i.key) }, a.nome || i.alunoId), a.pagadorNome ? h('div', { class: 'note' }, 'quem paga: ' + a.pagadorNome) : null),
          h('td', { class: 'mut' }, i.descricao || (M.plano[a.planoId] || {}).nome || 'Mensalidade', cd ? h('div', null, pill(cd === 'desconto' ? 'Desconto ' + (i.descontoPct || 0) + '%' : cd === 'bolsista' ? 'Bolsista' : 'Isento', cd === 'desconto' ? 'warn' : 'mut'), i.motivo ? h('span', { class: 'note' }, ' ' + i.motivo) : null) : null),
          h('td', null, fmtDate(i.vencimento)), h('td', { class: 'r' }, brl(i.valor), i.valorBase && i.valorBase !== i.valor && i.status !== 'isento' ? h('div', { class: 'note' }, 'de ' + brl(i.valorBase)) : null),
          h('td', null, sSel), h('td', null, fSel, i.status === 'pago' && i.taxaValor ? h('div', { class: 'note' }, 'taxa ' + brl(i.taxaValor) + ' · líquido ' + brl((+(i.valorPago != null ? i.valorPago : i.valor) || 0) - i.taxaValor)) : null), h('td', null, dIn),
          h('td', null, (st === 'atrasado' || st === 'pendente') ? (() => { const lk = linkCobranca(a, i, mes); return lk ? h('a', { class: 'btn sm', href: lk, target: '_blank', rel: 'noopener', title: 'Abre o WhatsApp com a mensagem pronta' }, 'Cobrar no WhatsApp') : h('span', { class: 'note' }, 'sem celular'); })() : null, ' ', h('button', { class: 'btn ghost sm', onclick: () => abrirCobranca(mes, i.key) }, 'Detalhes')));
      }))));
  }
  return render;
};

function itemMensal(a, mes, antigo) {
  const v = valorMensal(a), c = condDe(a);
  const it = Object.assign({}, antigo || {}, { alunoId: a.id, tipo: 'mensalidade', valor: v, valorBase: valorBase(a), descontoPct: c === 'desconto' ? (a.descontoPct || 0) : null, condicao: c === 'normal' ? null : c, motivo: c === 'normal' ? null : a.motivoCondicao || null });
  if (!antigo) { it.vencimento = vencimentoISO(a, mes); it.status = isentoCond(a) ? 'isento' : 'pendente'; }
  else if (antigo.status !== 'pago' && antigo.status !== 'cancelado') it.status = isentoCond(a) ? 'isento' : 'pendente';
  return it;
}
/* depois de mudar a condição do aluno (bolsa, isenção, desconto), atualiza a cobrança do mês se ainda não foi paga */
async function sincronizaCobranca(a) {
  const mk = curMonth(), it = (S.pagamentos[mk] || {})[a.id];
  if (!it || it.status === 'pago' || it.status === 'cancelado' || it.tipo === 'avulso') return;
  await act(putItem('pagamentos', mk, a.id, itemMensal(a, mk, itemSemKey(Object.assign({}, it)))));
}
function calcNovas(mes) {
  const exist = S.pagamentos[mes] || {};
  const novos = {}; let isentos = 0, semPlano = 0, pausa = 0;
  for (const a of S.alunos) {
    if (a.status !== 'ativo' || a.turmaParceiro || exist[a.id]) continue;
    if (a.dataInicio && a.dataInicio > mes + '-' + pad(daysInMonth(mes))) continue;
    if (pausaNoMes(a, mes) === 'total') { pausa++; continue; }
    const v = valorMensal(a);
    if (!v && !isentoCond(a)) { semPlano++; continue; }
    const it = itemMensal(a, mes);
    if (it.status === 'isento') isentos++;
    novos[a.id] = it;
  }
  return { novos, isentos, semPlano, pausa, n: Object.keys(novos).length };
}
async function gerarMensalidades(mes) {
  const { novos, isentos, semPlano, pausa, n } = calcNovas(mes);
  if (!n) { toast('Nenhuma mensalidade nova para gerar' + (semPlano ? ` (${semPlano} aluno(s) sem plano definido)` : '') + '.'); return; }
  const msg = `Gerar ${n} mensalidade(s) de ${monthLabel(mes)}?` + (isentos ? ` ${isentos} bolsista(s)/isento(s) entram como isentos.` : '') + (semPlano ? ` ${semPlano} aluno(s) ativo(s) sem plano não entram.` : '') + (pausa ? ` ${pausa} em pausa o mês todo não entram.` : '');
  confirmBox(msg, 'Gerar', () => act(putItems('pagamentos', mes, novos), n + ' mensalidade(s) geradas'));
}
/* Geração automática: todo aluno ativo ganha a mensalidade do mês corrente, sem apertar nada. */
let autoBusy = false;
async function autoGerar() {
  if (typeof ROLE !== 'undefined' && ROLE !== 'admin') return;
  if (autoBusy || !db || !allReady() || !S.alunos.length || !S.planos.length) return;
  const mes = curMonth();
  const { novos, n } = calcNovas(mes);
  if (!n) return;
  autoBusy = true;
  try { await putItems('pagamentos', mes, novos); } catch (e) { console.error(e); } finally { setTimeout(() => { autoBusy = false; }, 2500); }
}

function cobrancaAvulsa(getMes) {
  let aluno = null;
  const escolhido = h('div', { class: 'note' }, 'Nenhum aluno escolhido.');
  const desc = h('input', { type: 'text', placeholder: 'Ex.: matrícula, aula experimental, camiseta' });
  const valor = h('input', { type: 'number', step: '0.01', min: '0' });
  const venc = h('input', { type: 'date', value: todayISO() });
  const body = h('div', { style: 'display:flex;flex-direction:column;gap:12px' },
    alunoPicker(a => { aluno = a; escolhido.textContent = 'Aluno: ' + a.nome; }), escolhido,
    h('div', { class: 'grid2' }, fld('Descrição', desc), fld('Valor (R$)', valor), fld('Vencimento', venc)));
  openModal('Cobrança avulsa', body, { actions: [{ label: 'Cancelar' }, { label: 'Criar', cls: 'pri', fn: async () => {
    if (!aluno) { toast('Escolha o aluno.', 'bad'); return false; }
    if (!desc.value.trim() || num(valor.value) <= 0 || !venc.value) { toast('Preencha descrição, valor e vencimento.', 'bad'); return false; }
    return act(putItem('pagamentos', venc.value.slice(0, 7), aluno.id + '_' + uid(), { alunoId: aluno.id, tipo: 'avulso', descricao: desc.value.trim(), valor: num(valor.value), vencimento: venc.value, status: 'pendente' }), 'Cobrança criada');
  } }] });
}

function abrirCobranca(mk, key) {
  const it0 = (S.pagamentos[mk] || {})[key]; if (!it0) return;
  const a = M.aluno[it0.alunoId] || {};
  const pagoEm = h('input', { type: 'date', value: it0.pagoEm || todayISO() });
  const valorPago = h('input', { type: 'number', step: '0.01', min: '0', value: it0.valorPago != null ? it0.valorPago : it0.valor });
  const forma = sel(meiosOpts(it0.forma), it0.forma || 'Pix');
  const quem = h('input', { type: 'text', value: it0.pagador || a.pagadorNome || '', placeholder: 'Quem pagou (se não foi o aluno)' });
  const obs = h('input', { type: 'text', value: it0.obs || '' });
  const trans = h('input', { type: 'text', value: it0.transacao || '', placeholder: 'Maquininha: nº da transação / NSU. Pix: código' });
  const venc = h('input', { type: 'date', value: it0.vencimento || '' });
  const valor = h('input', { type: 'number', step: '0.01', min: '0', value: it0.valor });
  const cSel = sel(CONDS, condDe(a)), cPct = h('input', { type: 'number', min: '0', max: '100', step: '0.5', value: a.descontoPct || '' }), cMot = h('input', { type: 'text', value: a.motivoCondicao || '', placeholder: 'Ex.: bolsa por indicação, parente de aluno, desemprego' });
  const caiEm = h('input', { type: 'date', value: it0.caiEm || '' });
  const lib = h('input', { type: 'checkbox' }); lib.checked = !!it0.liberado;
  const libLbl = h('label', { class: 'note', style: 'display:flex;gap:6px;align-items:center' }, lib, 'Já caiu na conta');
  const sugere = () => { if (!caiEm.value && formaCartao(forma.value) && pagoEm.value) caiEm.value = somaDias(pagoEm.value, 14); };
  forma.addEventListener('change', sugere); pagoEm.addEventListener('change', () => { if (!it0.caiEm) sugere(); });
  const cx = () => ({ caiEm: caiEm.value || null, liberado: caiEm.value ? (lib.checked || null) : null });
  const grava = (mud, msg) => { const n = Object.assign(itemSemKey(it0), mud); aplicaTaxa(n, n.status === 'pago', n.valorPago != null ? n.valorPago : n.valor); return act(putItem('pagamentos', mk, key, n), msg); };
  const infoPag = a.pagadorNome ? h('div', { class: 'note' }, 'Responsável pelo pagamento: ' + a.pagadorNome + (a.pagadorParentesco ? ' (' + a.pagadorParentesco + ')' : '') + (a.pagadorContato ? ' · ' + a.pagadorContato : '')) : null;
  const body = h('div', { style: 'display:flex;flex-direction:column;gap:12px' },
    h('div', null, pagPill(pagStatus(it0)), ' ', h('span', { class: 'note' }, (it0.descricao || 'Mensalidade') + ' · ' + monthLabel(mk))),
    infoPag, a.celular ? h('div', { class: 'note' }, 'Celular: ' + fone(a.celular)) : null,
    (['pago', 'isento', 'cancelado'].includes(it0.status) || pagStatus(it0) === 'inativo') ? null : (() => { const lk = linkCobranca(a, it0, mk); return lk ? h('div', null, h('a', { class: 'btn sm', href: lk, target: '_blank', rel: 'noopener' }, 'Cobrar no WhatsApp')) : h('div', { class: 'note' }, 'Sem celular para cobrar por WhatsApp'); })(),
    h('div', { class: 'grid2' }, fld('Valor da cobrança (R$)', valor), fld('Vencimento', venc)),
    h('fieldset', null, h('legend', null, 'Condição do aluno (bolsa, isenção ou desconto)'),
      h('div', { class: 'grid2' }, fld('Condição', cSel), fld('Desconto (%)', cPct), fld('Motivo', cMot, 'wide')),
      h('div', null, h('button', { class: 'btn', onclick: async () => { const aa = Object.assign({}, a, { condicao: cSel.value, bolsista: cSel.value === 'bolsista' || undefined, descontoPct: cSel.value === 'desconto' ? num(cPct.value) : null, motivoCondicao: cMot.value.trim() || null }); if (cSel.value === 'desconto' && !(aa.descontoPct > 0)) { toast('Informe o percentual de desconto.', 'bad'); return; } const r = await act(patch('alunos', a.id, { condicao: aa.condicao, bolsista: aa.bolsista || null, descontoPct: aa.descontoPct, motivoCondicao: aa.motivoCondicao }), 'Condição salva'); if (r !== false) { await sincronizaCobranca(aa); } } }, 'Aplicar à cobrança do mês e aos próximos meses'))),
    h('fieldset', null, h('legend', null, 'Registrar pagamento'),
      h('div', { class: 'grid2' }, fld('Pago em', pagoEm), fld('Valor recebido (R$)', valorPago), fld('Forma', forma), fld('Quem pagou', quem), fld('Nº da transação (maquininha ou Pix)', trans, 'wide'), fld('Previsão de entrada na conta (cartão/link)', caiEm), h('div', { style: 'align-self:end' }, libLbl), fld('Observação', obs, 'wide'))));
  const actions = [{ label: 'Fechar' },
    { label: 'Cancelar cobrança', cls: 'danger', fn: () => grava({ status: 'cancelado' }, 'Cobrança cancelada') },
    { label: 'Isentar', fn: () => grava({ status: 'isento', obs: obs.value.trim() || null }, 'Cobrança isenta') }];
  if (it0.status === 'pago') actions.push({ label: 'Reabrir', fn: () => grava({ status: 'pendente', pagoEm: null, valorPago: null, forma: null }, 'Pagamento reaberto') });
  actions.push({ label: 'Salvar dados', fn: () => { if (it0.status === 'pago') return grava(Object.assign({ valor: num(valor.value), vencimento: venc.value, pagoEm: pagoEm.value, valorPago: num(valorPago.value), forma: forma.value, pagador: quem.value.trim() || null, transacao: trans.value.trim() || null, obs: obs.value.trim() || null }, cx()), 'Salvo'); return grava({ valor: num(valor.value), vencimento: venc.value, obs: obs.value.trim() || null }, 'Salvo'); } });
  actions.push({ label: 'Registrar pagamento', cls: 'pri', fn: () => {
    if (!pagoEm.value || num(valorPago.value) <= 0) { toast('Informe a data e o valor recebido.', 'bad'); return false; }
    sugere(); return grava(Object.assign({ status: 'pago', valor: num(valor.value), vencimento: venc.value, pagoEm: pagoEm.value, valorPago: num(valorPago.value), forma: forma.value, pagador: quem.value.trim() || null, transacao: trans.value.trim() || null, obs: obs.value.trim() || null }, cx()), 'Pagamento registrado');
  } });
  openModal(a.nome || 'Cobrança', body, { actions });
}

/* ===== Check-in e frequência ===== */
VIEWS.checkin = function (root) {
  let aba = 'checkin', data = todayISO(), alunoSel = null, turmaSel = null, per = '30';
  const tabs = h('div', { class: 'tabs' });
  const area = h('div', { style: 'display:flex;flex-direction:column;gap:16px' });
  const setAba = a => { aba = a; draw(); };
  root.append(h('div', { class: 'head' }, h('h1', null, 'Check-in e frequência')), tabs, area);

  function turmasDoDia(d) {
    const dia = new Date(d + 'T12:00:00').getDay();
    return S.turmas.filter(t => t.dia === dia && (!t.vigenciaInicio || t.vigenciaInicio <= d)).sort((a, b) => a.inicio.localeCompare(b.inicio));
  }
  function sugerida(ts, a) {
    const agora = nowHM(); const m = mins(agora);
    const cand = ts.filter(t => !a || !(a.modalidades || []).length || (a.modalidades || []).some(x => norm(x).includes(norm(t.modalidade).slice(0, 4)) || norm(t.modalidade).includes(norm(x).slice(0, 4))));
    const lista = cand.length ? cand : ts;
    return lista.slice().sort((x, y) => Math.abs(mins(x.inicio) - m) - Math.abs(mins(y.inicio) - m))[0];
  }
  function drawTabs() {
    tabs.replaceChildren(...[['checkin', 'Check-in'], ['freq', 'Frequência']].map(([k, l]) => h('button', { class: aba === k ? 'on' : '', onclick: () => setAba(k) }, l)));
  }
  function drawCheckin() {
    const ts = turmasDoDia(data);
    const info = h('div', { style: 'display:flex;flex-direction:column;gap:12px' });
    const picker = alunoPicker(a => { alunoSel = a; const s = sugerida(ts, a); turmaSel = s ? s.id : 'personal'; drawInfo(); }, a => a.status !== 'inativo');
    const dtIn = h('input', { type: 'date', value: data, onchange: e => { data = e.target.value || todayISO(); turmaSel = null; draw(); } });
    function drawInfo() {
      info.replaceChildren();
      if (!alunoSel) return;
      const a = M.aluno[alunoSel.id] || alunoSel;
      const avisos = [];
      if (statusEfetivo(a) === 'pausado') avisos.push(['Aluno em pausa/férias neste momento.', 'warn']);
      if (a.status === 'pre-cadastro') avisos.push(['Cadastro ainda é pré-cadastro (não aprovado).', 'warn']);
      const atr = []; for (const mk in S.pagamentos) for (const it of Object.values(S.pagamentos[mk])) if (it.alunoId === a.id && pagStatus(it) === 'atrasado') atr.push(it);
      if (atr.length) avisos.push([`Tem ${atr.length} mensalidade(s) em atraso (${brl(atr.reduce((s, i) => s + (+i.valor || 0), 0))}).`, 'bad']);
      if ((a.saudeRestricoes || []).length) avisos.push(['Restrições: ' + a.saudeRestricoes.join(', '), 'warn']);
      const ja = (S.presencas[data] || {});
      const chips = ts.map(t => h('button', { type: 'button', class: 'chip' + (turmaSel === t.id ? ' on' : ''), onclick: () => { turmaSel = t.id; drawInfo(); } }, h('b', null, t.inicio), h('span', null, t.modalidade + (t.instrutor ? ' · ' + t.instrutor : '') + (t.rotulo ? ' · ' + t.rotulo : '') + ((ja[a.id + '_' + t.id] && !ja[a.id + '_' + t.id].removido) ? ' ✓' : ''))));
      chips.push(h('button', { type: 'button', class: 'chip' + (turmaSel === 'personal' ? ' on' : ''), onclick: () => { turmaSel = 'personal'; drawInfo(); } }, h('b', null, 'Personal'), h('span', null, 'treino individual')));
      info.append(h('div', { class: 'card' }, h('h2', null, a.nome), h('div', { class: 'note' }, (a.modalidades || []).join(', ') + (a.celular ? ' · ' + fone(a.celular) : '')),
        avisos.map(x => h('div', null, pill(x[0], x[1]))), h('div', { class: 'note' }, 'Em qual aula?'), h('div', { class: 'chips' }, chips),
        h('div', null, h('button', { class: 'btn pri big', onclick: confirmar }, 'Confirmar presença'))));
    }
    async function confirmar() {
      if (!alunoSel || !turmaSel) { toast('Escolha o aluno e a aula.', 'bad'); return; }
      const k = alunoSel.id + '_' + turmaSel;
      const ex = (S.presencas[data] || {})[k];
      if (ex && !ex.removido) { toast('Presença já registrada para esta aula.', 'bad'); return; }
      const ok = await act(putItem('presencas', data, k, { alunoId: alunoSel.id, turmaId: turmaSel, hora: data === todayISO() ? nowHM() : null }), 'Presença registrada: ' + alunoSel.nome);
      if (ok !== false) { alunoSel = null; turmaSel = null; draw(); }
    }
    const hoje = Object.entries(S.presencas[data] || {}).filter(([, v]) => !v.removido).map(([key, v]) => Object.assign({ key }, v)).sort((a, b) => (b.hora || '').localeCompare(a.hora || ''));
    const lista = h('div', { class: 'card' }, h('h2', null, 'Presenças em ' + fmtDate(data) + ' (' + hoje.length + ')'),
      hoje.length ? h('div', { class: 'list' }, hoje.map(p => h('div', { class: 'it' },
        h('span', null, (M.aluno[p.alunoId] || {}).nome || p.alunoId, ' ', h('span', { class: 'note' }, (p.hora || '') + ' · ' + (p.turmaId === 'personal' ? 'Personal' : turmaNome(M.turma[p.turmaId])))),
        h('button', { class: 'btn sm danger', onclick: () => act(putItem('presencas', data, p.key, Object.assign({}, p, { key: undefined, removido: true })), 'Presença removida') }, 'Remover')))) : h('div', { class: 'empty' }, 'Ninguém registrado ainda.'));
    area.append(h('div', { class: 'card' }, h('h2', null, 'Quem chegou?'), h('div', { class: 'grid2' }, picker, fld('Data', dtIn))), info, lista);
    drawInfo();
  }
  function drawFreq() {
    const p = presList();
    const ini = per === 'mes' ? curMonth() + '-01' : iso(new Date(Date.now() - (+per) * 864e5));
    const rec = p.filter(x => x.data >= ini);
    const perSel = sel([['30', 'Últimos 30 dias'], ['90', 'Últimos 90 dias'], ['365', 'Último ano'], ['mes', 'Mês atual']], per, { onchange: e => { per = e.target.value; draw(); } });
    const porTurma = {}; rec.forEach(x => { porTurma[x.turmaId] = (porTurma[x.turmaId] || 0) + 1; });
    const porAluno = {}; rec.forEach(x => { porAluno[x.alunoId] = (porAluno[x.alunoId] || 0) + 1; });
    const topT = Object.entries(porTurma).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const topA = Object.entries(porAluno).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const max = Math.max(1, ...topT.map(x => x[1]));
    const ult = {}; p.forEach(x => { if (!ult[x.alunoId] || ult[x.alunoId] < x.data) ult[x.alunoId] = x.data; });
    const lim = iso(new Date(Date.now() - 30 * 864e5));
    const sumidos = S.alunos.filter(a => a.status === 'ativo' && (a.dataInicio || '0') < lim && (!ult[a.id] || ult[a.id] < lim)).sort((a, b) => (ult[a.id] || '').localeCompare(ult[b.id] || ''));
    const dia = Array(7).fill(0); rec.forEach(x => { dia[new Date(x.data + 'T12:00:00').getDay()]++; });
    area.append(
      h('div', { class: 'tools' }, perSel, h('span', { class: 'note' }, rec.length + ' presença(s) no período')),
      !p.length ? h('div', { class: 'callout' }, h('span', null, 'Ainda não há presenças registradas. Use a aba Check-in para começar.')) : '',
      h('div', { class: 'cols' },
        h('div', { class: 'card' }, h('h2', null, 'Aulas mais frequentadas'),
          topT.length ? h('div', { class: 'list' }, topT.map(([tid, n]) => h('div', { style: 'display:flex;flex-direction:column;gap:3px' }, h('div', { class: 'it' }, h('span', null, tid === 'personal' ? 'Personal' : turmaNome(M.turma[tid])), h('b', null, n)), h('div', { class: 'bar' }, h('i', { style: `width:${n / max * 100}%` }))))) : h('div', { class: 'empty' }, 'Sem dados no período.')),
        h('div', { class: 'card' }, h('h2', null, 'Presenças por professor'),
          (() => { const pp = {}; rec.forEach(x => { const t = M.turma[x.turmaId]; const n = x.turmaId === 'personal' ? 'Personal' : (t && t.instrutor) || 'Sem professor definido'; pp[n] = (pp[n] || 0) + 1; }); const e = Object.entries(pp).sort((a, b) => b[1] - a[1]); return e.length ? h('div', { class: 'list' }, e.map(([n, v]) => h('div', { class: 'it' }, h('span', null, n), h('b', null, v)))) : h('div', { class: 'empty' }, 'Sem dados no período.'); })()),
        h('div', { class: 'card' }, h('h2', null, 'Alunos mais assíduos'),
          topA.length ? h('div', { class: 'list' }, topA.map(([id, n]) => h('div', { class: 'it' }, h('span', null, (M.aluno[id] || {}).nome || id), h('b', null, n + 'x')))) : h('div', { class: 'empty' }, 'Sem dados no período.')),
        h('div', { class: 'card' }, h('h2', null, 'Por dia da semana'),
          h('div', { class: 'list' }, [1, 2, 3, 4, 5, 6, 0].map(d => h('div', { class: 'it' }, h('span', null, DIAS[d]), h('b', null, dia[d]))))),
        h('div', { class: 'card' }, h('h2', null, 'Ativos sem treinar há 30+ dias'),
          sumidos.length ? h('div', { class: 'list' }, sumidos.slice(0, 15).map(a => h('div', { class: 'it' }, h('span', null, a.nome), h('span', { class: 'note' }, ult[a.id] ? 'última: ' + fmtDate(ult[a.id]) : 'nunca registrado')))) : h('div', { class: 'empty' }, p.length ? 'Todos treinaram recentemente.' : 'Disponível quando houver presenças.'),
          sumidos.length > 15 ? h('div', { class: 'note' }, '+ ' + (sumidos.length - 15) + ' outros') : null)));
  }
  function draw() { area.replaceChildren(); drawTabs(); if (aba === 'checkin') drawCheckin(); else drawFreq(); }
  let primeira = true;
  return () => {
    // re-render sem perder o aluno selecionado: só atualiza a lista de presenças quando os dados chegam
    if (primeira) { primeira = false; draw(); return; }
    const foco = document.activeElement; if (foco && area.contains(foco) && foco.tagName === 'INPUT' && foco.type === 'search') return;
    draw();
  };
};

/* ===== Personal ===== */
function segunda(d) { const x = new Date(d + 'T12:00:00'); const w = (x.getDay() + 6) % 7; x.setDate(x.getDate() - w); return iso(x); }
VIEWS.personal = function (root) {
  let ini = segunda(todayISO());
  const wrap = h('div', { class: 'tw' });
  const lab = h('span', { class: 'mlabel' });
  const somaDia = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return iso(x); };
  const nav = h('div', { class: 'mbar' }, h('button', { class: 'btn ghost sm', onclick: () => { ini = somaDia(ini, -7); render(); } }, '‹'), lab, h('button', { class: 'btn ghost sm', onclick: () => { ini = somaDia(ini, 7); render(); } }, '›'), h('button', { class: 'btn ghost sm', onclick: () => { ini = segunda(todayISO()); render(); } }, 'Hoje'));
  const tiles = h('div', { class: 'tiles' });
  root.append(h('div', { class: 'head' }, h('h1', null, 'Personal'), h('div', { class: 'tools' }, nav)), tiles,
    h('div', { class: 'card' }, h('div', { class: 'note' }, 'Horários livres definidos em Configurações (horários sem aula na grade). Clique em um horário para agendar, marcar como realizado ou registrar falta.'), wrap));
  const getSess = (d, hh) => ((S.personal[d.slice(0, 7)] || {})[d + '_' + hh]);
  function render() {
    const fim = somaDia(ini, 5);
    lab.textContent = fmtDate(ini).slice(0, 5) + ' a ' + fmtDate(fim).slice(0, 5);
    const slots = (cfg().personalSlots || []).map(s => { const [d, hh] = s.split('-'); return { d: +d, hh }; });
    const horas = [...new Set(slots.map(s => s.hh))].sort();
    const dias = [1, 2, 3, 4, 5, 6];
    let ag = 0, re = 0, receber = 0;
    const g = h('div', { class: 'slotgrid' }, h('div'), dias.map(d => h('div', { class: 'hd' }, DIAS[d].slice(0, 3) + ' ' + somaDia(ini, d - 1).slice(8))));
    horas.forEach(hh => {
      g.append(h('div', { class: 'hr' }, hh));
      dias.forEach(d => {
        const data = somaDia(ini, d - 1);
        if (!slots.some(s => s.d === d && s.hh === hh)) { g.append(h('div', { class: 'slot off' }, '·')); return; }
        const s = getSess(data, hh);
        const ativo = s && s.status !== 'cancelado';
        if (!ativo) { g.append(h('button', { class: 'slot free', onclick: () => abrirSessao(data, hh) }, h('span', { class: 'note' }, 'livre'))); return; }
        if (s.status === 'agendado') ag++; if (s.status === 'realizado') re++;
        if (s.status !== 'faltou' && !s.pago) receber += +s.valor || 0;
        const cls = s.status === 'realizado' ? ' done' : s.status === 'faltou' ? ' miss' : '';
        g.append(h('button', { class: 'slot bk' + cls, onclick: () => abrirSessao(data, hh) }, h('b', null, s.nome || (M.aluno[s.alunoId] || {}).nome || '—'), h('div', { class: 'note' }, (s.modalidade || '') + (s.pago ? ' · pago' : ' · ' + brl(s.valor)))));
      });
    });
    wrap.replaceChildren(slots.length ? g : h('div', { class: 'empty' }, 'Nenhum horário de personal configurado. Defina em Configurações.'));
    tiles.replaceChildren(tile('Agendados na semana', ag), tile('Realizados', re, '', 'ok'), tile('A receber (semana)', brl(receber)), tile('Receita de personal no mês', brl(receitaPersonal(curMonth())), monthLabel(curMonth())));
  }
  return render;
};

function abrirSessao(data, hh) {
  const mk = data.slice(0, 7), key = data + '_' + hh;
  const s0 = (S.personal[mk] || {})[key];
  const ex = s0 && s0.status !== 'cancelado' ? s0 : null;
  let aluno = ex && ex.alunoId ? M.aluno[ex.alunoId] : null;
  const escolhido = h('div', { class: 'note' }, aluno ? 'Aluno: ' + aluno.nome : 'Escolha um aluno ou digite um nome avulso abaixo.');
  const nome = h('input', { type: 'text', value: ex && !ex.alunoId ? ex.nome || '' : '', placeholder: 'Nome (se não for aluno cadastrado)' });
  const mod = sel([['personal-kick', 'Personal Kickboxing'], ['personal-jj', 'Personal Jiu-Jitsu']], ex ? ex.planoId : 'personal-kick');
  const valor = h('input', { type: 'number', step: '0.01', min: '0', value: ex ? ex.valor : (M.plano['personal-kick'] || {}).valor || 80 });
  mod.addEventListener('change', () => { valor.value = (M.plano[mod.value] || {}).valor || valor.value; });
  const stt = sel([['agendado', 'Agendado'], ['realizado', 'Realizado'], ['faltou', 'Faltou']], ex ? ex.status : 'agendado');
  const pago = h('input', { type: 'checkbox', checked: !!(ex && ex.pago) });
  const forma = sel(meiosOpts(ex && ex.forma), (ex && ex.forma) || 'Pix');
  const obs = h('input', { type: 'text', value: (ex && ex.obs) || '' });
  const body = h('div', { style: 'display:flex;flex-direction:column;gap:12px' },
    h('div', { class: 'note' }, DIAS[new Date(data + 'T12:00:00').getDay()] + ', ' + fmtDate(data) + ' às ' + hh),
    alunoPicker(a => { aluno = a; escolhido.textContent = 'Aluno: ' + a.nome; nome.value = ''; }), escolhido,
    h('div', { class: 'grid2' }, fld('Nome avulso', nome), fld('Tipo', mod), fld('Valor (R$)', valor), fld('Situação', stt), h('label', { class: 'ck' }, pago, 'Pago'), fld('Forma de pagamento', forma), fld('Observação', obs, 'wide')));
  const actions = [{ label: 'Fechar' }];
  if (ex) actions.push({ label: 'Cancelar sessão', cls: 'danger', fn: () => act(putItem('personal', mk, key, Object.assign({}, ex, { status: 'cancelado' })), 'Sessão cancelada') });
  actions.push({ label: 'Salvar', cls: 'pri', fn: async () => {
    if (!aluno && !nome.value.trim()) { toast('Escolha um aluno ou digite o nome.', 'bad'); return false; }
    const o = { data, hora: hh, alunoId: aluno ? aluno.id : null, nome: aluno ? aluno.nome : nome.value.trim(), planoId: mod.value, modalidade: mod.value === 'personal-jj' ? 'Jiu-Jitsu' : 'Kickboxing', valor: num(valor.value), status: stt.value, pago: pago.checked, forma: pago.checked ? forma.value : null, pagoEm: pago.checked ? ((ex && ex.pagoEm) || todayISO()) : null, obs: obs.value.trim() || null };
    aplicaTaxa(o, o.pago, o.valor);
    const r = await act(putItem('personal', mk, key, o), 'Sessão salva');
    if (r !== false && o.status === 'realizado' && o.alunoId) {
      const pk = o.alunoId + '_personal';
      if (!(S.presencas[data] || {})[pk]) await act(putItem('presencas', data, pk, { alunoId: o.alunoId, turmaId: 'personal', hora: hh }));
    }
    return r;
  } });
  openModal('Personal · ' + hh, body, { actions });
}

/* Atribuição inicial de professores (feita uma vez): jiu-jitsu → Mica; kickboxing por período: manhã → Vitor, tarde (Kids) → Alexandre,
   noite ou sem período → Gordex; quem marcou mais de um período fica sem professor para a Ingrid decidir. */
function professoresIniciais(a) {
  if (['inativo', 'pre-cadastro'].includes(a.status)) return null;
  if (temMod(a, 'jiu')) return ['Mica'];
  const p = (a.periodos || []).map(norm);
  if (!p.length) return ['Gordex'];
  if (p.length > 1) return null;
  return p[0] === 'manha' ? ['Vitor'] : p[0] === 'tarde' ? ['Alexandre'] : ['Gordex'];
}
let migBusy = false, migN = -1, migT = 0;
async function autoProfessores() {
  if (typeof ROLE !== 'undefined' && ROLE !== 'admin') return;
  if (migBusy || !db || !allReady() || !S.alunos.length || cfg().migProfessores) return;
  if (S.alunos.length !== migN) { migN = S.alunos.length; migT = Date.now(); setTimeout(scheduleUpdate, 3300); return; }
  if (Date.now() - migT < 3000) return;
  migBusy = true;
  try {
    for (const a of S.alunos) {
      if (a.professores) continue;
      const pr = professoresIniciais(a);
      if (pr) { await patch('alunos', a.id, { professores: pr }); await sleep(70); }
    }
    await put('config', 'geral', Object.assign({}, cfg(), { migProfessores: true }));
  } catch (e) { console.error(e); setTimeout(() => { migBusy = false; }, 15000); }
}

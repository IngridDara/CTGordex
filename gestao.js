'use strict';
/* ===== cálculos de gestão ===== */
function cmvMes(k) { return receitaVendas(k) - lucroVendas(k); }
function resultadoMes(k) { return receitaTotal(k) - somaLanc(k, 'despesa') - cmvMes(k) - taxasMes(k) - comissoesMes(k).totalPrevisto; }
function ticketMedio() {
  const v = S.alunos.filter(a => a.status === 'ativo' && !a.turmaParceiro).map(valorMensal).filter(x => x > 0);
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0;
}

/* ===== Financeiro ===== */
VIEWS.financeiro = function (root) {
  let mes = curMonth();
  const box = h('div', { style: 'display:flex;flex-direction:column;gap:18px' });
  const bar = monthBar(() => mes, v => { mes = v; render(); });
  root.append(h('div', { class: 'head' }, h('h1', null, 'Financeiro'), h('div', { class: 'tools' }, bar, h('button', { class: 'btn pri', onclick: () => abrirLanc(null) }, '+ Lançamento'))), box);
  function render() {
    box.replaceChildren();
    const rp = receitaPag(mes), rv = receitaVendas(mes), rpe = receitaPersonal(mes), ro = somaLanc(mes, 'receita');
    const retSoc = lancMes(mes, 'despesa').filter(x => x.l.categoria === 'Retirada do sócio').reduce((t, x) => t + x.valor, 0), desp = somaLanc(mes, 'despesa'), cmv = cmvMes(mes), tx = taxasMes(mes), com = comissoesMes(mes), res = resultadoMes(mes), rt = receitaTotal(mes);
    box.append(h('div', { class: 'tiles' }, tile('Receitas', brl(rt), 'mensalidades, vendas, personal e outras', 'ok'), tile('Despesas', brl(desp + cmv + tx + com.totalPrevisto), (() => { const ap = S.lancamentos.filter(l => l.tipo === 'despesa' && l.pago === false && !l.recorrente && (l.data || '').slice(0, 7) === mes).reduce((s, l) => s + (+l.valor || 0), 0); return [retSoc ? 'inclui ' + brl(retSoc) + ' de retirada do sócio' : '', cmv ? 'inclui ' + brl(cmv) + ' de custo dos produtos' : '', tx ? brl(tx) + ' de taxas de cartão' : '', com.totalPrevisto ? brl(com.totalPrevisto) + ' de comissões' : '', ap ? brl(ap) + ' ainda a pagar' : ''].filter(Boolean).join(' · '); })()), tile('Resultado', brl(res), res >= 0 ? 'sobrou no mês' : 'faltou no mês', res < 0 ? 'bad' : 'ok'),
      tile('Margem', rt ? Math.round(res / rt * 100) + '%' : '—', 'resultado sobre receitas')));
    const cair = aCair();
    if (cair.length) box.append(h('div', { class: 'card' }, h('h2', null, 'Pagamentos a cair na conta'), h('div', { class: 'note' }, 'Cobranças já processadas (cartão/link), aguardando liberação. Total líquido: ' + brl(cair.reduce((t, x) => t + x.liquido, 0))),
      h('div', { class: 'list' }, cair.map(x => h('div', { class: 'it' }, h('span', null, (M.aluno[x.it.alunoId] || {}).nome || x.it.cliente || '—', h('span', { class: 'note' }, ' · pago em ' + fmtDate(x.it.pagoEm) + (x.caiEm < todayISO() ? ' · previsão vencida' : ''))), h('span', null, fmtDate(x.caiEm) + ' · ' + brl(x.liquido) + ' '), h('button', { class: 'btn', onclick: () => act(putItem('pagamentos', x.mk, x.key, Object.assign({}, x.it, { liberado: true })), 'Marcado como recebido') }, 'Já caiu'))))));
    // gráfico 6 meses
    const ms = []; for (let i = 5; i >= 0; i--) ms.push(addMonth(mes, -i));
    box.append(h('div', { class: 'card' }, h('h2', null, 'Últimos 6 meses'), lineChart(ms, ms.map(receitaTotal), ms.map(k => somaLanc(k, 'despesa') + cmvMes(k) + taxasMes(k) + comissoesMes(k).totalPrevisto)),
      h('div', { class: 'note' }, h('span', { style: 'color:#d4262c' }, '■ '), 'receitas  ', h('span', { style: 'color:#8a8a96' }, '■ '), 'despesas')));
    const cols = h('div', { class: 'cols' });
    // composição
    const comp = [['Mensalidades', rp], ['Vendas de produtos', rv], ['Personal', rpe], ['Outras receitas', ro]];
    cols.append(h('div', { class: 'card' }, h('h2', null, 'De onde veio a receita'), h('div', { class: 'list' }, comp.map(([n, v]) => h('div', { class: 'it' }, h('span', null, n), h('b', null, brl(v)))))));
    // despesas por categoria
    const cat = {}; lancMes(mes, 'despesa').forEach(x => { cat[x.l.categoria || 'Outros'] = (cat[x.l.categoria || 'Outros'] || 0) + x.valor; });
    if (cmv) cat['Custo dos produtos'] = cmv;
    if (com.totalPrevisto) cat['Comissões de professores'] = com.totalPrevisto;
    if (tx) cat['Taxas de cartão (descontadas)'] = (cat['Taxas de cartão (descontadas)'] || 0) + tx;
    const cats = Object.entries(cat).sort((a, b) => b[1] - a[1]); const mx = Math.max(1, ...cats.map(c => c[1]));
    cols.append(h('div', { class: 'card' }, h('h2', null, 'Para onde foi o dinheiro'), cats.length ? h('div', { class: 'list' }, cats.map(([n, v]) => h('div', { style: 'display:flex;flex-direction:column;gap:3px' }, h('div', { class: 'it' }, h('span', null, n), h('b', null, brl(v))), h('div', { class: 'bar' }, h('i', { style: `width:${v / mx * 100}%` }))))) : h('div', { class: 'empty' }, 'Sem despesas neste mês.')));
    const pctC = cfg().comissoes || {};
    const profsC = Object.keys(pctC).filter(p => +pctC[p] > 0);
    const lm = lancMes(mes, 'despesa');
    const doCat = c => lm.filter(x => x.l.categoria === c);
    const linhaL = x => h('div', { class: 'it' }, h('span', null, x.l.descricao || x.l.categoria, h('div', { class: 'note' }, (x.l.pago === false ? 'a pagar' : 'pago') + (x.l.vencimento ? ' · venc. ' + fmtDate(x.l.vencimento) : ''))), h('b', null, brl(x.valor)));
    const parcL = doCat('Parceria'), funcL = doCat('Salários');
    const somaX = a => a.reduce((t, x) => t + x.valor, 0);
    const sub = t => h('div', { class: 'note', style: 'margin-top:10px;font-weight:600' }, t);
    cols.append(h('div', { class: 'card' }, h('h2', null, 'Pagamento de parceiros e equipe'),
      sub('Parceiros'),
      parcL.length ? h('div', { class: 'list' }, parcL.map(linhaL)) : h('div', { class: 'empty' }, 'Nenhum pagamento a parceiros neste mês. Lance em Financeiro, categoria “Parceria”.'),
      sub('Comissões dos professores'),
      profsC.length ? h('div', { class: 'list' }, profsC.map(p => h('div', { class: 'it' }, h('span', null, p + ' (' + pctC[p] + '%)', h('div', { class: 'note' }, 'base ' + brl(com.base[p] || 0))), h('b', null, brl(com.previsto[p] || 0))))) : h('div', { class: 'empty' }, 'Nenhum professor com comissão definida.'),
      h('div', { class: 'note' }, 'Comissão sobre a mensalidade bruta dos alunos de cada professor (marcados no cadastro do aluno), independente de presença. Valor previsto sobre todas as cobranças do mês; já recebido: ' + brl(com.total) + '. Para pagar, vá em Despesas.'),
      sub('Funcionários'),
      funcL.length ? h('div', { class: 'list' }, funcL.map(linhaL)) : h('div', { class: 'empty' }, 'Nenhum pagamento de funcionário neste mês. Lance em Financeiro, categoria “Salários”.'),
      h('div', { class: 'it', style: 'margin-top:10px;border-top:1px solid var(--line,#333);padding-top:8px' }, h('span', null, 'Total do mês'), h('b', null, brl(somaX(parcL) + somaX(funcL) + com.totalPrevisto)))));
    // ponto de equilíbrio
    const tk = ticketMedio(); const fixas = desp;
    const nec = tk ? Math.ceil(fixas / tk) : 0;
    const pagantes = S.alunos.filter(a => a.status === 'ativo' && !a.turmaParceiro && valorMensal(a) > 0).length;
    cols.append(h('div', { class: 'card' }, h('h2', null, 'Ponto de equilíbrio'),
      tk ? h('div', { class: 'list' }, h('div', { class: 'it' }, h('span', null, 'Despesas do mês'), h('b', null, brl(fixas))), h('div', { class: 'it' }, h('span', null, 'Mensalidade média'), h('b', null, brl(tk))), h('div', { class: 'it' }, h('span', null, 'Alunos pagantes necessários'), h('b', null, nec)), h('div', { class: 'it' }, h('span', null, 'Alunos pagantes hoje'), h('b', null, pagantes)),
        h('div', { class: 'note' }, pagantes >= nec ? 'Só com mensalidades já cobre as despesas (sem contar a parceria).' : 'Faltam ' + (nec - pagantes) + ' aluno(s) pagantes para cobrir as despesas só com mensalidades.')) : h('div', { class: 'empty' }, 'Defina planos nos alunos para calcular.')));
    // parceria
    const par = cfg().parceria; const np = S.alunos.filter(a => a.status === 'ativo' && a.turmaParceiro);
    const exc = Math.max(0, np.length - par.base);
    const tkp = np.length ? np.map(valorMensal).reduce((s, x) => s + x, 0) / np.length : 0;
    cols.append(h('div', { class: 'card' }, h('h2', null, 'Parceria de jiu-jitsu'), h('div', { class: 'list' },
      h('div', { class: 'it' }, h('span', null, 'Valor fixo mensal'), h('b', null, brl(par.fixo))),
      h('div', { class: 'it' }, h('span', null, 'Alunos da turma do parceiro'), h('b', null, np.length)),
      h('div', { class: 'it' }, h('span', null, `Acima de ${par.base} alunos`), h('b', null, exc)),
      h('div', { class: 'it' }, h('span', null, `Estimativa de ${par.percentualExcedente}% do excedente`), h('b', null, brl(exc * tkp * par.percentualExcedente / 100)))),
      h('div', { class: 'note' }, 'A turma do parceiro começa em 2027. Ajuste as regras em Configurações. O valor fixo entra como receita pelos lançamentos.')));
    box.append(cols);
    // lançamentos
    const itens = lancMes(mes, 'despesa').concat(lancMes(mes, 'receita')).sort((a, b) => a.l.tipo.localeCompare(b.l.tipo) || b.valor - a.valor);
    box.append(h('div', { class: 'card' }, h('h2', null, 'Lançamentos de ' + monthLabel(mes)),
      itens.length ? h('div', { class: 'tw' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Tipo', 'Descrição', 'Categoria', 'Quando', 'Valor'].map(c => h('th', null, c)))),
        h('tbody', null, itens.map(x => h('tr', { class: 'click', onclick: () => abrirLanc(x.l.id) }, h('td', null, pill(x.l.tipo === 'receita' ? 'Receita' : 'Despesa', x.l.tipo === 'receita' ? 'ok' : 'warn')), h('td', null, x.l.descricao), h('td', { class: 'mut' }, x.l.categoria || ''), h('td', { class: 'mut' }, x.l.recorrente ? 'todo mês' : fmtDate(x.l.data)), h('td', { class: 'r' }, brl(x.valor))))))) : h('div', { class: 'empty' }, 'Nenhum lançamento neste mês. Use + Lançamento para incluir despesas e receitas.')));
  }
  return render;
};

function abrirLanc(id) {
  const l0 = id ? S.lancamentos.find(x => x.id === id) : { tipo: 'despesa', recorrente: false, data: todayISO() };
  if (!l0) return;
  const tipo = sel([['despesa', 'Despesa'], ['receita', 'Receita']], l0.tipo);
  const desc = h('input', { type: 'text', value: l0.descricao || '' });
  const cat = sel(CATS, l0.categoria || 'Outros');
  const valor = h('input', { type: 'number', step: '0.01', min: '0', value: l0.valor || '' });
  const rec = h('input', { type: 'checkbox', checked: !!l0.recorrente });
  const data = h('input', { type: 'date', value: l0.data || todayISO() });
  const ini = h('input', { type: 'month', value: l0.inicio || curMonth() });
  const fim = h('input', { type: 'month', value: l0.fim || '' });
  const diaV = h('input', { type: 'number', min: '1', max: '31', value: l0.diaVenc || '' });
  const fData = fld('Data', data), fIni = fld('Começa em', ini), fFim = fld('Termina em (opcional)', fim), fDia = fld('Dia do vencimento', diaV);
  const sync = () => { fData.style.display = rec.checked ? 'none' : ''; fIni.style.display = fFim.style.display = fDia.style.display = rec.checked ? '' : 'none'; };
  rec.addEventListener('change', sync); sync();
  const body = h('div', { class: 'grid2' }, fld('Tipo', tipo), fld('Categoria', cat), fld('Descrição', desc, 'wide'), fld('Valor (R$)', valor), h('label', { class: 'ck' }, rec, 'Repete todo mês'), fData, fIni, fFim, fDia);
  const actions = [{ label: 'Cancelar' }];
  if (id) actions.push({ label: 'Excluir', cls: 'danger', stay: true, fn: () => { confirmBox('Excluir este lançamento? Se for recorrente, ele some de todos os meses. Para só encerrar, use "Termina em".', 'Excluir', async () => { const ok = await act(del('lancamentos', id), 'Excluído'); if (ok !== false) mm.close(); return ok; }); return false; } });
  actions.push({ label: 'Salvar', cls: 'pri', fn: () => {
    if (!desc.value.trim() || num(valor.value) <= 0) { toast('Informe descrição e valor.', 'bad'); return false; }
    const o = { tipo: tipo.value, descricao: desc.value.trim(), categoria: cat.value, valor: num(valor.value), recorrente: rec.checked };
    if (rec.checked) { o.inicio = ini.value || curMonth(); o.fim = fim.value || null; o.data = null; o.diaVenc = diaV.value ? Math.round(num(diaV.value)) : null; } else { o.data = data.value || todayISO(); o.inicio = null; o.fim = null; }
    const base = Object.assign({}, l0); delete base.id;
    return act(put('lancamentos', id || 'l' + uid(), Object.assign(base, o)), 'Lançamento salvo');
  } });
  const mm = openModal(id ? 'Editar lançamento' : 'Novo lançamento', body, { actions });
}

/* ===== Despesas do dia a dia ===== */
VIEWS.despesas = function (root) {
  let mes = curMonth();
  const data = h('input', { type: 'date', value: todayISO() });
  const desc = h('input', { type: 'text', placeholder: 'O que foi? Ex.: papel higiênico, café, lâmpada', autocomplete: 'off' });
  const cat = sel(CATS, 'Limpeza');
  const valor = h('input', { type: 'number', step: '0.01', min: '0', placeholder: '0,00' });
  const forma = sel(FORMAS.concat(['Dinheiro do caixa']), 'Pix');
  const quem = h('input', { type: 'text', placeholder: 'Quem pagou (opcional)' });
  const obs = h('input', { type: 'text', placeholder: 'Observação / nota fiscal (opcional)' });
  const paga = h('input', { type: 'checkbox', checked: true });
  const venc = h('input', { type: 'date', value: todayISO() });
  const fVenc = fld('Vence em', venc), fForma = fld('Forma de pagamento', forma), fQuem = fld('Quem pagou', quem);
  const syncPg = () => { fVenc.style.display = paga.checked ? 'none' : ''; fForma.style.display = fQuem.style.display = paga.checked ? '' : 'none'; };
  paga.addEventListener('change', syncPg); syncPg();
  const tiles = h('div', { class: 'tiles' }), lista = h('div', { class: 'tw' }), fixasBox = h('div', { class: 'tw' });
  async function salvar() {
    if (!desc.value.trim() || num(valor.value) <= 0 || !data.value) { toast('Informe a data, o que foi e o valor.', 'bad'); return; }
    const r = await act(put('lancamentos', 'd' + uid(), { tipo: 'despesa', miuda: true, descricao: desc.value.trim(), categoria: cat.value, valor: num(valor.value), recorrente: false, data: data.value, pago: paga.checked, pagoEm: paga.checked ? data.value : null, vencimento: paga.checked ? null : (venc.value || data.value), forma: paga.checked ? forma.value : null, pagoPor: paga.checked ? quem.value.trim() || null : null, obs: obs.value.trim() || null }), paga.checked ? 'Despesa registrada' : 'Despesa a pagar registrada');
    if (r !== false) { desc.value = ''; valor.value = ''; obs.value = ''; desc.focus(); }
  }
  [desc, valor, quem, obs].forEach(x => x.addEventListener('keydown', e => { if (e.key === 'Enter') salvar(); }));
  const bar = monthBar(() => mes, v => { mes = v; render(); });
  root.append(h('div', { class: 'head' }, h('h1', null, 'Despesas do dia a dia'), h('div', { class: 'tools' }, bar)),
    h('div', { class: 'card' }, h('h2', null, 'Registrar despesa'),
      h('div', { class: 'grid2' }, fld('Data', data), fld('O que foi', desc), fld('Categoria', cat), fld('Valor (R$)', valor), h('label', { class: 'ck' }, paga, 'Já foi paga'), fVenc, fForma, fQuem, fld('Observação', obs, 'wide')),
      h('div', null, h('button', { class: 'btn pri', onclick: salvar }, 'Registrar despesa'))),
    tiles, h('div', { class: 'card' }, h('h2', null, 'Despesas fixas previstas do mês'), fixasBox), h('div', { class: 'card' }, h('h2', null, 'Despesas lançadas no mês'), lista));
  function render() {
    const todas = S.lancamentos.filter(l => l.tipo === 'despesa' && !l.recorrente && (l.data || '').slice(0, 7) === mes).sort((a, b) => (b.data || '').localeCompare(a.data || ''));
    const miudas = todas.filter(l => l.miuda);
    const tot = miudas.reduce((s, l) => s + (+l.valor || 0), 0);
    const porCat = {}; miudas.forEach(l => { porCat[l.categoria || 'Outros'] = (porCat[l.categoria || 'Outros'] || 0) + (+l.valor || 0); });
    const top = Object.entries(porCat).sort((a, b) => b[1] - a[1])[0];
    tiles.replaceChildren(tile('Despesas miúdas do mês', brl(tot), miudas.length + ' lançamento(s)'), tile('Maior categoria', top ? top[0] : '—', top ? brl(top[1]) : ''), tile('A pagar', brl(todas.filter(l => l.pago === false).reduce((s, l) => s + (+l.valor || 0), 0)), todas.filter(l => l.pago === false).length + ' conta(s) em aberto', todas.some(l => l.pago === false && (l.vencimento || l.data) < todayISO()) ? 'bad' : ''), tile('Todas as despesas avulsas', brl(todas.reduce((s, l) => s + (+l.valor || 0), 0)), 'inclui as lançadas em Financeiro'));
    const fx = lancMes(mes, 'despesa').filter(x => x.l.recorrente);
    const comP = comissoesMes(mes);
    Object.entries(cfg().comissoes || {}).filter(([, p]) => +p > 0).forEach(([p, pc]) => { const v = comP.previsto[p] || 0; const pg = (S.fixas[mes] || {})['comissao-' + p]; if (v > 0 || (pg && pg.pago)) fx.push({ l: { id: 'comissao-' + p, descricao: 'Comissão — ' + p + ' (' + pc + '%)', categoria: 'Comissões' }, valor: v }); });
    const pgFx = k => (S.fixas[mes] || {})[k];
    fixasBox.replaceChildren();
    if (!fx.length) fixasBox.append(h('div', { class: 'empty' }, 'Nenhuma despesa fixa prevista para este mês. Cadastre em Financeiro com “Repete todo mês”.'));
    else {
      const prev = fx.reduce((s, x) => s + x.valor, 0), pago = fx.reduce((s, x) => s + ((pgFx(x.l.id) || {}).pago ? +((pgFx(x.l.id) || {}).valorPago != null ? pgFx(x.l.id).valorPago : x.valor) : 0), 0);
      fixasBox.append(h('div', { class: 'note' }, 'Previsto: ' + brl(prev) + ' · Pago: ' + brl(pago) + ' · A pagar: ' + brl(Math.max(0, prev - pago))),
        h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Despesa', 'Categoria', 'Vence', 'Previsto', 'Situação', ''].map(c => h('th', null, c)))),
          h('tbody', null, fx.map(x => { const p = pgFx(x.l.id) || {}; const venc = x.l.diaVenc ? mes + '-' + pad(Math.min(+x.l.diaVenc, daysInMonth(mes))) : '';
            return h('tr', null, h('td', null, x.l.descricao), h('td', { class: 'mut' }, x.l.categoria || ''), h('td', { class: 'mut' }, venc ? fmtDate(venc) : '—'), h('td', { class: 'r' }, brl(x.valor)),
              h('td', null, p.pago ? pill('Paga em ' + fmtDate(p.pagoEm) + (p.forma ? ' · ' + p.forma : ''), 'ok') : (venc && venc < todayISO() ? pill('Atrasada', 'bad') : pill('Prevista', 'warn'))),
              h('td', null, p.pago ? h('button', { class: 'btn sm', onclick: () => confirmBox('Desfazer o pagamento de ' + x.l.descricao + '?', 'Desfazer', () => act(putItem('fixas', mes, x.l.id, { pago: false, pagoEm: null, valorPago: null, forma: null, obs: p.obs || null }), 'Pagamento desfeito')) }, 'Desfazer') : h('button', { class: 'btn sm pri', onclick: () => pagarFixa(mes, x) }, 'Marcar como paga')));
          }))));
    }
    lista.replaceChildren();
    if (!todas.length) { lista.append(h('div', { class: 'empty' }, 'Nenhuma despesa avulsa neste mês.')); return; }
    lista.append(h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Data', 'Descrição', 'Categoria', 'Situação', 'Forma', 'Quem pagou', 'Valor', ''].map(c => h('th', null, c)))),
      h('tbody', null, todas.map(l => h('tr', { class: 'click', onclick: () => abrirDespesa(l.id) }, h('td', null, fmtDate(l.data)), h('td', null, l.descricao, l.obs ? h('div', { class: 'note' }, l.obs) : null), h('td', { class: 'mut' }, l.categoria || ''), h('td', null, l.pago === false ? ((l.vencimento || l.data) < todayISO() ? pill('Atrasada · venceu ' + fmtDate(l.vencimento || l.data), 'bad') : pill('A pagar · vence ' + fmtDate(l.vencimento || l.data), 'warn')) : pill('Paga', 'ok')), h('td', { class: 'mut' }, l.forma || ''), h('td', { class: 'mut' }, l.pagoPor || ''), h('td', { class: 'r' }, brl(l.valor)),
        h('td', { onclick: e => e.stopPropagation() }, l.pago === false ? h('button', { class: 'btn sm', onclick: () => marcarPaga(l) }, 'Marcar como paga') : null))))));
  }
  return render;
};
function pagarFixa(mes, x) {
  const dt = h('input', { type: 'date', value: todayISO() }), vp = h('input', { type: 'number', step: '0.01', min: '0', value: x.valor }), forma = sel(FORMAS.concat(['Dinheiro do caixa', 'Boleto']), 'Pix'), obs = h('input', { type: 'text', placeholder: 'Observação / nº do comprovante (opcional)' });
  openModal('Marcar como paga', h('div', { class: 'grid2' }, h('div', { class: 'wide' }, h('b', null, x.l.descricao), ' · ' + monthLabel(mes) + ' · previsto ' + brl(x.valor)), fld('Pago em', dt), fld('Valor pago (R$)', vp), fld('Forma de pagamento', forma), fld('Observação', obs, 'wide')),
    { actions: [{ label: 'Cancelar' }, { label: 'Confirmar pagamento', cls: 'pri', fn: () => { if (num(vp.value) <= 0) { toast('Informe o valor pago.', 'bad'); return false; } return act(putItem('fixas', mes, x.l.id, { pago: true, pagoEm: dt.value || todayISO(), valorPago: num(vp.value), forma: forma.value, obs: obs.value.trim() || null }), 'Despesa paga'); } }] });
}
function marcarPaga(l) {
  const forma = sel(FORMAS.concat(['Dinheiro do caixa']), 'Pix'), dt = h('input', { type: 'date', value: todayISO() });
  openModal('Marcar como paga', h('div', { class: 'grid2' }, h('div', { class: 'wide' }, h('b', null, l.descricao), ' · ', brl(l.valor)), fld('Pago em', dt), fld('Forma de pagamento', forma)), { actions: [{ label: 'Cancelar' }, { label: 'Confirmar pagamento', cls: 'pri', fn: () => { const o = Object.assign({}, l, { pago: true, pagoEm: dt.value || todayISO(), forma: forma.value }); delete o.id; return act(put('lancamentos', l.id, o), 'Despesa paga'); } }] });
}
function abrirDespesa(id) {
  const l = S.lancamentos.find(x => x.id === id); if (!l) return;
  const data = h('input', { type: 'date', value: l.data || '' }), desc = h('input', { type: 'text', value: l.descricao || '' }), cat = sel(CATS, l.categoria || 'Outros'), valor = h('input', { type: 'number', step: '0.01', min: '0', value: l.valor });
  const forma = sel([''].concat(FORMAS, ['Dinheiro do caixa']), l.forma || ''), quem = h('input', { type: 'text', value: l.pagoPor || '' }), obs = h('input', { type: 'text', value: l.obs || '' });
  const paga = h('input', { type: 'checkbox', checked: l.pago !== false }), venc = h('input', { type: 'date', value: l.vencimento || l.data || '' });
  const body = h('div', { class: 'grid2' }, fld('Data', data), fld('O que foi', desc), fld('Categoria', cat), fld('Valor (R$)', valor), h('label', { class: 'ck' }, paga, 'Já foi paga'), fld('Vence em (se ainda não paga)', venc), fld('Forma de pagamento', forma), fld('Quem pagou', quem), fld('Observação', obs, 'wide'));
  const mm = openModal('Editar despesa', body, { actions: [{ label: 'Cancelar' },
    { label: 'Excluir', cls: 'danger', stay: true, fn: () => { confirmBox('Excluir esta despesa?', 'Excluir', async () => { const ok = await act(del('lancamentos', id), 'Excluída'); if (ok !== false) mm.close(); return ok; }); return false; } },
    { label: 'Salvar', cls: 'pri', fn: () => { if (!desc.value.trim() || num(valor.value) <= 0 || !data.value) { toast('Informe data, descrição e valor.', 'bad'); return false; } const o = Object.assign({}, l, { descricao: desc.value.trim(), categoria: cat.value, valor: num(valor.value), data: data.value, pago: paga.checked, pagoEm: paga.checked ? (l.pagoEm || data.value) : null, vencimento: paga.checked ? null : (venc.value || data.value), forma: paga.checked ? forma.value || null : null, pagoPor: quem.value.trim() || null, obs: obs.value.trim() || null }); delete o.id; return act(put('lancamentos', id, o), 'Despesa salva'); } }] });
}

/* ===== Produtos ===== */
VIEWS.produtos = function (root) {
  let mes = curMonth();
  const tiles = h('div', { class: 'tiles' }), tabela = h('div', { class: 'tw' }), vend = h('div', { class: 'tw' });
  const bar = monthBar(() => mes, v => { mes = v; render(); });
  root.append(h('div', { class: 'head' }, h('h1', null, 'Produtos e vendas'), h('div', { class: 'tools' }, bar, h('button', { class: 'btn', onclick: () => abrirProduto(null) }, '+ Produto'), h('button', { class: 'btn pri', onclick: () => abrirVenda() }, 'Registrar venda'))),
    tiles, h('div', { class: 'card' }, h('h2', null, 'Estoque e preços'), tabela), h('div', { class: 'card' }, h('h2', null, 'Vendas do mês'), vend));
  function render() {
    const vs = vendasMes(mes);
    const baixo = S.produtos.filter(p => p.ativo !== false && p.minimo > 0 && p.estoque <= p.minimo).length;
    tiles.replaceChildren(tile('Vendido no mês', brl(receitaVendas(mes)), vs.length + ' venda(s)', 'ok'), tile('Lucro bruto', brl(lucroVendas(mes)), 'preço menos custo'), tile('Estoque baixo', baixo, 'produtos no mínimo ou abaixo', baixo ? 'bad' : ''),
      tile('Valor em estoque', brl(S.produtos.reduce((s, p) => s + (+p.estoque || 0) * (+p.custo || 0), 0)), 'a preço de custo'));
    tabela.replaceChildren();
    if (!S.produtos.length) tabela.append(h('div', { class: 'empty' }, 'Nenhum produto cadastrado.'));
    else tabela.append(h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Produto', 'Categoria', 'Preço', 'Custo', 'Estoque', 'Mínimo', ''].map(c => h('th', null, c)))),
      h('tbody', null, S.produtos.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).map(p => h('tr', { class: 'click', onclick: () => abrirProduto(p.id) },
        h('td', null, p.nome, p.ativo === false ? h('span', { style: 'margin-left:6px' }, pill('inativo', 'mut')) : null), h('td', { class: 'mut' }, p.categoria || ''), h('td', { class: 'r' }, p.preco ? brl(p.preco) : h('span', { class: 'note' }, 'definir')), h('td', { class: 'r' }, brl(p.custo)),
        h('td', { class: 'r' }, p.minimo > 0 && p.estoque <= p.minimo ? pill(String(p.estoque), 'bad') : String(p.estoque || 0)), h('td', { class: 'r mut' }, p.minimo || 0), h('td', null, h('button', { class: 'btn sm', onclick: e => { e.stopPropagation(); abrirVenda(p.id); } }, 'Vender')))))));
    vend.replaceChildren();
    if (!vs.length) vend.append(h('div', { class: 'empty' }, 'Nenhuma venda neste mês.'));
    else vend.append(h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Data', 'Produto', 'Qtd', 'Total', 'Cliente', 'Forma', 'Nº transação', ''].map(c => h('th', null, c)))),
      h('tbody', null, vs.sort((a, b) => (b.data || '').localeCompare(a.data || '')).map(v => h('tr', null, h('td', null, fmtDate(v.data)), h('td', null, v.nome + (v.tamanho ? ' (' + v.tamanho + ')' : '')), h('td', { class: 'r' }, v.qtd), h('td', { class: 'r' }, brl(v.total)), h('td', { class: 'mut' }, (M.aluno[v.alunoId] || {}).nome || v.cliente || ''), h('td', { class: 'mut' }, v.forma || ''), h('td', { class: 'mut' }, v.transacao || ''),
        h('td', null, h('button', { class: 'btn sm danger', onclick: () => confirmBox('Cancelar esta venda? O estoque será devolvido.', 'Cancelar venda', async () => {
          const r = await act(putItem('vendas', mes, v.key, Object.assign(itemSemKey(v), { status: 'cancelado' })), 'Venda cancelada');
          const p = M.produto[v.produtoId]; if (r !== false && p) await act(patch('produtos', p.id, estoqueDepois(p, v.tamanho, +v.qtd || 0)));
          return r; }) }, 'Cancelar')))))));
  }
  return render;
};

/* Estoque por tamanho (opcional): produto.tamanhos = ['P','M',...], produto.estoqueTam = {P:2,...}; estoque = soma. */
function estoqueDepois(p, tam, delta) {
  if (Array.isArray(p.tamanhos) && p.tamanhos.length && tam) {
    const et = Object.assign({}, p.estoqueTam || {}); et[tam] = (+et[tam] || 0) + delta;
    return { estoqueTam: et, estoque: p.tamanhos.reduce((s, t) => s + (+et[t] || 0), 0) };
  }
  return { estoque: (+p.estoque || 0) + delta };
}
function abrirProduto(id) {
  const p0 = id ? M.produto[id] : { ativo: true, estoque: 0, minimo: 0, custo: 0, preco: 0, categoria: 'Equipamento' };
  if (!p0) return;
  const nome = h('input', { type: 'text', value: p0.nome || '' });
  const cat = h('input', { type: 'text', value: p0.categoria || '' });
  const preco = h('input', { type: 'number', step: '0.01', min: '0', value: p0.preco || 0 });
  const custo = h('input', { type: 'number', step: '0.01', min: '0', value: p0.custo || 0 });
  const est = h('input', { type: 'number', step: '1', value: p0.estoque || 0 });
  const min = h('input', { type: 'number', step: '1', min: '0', value: p0.minimo || 0 });
  const ativo = h('input', { type: 'checkbox', checked: p0.ativo !== false });
  const tams = h('input', { type: 'text', value: (p0.tamanhos || []).join(', '), placeholder: 'Ex.: PP, P, M, G, GG, EXGG (vazio = sem controle por tamanho)' });
  const tamBox = h('div', { class: 'grid2 wide' }); let tamIn = {};
  const lerTams = () => tams.value.split(',').map(x => x.trim()).filter(Boolean);
  const desenha = () => {
    const ts = lerTams(); const antes = {}; Object.keys(tamIn).forEach(t => (antes[t] = tamIn[t].value)); tamIn = {};
    tamBox.replaceChildren(); est.disabled = ts.length > 0;
    ts.forEach(t => { tamIn[t] = h('input', { type: 'number', step: '1', min: '0', value: antes[t] != null ? antes[t] : ((p0.estoqueTam || {})[t] || 0) }); tamBox.append(fld('Estoque ' + t, tamIn[t])); });
  };
  tams.addEventListener('change', desenha); desenha();
  const body = h('div', { class: 'grid2' }, fld('Produto', nome, 'wide'), fld('Categoria', cat), fld('Preço de venda (R$)', preco), fld('Custo (R$)', custo), fld('Tamanhos (opcional)', tams, 'wide'), tamBox, fld('Estoque atual (sem tamanho)', est), fld('Avisar quando chegar a', min), h('label', { class: 'ck' }, ativo, 'Ativo'));
  const actions = [{ label: 'Cancelar' }];
  if (id) actions.push({ label: 'Excluir', cls: 'danger', stay: true, fn: () => { confirmBox('Excluir o produto? As vendas já feitas continuam registradas. Para só esconder, desmarque "Ativo".', 'Excluir', async () => { const ok = await act(del('produtos', id), 'Excluído'); if (ok !== false) mm.close(); return ok; }); return false; } });
  actions.push({ label: 'Salvar', cls: 'pri', fn: () => {
    if (!nome.value.trim()) { toast('Informe o nome.', 'bad'); return false; }
    const ts = lerTams(), et = {}; ts.forEach(t => (et[t] = Math.round(num(tamIn[t] ? tamIn[t].value : 0))));
    return act(put('produtos', id || 'p' + uid(), { nome: nome.value.trim(), categoria: cat.value.trim(), preco: num(preco.value), custo: num(custo.value), tamanhos: ts, estoqueTam: et, estoque: ts.length ? ts.reduce((s, t) => s + et[t], 0) : Math.round(num(est.value)), minimo: Math.round(num(min.value)), ativo: ativo.checked }), 'Produto salvo');
  } });
  const mm = openModal(id ? 'Editar produto' : 'Novo produto', body, { actions });
}

function abrirVenda(prodId) {
  const ativos = S.produtos.filter(p => p.ativo !== false);
  if (!ativos.length) { toast('Cadastre um produto primeiro.', 'bad'); return; }
  const ps = sel(ativos.map(p => [p.id, p.nome + ' (estoque ' + (p.estoque || 0) + ')']), prodId || ativos[0].id);
  const qtd = h('input', { type: 'number', min: '1', step: '1', value: '1' });
  const tamSel = h('select'), tamFld = fld('Tamanho', tamSel);
  const montaTam = () => { const p = M.produto[ps.value] || {}, ts = p.tamanhos || []; tamSel.replaceChildren(...ts.map(t => h('option', { value: t }, t + ' (estoque ' + ((p.estoqueTam || {})[t] || 0) + ')'))); tamFld.style.display = ts.length ? '' : 'none'; };
  ps.addEventListener('change', montaTam); montaTam();
  const preco = h('input', { type: 'number', step: '0.01', min: '0' });
  const data = h('input', { type: 'date', value: todayISO() });
  const forma = sel(MEIOS, 'Pix');
  const cliente = h('input', { type: 'text', placeholder: 'Cliente avulso (opcional)' });
  const trans = h('input', { type: 'text', placeholder: 'Maquininha: nº da transação / NSU. Pix: código' });
  let aluno = null; const escolhido = h('div', { class: 'note' }, 'Cliente: nenhum aluno escolhido.');
  const total = h('b');
  const upd = () => { total.textContent = brl(num(preco.value) * Math.max(1, Math.round(num(qtd.value)))); };
  ps.addEventListener('change', () => { preco.value = (M.produto[ps.value] || {}).preco || ''; upd(); });
  preco.value = (M.produto[ps.value] || {}).preco || ''; preco.addEventListener('input', upd); qtd.addEventListener('input', upd); upd();
  const body = h('div', { style: 'display:flex;flex-direction:column;gap:12px' }, h('div', { class: 'grid2' }, fld('Produto', ps), tamFld, fld('Quantidade', qtd), fld('Preço unitário (R$)', preco), fld('Data', data), fld('Forma de pagamento', forma), fld('Nº da transação (maquininha ou Pix)', trans)),
    alunoPicker(a => { aluno = a; escolhido.textContent = 'Cliente: ' + a.nome; cliente.value = ''; }), escolhido, fld('Cliente avulso', cliente), h('div', null, 'Total: ', total));
  openModal('Registrar venda', body, { actions: [{ label: 'Cancelar' }, { label: 'Registrar', cls: 'pri', fn: async () => {
    const p = M.produto[ps.value]; const q = Math.round(num(qtd.value));
    if (!p || q < 1 || num(preco.value) <= 0 || !data.value) { toast('Informe produto, quantidade, preço e data.', 'bad'); return false; }
    const tam = (p.tamanhos || []).length ? tamSel.value : null;
    const disp = tam ? +((p.estoqueTam || {})[tam]) || 0 : +p.estoque || 0;
    if (disp < q && !window.__semEstoqueOk) { toast('Estoque insuficiente (' + disp + '). Ajuste o estoque do produto antes.', 'bad'); return false; }
    const vObj = { produtoId: p.id, nome: p.nome, qtd: q, precoUnit: num(preco.value), total: num(preco.value) * q, custoUnit: +p.custo || 0, tamanho: tam, alunoId: aluno ? aluno.id : null, cliente: aluno ? null : cliente.value.trim() || null, forma: forma.value, transacao: trans.value.trim() || null, data: data.value, status: 'ok' };
    aplicaTaxa(vObj, true, vObj.total);
    const r = await act(putItem('vendas', data.value.slice(0, 7), uid(), vObj), 'Venda registrada');
    if (r !== false) await act(patch('produtos', p.id, estoqueDepois(p, tam, -q)));
    return r;
  } }] });
}

/* ===== Configurações ===== */
VIEWS.config = function (root) {
  const box = h('div', { style: 'display:flex;flex-direction:column;gap:18px' });
  root.append(h('div', { class: 'head' }, h('h1', null, 'Configurações')), box);
  return () => {
    const foco = document.activeElement; if (foco && box.contains(foco) && (foco.tagName === 'INPUT')) return;
    box.replaceChildren();
    const c = cfg();
    // academia
    const nome = h('input', { type: 'text', value: c.academia });
    box.append(h('div', { class: 'card' }, h('h2', null, 'Academia'), h('div', { class: 'grid2' }, fld('Nome da academia', nome)),
      h('div', null, h('button', { class: 'btn', onclick: () => act(put('config', 'geral', Object.assign({}, c, { academia: nome.value.trim() || c.academia })), 'Salvo') }, 'Salvar'))));
    // parceria
    const base = h('input', { type: 'number', min: '0', value: c.parceria.base }), pct = h('input', { type: 'number', min: '0', max: '100', value: c.parceria.percentualExcedente }), fixo = h('input', { type: 'number', min: '0', step: '0.01', value: c.parceria.fixo });
    box.append(h('div', { class: 'card' }, h('h2', null, 'Parceria de jiu-jitsu'), h('div', { class: 'grid2' }, fld('Alunos incluídos no valor fixo', base), fld('% sobre o excedente', pct), fld('Valor fixo mensal (R$)', fixo)),
      h('div', null, h('button', { class: 'btn', onclick: () => act(put('config', 'geral', Object.assign({}, c, { parceria: { base: Math.round(num(base.value)), percentualExcedente: num(pct.value), fixo: num(fixo.value) } })), 'Salvo') }, 'Salvar'))));
    // taxas
    const tx0 = c.taxas || {}, fx0 = c.taxasFixas || {};
    const taxIn = MEIOS.map(f => [f, h('input', { type: 'number', step: '0.01', min: '0', max: '30', value: tx0[f] != null ? tx0[f] : TAXAS_PADRAO[f] })]);
    const fxIn = h('input', { type: 'number', step: '0.01', min: '0', value: fx0['Link: boleto'] != null ? fx0['Link: boleto'] : TAXAS_FIXAS_PADRAO['Link: boleto'] });
    box.append(h('div', { class: 'card' }, h('h2', null, 'Taxas de cartão e meios de pagamento'),
      h('div', { class: 'note' }, 'Taxas do Mercado Pago já carregadas. Ao registrar um pagamento, o sistema calcula a taxa e o valor líquido que entra no caixa. Pagamentos já registrados mantêm a taxa da época. Tap não está na lista (taxa não informada).'),
      h('div', { class: 'grid2' }, taxIn.map(([f, el]) => fld(f + ' (%)', el)).concat([fld('Link: boleto — taxa fixa (R$)', fxIn)])),
      h('div', null, h('button', { class: 'btn', onclick: () => { const t = {}; taxIn.forEach(([f, el]) => { if (el.value !== '') t[f] = num(el.value); }); return act(put('config', 'geral', Object.assign({}, c, { taxas: t, taxasFixas: { 'Link: boleto': num(fxIn.value) } })), 'Taxas salvas'); } }, 'Salvar taxas'))));
    const pixIn = h('input', { type: 'text', value: c.pixChave || '', placeholder: 'Chave Pix que aparece na mensagem (CNPJ, e-mail, celular...)' });
    box.append(h('div', { class: 'card' }, h('h2', null, 'Cobrança por WhatsApp'),
      h('div', { class: 'note' }, 'Na lista de Pagamentos, o botão "Cobrar no WhatsApp" abre a conversa com a mensagem pronta; é só apertar enviar. Usa o telefone de quem paga, ou do aluno.'),
      h('div', { class: 'grid2' }, fld('Chave Pix na mensagem (opcional)', pixIn, 'wide')),
      h('div', null, h('button', { class: 'btn', onclick: () => act(put('config', 'geral', Object.assign({}, c, { pixChave: pixIn.value.trim() })), 'Salvo') }, 'Salvar'))));
    // professores
    const profIn = h('input', { type: 'text', value: c.professores.join(', ') });
    box.append(h('div', { class: 'card' }, h('h2', null, 'Professores'), h('div', { class: 'grid2' }, fld('Nomes (separados por vírgula)', profIn, 'wide')),
      h('div', null, h('button', { class: 'btn', onclick: () => act(put('config', 'geral', Object.assign({}, c, { professores: profIn.value.split(',').map(x => x.trim()).filter(Boolean) })), 'Professores salvos') }, 'Salvar')),
      h('div', { class: 'note' }, 'Depois, escolha o professor de cada aula na Grade de aulas, logo abaixo.')));
    const cm0 = c.comissoes || {};
    const cmIn = c.professores.filter(p => p !== 'Gordex' && p !== 'Vicente').map(p => [p, h('input', { type: 'number', step: '0.5', min: '0', max: '100', value: cm0[p] != null ? cm0[p] : 0 })]);
    box.append(h('div', { class: 'card' }, h('h2', null, 'Comissão dos professores'),
      h('div', { class: 'note' }, 'Percentual sobre a mensalidade bruta, dividido pela presença do aluno nas aulas de cada professor. Zero = sem comissão (Gordex, voluntários). A parceria do Vicente segue a regra própria em “Parceria de jiu-jitsu”.'),
      h('div', { class: 'grid2' }, cmIn.map(([p, el]) => fld(p + ' (%)', el))),
      h('div', null, h('button', { class: 'btn', onclick: () => { const t = {}; cmIn.forEach(([p, el]) => { t[p] = num(el.value); }); return act(put('config', 'geral', Object.assign({}, c, { comissoes: t })), 'Comissões salvas'); } }, 'Salvar comissões'))));
    // planos
    box.append(h('div', { class: 'card' }, h('h2', null, 'Planos', h('button', { class: 'btn sm', onclick: () => abrirPlano(null) }, '+ Plano')),
      h('div', { class: 'tw' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Plano', 'Tipo', 'Valor', 'Alunos', 'Situação'].map(x => h('th', null, x)))),
        h('tbody', null, S.planos.slice().sort((a, b) => (a.ordem || 99) - (b.ordem || 99)).map(p => h('tr', { class: 'click', onclick: () => abrirPlano(p.id) }, h('td', null, p.nome), h('td', { class: 'mut' }, p.tipo), h('td', { class: 'r' }, brl(p.valor)), h('td', { class: 'r' }, S.alunos.filter(a => a.planoId === p.id).length), h('td', null, p.ativo === false ? pill('inativo', 'mut') : pill('ativo', 'ok')))))))));
    // turmas
    const trs = S.turmas.slice().sort((a, b) => ((a.dia + 6) % 7) - ((b.dia + 6) % 7) || a.inicio.localeCompare(b.inicio));
    box.append(h('div', { class: 'card' }, h('h2', null, 'Grade de aulas', h('button', { class: 'btn sm', onclick: () => abrirTurma(null) }, '+ Turma')),
      h('div', { class: 'tw' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Dia', 'Horário', 'Modalidade', 'Professor(a)', 'Observação'].map(x => h('th', null, x)))),
        h('tbody', null, trs.map(t => h('tr', { class: 'click', onclick: () => abrirTurma(t.id) }, h('td', null, DIAS[t.dia]), h('td', null, t.inicio + ' – ' + t.fim), h('td', null, t.modalidade), h('td', null, t.instrutor || h('span', { class: 'note' }, 'definir')), h('td', { class: 'mut' }, (t.parceiro ? 'Parceiro' + (t.vigenciaInicio ? ' · desde ' + fmtDate(t.vigenciaInicio) : '') : t.rotulo || '')))))))));
    // horários de personal
    box.append(personalEditor(c));
    // backup e acesso
    box.append(h('div', { class: 'card' }, h('h2', null, 'Backup e acesso'),
      h('p', { class: 'note' }, 'Os dados ficam no banco Supabase do sistema. Faça um backup de vez em quando: o botão copia tudo em formato JSON para a área de transferência (cole em um arquivo seguro).'),
      h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, h('button', { class: 'btn', onclick: copiarBackup }, 'Copiar backup (JSON)'), h('button', { class: 'btn', onclick: restaurarBackup }, 'Restaurar backup')),
      h('p', { class: 'note' }, 'O acesso é por login. Para criar ou remover usuários, use Authentication no painel do Supabase. Quem tem papel de recepção vê só o check-in.')));
  };
};

function personalEditor(c) {
  const sel0 = new Set(c.personalSlots || []);
  const horas = []; for (let hh = 6; hh <= 21; hh++) horas.push(pad(hh) + ':00');
  const dias = [1, 2, 3, 4, 5, 6];
  const ocupado = (d, hh) => S.turmas.some(t => t.dia === d && (!t.vigenciaInicio || true) && mins(t.inicio) < mins(hh) + 60 && mins(t.fim) > mins(hh));
  const g = h('div', { class: 'slotgrid' }, h('div'), dias.map(d => h('div', { class: 'hd' }, DIAS[d].slice(0, 3))));
  horas.forEach(hh => {
    g.append(h('div', { class: 'hr' }, hh));
    dias.forEach(d => {
      const k = d + '-' + hh, oc = ocupado(d, hh);
      const b = h('button', { class: 'slot ' + (sel0.has(k) ? 'bk done' : oc ? 'off' : 'free'), onclick: async () => {
        if (sel0.has(k)) sel0.delete(k); else sel0.add(k);
        b.className = 'slot ' + (sel0.has(k) ? 'bk done' : oc ? 'off' : 'free'); b.textContent = sel0.has(k) ? 'personal' : oc ? 'aula' : '';
        await act(patch('config', 'geral', { personalSlots: [...sel0].sort() }));
      } }, sel0.has(k) ? 'personal' : oc ? 'aula' : '');
      g.append(b);
    });
  });
  return h('div', { class: 'card' }, h('h2', null, 'Horários disponíveis para personal'), h('div', { class: 'note' }, 'Clique para liberar ou bloquear. “aula” indica horário com turma na grade; você pode liberar mesmo assim, se quiser.'), h('div', { class: 'tw' }, g));
}

function abrirPlano(id) {
  const p0 = id ? M.plano[id] : { tipo: 'mensalidade', ativo: true, meses: 1, valor: 0 };
  if (!p0) return;
  const nome = h('input', { type: 'text', value: p0.nome || '' });
  const tipo = sel([['mensalidade', 'Mensalidade'], ['personal', 'Personal / avulso']], p0.tipo || 'mensalidade');
  const valor = h('input', { type: 'number', step: '0.01', min: '0', value: p0.valor || 0 });
  const meses = h('input', { type: 'number', min: '1', value: p0.meses || 1 });
  const ativo = h('input', { type: 'checkbox', checked: p0.ativo !== false });
  const body = h('div', { class: 'grid2' }, fld('Nome do plano', nome, 'wide'), fld('Tipo', tipo), fld('Valor (R$)', valor), fld('Duração (meses)', meses), h('label', { class: 'ck' }, ativo, 'Ativo'));
  openModal(id ? 'Editar plano' : 'Novo plano', body, { actions: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'pri', fn: () => {
    if (!nome.value.trim()) { toast('Informe o nome.', 'bad'); return false; }
    return act(put('planos', id || 'pl' + uid(), Object.assign({}, p0, { id: undefined, nome: nome.value.trim(), tipo: tipo.value, valor: num(valor.value), meses: Math.round(num(meses.value)) || 1, ativo: ativo.checked, ordem: p0.ordem || 50 })), 'Plano salvo');
  } }] });
}

function abrirTurma(id) {
  const t0 = id ? M.turma[id] : { dia: 1, inicio: '19:00', fim: '20:00', modalidade: 'Kickboxing' };
  if (!t0) return;
  const dia = sel(DIAS.map((d, i) => [i, d]), t0.dia);
  const ini = h('input', { type: 'time', value: t0.inicio }), fim = h('input', { type: 'time', value: t0.fim });
  const mod = sel(['Kickboxing', 'Jiu-Jitsu', 'Kickboxing Feminino', 'Jiu-jitsu Feminino', 'Outra'], t0.modalidade);
  const rot = h('input', { type: 'text', value: t0.rotulo || '' });
  const par = h('input', { type: 'checkbox', checked: !!t0.parceiro });
  const profs = cfg().professores.slice(); if (t0.instrutor && !profs.includes(t0.instrutor)) profs.push(t0.instrutor);
  const instr = sel([['', '— definir —']].concat(profs.map(p => [p, p])), t0.instrutor || '');
  const vig = h('input', { type: 'date', value: t0.vigenciaInicio || '' });
  const body = h('div', { class: 'grid2' }, fld('Dia', dia), fld('Início', ini), fld('Fim', fim), fld('Modalidade', mod), fld('Rótulo (opcional)', rot), h('label', { class: 'ck' }, par, 'Turma do parceiro'), fld('Professor(a)', instr), fld('Vale a partir de', vig));
  const actions = [{ label: 'Cancelar' }];
  if (id) actions.push({ label: 'Excluir', cls: 'danger', stay: true, fn: () => { confirmBox('Excluir esta turma da grade? As presenças já registradas continuam guardadas.', 'Excluir', async () => { const ok = await act(del('turmas', id), 'Excluída'); if (ok !== false) mm.close(); return ok; }); return false; } });
  actions.push({ label: 'Salvar', cls: 'pri', fn: () => {
    if (!ini.value || !fim.value || fim.value <= ini.value) { toast('Confira o horário de início e fim.', 'bad'); return false; }
    return act(put('turmas', id || 't' + uid(), { modalidade: mod.value, dia: +dia.value, inicio: ini.value, fim: fim.value, rotulo: rot.value.trim() || null, parceiro: par.checked || null, instrutor: instr.value || null, vigenciaInicio: vig.value || null }), 'Turma salva');
  } });
  const mm = openModal(id ? 'Editar turma' : 'Nova turma', body, { actions });
}

function copiarBackup() {
  const dump = JSON.stringify({ geradoEm: new Date().toISOString(), alunos: S.alunos, planos: S.planos, turmas: S.turmas, produtos: S.produtos, lancamentos: S.lancamentos, config: S.config, pagamentos: S.pagamentos, presencas: S.presencas, vendas: S.vendas, personal: S.personal, fixas: S.fixas });
  const mostra = () => { const ta = h('textarea', { rows: 12, readonly: true, value: dump }); openModal('Backup', h('div', null, h('p', { class: 'note' }, 'Selecione tudo (Ctrl+A) e copie.'), ta), { actions: [{ label: 'Fechar' }] }); setTimeout(() => ta.select(), 50); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(dump).then(() => toast('Backup copiado (' + Math.round(dump.length / 1024) + ' KB)'), mostra); else mostra();
}


async function restaurarBackup() {
  const ta = h('textarea', { rows: 10, placeholder: 'Cole aqui o backup (JSON)' });
  const prog = h('div', { class: 'note' });
  openModal('Restaurar backup', h('div', null, h('p', { class: 'note' }, 'Cole o JSON copiado em "Copiar backup". Os registros do backup substituem os de mesmo código; o restante é mantido.'), ta, prog), { actions: [{ label: 'Fechar' }, { label: 'Restaurar', cls: 'pri', stay: true, fn: async () => {
    let b; try { b = JSON.parse(ta.value); } catch (e) { toast('O texto colado não é um backup válido.', 'bad'); return false; }
    const rows = [];
    ['alunos', 'planos', 'turmas', 'produtos', 'lancamentos'].forEach(c => (b[c] || []).forEach(x => { const d = Object.assign({}, x); delete d.id; rows.push({ collection: c, id: x.id, data: clean(d) }); }));
    Object.keys(b.config || {}).forEach(k => rows.push({ collection: 'config', id: k, data: clean(b.config[k]) }));
    ['pagamentos', 'presencas', 'vendas', 'personal', 'fixas'].forEach(c => Object.keys(b[c] || {}).forEach(k => rows.push({ collection: c, id: k, data: { itens: clean(b[c][k]) } })));
    if (!rows.length) { toast('Backup vazio.', 'bad'); return false; }
    try { await bulkUpsert(rows, n => { prog.textContent = 'Restaurando… ' + n + ' de ' + rows.length; }); } catch (e) { console.error(e); toast('A restauração falhou: ' + (e.message || e), 'bad'); return false; }
    prog.textContent = 'Concluído: ' + rows.length + ' registros.'; toast('Backup restaurado');
    return false;
  } }] });
}

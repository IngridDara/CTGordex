'use strict';
/* ===== utilidades ===== */
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const FORMAS = ['Pix', 'Cartão recorrente', 'Cartão de crédito', 'Cartão de débito', 'Dinheiro', 'Link'];
/* Meios de recebimento (Mercado Pago) com taxa padrão. Editáveis em Configurações. */
const TAXAS_PADRAO = { 'Pix': 0, 'Dinheiro': 0, 'Cartão recorrente': 0, 'Pix (QR da maquininha)': 0.49, 'Débito (maquininha)': 1.99, 'Crédito à vista (maquininha)': 4.98, 'Crédito 2x a 6x (maquininha)': 2.99, 'Crédito 7x a 12x (maquininha)': 3.09, 'Crédito 13x a 18x (maquininha)': 3.19,
  'QR Code: crédito': 3.98, 'Link: crédito à vista': 4.98, 'Link: crédito 2x a 6x': 2.99, 'Link: crédito 7x a 12x': 3.09, 'Link: crédito 13x a 18x': 3.09, 'Link: Pix': 0.99, 'Link: boleto': 0 };
const TAXAS_FIXAS_PADRAO = { 'Link: boleto': 3.49 };
const MEIOS = Object.keys(TAXAS_PADRAO);
const LEGADO = { 'Cartão de crédito': 'Crédito à vista (maquininha)', 'Cartão de débito': 'Débito (maquininha)', 'Link': 'Link: crédito à vista' };
const meiosOpts = atual => MEIOS.concat(atual && !MEIOS.includes(atual) ? [atual] : []);
const STATUS = [['ativo', 'Ativo'], ['pausado', 'Pausado'], ['experimental', 'Experimental'], ['pre-cadastro', 'Pré-cadastro'], ['inativo', 'Inativo']];
const MODS = ['Kickboxing', 'Kickboxing Misto', 'Kickboxing Feminino', 'Jiu-Jitsu', 'Jiu-jitsu Feminino', 'Personal Fight'];
const OBJ = ['Defesa pessoal', 'Condicionamento físico', 'Emagrecimento', 'Saúde', 'Lazer', 'Competiçoes', 'Competicoes amadoras', 'Competiçoes profissionais'];
const CATS = ['Aluguel', 'Impostos', 'Energia', 'Água', 'Internet', 'Salários', 'Manutenção', 'Marketing', 'Equipamentos', 'Taxas de cartão', 'Comissões', 'Parceria', 'Limpeza', 'Material de consumo', 'Alimentação', 'Transporte', 'Reparos', 'Retirada do sócio', 'Outros'];

const $ = (s, r) => (r || document).querySelector(s);
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  let val;
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
    else if (k === 'value') val = v;
    else if (k === 'checked') e.checked = !!v;
    else if (k === 'selected') e.selected = !!v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    e.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  if (val !== undefined) e.value = val;
  return e;
}
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const todayISO = () => iso(new Date());
const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const curMonth = () => todayISO().slice(0, 7);
const fmtDate = s => (s ? s.slice(0, 10).split('-').reverse().join('/') : '');
const monthLabel = k => { const p = k.split('-'); return MESES[+p[1] - 1] + ' ' + p[0]; };
const addMonth = (k, n) => { let [y, m] = k.split('-').map(Number); m += n - 1; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + pad(m + 1); };
const daysInMonth = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m, 0).getDate(); };
const brl = n => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(+n || 0);
const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? 0 : n; };
const fone = s => { const d = (s || '').replace(/\D/g, ''); if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`; if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`; return s || ''; };
const mins = t => { const p = t.split(':'); return +p[0] * 60 + +p[1]; };
const idade = s => { const b = new Date(s + 'T00:00:00'), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--; return a; };
const norm = s => (s || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const clean = o => JSON.parse(JSON.stringify(o, (k, v) => (v === undefined ? null : v)));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function cpfOk(c) {
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (const n of [9, 10]) { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); if (((s * 10) % 11) % 10 !== +c[n]) return false; }
  return true;
}
function calcPend(a) {
  const p = [];
  const c = (a.cpf || '').replace(/\D/g, '');
  if (!c) p.push('Sem CPF'); else if (!cpfOk(c)) p.push('CPF inválido');
  if (!a.nascimento) p.push('Sem data de nascimento válida');
  const cel = (a.celular || '').replace(/\D/g, '');
  if (!cel) p.push('Sem celular'); else if (![10, 11].includes(cel.length) || cel[0] === '0') p.push('Celular incompleto');
  if (!a.emergencia) p.push('Sem contato de emergência');
  if (!(a.formasPagamento || []).length) p.push('Sem forma de pagamento');
  if (!a.vencimentoDia) p.push('Sem dia de vencimento');
  if (!a.planoId && !isentoCond(a) && !(a.valorEspecial > 0)) p.push('Sem plano');
  if (a.nascimento && idade(a.nascimento) < 18 && !a.responsavel && !a.responsavelNome) p.push('Menor sem responsável');
  (a.verificar || []).forEach(t => p.push('Verificar: ' + t));
  return p;
}

/* ===== estado e banco ===== */
let db = null;
const S = { alunos: [], planos: [], turmas: [], produtos: [], lancamentos: [], config: {}, pagamentos: {}, presencas: {}, vendas: {}, personal: {}, fixas: {}, ready: {} };
const M = { aluno: {}, plano: {}, turma: {}, produto: {} };
const KIND = { alunos: 'list', planos: 'list', turmas: 'list', produtos: 'list', lancamentos: 'list', config: 'map', pagamentos: 'agg', presencas: 'agg', vendas: 'agg', personal: 'agg', fixas: 'agg' };
let dataVer = 0;
const cfg = () => Object.assign({ sistema: 'Gordex Studio', academia: 'CT Gordex', personalSlots: [], taxas: {}, comissoes: { Mica: 50, 'Thaís': 50 }, professores: ['Vitor', 'Gordex', 'Alexandre', 'Thaís', 'Mica', 'Vicente'], parceria: { base: 9, percentualExcedente: 30, fixo: 1200 } }, S.config.geral || {});

function rebuildMaps() {
  M.aluno = {}; S.alunos.forEach(a => (M.aluno[a.id] = a));
  M.plano = {}; S.planos.forEach(a => (M.plano[a.id] = a));
  M.turma = {}; S.turmas.forEach(a => (M.turma[a.id] = a));
  M.produto = {}; S.produtos.forEach(a => (M.produto[a.id] = a));
}
function subscribe(name) {
  const kind = KIND[name];
  db.collection(name).onSnapshot(snap => {
    if (kind === 'list') S[name] = snap.docs.map(d => Object.assign({ id: d.id }, d.data()));
    else if (kind === 'map') { S.config = {}; snap.docs.forEach(d => (S.config[d.id] = d.data())); }
    else { const o = {}; snap.docs.forEach(d => { o[d.id] = (d.data() || {}).itens || {}; }); S[name] = o; }
    S.ready[name] = true; dataVer++;
    setChip(allReady() ? 'ok' : 'wait');
    scheduleUpdate();
  }, err => { console.error(name, err); setChip('bad'); });
}
const allReady = () => Object.keys(KIND).every(k => S.ready[k]);
function setChip(state) {
  const c = $('#dbchip');
  c.className = 'dbchip ' + (state === 'ok' ? 'ok' : state === 'bad' ? 'bad' : '');
  c.textContent = state === 'ok' ? 'dados sincronizados' : state === 'bad' ? 'sem acesso aos dados' : 'carregando…';
}
async function put(c, id, o) { await db.collection(c).doc(id).set(clean(o)); }
async function patch(c, id, o) { await db.collection(c).doc(id).update(clean(o)); }
async function del(c, id) { await db.collection(c).doc(id).delete(); }
async function putItems(c, docId, items) {
  const ref = db.collection(c).doc(docId);
  const body = { itens: clean(items) };
  try { await ref.update(body); } catch (e) { if (e && e.code === 'invalid_argument') await ref.set(body); else throw e; }
}
const putItem = (c, docId, key, val) => putItems(c, docId, { [key]: val });
async function act(promise, ok) {
  try { const r = await promise; if (ok) toast(ok); return r === undefined ? true : r; }
  catch (e) { console.error(e); toast('Não foi possível salvar: ' + ((e && e.message) || 'erro desconhecido'), 'bad'); return false; }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ===== cálculos ===== */
function pausaNoMes(a, k) {
  const ini = k + '-01', fim = k + '-' + pad(daysInMonth(k));
  let tot = false, par = false;
  for (const p of a.pausas || []) {
    const de = p.de || '0000-00-00', ate = p.ate || '9999-99-99';
    if (ate < ini || de > fim) continue;
    if (de <= ini && ate >= fim) tot = true; else par = true;
  }
  return tot ? 'total' : par ? 'parcial' : null;
}
function statusEfetivo(a) {
  if (a.status === 'ativo') { const t = todayISO(); if ((a.pausas || []).some(p => (p.de || '') <= t && (p.ate || '9999-99-99') >= t)) return 'pausado'; }
  return a.status;
}
const condDe = a => a.condicao || (a.bolsista ? 'bolsista' : 'normal');
const isentoCond = a => condDe(a) === 'isento' || (condDe(a) === 'bolsista' && !(a.valorEspecial > 0));
const CONDS = [['normal', 'Normal'], ['desconto', 'Com desconto'], ['bolsista', 'Bolsista'], ['isento', 'Isento']];
function valorBase(a) {
  if (a.valorEspecial > 0) return +a.valorEspecial;
  const p = M.plano[a.planoId];
  return p ? +p.valor : 0;
}
function valorMensal(a) {
  if (isentoCond(a)) return 0;
  const b = valorBase(a);
  if (condDe(a) === 'desconto' && a.descontoPct > 0) return Math.round(b * (100 - Math.min(100, a.descontoPct))) / 100;
  return b;
}
function condTexto(a) {
  const c = condDe(a);
  if (c === 'desconto') return 'Desconto ' + (a.descontoPct || 0) + '%' + (a.motivoCondicao ? ' · ' + a.motivoCondicao : '');
  if (c === 'bolsista' || c === 'isento') return (c === 'bolsista' ? 'Bolsista' : 'Isento') + (a.motivoCondicao ? ' · ' + a.motivoCondicao : '');
  return '';
}
const vencimentoISO = (a, k) => k + '-' + pad(Math.min(a.vencimentoDia || 10, daysInMonth(k)));
const naoCobra = id => { const a = M.aluno[id]; return !!a && a.status !== 'ativo'; };
const pagItensTodos = k => Object.entries(S.pagamentos[k] || {}).map(([key, v]) => Object.assign({ key }, v));
/* Alunos que não estão ativos (inativo, pausado, pré-cadastro…) ficam fora da previsão e do atraso: só aparecem os itens já pagos. */
const pagItens = k => pagItensTodos(k).filter(i => pagStatus(i) !== 'inativo');
/* Alunos ativos com mensalidade em aberto (atrasada ou do mês corrente em diante já vencida/pendente) */
function devedores() { const s = new Set(); for (const mk in S.pagamentos) for (const it of Object.values(S.pagamentos[mk])) if ((it.tipo || 'mensalidade') === 'mensalidade' && ['pendente', 'atrasado'].includes(pagStatus(it)) && (pagStatus(it) === 'atrasado' || mk <= curMonth())) s.add(it.alunoId); return s; }
const pagItensInativos = k => pagItensTodos(k).filter(i => pagStatus(i) === 'inativo');
/* ===== Cobrança por WhatsApp (link wa.me com mensagem pronta) ===== */
function telWhats(a, ordem) {
  for (const s of (ordem || [a.pagadorContato, a.celular, a.responsavel])) {
    const all = String(s || '').replace(/\D/g, '');
    if ((all.length === 12 || all.length === 13) && all.startsWith('55')) return all;
    const m = String(s || '').match(/\(?\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}/);
    if (!m) continue;
    let d = m[0].replace(/\D/g, '');
    if (d.length === 10 || d.length === 11) return '55' + d;
  }
  const d = String(a.celular || '').replace(/\D/g, '');
  if (d.length >= 12 && d.startsWith('55')) return d;
  return null;
}
function msgCobranca(a, it, mk) {
  const pn = (x) => String(x || '').trim().split(/\s+/)[0];
  const quemPaga = a.pagadorNome || '';
  const saud = quemPaga ? pn(quemPaga) : pn(a.nome);
  const ref = quemPaga ? ' do(a) ' + pn(a.nome) : '';
  const venc = it.vencimento ? fmtDate(it.vencimento) : '';
  const atras = (it.vencimento || '9999') < todayISO();
  const pix = (cfg().pixChave || '').trim();
  return 'Oi, ' + saud + '! Tudo bem? Aqui é do CT Gordex 🥊\n\n' +
    'Identificamos a mensalidade' + ref + ' de ' + monthLabel(mk) + ' (' + brl(it.valor) + ') ' + (atras ? 'em aberto, com vencimento em ' : 'com vencimento em ') + venc + '.' +
    (pix ? '\n\nPix: ' + pix : '') +
    '\n\nSe já pagou, é só desconsiderar e me enviar o comprovante. Obrigado!';
}
function linkParabens(a) {
  const t = telWhats(a, [a.celular, a.responsavel, a.pagadorContato]); if (!t) return null;
  const nome = String(a.nome || '').trim().split(/\s+/)[0];
  const msg = 'Parabéns, ' + nome + '! 🎉🥊\n\nHoje é o seu dia! Toda a equipe do CT Gordex deseja muita saúde, energia e muitas conquistas dentro e fora do tatame. Conte sempre com a gente! 💪';
  return 'https://wa.me/' + t + '?text=' + encodeURIComponent(msg);
}
function linkCobranca(a, it, mk) {
  const t = telWhats(a); if (!t) return null;
  return 'https://wa.me/' + t + '?text=' + encodeURIComponent(msgCobranca(a, it, mk));
}
function pagStatus(it) {
  if (it.status !== 'pago' && it.status !== 'cancelado' && it.status !== 'isento' && naoCobra(it.alunoId)) return 'inativo';
  if (it.status === 'pago' || it.status === 'cancelado' || it.status === 'isento') return it.status;
  return (it.vencimento || '9999') < todayISO() ? 'atrasado' : 'pendente';
}
const taxaPct = f => { const t = cfg().taxas || {}; if (t[f] != null && t[f] !== '') return +t[f] || 0; const k = LEGADO[f] || f; return t[k] != null && t[k] !== '' ? +t[k] || 0 : (TAXAS_PADRAO[k] || 0); };
const taxaFixa = f => { const t = cfg().taxasFixas || {}; const k = LEGADO[f] || f; return t[k] != null && t[k] !== '' ? +t[k] || 0 : (TAXAS_FIXAS_PADRAO[k] || 0); };
function aplicaTaxa(o, pago, valor) {
  if (pago) { const p = taxaPct(o.forma); o.taxaPct = p; o.taxaValor = (+valor > 0) ? Math.round((+valor) * p + taxaFixa(o.forma) * 100) / 100 : 0; } else { o.taxaPct = null; o.taxaValor = null; }
  return o;
}
function taxasMes(k) {
  let t = 0;
  for (const mk in S.pagamentos) for (const it of Object.values(S.pagamentos[mk])) if (it.status === 'pago' && (it.pagoEm || '').slice(0, 7) === k) t += +it.taxaValor || 0;
  for (const v of vendasMes(k)) t += +v.taxaValor || 0;
  for (const mk in S.personal) for (const s of Object.values(S.personal[mk])) if (s.pago && s.status !== 'cancelado' && (s.pagoEm || '').slice(0, 7) === k) t += +s.taxaValor || 0;
  return t;
}
/* Comissão dos professores sobre a mensalidade bruta. O aluno “pertence” aos professores marcados no cadastro (professores),
   independente de presença; se o cadastro não tiver professor, usa quem deu as aulas que ele frequentou no mês.
   Vários professores dividem igualmente. Sem percentual (Gordex, Vitor, Alexandre voluntário) não há comissão; a turma do parceiro segue a regra da parceria. */
function comissoesMes(k) {
  const pct = cfg().comissoes || {};
  const pres = {};
  presList().filter(p => p.data.slice(0, 7) === k && p.turmaId !== 'personal').forEach(p => {
    const t = M.turma[p.turmaId]; if (!t || !t.instrutor || t.parceiro) return;
    (pres[p.alunoId] = pres[p.alunoId] || {}); pres[p.alunoId][t.instrutor] = (pres[p.alunoId][t.instrutor] || 0) + 1;
  });
  const out = {}, base = {}, prevOut = {};
  for (const it of Object.values(S.pagamentos[k] || {})) {
    if (it.tipo === 'avulso' || it.status === 'cancelado' || it.status === 'isento') continue;
    const a = M.aluno[it.alunoId]; if (!a || a.turmaParceiro) continue;
    if (it.status !== 'pago' && a.status !== 'ativo') continue;
    const bruto = +(it.status === 'pago' && it.valorPago != null ? it.valorPago : it.valor) || 0;
    let partes;
    if ((a.professores || []).length) { partes = {}; a.professores.forEach(p => { partes[p] = 1 / a.professores.length; }); }
    else if (pres[it.alunoId]) { const tot = Object.values(pres[it.alunoId]).reduce((s, x) => s + x, 0); partes = {}; for (const [p, n] of Object.entries(pres[it.alunoId])) partes[p] = n / tot; }
    else continue;
    for (const [prof, share] of Object.entries(partes)) {
      const p = +pct[prof] || 0; if (!p) continue;
      prevOut[prof] = (prevOut[prof] || 0) + bruto * share * p / 100;
      if (it.status === 'pago') { base[prof] = (base[prof] || 0) + bruto * share; out[prof] = (out[prof] || 0) + bruto * share * p / 100; }
    }
  }
  const r2 = o => { for (const p in o) o[p] = Math.round(o[p] * 100) / 100; return o; };
  r2(out); r2(prevOut);
  /* Se a comissão do professor já foi paga em Despesas (fixas) por valor maior que o previsto — ou o professor não tem alunos marcados, como a Thaís —, vale o valor pago. */
  const pagoF = {};
  for (const prof of Object.keys(pct)) { if (!(+pct[prof] > 0)) continue; const f = ((S.fixas || {})[k] || {})['comissao-' + prof]; if (f && f.pago) { const v = +(f.valorPago != null ? f.valorPago : 0) || 0; pagoF[prof] = v; if (v > (prevOut[prof] || 0)) prevOut[prof] = v; } }
  return { valores: out, base, previsto: prevOut, pagoFixas: pagoF, total: Object.values(out).reduce((s, x) => s + x, 0), totalPrevisto: Object.values(prevOut).reduce((s, x) => s + x, 0) };
}
function somaDias(iso, n) { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
const formaCartao = f => /cart|link|cr[eé]dito|d[eé]bito/i.test(f || '');
function aCair() {
  const r = [];
  for (const mk in S.pagamentos) for (const [key, it] of Object.entries(S.pagamentos[mk])) {
    if (it.status === 'pago' && it.caiEm && !it.liberado) r.push({ mk, key, it, caiEm: it.caiEm, liquido: Math.round(((+it.valorPago || 0) - (+it.taxaValor || 0)) * 100) / 100 });
  }
  return r.sort((a, b) => a.caiEm.localeCompare(b.caiEm));
}
function receitaPag(k) {
  let t = 0;
  for (const mk in S.pagamentos) for (const it of Object.values(S.pagamentos[mk])) if (it.status === 'pago' && (it.pagoEm || '').slice(0, 7) === k) t += +(it.valorPago != null ? it.valorPago : it.valor) || 0;
  return t;
}
function vendasMes(k) { return Object.entries(S.vendas[k] || {}).map(([key, v]) => Object.assign({ key }, v)).filter(v => v.status !== 'cancelado'); }
const receitaVendas = k => vendasMes(k).reduce((s, v) => s + (+v.total || 0), 0);
const lucroVendas = k => vendasMes(k).reduce((s, v) => s + ((+v.total || 0) - (+v.custoUnit || 0) * (+v.qtd || 0)), 0);
function sessoesMes(k) { return Object.entries(S.personal[k] || {}).map(([key, v]) => Object.assign({ key }, v)); }
function receitaPersonal(k) {
  let t = 0;
  for (const mk in S.personal) for (const s of Object.values(S.personal[mk])) if (s.pago && s.status !== 'cancelado' && (s.pagoEm || '').slice(0, 7) === k) t += +s.valor || 0;
  return t;
}
function lancMes(k, tipo) {
  const out = [];
  for (const l of S.lancamentos) {
    if (l.tipo !== tipo) continue;
    if (l.recorrente) { if ((l.inicio || '0000-00') <= k && (!l.fim || k <= l.fim)) out.push({ l, valor: +l.valor || 0 }); }
    else if ((l.data || '').slice(0, 7) === k) out.push({ l, valor: +l.valor || 0 });
  }
  return out;
}
const somaLanc = (k, tipo) => lancMes(k, tipo).reduce((s, x) => s + x.valor, 0);
const receitaTotal = k => receitaPag(k) + receitaVendas(k) + receitaPersonal(k) + somaLanc(k, 'receita');
function presList() {
  if (presList.v === dataVer) return presList.c;
  const out = [];
  for (const d in S.presencas) for (const [key, v] of Object.entries(S.presencas[d])) if (!v.removido) out.push(Object.assign({ key, data: d }, v));
  presList.v = dataVer; presList.c = out; return out;
}
const turmaNome = t => t ? `${DIAS[t.dia].slice(0, 3)} ${t.inicio}${t.rotulo ? ' · ' + t.rotulo : ''} · ${t.modalidade}${t.instrutor ? ' · ' + t.instrutor : ''}` : '—';

/* ===== interface comum ===== */
function toast(msg, kind) {
  const t = h('div', { class: 'toast' + (kind === 'bad' ? ' bad' : '') }, msg);
  $('#toast').append(t); setTimeout(() => t.remove(), kind === 'bad' ? 6000 : 2800);
}
let refreshers = [];
function openModal(title, body, opts) {
  opts = opts || {};
  const root = $('#modal-root');
  const ovl = h('div', { class: 'ovl' });
  const close = () => { ovl.remove(); refreshers = refreshers.filter(r => r.ovl !== ovl); if (opts.onClose) opts.onClose(); };
  const foot = h('div', { class: 'mdl-f' });
  (opts.actions || []).forEach(a => foot.append(h('button', { class: 'btn ' + (a.cls || ''), onclick: async ev => { if (a.fn) { const r = await a.fn(ev, close); if (r !== false && !a.stay) close(); } else close(); } }, a.label)));
  const box = h('div', { class: 'mdl' + (opts.wide ? ' wide' : '') },
    h('div', { class: 'mdl-h' }, h('h2', null, title), h('button', { class: 'btn ghost sm', onclick: close, 'aria-label': 'Fechar' }, '✕')),
    h('div', { class: 'mdl-b' }, body), (opts.actions || []).length ? foot : null);
  ovl.append(box);
  ovl.addEventListener('mousedown', e => { if (e.target === ovl && !opts.sticky) close(); });
  root.append(ovl);
  return { close, onRefresh: fn => refreshers.push({ ovl, fn }) };
}
function confirmBox(msg, label, fn) {
  openModal('Confirmar', h('p', null, msg), { actions: [{ label: 'Cancelar' }, { label: label || 'Confirmar', cls: 'pri', fn }] });
}
const pill = (t, c) => h('span', { class: 'pill ' + (c || '') }, t);
const tile = (l, v, s, c) => h('div', { class: 'tile ' + (c || '') }, h('span', { class: 'l' }, l), h('span', { class: 'v' }, v), s ? h('span', { class: 's' }, s) : null);
const sel = (opts, value, attrs) => h('select', attrs, opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: String(v) === String(value) }, t); }));
const fld = (label, input, cls) => h('label', { class: 'f ' + (cls || '') }, label, input);
function monthBar(get, set) {
  const lab = h('span', { class: 'mlabel' });
  const upd = () => { lab.textContent = monthLabel(get()); };
  const go = n => { set(addMonth(get(), n)); upd(); };
  upd();
  return h('div', { class: 'mbar' }, h('button', { class: 'btn ghost sm', onclick: () => go(-1), 'aria-label': 'Mês anterior' }, '‹'), lab, h('button', { class: 'btn ghost sm', onclick: () => go(1), 'aria-label': 'Próximo mês' }, '›'));
}
function statusPill(a) {
  const s = statusEfetivo(a);
  const m = { ativo: ['Ativo', 'ok'], pausado: ['Pausado', 'warn'], experimental: ['Experimental', 'warn'], 'pre-cadastro': ['Pré-cadastro', 'red'], inativo: ['Inativo', 'mut'] }[s] || [s, 'mut'];
  return pill(m[0], m[1]);
}
function pagPill(st) {
  const m = { pago: ['Pago', 'ok'], pendente: ['A receber', 'warn'], atrasado: ['Atrasado', 'bad'], isento: ['Isento', 'mut'], cancelado: ['Cancelado', 'mut'], inativo: ['Aluno inativo', 'mut'] }[st];
  return pill(m[0], m[1]);
}
function alunoPicker(onPick, filtro) {
  const q = h('input', { type: 'search', placeholder: 'Buscar aluno por nome ou celular', autocomplete: 'off' });
  const box = h('div', { class: 'picks' });
  const render = () => {
    const t = norm(q.value), d = q.value.replace(/\D/g, '');
    box.replaceChildren();
    if (!t) { box.style.display = 'none'; return; }
    const r = S.alunos.filter(a => (!filtro || filtro(a)) && (norm(a.nome).includes(t) || (d.length >= 3 && (a.celular || '').includes(d)))).slice(0, 6);
    box.style.display = '';
    if (!r.length) box.append(h('div', { class: 'empty' }, 'Nenhum aluno encontrado.'));
    r.forEach(a => box.append(h('button', { type: 'button', onclick: () => { onPick(a); q.value = ''; render(); } }, h('span', null, a.nome), h('span', { class: 'note' }, fone(a.celular)))));
  };
  q.addEventListener('input', render); render();
  return h('div', { style: 'display:flex;flex-direction:column;gap:8px' }, q, box);
}
function lineChart(meses, a, b) {
  const W = 640, Hh = 220, L = 52, B = 28, T = 14, R = 8;
  const max = Math.max(1, ...a, ...b) * 1.1;
  const x = i => L + (i + 0.5) * ((W - L - R) / meses.length);
  const y = v => T + (Hh - T - B) * (1 - v / max);
  const bw = (W - L - R) / meses.length / 3;
  const ns = 'http://www.w3.org/2000/svg';
  const el = (n, at, txt) => { const e = document.createElementNS(ns, n); for (const k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; return e; };
  const svg = el('svg', { viewBox: `0 0 ${W} ${Hh}`, width: '100%', role: 'img', 'aria-label': 'Receitas e despesas por mês' });
  for (let i = 0; i <= 4; i++) { const v = max / 1.1 * i / 4; svg.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: '#2b2b32' })); svg.append(el('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, v >= 1000 ? Math.round(v / 100) / 10 + 'k' : Math.round(v))); }
  meses.forEach((m, i) => {
    svg.append(el('rect', { x: x(i) - bw - 1, y: y(a[i]), width: bw, height: Math.max(0, Hh - B - y(a[i])), fill: '#d4262c' }));
    svg.append(el('rect', { x: x(i) + 1, y: y(b[i]), width: bw, height: Math.max(0, Hh - B - y(b[i])), fill: '#8a8a96' }));
    svg.append(el('text', { x: x(i), y: Hh - 8, 'text-anchor': 'middle' }, MESES[+m.split('-')[1] - 1].slice(0, 3)));
  });
  return svg;
}

/* ===== roteador ===== */
const VIEWS = {};
let current = { name: null, update() { } };
function route() {
  refreshers = []; $('#modal-root').replaceChildren();
  const name = (location.hash || '#painel').slice(1);
  const v = VIEWS[name] ? name : 'painel';
  const main = $('#main'); main.replaceChildren();
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === v));
  current = { name: v, update: VIEWS[v](main) || (() => { }) };
  rebuildMaps();
  safe(current.update);
}
function safe(fn) { try { fn(); } catch (e) { console.error(e); } }
let raf = 0;
function scheduleUpdate() {
  if (raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0; rebuildMaps();
    $('#acad').textContent = cfg().academia;
    safe(current.update);
    refreshers.forEach(r => safe(r.fn));
    if (typeof autoGerar === 'function') safe(autoGerar);
    if (typeof autoProfessores === 'function') safe(autoProfessores);
  });
}
function start() {
  window.addEventListener('hashchange', route);
  route();
  iniciarSessao();
}

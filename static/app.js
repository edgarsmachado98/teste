"use strict";

const _brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
// Modo privacidade: valores em reais aparecem como "R$ ••••" (percentuais continuam visíveis).
let privado = false;
try { privado = localStorage.getItem("privado") === "1"; } catch (e) { /* armazenamento indisponível */ }
const brl = { format: v => privado ? "R$ ••••" : _brl.format(v) };
const num = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 8 });
const pct = (v, casas = 2) => v == null ? "—" : `${(v).toFixed(casas).replace(".", ",")}%`;
const pctFrac = v => v == null ? "—" : pct(v * 100);
const classeSinal = v => v > 0 ? "pos" : v < 0 ? "neg" : "";
const fmtData = s => s.split("-").reverse().join("/");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = sel => document.querySelector(sel);
const PALETA = ["#0c6b58", "#c08a2e", "#3b5b8c", "#b4543a", "#6b5b95", "#4a8a9a", "#8a8f3a", "#a05a7a", "#5f6b78", "#2f7d4f"];
const graficos = {};

function toast(msg, erro = false) {
  if (document.querySelector(".tela-bloqueio")) return;  // conta bloqueada: a tela de aviso já explica
  const t = $("#toast");
  t.textContent = msg;
  t.className = "mostrar" + (erro ? " erro" : "");
  clearTimeout(t._timer);
  t._timer = setTimeout(() => (t.className = ""), 3500);
}

// Carteira selecionada: enviada em todas as requisições pelo cabeçalho X-Carteira.
let carteiraAtual = null;
let carteiras = [];
const FAMILIA = "todas";
const permissao = () => carteiraAtual === FAMILIA ? { ver: true, editar: false, gerenciar: false }
  : carteiras.find(c => c.id === carteiraAtual)?.permissoes || { ver: false, editar: false, gerenciar: false };

async function api(url, opts = {}) {
  const headers = { "Content-Type": "application/json", "X-Requested-With": "fetch" };
  if (carteiraAtual) headers["X-Carteira"] = String(carteiraAtual);
  const r = await fetch(url, { ...opts, headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  if (r.status === 401) { location.href = "/login"; throw new Error("Sessão expirada."); }
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(dados.erro || `Erro ${r.status}`), { status: r.status, dados });
  if (opts.method && opts.method !== "GET") dadosVersao++;  // dados mudaram: recalcula a evolução
  return dados;
}

function grafico(id, config) {
  graficos[id]?.destroy();
  const cor = getComputedStyle(document.documentElement).getPropertyValue("--suave").trim();
  Chart.defaults.color = cor;
  Chart.defaults.borderColor = getComputedStyle(document.documentElement).getPropertyValue("--borda").trim();
  Chart.defaults.font.family = '"Inter", system-ui, sans-serif';
  Chart.defaults.font.size = 12;
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.boxWidth = 8;
  Chart.defaults.plugins.legend.labels.boxHeight = 8;
  Chart.defaults.plugins.tooltip.backgroundColor = "#15181c";
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.cornerRadius = 6;
  graficos[id] = new Chart(document.getElementById(id), config);
}

function formDados(form) {
  const d = Object.fromEntries(new FormData(form).entries());
  form.querySelectorAll("input[type=checkbox]").forEach(c => (d[c.name] = c.checked));
  form.querySelectorAll("input[data-moeda]").forEach(i => {
    if (i.name && !i.disabled) { const n = lerMoeda(i.value); d[i.name] = i.value.trim() === "" ? "" : isNaN(n) ? i.value : n; }
  });
  return d;
}

// Valores em reais digitados no padrão brasileiro: "7.200" = sete mil e duzentos, "7.200,50", "7,5", "R$ 1.234,56".
// (O campo numérico do navegador lê o ponto como vírgula decimal: "7.200" virava 7,2.)
function lerMoeda(v) {
  let s = String(v ?? "").replace(/R\$|\s/g, "");
  if (!s) return NaN;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return /^-?\d*\.?\d+$/.test(s) ? Number(s) : NaN;
}
const fmtMoeda = v => v === "" || v == null || isNaN(v) ? "" :
  Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// ao sair do campo, mostra o valor como ficou entendido: 7200 -> 7.200,00
document.addEventListener("focusout", ev => {
  const i = ev.target;
  if (!i.matches?.("input[data-moeda]") || !i.value.trim()) return;
  const n = lerMoeda(i.value);
  if (!isNaN(n)) i.value = fmtMoeda(n);
});

// ---------------- Navegação ----------------
document.querySelectorAll("nav button[data-tab]").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll("nav button").forEach(x => x.classList.toggle("ativo", x === b));
  const grupo = b.closest("details.grupo-menu");
  if (grupo) grupo.open = true;
  $("#titulo-pagina").textContent = b.dataset.titulo;
  $("#sub-pagina").textContent = b.dataset.sub;
  document.title = `${b.dataset.titulo} · Prospera`;
  document.dispatchEvent(new CustomEvent("aba-mudou", { detail: b.dataset.tab }));
  document.body.classList.remove("menu-aberto");
  window.scrollTo({ top: 0 });
  document.querySelectorAll(".tab").forEach(t => t.classList.toggle("visivel", t.id === "tab-" + b.dataset.tab));
  ({ carteira: carregarCarteira, aportes: carregarAportes, ativos: carregarAtivos, proventos: carregarProventos, acessos: carregarAcessos, fluxo: carregarFluxo, rentabilidade: carregarRentabilidade, rendafixa: carregarRendaFixa, impostos: carregarImpostos, diversificacao: carregarDiversificacao, acompanhamento: carregarAcompanhamento }[b.dataset.tab] || window.ABAS_MODULOS?.[b.dataset.tab] || (() => {}))();
}));

// ---------------- Carteira ----------------
async function carregarCarteira() {
  let c;
  try { c = await api("/api/carteira"); } catch (e) { return toast(e.message, true); }
  $("#cards-resumo").innerHTML = [
    ["Patrimônio", brl.format(c.total_valor)],
    ["Total investido (custo)", brl.format(c.total_custo)],
    ["Resultado não realizado", `<span class="${classeSinal(c.lucro)}">${brl.format(c.lucro)} (${pct(c.lucro_pct)})</span>`],
    ["Resultado realizado", `<span class="${classeSinal(c.realizado)}">${brl.format(c.realizado)}</span>`],
    ["Proventos (12 meses)", `<span class="pos">${brl.format(c.proventos.ult_12m)}</span>`],
    ["Yield on cost (12 meses)", pct(c.proventos.yoc_pct)],
  ].map(([r, v]) => `<div class="card"><div class="rotulo">${r}</div><div class="valor">${v}</div></div>`).join("");

  carteiraResumo = c;
  const quando = c.cotacoes_em ? `${fmtData(c.cotacoes_em.slice(0, 10))} às ${c.cotacoes_em.slice(11, 16)}` : "—";
  $("#info-cotacoes").innerHTML = `<span class="ponto-pregao ${c.em_pregao ? "aberto" : ""}"></span>` +
    (c.em_pregao ? `Bolsa aberta · cotações de ${quando} (atualizam a cada ${c.intervalo_minutos} min)` : `Bolsa fechada · cotações de ${quando}`);
  coresClasse = Object.fromEntries(c.categorias.map((cat, i) => [cat.classe, PALETA[i % PALETA.length]]));
  renderCategorias();
  renderRanking();
  const comPosicao = c.ativos.filter(a => a.quantidade > 0);
  $("#tabela-posicoes").innerHTML = `<tr><th>Ativo</th><th>Classe</th><th>Qtd.</th><th>Preço médio</th><th>Preço atual</th>
    <th>Valor</th><th>Resultado</th><th>Proventos 12m</th><th>YoC</th><th>Peso</th><th>Meta</th><th>Desvio</th></tr>` +
    (comPosicao.length ? comPosicao.map(a => `<tr>
      <td><strong>${esc(a.ticker)}</strong> <small>${esc(a.nome)}</small></td>
      <td>${esc(CLASSES[a.classe] || a.classe)}</td>
      <td>${num.format(a.quantidade)}</td>
      <td>${brl.format(a.preco_medio)}</td>
      <td title="Fonte: ${esc(a.fonte_preco || "indisponível — usando custo")}">${a.preco_atual == null ? "—" : brl.format(a.preco_atual)}${a.fonte_preco && a.fonte_preco !== "yahoo" ? ` <span class="selo">${esc(a.fonte_preco)}</span>` : ""}</td>
      <td>${brl.format(a.valor)}</td>
      <td class="${classeSinal(a.lucro)}">${brl.format(a.lucro)} (${pct(a.lucro_pct)})</td>
      <td>${a.proventos_12m ? brl.format(a.proventos_12m) : "—"}</td>
      <td>${pct(a.yoc_pct)}</td>
      <td>${pct(a.peso_pct)}</td>
      <td>${pct(a.meta_norm_pct)}</td>
      <td>${a.desvio_pct > 0 ? "+" : ""}${pct(a.desvio_pct)}</td>
    </tr>`).join("") : `<tr><td colspan="12">Nenhuma posição. Registre seu primeiro aporte na aba “Aportes”.</td></tr>`);

  grafico("graf-alocacao", {
    type: "bar",
    data: {
      labels: comPosicao.map(a => a.ticker),
      datasets: [
        { label: "Atual (%)", data: comPosicao.map(a => a.peso_pct), backgroundColor: PALETA[0] },
        { label: "Meta (%)", data: comPosicao.map(a => a.meta_norm_pct), backgroundColor: PALETA[1] },
      ],
    },
    options: { aspectRatio: 3.2, plugins: { tooltip: { callbacks: { label: x => `${x.dataset.label}: ${pct(x.raw)}` } } } },
  });
  grafico("graf-classe", {
    type: "doughnut",
    data: { labels: c.por_classe.map(x => x.rotulo), datasets: [{ data: c.por_classe.map(x => x.valor), backgroundColor: c.por_classe.map(x => corClasse(x.classe)) }] },
    options: { aspectRatio: 1.8, plugins: { legend: { position: "right" }, tooltip: { callbacks: { label: x => `${x.label}: ${brl.format(x.raw)} (${pct(c.por_classe[x.dataIndex].pct)})` } } } },
  });
  const fam = c.por_carteira || [];
  $("#painel-por-carteira").classList.toggle("oculto", !fam.length);
  if (fam.length) $("#tabela-por-carteira").innerHTML = `<tr><th>Carteira</th><th>Dono</th><th>Valor</th><th>% da família</th><th>Resultado</th></tr>` +
    fam.map(f => `<tr><td><strong>${esc(f.nome)}</strong></td><td>${esc(f.dono || "—")}</td><td>${brl.format(f.valor)}</td>
      <td><div class="peso"><div class="barra"><span style="width:${Math.min(f.peso_pct, 100)}%"></span></div>${pct(f.peso_pct)}</div></td>
      <td class="${classeSinal(f.lucro)}">${brlSinal(f.lucro)} (${pctSinal(f.lucro_pct)})</td></tr>`).join("");
  carregarEvolucaoPatrimonio();
}

async function carregarEvolucaoPatrimonio() {
  let ev;
  try { ev = await obterEvolucao(); } catch (e) { return toast(e.message, true); }
  grafico("graf-evolucao", {
    type: "line",
    data: {
      labels: ev.meses.map(m => m.mes),
      datasets: [
        { label: "Patrimônio", data: ev.meses.map(m => m.patrimonio), borderColor: PALETA[0], backgroundColor: "rgba(12,107,88,.08)", fill: true, tension: .25, pointRadius: 2 },
        { label: "Valor investido", data: ev.meses.map(m => m.investido), borderColor: PALETA[1], backgroundColor: PALETA[1], borderDash: [5, 4], tension: .25, pointRadius: 0 },
      ],
    },
    options: { interaction: { mode: "index", intersect: false }, scales: { y: { ticks: { callback: v => brl.format(v) } } },
      plugins: { tooltip: { callbacks: { label: x => `${x.dataset.label}: ${brl.format(x.raw)}` } } } },
  });
  $("#aviso-estimados").textContent = ev.estimados.length
    ? `Sem histórico de cotação, com valor passado estimado pelo ganho atual distribuído no tempo: ${ev.estimados.join(", ")}.` : "";
}

// Evolução: uma consulta por carteira selecionada, reaproveitada pelas páginas Patrimônio e Rentabilidade.
let evolucaoCache = { chave: null, promessa: null };
function obterEvolucao() {
  const chave = `${carteiraAtual}|${new Date().toDateString()}|${dadosVersao}`;
  if (evolucaoCache.chave !== chave) evolucaoCache = { chave, promessa: api("/api/evolucao").catch(e => { evolucaoCache.chave = null; throw e; }) };
  return evolucaoCache.promessa;
}
let dadosVersao = 0;  // incrementado quando aportes/proventos mudam

// ---------------- Renda fixa ----------------
async function carregarRendaFixa() {
  let r;
  try { r = await api("/api/renda-fixa"); } catch (e) { return toast(e.message, true); }
  const t = r.totais;
  $("#cards-rf").innerHTML = [
    ["Total aplicado", brl.format(t.aplicado), ""],
    ["Valor bruto", brl.format(t.bruto), ""],
    ["Rendimento", brlSinal(t.bruto - t.aplicado), classeSinal(t.bruto - t.aplicado)],
    ["IR + IOF estimados", brl.format(t.ir + t.iof), "neg"],
    ["Valor líquido", brl.format(t.liquido), ""],
  ].map(([rot, v, c]) => `<div class="card"><div class="rotulo">${rot}</div><div class="valor ${c}">${v}</div></div>`).join("");
  const venc = i => !i.vencimento ? "—" : `${fmtData(i.vencimento)}<small class="var-sub ${i.vencido ? "neg" : ""}">${
    i.vencido ? "vencido" : `em ${i.dias_para_vencer} dias`}</small>`;
  const FONTES = { curva: "taxa contratada", tesouro: "preço oficial", manual: "preço manual", custo: "sem preço" };
  $("#tabela-rf").innerHTML = `<tr><th>Título</th><th>Indexador</th><th>Aplicado</th><th>Valor bruto</th><th>Rendimento</th><th>Impostos</th><th>Líquido</th><th>Vencimento</th><th></th></tr>` +
    (r.itens.length ? r.itens.map(i => `<tr>
      <td><strong>${esc(i.ticker)}</strong><small class="var-sub">${esc(FONTES[i.fonte] || i.fonte || "")}${i.erro ? ` · <span class="neg">${esc(i.erro)}</span>` : ""}</small></td>
      <td>${i.indexador ? esc(descreverIndexador(i)) : `<span class="neg">não configurado</span>`}</td>
      <td>${brl.format(i.aplicado)}</td><td>${brl.format(i.bruto)}</td>
      <td class="${classeSinal(i.rendimento)}">${pctSinal(i.rendimento_pct)}<span class="var-sub">${brlSinal(i.rendimento)}</span></td>
      <td>${i.ir == null ? "—" : brl.format(i.ir + i.iof)}${i.iof ? `<span class="var-sub">IOF ${brl.format(i.iof)}</span>` : ""}</td>
      <td><strong>${i.liquido == null ? "—" : brl.format(i.liquido)}</strong></td><td>${venc(i)}</td>
      <td><button class="link acao requer-edicao" data-configurar-rf="${esc(i.ticker)}">configurar</button></td></tr>`).join("")
      : `<tr><td colspan="9">Nenhum título de renda fixa na carteira.</td></tr>`);
  $("#aviso-rf").textContent = t.sem_configuracao
    ? `${t.sem_configuracao} título(s) sem indexador: o valor vem do preço manual e o IR não é calculado. Clique em “configurar” para informar a taxa contratada.` : "";
  const proximos = r.itens.filter(i => i.vencimento && !i.vencido).slice(0, 6);
  $("#vencimentos-rf").innerHTML = proximos.length ? `<ol class="lista-vencimentos">${proximos.map(i => `<li>
      <span class="data-venc">${fmtData(i.vencimento)}<small>${i.dias_para_vencer} dias</small></span>
      <span><strong>${esc(i.ticker)}</strong><small>${esc(descreverIndexador(i))}</small></span>
      <span class="valor-rank">${i.liquido == null ? brl.format(i.bruto) : brl.format(i.liquido)}<small>${i.liquido == null ? "bruto" : "líquido estimado"}</small></span></li>`).join("")}</ol>`
    : `<p class="dica">Nenhum vencimento informado. Cadastre o vencimento em “configurar”.</p>`;
}

$("#tabela-rf").addEventListener("click", async ev => {
  const t = ev.target.dataset.configurarRf;
  if (!t) return;
  document.querySelector('nav button[data-tab="ativos"]').click();
  await carregarAtivos();
  const a = ativosCache.find(x => x.ticker === t);
  if (a) document.querySelector(`#tabela-ativos [data-editar="${CSS.escape(t)}"]`)?.click();
  else { const f = $("#form-ativo"); f.reset(); f.ticker.value = t; f.classe.value = "renda_fixa"; atualizarCamposRF(); }
});

// ---------------- Agenda e projeção de renda ----------------
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const ROTULO_STATUS = { a_receber: "a receber", lancado: "lançado", anunciado: "anunciado" };

async function carregarAgenda() {
  let r;
  try { r = await api("/api/proventos/agenda"); } catch (e) { return toast(e.message, true); }
  const meta = r.meta_mensal;
  const progresso = meta ? Math.min(r.media_mensal / meta * 100, 100) : null;
  $("#cards-renda").innerHTML = [
    ["Previsto em 12 meses", brl.format(r.total_12m)],
    ["Média mensal prevista", brl.format(r.media_mensal)],
    ["Já confirmado", brl.format(r.confirmado)],
  ].map(([rot, v]) => `<div class="card"><div class="rotulo">${rot}</div><div class="valor">${v}</div></div>`).join("") +
    `<div class="card"><div class="rotulo">Meta de renda mensal</div><div class="valor">${meta ? brl.format(meta) : "—"}</div>
      ${meta ? `<div class="progresso"><span style="width:${progresso}%"></span></div><small class="dica">${pct(r.media_mensal / meta * 100, 0)} da meta</small>`
        : `<small class="dica">defina ao lado</small>`}</div>`;
  const f = $("#form-meta-renda");
  f.classList.toggle("oculto", carteiraAtual === FAMILIA);
  if (document.activeElement !== f.valor) f.valor.value = fmtMoeda(meta);
  grafico("graf-projecao", {
    type: "bar",
    data: { labels: r.meses.map(m => `${MESES_CURTOS[+m.mes.slice(5) - 1]}/${m.mes.slice(2, 4)}`), datasets: [
      { label: "Confirmado", data: r.meses.map(m => m.confirmado), backgroundColor: PALETA[2], stack: "r" },
      { label: "Projetado", data: r.meses.map(m => m.projetado), backgroundColor: "rgba(59,91,140,.35)", stack: "r" },
      ...(meta ? [{ type: "line", label: "Meta", data: r.meses.map(() => meta), borderColor: PALETA[1], borderDash: [5, 4], pointRadius: 0, borderWidth: 2 }] : []),
    ] },
    options: { scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: v => brl.format(v) } } },
      plugins: { tooltip: { callbacks: { label: x => `${x.dataset.label}: ${brl.format(x.raw)}` } } } },
  });
  $("#aviso-agenda").textContent = Object.keys(r.falhas || {}).length
    ? `Sem dados de proventos nas fontes para: ${Object.keys(r.falhas).join(", ")} (a projeção desses usa os proventos registrados).` : "";

  const porMes = {};
  for (const a of r.agenda) (porMes[a.data_pagamento.slice(0, 7)] ||= []).push(a);
  $("#agenda-proventos").innerHTML = r.agenda.length ? Object.entries(porMes).map(([mes, itens]) =>
    `<div class="agenda-mes">${MESES_LONGOS[+mes.slice(5) - 1]} de ${mes.slice(0, 4)} · ${brl.format(itens.reduce((s, i) => s + i.valor_total, 0))}</div>
     <ol class="lista-agenda">${itens.map(a => `<li>
       <span class="dia">${a.data_pagamento.slice(8)}<small>${MESES_CURTOS[+a.data_pagamento.slice(5, 7) - 1]}</small></span>
       <span><strong>${esc(a.ticker)}</strong> <span class="status ${a.status}">${ROTULO_STATUS[a.status]}</span>
         <small>${esc(nomeTipo(a.tipo))}${a.data_com ? ` · data com ${fmtData(a.data_com)}` : ""}${a.pagamento_estimado ? " · pagamento estimado" : ""}
         ${a.quantidade ? ` · ${num.format(a.quantidade)} × ${brl.format(a.valor_unitario)}` : ""}</small></span>
       <span class="valor-rank pos">${brl.format(a.valor_total)}</span></li>`).join("")}</ol>`).join("")
    : `<p class="dica">Nenhum provento a receber ou anunciado para os seus ativos.</p>`;

  $("#tabela-magico").innerHTML = r.numero_magico.length
    ? `<tr><th>FII</th><th>Progresso</th><th>Faltam</th></tr>` + r.numero_magico.map(m => `<tr>
        <td><strong>${esc(m.ticker)}</strong><small class="var-sub">${brl.format(m.rendimento_mensal_cota)}/cota/mês</small>
          <small class="var-sub">cota ${brl.format(m.preco)}</small></td>
        <td><div class="magico-prog"><span><b>${num.format(m.cotas_atuais)}</b> de ${num.format(m.cotas_necessarias)} cotas</span>
          <span class="magico-pct">${pct(m.progresso_pct, 0)}</span></div>
          <div class="progresso"><span style="width:${Math.min(m.progresso_pct, 100)}%"></span></div></td>
        <td>${m.faltam ? `${num.format(m.faltam)} cotas<small class="var-sub">${brl.format(m.investimento_faltante)}</small>` : `<span class="pos">atingido</span>`}</td></tr>`).join("")
    : `<tr><td>Nenhum FII com histórico de rendimentos.</td></tr>`;
}

$("#form-meta-renda").addEventListener("submit", async ev => {
  ev.preventDefault();
  try {
    await api(`/api/carteiras/${carteiraAtual}/meta-renda`, { method: "PUT", body: { valor: lerMoeda(ev.target.valor.value) || ev.target.valor.value } });
    toast("Meta de renda salva."); carregarAgenda();
  } catch (e) { toast(e.message, true); }
});

// ---------------- Eventos corporativos ----------------
const ROTULO_EVENTO = { desdobramento: "Desdobramento", grupamento: "Grupamento", bonificacao: "Bonificação", outro: "Outro evento" };
const descreverFator = f => f >= 1 ? `1 → ${num.format(Number(f.toFixed(6)))}` : `${num.format(Number((1 / f).toFixed(6)))} → 1`;
let eventosSugeridos = [];

async function carregarEventos(atualizar = false) {
  try {
    const [reg, sug] = await Promise.all([api("/api/eventos"), api(`/api/eventos/sugeridos?atualizar=${atualizar ? 1 : 0}`)]);
    eventosSugeridos = sug.itens;
    $("#eventos-sugeridos").innerHTML = sug.itens.map((e, i) => `<div class="sugestao-evento">
        <span class="texto"><strong>${esc(e.ticker)}: ${ROTULO_EVENTO[e.tipo]} ${descreverFator(e.fator)}</strong>
          <small>Data com ${fmtData(e.data)} · sua posição: ${num.format(e.quantidade_antes)} → ${num.format(e.quantidade_depois)} · fonte: ${esc(e.fonte)}</small></span>
        <button type="button" class="btn btn-pequeno requer-edicao" data-aplicar-evento="${i}">Aplicar</button></div>`).join("");
    $("#tabela-eventos").innerHTML = reg.itens.length
      ? `<tr><th>Data com</th><th>Ativo</th><th>Evento</th><th>Fator</th><th>Obs.</th><th></th></tr>` + reg.itens.map(e => `<tr>
          <td>${fmtData(e.data)}</td><td><strong>${esc(e.ticker)}</strong></td><td>${ROTULO_EVENTO[e.tipo]}</td><td>${descreverFator(e.fator)}</td>
          <td>${esc(e.obs)}</td><td><button class="link requer-edicao" data-remover-evento="${e.id}">excluir</button></td></tr>`).join("")
      : (sug.itens.length ? "" : `<tr><td class="dica">Nenhum evento registrado ou pendente.</td></tr>`);
  } catch (e) { toast(e.message, true); }
}

$("#btn-verificar-eventos").addEventListener("click", () => carregarEventos(true));
$("#eventos-sugeridos").addEventListener("click", async ev => {
  const i = ev.target.dataset.aplicarEvento;
  if (i === undefined) return;
  const e = eventosSugeridos[i];
  try {
    await api("/api/eventos", { method: "POST", body: { ticker: e.ticker, data: e.data, tipo: e.tipo, fator: e.fator, obs: `fonte: ${e.fonte}` } });
    toast(`${ROTULO_EVENTO[e.tipo]} de ${e.ticker} aplicado.`); carregarEventos();
  } catch (err) { toast(err.message, true); }
});
$("#tabela-eventos").addEventListener("click", async ev => {
  const id = ev.target.dataset.removerEvento;
  if (!id || !confirm("Excluir este evento? A quantidade volta a ser a de antes.")) return;
  try { await api(`/api/eventos/${id}`, { method: "DELETE" }); toast("Evento excluído."); carregarEventos(); }
  catch (e) { toast(e.message, true); }
});
$("#form-evento").addEventListener("submit", async ev => {
  ev.preventDefault();
  try { await api("/api/eventos", { method: "POST", body: formDados(ev.target) }); toast("Evento registrado."); ev.target.reset(); carregarEventos(); }
  catch (e) { toast(e.message, true); }
});

// ---------------- Imposto de Renda ----------------
let impostosAtual = null;
const mesesAbertosIR = new Set();
const nomeMes = m => `${MESES_LONGOS[+m.slice(5) - 1]}/${m.slice(0, 4)}`;

async function carregarImpostos() {
  if (carteiraAtual === FAMILIA) {
    $("#cards-ir").innerHTML = `<p class="dica">O Imposto de Renda é por pessoa: selecione a carteira de quem vai declarar.</p>`;
    ["#tabela-ir", "#tabela-bens", "#lista-isentos", "#lista-exclusivos"].forEach(s => ($(s).innerHTML = ""));
    return;
  }
  const ano = $("#ano-ir").value || new Date().getFullYear();
  try { impostosAtual = await api(`/api/impostos?ano=${ano}`); } catch (e) { return toast(e.message, true); }
  const r = impostosAtual, res = r.resumo;
  $("#ano-ir").innerHTML = r.anos.map(a => `<option value="${a}" ${a === r.ano ? "selected" : ""}>${a}</option>`).join("");
  const prej = res.prejuizo_acumulado || {};
  const prejTotal = (prej.comum || 0) + (prej.daytrade || 0) + (prej.fii || 0);
  const pend = res.darfs_pendentes;
  $("#cards-ir").innerHTML = [
    ["Vendas de ações no ano", brl.format(res.vendas_acoes), ""],
    ["Lucro isento (vendas ≤ R$ 20 mil/mês)", brl.format(res.lucro_isento), "pos"],
    ["IR devido no ano", brl.format(res.imposto_devido), res.imposto_devido ? "neg" : ""],
    ["DARFs no ano", brl.format(res.darf_total), res.darf_total ? "neg" : "",
      pend.length ? `a vencer: ${brl.format(pend.reduce((s, d) => s + d.valor, 0))} até ${fmtData(pend[pend.length - 1].vencimento)}`
        : res.darf_total ? "confira se foram pagos (código 6015)" : "nenhum DARF"],
    ["Prejuízo a compensar", brl.format(prejTotal), "",
      prejTotal ? `comum ${brl.format(prej.comum || 0)} · FII ${brl.format(prej.fii || 0)} · DT ${brl.format(prej.daytrade || 0)}` : ""],
  ].map(([rot, v, c, sub]) => `<div class="card"><div class="rotulo">${rot}</div><div class="valor ${c}">${v}${sub ? `<span class="sub">${sub}</span>` : ""}</div></div>`).join("");
  renderApuracao();
  renderDeclaracao();
}

function renderApuracao() {
  const r = impostosAtual;
  const ativos = r.apuracao.filter(m => Object.keys(m.vendas).length || m.pools.daytrade.resultado || m.darf || m.imposto_devido);
  const res = v => v ? `<span class="${classeSinal(v)}">${brlSinal(v)}</span>` : "—";
  let html = `<tr><th>Mês</th><th>Vendas de ações</th><th>Ações, ETFs, BDRs</th><th>FII</th><th>Day trade</th><th>IR devido</th><th>IRRF</th><th>DARF</th></tr>`;
  if (!ativos.length) html += `<tr><td colspan="8">Nenhuma venda em ${r.ano}.</td></tr>`;
  for (const m of ativos) {
    const aberto = mesesAbertosIR.has(m.mes);
    const comum = (m.resultados.acoes || 0) + (m.resultados.etf || 0) + (m.resultados.bdr || 0);
    html += `<tr class="linha-categoria ${aberto ? "aberta" : ""}" data-mes="${m.mes}" tabindex="0">
      <td><div class="nome-categoria">${CHEVRON}${nomeMes(m.mes)}${m.isento ? `<span class="selo-isento">isento</span>` : ""}</div></td>
      <td>${m.vendas_acoes ? brl.format(m.vendas_acoes) : "—"}</td><td>${res(comum)}</td><td>${res(m.resultados.fii)}</td>
      <td>${res(m.pools.daytrade.resultado)}</td><td>${m.imposto_devido ? brl.format(m.imposto_devido) : "—"}</td>
      <td>${m.irrf ? brl.format(m.irrf) : "—"}</td>
      <td>${m.darf ? `<strong>${brl.format(m.darf)}</strong><span class="var-sub">vence ${fmtData(m.vencimento)}</span>`
        : m.darf_acumulado_proximo ? `<span class="var-sub">${brl.format(m.darf_acumulado_proximo)} vai para o próximo mês (mínimo R$ 10)</span>` : "—"}</td></tr>`;
    if (aberto) html += m.operacoes.map(o => `<tr class="linha-ativo">
      <td><strong>${esc(o.ticker)}</strong><small>${fmtData(o.data)} · ${o.tipo === "daytrade" ? "day trade" : o.tipo}</small></td>
      <td>${num.format(o.quantidade)}</td><td colspan="2">venda ${brl.format(o.venda)} · custo ${brl.format(o.custo)}</td>
      <td colspan="4" class="${classeSinal(o.resultado)}">${brlSinal(o.resultado)}</td></tr>`).join("") +
      `<tr class="linha-ativo"><td colspan="8" style="white-space:normal">${Object.entries(m.pools).filter(([, p]) => p.resultado || p.imposto)
        .map(([k, p]) => `${r.nomes_pools[k]}: resultado ${brlSinal(p.resultado)}, base ${brl.format(p.base)}, imposto ${brl.format(p.imposto)}`).join(" · ") || "—"}
        · prejuízo a compensar depois do mês: comum ${brl.format(m.prejuizo_acumulado.comum)}, FII ${brl.format(m.prejuizo_acumulado.fii)}, DT ${brl.format(m.prejuizo_acumulado.daytrade)}</td></tr>`;
  }
  $("#tabela-ir").innerHTML = html;
}

$("#tabela-ir").addEventListener("click", ev => {
  const linha = ev.target.closest(".linha-categoria");
  if (!linha) return;
  mesesAbertosIR.has(linha.dataset.mes) ? mesesAbertosIR.delete(linha.dataset.mes) : mesesAbertosIR.add(linha.dataset.mes);
  renderApuracao();
});
$("#ano-ir").addEventListener("change", carregarImpostos);

function renderDeclaracao() {
  const d = impostosAtual.declaracao;
  $("#titulo-declaracao").textContent = `Declaração ${d.ano + 1} (ano-calendário ${d.ano})`;
  $("#tabela-bens").innerHTML = d.bens.length
    ? `<tr><th>Grupo / código</th><th>Ativo</th><th>Discriminação</th><th>31/12/${d.ano - 1}</th><th>31/12/${d.ano}</th></tr>` +
      d.bens.map((b, i) => `<tr><td title="${esc(b.descricao_codigo)}">${b.grupo} / ${b.codigo}<small class="var-sub">${esc(b.descricao_codigo)}</small></td>
        <td><strong>${esc(b.ticker)}</strong></td>
        <td class="discriminacao">${esc(b.discriminacao)}<button type="button" class="btn-copiar" data-copiar-bem="${i}">copiar</button></td>
        <td>${brl.format(b.situacao_anterior)}</td><td>${brl.format(b.situacao_atual)}</td></tr>`).join("")
    : `<tr><td>Nenhum bem a declarar em ${d.ano}.</td></tr>`;
  const grupos = lista => lista.map(g => `<div class="grupo-rend"><div class="cab"><span>${g.codigo}: ${esc(g.titulo)}</span>
      <span>${g.total ? brl.format(g.total) : g.itens.length ? "" : "—"}</span></div>
      <ul>${g.itens.map(i => `<li><span>${esc(i.ticker.length === 7 && i.ticker[4] === "-" ? nomeMes(i.ticker) : i.ticker)}</span>
        <span>${i.valor == null ? "custo informado pela empresa" : brl.format(i.valor)}</span></li>`).join("")}</ul></div>`).join("");
  $("#lista-isentos").innerHTML = grupos(d.isentos);
  $("#lista-exclusivos").innerHTML = grupos(d.exclusivos);
}

async function copiarTexto(texto) {
  try { await navigator.clipboard.writeText(texto); }
  catch (e) {  // http na rede local não permite a área de transferência moderna
    const t = document.createElement("textarea");
    t.value = texto; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove();
  }
  toast("Copiado.");
}
$("#tabela-bens").addEventListener("click", ev => {
  const i = ev.target.dataset.copiarBem;
  if (i !== undefined) copiarTexto(impostosAtual.declaracao.bens[i].discriminacao);
});

// ---------------- Diversificação ----------------
async function carregarDiversificacao() {
  let d;
  try { d = await api("/api/diversificacao"); } catch (e) { return toast(e.message, true); }
  const familia = carteiraAtual === FAMILIA;
  const atuais = Object.fromEntries(d.categorias.map(c => [c.classe, c]));
  const metas = d.metas_classe || {};
  const soma = Object.values(metas).reduce((a, b) => a + b, 0);
  $("#soma-metas-classe").textContent = familia ? "metas por carteira" : `soma das metas: ${pct(soma)}`;
  $("#tabela-metas-classe").innerHTML = `<tr><th>Categoria</th><th>Meta</th><th>Atual</th><th>Diferença</th><th>Valor atual</th></tr>` +
    Object.entries(CLASSES).filter(([c]) => atuais[c] || metas[c] || ["acao", "fii", "etf", "renda_fixa"].includes(c)).map(([c, rot]) => {
      const a = atuais[c], meta = soma ? (metas[c] || 0) / soma * 100 : null, atual = a ? a.atual_pct : 0;
      const dif = meta == null ? null : atual - meta;
      return `<tr><td><div class="nome-categoria"><span class="bolinha" style="background:${corClasse(c)}"></span>${esc(rot)}</div></td>
        <td>${familia ? (metas[c] ? pct(metas[c]) : "—") : `<input type="number" class="input-tabela" name="${c}" min="0" step="any" value="${metas[c] ?? ""}" placeholder="0"> %`}</td>
        <td>${pct(atual)}</td>
        <td class="${dif == null ? "" : Math.abs(dif) >= 5 ? "neg" : "pos"}">${dif == null ? "—" : pctSinal(dif)}</td>
        <td>${brl.format(a ? a.valor : 0)}</td></tr>`;
    }).join("");
  $("#form-metas-classe").querySelector("button").closest("div").classList.toggle("oculto", familia);
  grafico("graf-metas-classe", {
    type: "bar",
    data: { labels: d.categorias.map(c => c.rotulo), datasets: [
      { label: "Atual (%)", data: d.categorias.map(c => c.atual_pct), backgroundColor: PALETA[0] },
      ...(soma ? [{ label: "Meta (%)", data: d.categorias.map(c => c.meta_pct), backgroundColor: PALETA[1] }] : []),
    ] },
    options: { plugins: { tooltip: { callbacks: { label: x => `${x.dataset.label}: ${pct(x.raw)}` } } } },
  });
  const rosca = (id, itens) => grafico(id, {
    type: "doughnut",
    data: { labels: itens.map(x => x.nome), datasets: [{ data: itens.map(x => x.valor), backgroundColor: itens.map((_, i) => PALETA[i % PALETA.length]) }] },
    options: { aspectRatio: 1.6, plugins: { legend: { position: "right" }, tooltip: { callbacks: { label: x => `${x.label}: ${brl.format(x.raw)} (${pct(itens[x.dataIndex].pct)})` } } } },
  });
  rosca("graf-setores", d.setores);
  rosca("graf-indexadores", d.indexadores);
  grafico("graf-prazos", {
    type: "bar",
    data: { labels: d.prazos.map(x => x.nome), datasets: [{ label: "% da carteira", data: d.prazos.map(x => x.pct), backgroundColor: PALETA[2] }] },
    options: { indexAxis: "y", plugins: { legend: { display: false }, tooltip: { callbacks: { label: x => `${pct(x.raw)} · ${brl.format(d.prazos[x.dataIndex].valor)}` } } } },
  });
  $("#lista-concentracao").innerHTML = d.concentracao.length
    ? `<ul class="lista-concentracao" style="list-style:none;padding:0;margin:0">${d.concentracao.map(c => `<li><strong class="neg">${esc(c.nome)}</strong>
        ${c.tipo === "ativo" ? "representa" : "(setor) soma"} <strong>${pct(c.pct)}</strong> da carteira
        <small class="dica" style="display:block">Limite sugerido: ${pct(c.tipo === "ativo" ? d.limites.ativo : d.limites.setor, 0)}</small></li>`).join("")}</ul>`
    : `<p class="dica">Nenhuma concentração acima dos limites (${pct(d.limites.ativo, 0)} por ativo, ${pct(d.limites.setor, 0)} por setor).</p>`;
}

$("#form-metas-classe").addEventListener("submit", async ev => {
  ev.preventDefault();
  const metas = {};
  ev.target.querySelectorAll("input[type=number]").forEach(i => { if (i.value !== "") metas[i.name] = i.value; });
  try {
    const r = await api("/api/metas-classe", { method: "PUT", body: { metas } });
    toast(Math.abs(r.soma - 100) > 0.01 ? `Metas salvas (soma ${pct(r.soma)}: serão normalizadas para 100%).` : "Metas salvas.");
    carregarDiversificacao();
  } catch (e) { toast(e.message, true); }
});

// ---------------- Acompanhamento ----------------
let acompanhamentoAtual = null;
async function carregarAcompanhamento() {
  try { acompanhamentoAtual = await api("/api/acompanhamento"); } catch (e) { return toast(e.message, true); }
  const r = acompanhamentoAtual;
  const ref = (valor, margem) => valor == null ? "—" : `${brl.format(valor)}<span class="var-sub ${classeSinal(margem)}">${pctSinal(margem)}</span>`;
  $("#tabela-acompanhamento").innerHTML = r.itens.length
    ? `<tr><th>Ativo</th><th>Cotação</th><th>DY 12m</th><th>P/L</th><th>P/VP</th><th>Preço-teto (Bazin)</th><th>Preço justo (Graham)</th><th>Alertas de preço</th><th></th></tr>` +
      r.itens.map(i => `<tr>
        <td><strong>${esc(i.ticker)}</strong><small class="var-sub">${esc(i.setor || "")}${i.quantidade ? ` · na carteira: ${num.format(i.quantidade)}` : ""}${i.obs ? ` · ${esc(i.obs)}` : ""}</small></td>
        <td>${i.preco == null ? `<span class="neg">${esc(i.erro || "sem cotação")}</span>` : brl.format(i.preco)}<span class="var-sub ${classeSinal(i.variacao_pct)}">${pctSinal(i.variacao_pct)}</span></td>
        <td>${pct(i.dy_pct)}</td><td>${i.pl == null ? "—" : dec(i.pl)}</td><td>${i.pvp == null ? "—" : dec(i.pvp)}</td>
        <td>${ref(i.preco_teto_bazin, i.margem_bazin_pct)}</td><td>${ref(i.preco_justo_graham, i.margem_graham_pct)}</td>
        <td style="white-space:normal;min-width:190px"><div class="chips">${i.alertas.map(a => `<span class="chip">${a.condicao === "acima" ? "≥" : "≤"} ${brl.format(a.preco)}<button class="requer-edicao" data-remover-alerta="${a.id}" title="remover">×</button></span>`).join("")}</div>
          <div class="form-alerta requer-edicao"><select data-cond="${esc(i.ticker)}"><option value="abaixo">≤</option><option value="acima">≥</option></select>
          <input type="number" step="any" min="0" placeholder="preço" data-preco="${esc(i.ticker)}" style="width:80px">
          <button type="button" data-criar-alerta="${esc(i.ticker)}">criar</button></div></td>
        <td><button class="link requer-edicao" data-remover-acomp="${i.id}">remover</button></td></tr>`).join("")
    : `<tr><td>Nenhum ativo na lista. Adicione acima os ativos que você quer acompanhar.</td></tr>`;
}

$("#form-acompanhamento").addEventListener("submit", async ev => {
  ev.preventDefault();
  try { await api("/api/acompanhamento", { method: "POST", body: formDados(ev.target) }); toast("Ativo adicionado."); ev.target.reset(); carregarAcompanhamento(); }
  catch (e) { toast(e.message, true); }
});
$("#tabela-acompanhamento").addEventListener("click", async ev => {
  const d = ev.target.dataset;
  try {
    if (d.criarAlerta) {
      const t = d.criarAlerta;
      const preco = document.querySelector(`[data-preco="${CSS.escape(t)}"]`).value;
      const condicao = document.querySelector(`[data-cond="${CSS.escape(t)}"]`).value;
      if (!preco) return toast("Informe o preço do alerta.", true);
      await api("/api/alertas-preco", { method: "POST", body: { ticker: t, condicao, preco } });
      toast("Alerta criado."); carregarAcompanhamento(); carregarAlertas();
    } else if (d.removerAlerta) {
      await api(`/api/alertas-preco/${d.removerAlerta}`, { method: "DELETE" }); carregarAcompanhamento(); carregarAlertas();
    } else if (d.removerAcomp && confirm("Remover da lista (e os alertas desse ativo)?")) {
      await api(`/api/acompanhamento/${d.removerAcomp}`, { method: "DELETE" }); carregarAcompanhamento(); carregarAlertas();
    }
  } catch (e) { toast(e.message, true); }
});

// ---------------- Alertas (sino) ----------------
const SVG_ALERTA = d => `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONE_ALERTA = {
  preco: SVG_ALERTA('<path d="M12 3v18"/><path d="M16.5 7.5c0-1.7-2-3-4.5-3s-4.5 1.3-4.5 3 2 2.6 4.5 3 4.5 1.3 4.5 3-2 3-4.5 3-4.5-1.3-4.5-3"/>'),
  queda: SVG_ALERTA('<path d="M4 7l6 6 4-4 6 6"/><path d="M20 10v5h-5"/>'),
  concentracao: SVG_ALERTA('<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>'),
  desvio: SVG_ALERTA('<path d="M4 12h16"/><path d="M12 4v4"/><path d="M12 16v4"/>'),
  data_com: SVG_ALERTA('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
  pagamento: SVG_ALERTA('<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>'),
  vencimento: SVG_ALERTA('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  conta: SVG_ALERTA('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/>'),
  orcamento: SVG_ALERTA('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  darf: SVG_ALERTA('<path d="M6 3h9l3 3v15H6z"/><path d="M9 11h6M9 15h6"/>'),
};
const ICONE_ALERTA_PADRAO = SVG_ALERTA('<path d="M12 8v5"/><circle cx="12" cy="16.5" r=".6"/><path d="M10.3 4l-7.6 13.2A2 2 0 0 0 4.4 20h15.2a2 2 0 0 0 1.7-2.8L13.7 4a2 2 0 0 0-3.4 0z"/>');
async function carregarAlertas() {
  if (!carteiraAtual) return;
  let r;
  try { r = await api("/api/alertas"); } catch (e) { return; }
  const n = r.itens.filter(a => a.nivel === "alerta").length;
  const c = $("#contador-alertas");
  c.textContent = n || r.itens.length;
  c.classList.toggle("oculto", !r.itens.length);
  c.style.background = n ? "" : "var(--primaria)";
  $("#info-telegram").textContent = r.telegram ? "também enviados pelo Telegram" : "";
  $("#lista-alertas").innerHTML = r.itens.length ? r.itens.map(a => `<div class="alerta-item ${a.nivel}">
      <span class="ic">${ICONE_ALERTA[a.tipo] || ICONE_ALERTA_PADRAO}</span><div><strong>${esc(a.titulo)}</strong><small>${esc(a.texto)}</small></div></div>`).join("")
    : `<p class="dica" style="padding:8px 4px">Nenhum alerta no momento.</p>`;
}
$("#btn-sino").addEventListener("click", ev => {
  ev.stopPropagation();
  const p = $("#painel-alertas"), abrir = p.classList.contains("oculto");
  p.classList.toggle("oculto", !abrir);
  $("#btn-sino").setAttribute("aria-expanded", String(abrir));
});
document.addEventListener("click", ev => {
  if (!ev.target.closest(".sino-wrap")) $("#painel-alertas").classList.add("oculto");
});
setInterval(carregarAlertas, 10 * 60 * 1000);

$("#btn-teste-telegram").addEventListener("click", async () => {
  try { await api("/api/alertas/teste-telegram", { method: "POST" }); toast("Mensagem enviada: confira o Telegram."); }
  catch (e) { toast(e.message, true); }
});

// ---------------- Aplicativo instalável ----------------
let pedidoInstalacao = null;
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
window.addEventListener("beforeinstallprompt", ev => {
  ev.preventDefault();
  pedidoInstalacao = ev;
  $("#btn-instalar").classList.remove("oculto");
});
$("#btn-instalar").addEventListener("click", async () => {
  if (!pedidoInstalacao) return;
  pedidoInstalacao.prompt();
  await pedidoInstalacao.userChoice;
  pedidoInstalacao = null;
  $("#btn-instalar").classList.add("oculto");
});

// ---------------- Rentabilidade ----------------
const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

async function carregarRentabilidade() {
  let ev;
  try { ev = await obterEvolucao(); } catch (e) { return toast(e.message, true); }
  if (!ev.meses.length) {
    $("#cards-rentabilidade").innerHTML = `<p class="dica">Registre ou importe aportes para ver a rentabilidade.</p>`;
    $("#tabela-rentabilidade").innerHTML = "";
    grafico("graf-rentabilidade", { type: "line", data: { labels: [], datasets: [] } });
    return;
  }
  const r = ev.resumo;
  const card = (rot, item) => {
    const cdi = item.cdi == null ? "" : `CDI ${pctSinal(item.cdi)}${item.pct_cdi == null ? "" : ` · ${pct(item.pct_cdi, 0)} do CDI`}`;
    return `<div class="card"><div class="rotulo">${rot}</div><div class="valor ${classeSinal(item.carteira)}">${pctSinal(item.carteira)}<span class="sub">${cdi || "&nbsp;"}</span></div></div>`;
  };
  const ultimo = ev.meses[ev.meses.length - 1];
  $("#cards-rentabilidade").innerHTML = card(`No mês (${MESES_CURTOS[+ultimo.mes.slice(5) - 1]})`, r.mes) + card("No ano", r.ano) +
    card("Últimos 12 meses", r["12m"]) + card("Desde o início", r.inicio) +
    `<div class="card"><div class="rotulo">Patrimônio x investido</div><div class="valor">${brl.format(ultimo.patrimonio)}<span class="sub">investido ${brl.format(ultimo.investido)}</span></div></div>`;
  renderGraficoRentabilidade(ev);
  renderTabelaRentabilidade(ev);
  const falhas = Object.values(ev.falhas_referencias || {});
  $("#aviso-referencias").textContent = (falhas.length ? `Referências indisponíveis no momento: ${falhas.join("; ")}. ` : "") +
    (ev.estimados.length ? `Ativos sem histórico de cotação (valor estimado): ${ev.estimados.join(", ")}.` : "");
}

function renderGraficoRentabilidade(ev) {
  const periodo = $("#periodo-rentabilidade").value, ano = new Date().getFullYear();
  let meses = ev.meses.map(m => m.mes);
  if (periodo === "12m") meses = meses.slice(-12);
  if (periodo === "ano") meses = meses.filter(m => m.startsWith(String(ano)));
  const acumulada = mapa => { let t = 1; return meses.map(m => { if (mapa[m] == null) return null; t *= 1 + mapa[m] / 100; return (t - 1) * 100; }); };
  const daCarteira = Object.fromEntries(ev.meses.map(m => [m.mes, m.rent_mes]));
  const cores = { cdi: PALETA[2], ipca: PALETA[1], ibov: PALETA[8] };
  const datasets = [{ label: "Carteira", data: acumulada(daCarteira), borderColor: PALETA[0], backgroundColor: PALETA[0], borderWidth: 3, tension: .25, pointRadius: 2 }];
  for (const [ref, serie] of Object.entries(ev.referencias || {})) {
    datasets.push({ label: ev.nomes_referencias[ref] || ref, data: acumulada(Object.fromEntries(serie.map(x => [x.mes, x.pct]))),
      borderColor: cores[ref], backgroundColor: cores[ref], borderDash: ref === "cdi" ? [] : [5, 4], tension: .25, pointRadius: 0, spanGaps: true });
  }
  grafico("graf-rentabilidade", {
    type: "line", data: { labels: meses, datasets },
    options: { interaction: { mode: "index", intersect: false }, scales: { y: { ticks: { callback: v => pct(v, 0) } } },
      plugins: { tooltip: { callbacks: { label: x => `${x.dataset.label}: ${pctSinal(x.raw)}` } } } },
  });
}
$("#periodo-rentabilidade").addEventListener("change", () => obterEvolucao().then(renderGraficoRentabilidade).catch(() => {}));

function renderTabelaRentabilidade(ev) {
  const cart = Object.fromEntries(ev.meses.map(m => [m.mes, m.rent_mes]));
  const cdi = Object.fromEntries((ev.referencias.cdi || []).map(x => [x.mes, x.pct]));
  const anos = [...new Set(ev.meses.map(m => m.mes.slice(0, 4)))].reverse();
  const acum = (mapa, lista) => lista.every(m => mapa[m] != null) && lista.length ? lista.reduce((t, m) => t * (1 + mapa[m] / 100), 1) * 100 - 100 : null;
  const cel = v => v == null ? "<td>—</td>" : `<td class="${classeSinal(v)}">${v.toFixed(2).replace(".", ",")}%</td>`;
  const todosMeses = ev.meses.map(m => m.mes);
  let html = `<tr><th>Ano</th>${MESES_CURTOS.map(m => `<th>${m}</th>`).join("")}<th>No ano</th><th>Acumulado</th></tr>`;
  for (const ano of anos) {
    const mesesAno = MESES_CURTOS.map((_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`);
    const doAno = mesesAno.filter(m => cart[m] != null);
    const ateAno = todosMeses.filter(m => m <= `${ano}-12`);
    const rc = acum(cart, doAno), rcdi = acum(cdi, doAno);
    html += `<tr class="ano"><td>${ano}</td>${mesesAno.map(m => cel(cart[m])).join("")}
      <td class="total ${classeSinal(rc)}">${rc == null ? "—" : rc.toFixed(2).replace(".", ",") + "%"}</td>${cel(acum(cart, ateAno)).replace("<td", '<td class="total"')}</tr>`;
    html += `<tr class="ref"><td>CDI</td>${mesesAno.map(m => cart[m] == null ? "<td></td>" : cel(cdi[m])).join("")}
      ${cel(rcdi)}${cel(acum(cdi, ateAno))}</tr>`;
    const rel = m => cart[m] != null && cdi[m] ? `<td>${pct(cart[m] / cdi[m] * 100, 0)}</td>` : "<td></td>";
    html += `<tr class="rel"><td>% do CDI</td>${mesesAno.map(rel).join("")}
      <td>${rc != null && rcdi ? pct(rc / rcdi * 100, 0) : ""}</td><td></td></tr>`;
  }
  $("#tabela-rentabilidade").innerHTML = html;
}

$("#btn-atualizar-cotacoes").addEventListener("click", async ev => {
  const b = ev.target;
  b.disabled = true; b.textContent = "Atualizando…";
  try {
    const r = await api("/api/cotacoes/atualizar", { method: "POST" });
    const falhas = Object.keys(r.falhas || {});
    toast(`${r.atualizados} cotação(ões) atualizada(s)${falhas.length ? `; sem dados para ${falhas.join(", ")}` : ""}.`, falhas.length > 0);
    recarregarAbaAtual();
  } catch (e) { toast(e.message, true); }
  b.disabled = false; b.textContent = "Atualizar cotações";
});

// Durante o pregão, a página aberta se atualiza sozinha (só o Patrimônio, e se estiver visível).
setInterval(() => {
  const aba = document.querySelector("nav button.ativo")?.dataset.tab;
  if (document.visibilityState === "visible" && aba === "carteira" && carteiraResumo?.em_pregao) recarregarAbaAtual();
}, 5 * 60 * 1000);

// ---------------- Visão geral por categoria e classificação ----------------
let carteiraResumo = null;
let coresClasse = {};
const categoriasAbertas = new Set();
const corClasse = classe => coresClasse[classe] || PALETA[8];
const CHEVRON = `<svg class="chevron icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>`;
const pctSinal = v => v == null ? "—" : `${v > 0 ? "+" : ""}${pct(v)}`;
const brlSinal = v => v == null ? "" : `${v > 0 ? "+" : ""}${brl.format(v)}`;

function celulasMetricas(m) {
  return `<td>${brl.format(m.valor)}</td>
    <td><div class="peso"><div class="barra"><span style="width:${Math.min(m.peso_pct, 100)}%"></span></div>${pct(m.peso_pct)}</div></td>
    <td class="${classeSinal(m.variacao_valor)}">${pctSinal(m.variacao_pct)}<span class="var-sub">${brlSinal(m.variacao_valor)}</span></td>
    <td class="${classeSinal(m.rentabilidade_valor)}" title="Valorização: ${pctSinal(m.valorizacao_pct)} · Proventos: ${brl.format(m.proventos)}">
      ${pctSinal(m.rentabilidade_pct)}<span class="var-sub">${brlSinal(m.rentabilidade_valor)}</span></td>`;
}

// Onde está o ativo: "BB 0,62 · Nubank 0,06" (pelos relatórios de posição importados)
function linhaInstituicoes(a, partes) {
  if (!partes?.length) return "";
  const porValor = Math.abs(a.quantidade - 1) < 1e-9;  // fundos/CDB lidos só pelo saldo: 1 unidade = saldo
  const qtd = v => v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  const itens = partes.map(p => {
    const nome = p.nome === "outras" ? "outras" : esc(p.nome);
    const titulo = `${p.nome === "outras" ? "Sem relatório de posição importado" : esc(p.nome)}: ${qtd(p.quantidade)} · ${brl.format(p.valor)}${p.data ? ` (relatório de ${fmtData(p.data)})` : ""}`;
    return `<span class="inst${p.nome === "outras" ? " inst-outras" : ""}" title="${titulo}"><b>${nome}</b> ${porValor ? brl.format(p.valor) : qtd(p.quantidade)}</span>`;
  });
  return `<span class="instituicoes">${itens.join("")}</span>`;
}

// ---- Detalhes do ativo (toque na linha): posição e rendimentos, pensado para o celular ----
function abrirAtivo(ticker) {
  const c = carteiraResumo;
  const a = c?.ativos.find(x => x.ticker === ticker);
  if (!a) return;
  const cat = c.categorias.flatMap(k => k.ativos).find(x => x.ticker === ticker) || {};
  const qtd = v => v == null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: 8 });
  const dado = (rot, val, extra = "") => `<div class="fa-dado"><span>${rot}</span><strong>${val}</strong>${extra ? `<small>${extra}</small>` : ""}</div>`;
  const nomeMes = new Date(hojeISO() + "T12:00").toLocaleDateString("pt-BR", { month: "long" });
  const ultimos = a.ultimos_proventos || [];
  const partes = c.instituicoes?.[ticker];
  $("#dlg-ativo-corpo").innerHTML = `
    <header class="fa-cab">
      <span class="bolinha" style="background:${corClasse(a.classe)}"></span>
      <div><h3 id="dlg-ativo-titulo">${esc(ticker)}</h3><small>${esc(a.nome || cat.rotulo_classe || "")}${a.nome && cat.rotulo_classe ? ` · ${esc(cat.rotulo_classe)}` : ""}</small></div>
      <button type="button" class="fa-fechar" data-fechar-ativo aria-label="Fechar">×</button>
    </header>
    <div class="fa-topo">
      <div><span>Valor hoje</span><strong>${brl.format(a.valor)}</strong></div>
      <div class="${classeSinal(a.lucro)}"><span>Resultado</span><strong>${brlSinal(a.lucro) || brl.format(0)}</strong><small>${pctSinal(a.lucro_pct)}</small></div>
    </div>
    <h4>Posição</h4>
    <div class="fa-grade">
      ${dado("Quantidade", qtd(a.quantidade), Math.abs(a.quantidade - 1) < 1e-9 ? "saldo único" : "")}
      ${dado("Preço médio", brl.format(a.preco_medio))}
      ${dado("Cotação", a.preco_atual == null ? "—" : brl.format(a.preco_atual), a.variacao_pct == null ? "" : `<span class="${classeSinal(a.variacao_pct)}">${pctSinal(a.variacao_pct)} hoje</span>`)}
      ${dado("Investido", brl.format(a.custo))}
      ${dado("% da carteira", pct(cat.peso_pct ?? a.peso_pct))}
      ${dado("Rentabilidade", `<span class="${classeSinal(cat.rentabilidade_valor)}">${pctSinal(cat.rentabilidade_pct)}</span>`, "com proventos")}
    </div>
    ${partes?.length ? `<div class="fa-inst">${linhaInstituicoes(a, partes)}</div>` : ""}
    <h4>Rendimentos</h4>
    <div class="fa-grade fa-rend">
      ${dado(`Em ${nomeMes}`, `<span class="${a.proventos_mes ? "pos" : ""}">${brl.format(a.proventos_mes || 0)}</span>`, a.proventos_mes_a_receber ? `${brl.format(a.proventos_mes_a_receber)} a receber` : "")}
      ${dado("Últimos 12 meses", brl.format(a.proventos_12m || 0), a.yoc_pct == null ? "" : `yield on cost ${pct(a.yoc_pct)}`)}
      ${dado("Total recebido", brl.format(a.proventos_total || 0))}
    </div>
    ${ultimos.length ? `<ul class="fa-lista">${ultimos.map(p => `<li class="${p.futuro ? "futuro" : ""}">
        <div><strong>${esc(p.tipo)}</strong><small>${fmtData(p.data)}${p.futuro ? " · a receber" : ""}${p.quantidade && p.unitario ? ` · ${qtd(p.quantidade)} × ${brl.format(p.unitario)}` : ""}</small></div>
        <span class="pos">${brl.format(p.valor)}</span></li>`).join("")}</ul>`
      : `<p class="fa-vazio">Nenhum provento registrado para este ativo.</p>`}`;
  const d = $("#dlg-ativo");
  d.showModal();
  d.scrollTop = 0;
}

function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

$("#dlg-ativo").addEventListener("click", ev => {
  // fecha no X ou tocando fora do painel
  if (ev.target.closest("[data-fechar-ativo]") || ev.target === ev.currentTarget) ev.currentTarget.close();
});
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-ver-ativo]");
  if (b) { ev.stopPropagation(); abrirAtivo(b.dataset.verAtivo); }
});

function renderCategorias() {
  const c = carteiraResumo, t = $("#tabela-categorias");
  if (!c.categorias.length) {
    t.innerHTML = `<tr><td>Nenhuma posição. Registre aportes ou importe seus extratos na página “Aportes”.</td></tr>`;
    return;
  }
  let html = `<tr><th>Categoria / ativo</th><th>Valor total</th><th>% na carteira</th><th>Variação (dia)</th><th>Rentabilidade</th></tr>`;
  for (const cat of c.categorias) {
    const aberta = categoriasAbertas.has(cat.classe);
    html += `<tr class="linha-categoria ${aberta ? "aberta" : ""}" data-classe="${esc(cat.classe)}" tabindex="0" aria-expanded="${aberta}">
      <td><div class="nome-categoria">${CHEVRON}<span class="bolinha" style="background:${corClasse(cat.classe)}"></span>${esc(cat.rotulo)}
        <span class="qtd-ativos">${cat.quantidade_ativos} ${cat.quantidade_ativos === 1 ? "ativo" : "ativos"}</span></div></td>
      ${celulasMetricas(cat)}</tr>`;
    if (aberta) html += cat.ativos.map(a => `<tr class="linha-ativo clicavel" data-ver-ativo="${esc(a.ticker)}">
      <td><button type="button" class="ver-ativo" data-ver-ativo="${esc(a.ticker)}" aria-label="Detalhes de ${esc(a.ticker)}"><strong>${esc(a.ticker)}</strong><svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button><small>${num.format(a.quantidade)} × ${a.preco_atual == null ? "—" : brl.format(a.preco_atual)} · PM ${brl.format(a.preco_medio)}</small>${linhaInstituicoes(a, c.instituicoes?.[a.ticker])}</td>
      ${celulasMetricas(a)}</tr>`).join("");
  }
  html += `<tr class="linha-total"><td>Total da carteira</td>${celulasMetricas(c.total_categorias)}</tr>`;
  t.innerHTML = html;
  $("#btn-expandir-todas").textContent = categoriasAbertas.size === c.categorias.length ? "Recolher todas" : "Expandir todas";
}

function alternarCategoria(classe) {
  categoriasAbertas.has(classe) ? categoriasAbertas.delete(classe) : categoriasAbertas.add(classe);
  renderCategorias();
}

$("#tabela-categorias").addEventListener("click", ev => {
  const linha = ev.target.closest(".linha-categoria");
  if (linha) alternarCategoria(linha.dataset.classe);
});
$("#tabela-categorias").addEventListener("keydown", ev => {
  const linha = ev.target.closest(".linha-categoria");
  if (linha && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); alternarCategoria(linha.dataset.classe); }
});
$("#btn-expandir-todas").addEventListener("click", () => {
  if (!carteiraResumo) return;
  const todas = categoriasAbertas.size === carteiraResumo.categorias.length;
  categoriasAbertas.clear();
  if (!todas) carteiraResumo.categorias.forEach(c => categoriasAbertas.add(c.classe));
  renderCategorias();
});

function renderRanking() {
  if (!carteiraResumo) return;
  const criterio = $("#criterio-ranking").value;
  const r = carteiraResumo.ranking[criterio];
  const campo = criterio === "rentabilidade" ? ["rentabilidade_pct", "rentabilidade_valor"] : ["variacao_pct", "variacao_valor"];
  const lista = (itens, tipo) => itens.length ? `<ol class="${tipo}">${itens.map((a, i) => `<li>
      <span class="pos-rank">${i + 1}</span>
      <span class="nome-rank"><strong>${esc(a.ticker)}</strong><small>${esc(a.rotulo_classe)} · ${pct(a.peso_pct)} da carteira</small></span>
      <span class="valor-rank ${classeSinal(a[campo[0]])}">${pctSinal(a[campo[0]])}<small>${brlSinal(a[campo[1]])}</small></span></li>`).join("")}</ol>`
    : `<p class="dica">${criterio === "variacao" ? "Sem cotações do dia para comparar." : "Sem dados."}</p>`;
  const nome = criterio === "rentabilidade" ? "rentabilidade" : "variação do dia";
  $("#ranking").innerHTML = `<div><h4>Maior ${nome}</h4>${lista(r.melhores, "melhores")}</div><div><h4>Menor ${nome}</h4>${lista(r.piores, "piores")}</div>`;
}
$("#criterio-ranking").addEventListener("change", renderRanking);

// ---------------- Conferência com os relatórios ----------------
const SITUACAO_CONF = {
  confere: ["Confere", "pos"], cotacao: ["Cotação/data diferente", ""], quantidade: ["Quantidade diferente", "neg"],
  so_sistema: ["Só no sistema", "neg"], so_relatorio: ["Só no relatório", "neg"],
};
let conferenciaAtual = null;
let rolarParaConferencia = false;

async function carregarConferencia() {
  const alvo = $("#resultado-conferencia");
  if (carteiraAtual === FAMILIA) { alvo.innerHTML = `<p class="dica">Selecione uma carteira para conferir.</p>`; return; }
  alvo.innerHTML = `<p class="dica">Conferindo…</p>`;
  try { conferenciaAtual = await api("/api/conferencia"); } catch (e) { alvo.innerHTML = ""; return toast(e.message, true); }
  renderConferencia();
  if (rolarParaConferencia) {
    rolarParaConferencia = false;
    $("#painel-conferencia").scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

const ignoradosConf = () => { try { return new Set(JSON.parse(localStorage.getItem(`conf-ignorados-${carteiraAtual}`) || "[]")); } catch (e) { return new Set(); } };
const chaveConf = i => `${i.ticker}|${i.qtd_sistema}|${i.qtd_relatorio}`;
function ignorarConf(i) {
  const s = ignoradosConf(); s.add(chaveConf(i));
  try { localStorage.setItem(`conf-ignorados-${carteiraAtual}`, JSON.stringify([...s])); } catch (e) { /* ignora */ }
}
const qtdTxt = (q, i) => {
  const [um, varios] = ["acao", "bdr"].includes(i.classe) ? ["ação", "ações"] : ["fii", "etf"].includes(i.classe) ? ["cota", "cotas"] : ["unidade", "unidades"];
  return `${num.format(q)} ${q === 1 ? um : varios}`;
};

// Transforma cada diferença em um "ponto para revisar" em linguagem simples, com a ação recomendada.
function pendenciasConf(c) {
  const ign = ignoradosConf(), lista = [], normais = [];
  for (const i of c.itens) {
    const sg = i.sugestao, ignorado = ign.has(chaveConf(i));
    if (sg?.acao === "excluir") {
      const l = i.lancamentos.find(x => sg.ids.includes(x.id));
      lista.push({ i, ignorado, tipo: "repetido", titulo: "Lançamento repetido",
        texto: `A posição inicial de ${qtdTxt(l.quantidade, i)} em ${fmtData(l.data)} foi lançada duas vezes.
          Removendo a repetida, o sistema fica com ${qtdTxt(i.qtd_sistema - l.quantidade, i)}, igual ao relatório.`,
        acao: `<button type="button" class="btn btn-pequeno requer-edicao" data-conf-excluir="${sg.ids.join(",")}" data-ticker="${esc(i.ticker)}">Remover repetido</button>` });
    } else if (sg?.acao === "ajustar") {
      const sobra = sg.quantidade < 0;
      lista.push({ i, ignorado, tipo: sobra ? "sobra" : "falta",
        titulo: sobra ? `${qtdTxt(-sg.quantidade, i)} a mais no sistema` : `Faltam ${qtdTxt(sg.quantidade, i)} no sistema`,
        texto: sobra
          ? `O relatório mostra ${qtdTxt(i.qtd_relatorio, i)} e o sistema ${qtdTxt(i.qtd_sistema, i)}. Se você vendeu ou transferiu e a operação
             não foi importada, iguale ao relatório: a diferença sai pelo preço médio, sem lucro nem prejuízo e sem afetar o IR.`
          : `O relatório mostra ${qtdTxt(i.qtd_relatorio, i)} e o sistema ${qtdTxt(i.qtd_sistema, i)}. O melhor é importar o extrato de
             negociação do período; se preferir, iguale ao relatório com uma compra pelo preço dele.`,
        acao: `<button type="button" class="btn btn-pequeno requer-edicao" data-conf-ajustar="${esc(i.ticker)}">Igualar ao relatório</button>` });
    } else if (sg?.acao === "nada") {
      normais.push(`<strong>${esc(i.ticker)}</strong>: compra recente, ainda não liquidada na data do relatório.`);
    } else if (i.situacao === "so_sistema" && i.dica) {
      const duplo = i.dica.includes("pode ser o mesmo");
      lista.push({ i, ignorado, tipo: duplo ? "duplicado" : "fora", titulo: duplo ? "Possível título em dobro" : "Não aparece nos relatórios",
        texto: esc(i.dica) + (duplo ? " Se for o mesmo, exclua o repetido em “Ativos e metas”." : ""),
        acao: `<button type="button" class="btn-pequeno secundario" data-conf-ir="ativos">Abrir Ativos e metas</button>` });
    } else if (i.situacao === "so_relatorio" && !sg) {
      lista.push({ i, ignorado, tipo: "falta", titulo: "Falta no sistema",
        texto: `O relatório mostra ${esc(i.ticker)} (${brl.format(i.valor_relatorio)}), que não está no sistema. Importe o relatório de novo
          em “Aportes” e confirme a posição inicial.`, acao: "" });
    }
  }
  if (Math.abs(c.explicacao.cotacao) >= 0.01)
    normais.unshift(`Diferença de cotação de ${brlSinal(c.explicacao.cotacao)}: o sistema usa a cotação mais recente e cada relatório a da sua data.`);
  return { pendentes: lista.filter(p => !p.ignorado), ignorados: lista.filter(p => p.ignorado), normais };
}

function renderConferencia() {
  const c = conferenciaAtual, alvo = $("#resultado-conferencia");
  if (c.vazio) {
    alvo.innerHTML = `<div class="conf-status neutro"><strong>Nada para conferir ainda</strong>
      <span>Importe a Posição da B3 e os relatórios dos bancos em “Aportes”. Depois, o sistema compara tudo automaticamente aqui.</span></div>`;
    return;
  }
  const { pendentes, ignorados, normais } = pendenciasConf(c);
  const dif = v => `<span class="${Math.abs(v) < 0.01 ? "" : v > 0 ? "pos" : "neg"}">${brlSinal(v)}</span>`;
  const status = pendentes.length
    ? `<div class="conf-status alerta"><strong>${pendentes.length} ${pendentes.length === 1 ? "ponto para revisar" : "pontos para revisar"}</strong>
        <span>Resolva cada um abaixo. Depois de cada correção a conferência é refeita.</span></div>`
    : `<div class="conf-status ok"><strong>Seu patrimônio confere com os relatórios</strong>
        <span>${Math.abs(c.diferenca) >= 0.01 ? `A diferença de ${brlSinal(c.diferenca)} é explicada abaixo e não precisa de correção.` : "Nenhuma diferença encontrada."}</span></div>`;
  const cartao = p => `<div class="conf-cartao ${p.tipo}">
      <div class="conf-cartao-cab"><strong>${esc(p.i.ticker)}</strong><span class="selo">${esc(p.titulo)}</span></div>
      <p>${p.texto}</p>
      ${p.i.qtd_relatorio || p.i.qtd_sistema ? `<div class="conf-compara"><span>Relatório <b>${num.format(p.i.qtd_relatorio)}</b></span>
        <span>Sistema <b>${num.format(p.i.qtd_sistema)}</b></span><span>Valor <b>${brlSinal(p.i.diferenca)}</b></span></div>` : ""}
      <div class="conf-acoes">${p.acao}${p.ignorado ? "" : `<button type="button" class="link conf-ignorar" data-conf-ignorar="${esc(p.i.ticker)}">O sistema está certo</button>`}</div>
    </div>`;
  alvo.innerHTML = `${status}
    <div class="conf-resumo">
      <div><span>Relatórios</span><strong>${brl.format(c.total_relatorios)}</strong></div>
      <div><span>Sistema</span><strong>${brl.format(c.total_sistema)}</strong></div>
      <div><span>Diferença</span><strong>${brlSinal(c.diferenca) || brl.format(0)}</strong></div>
    </div>
    ${pendentes.length ? `<div class="conf-cartoes">${pendentes.map(cartao).join("")}</div>` : ""}
    ${normais.length ? `<details class="conf-mais"><summary>Diferenças normais, sem correção (${normais.length})</summary>
      <ul>${normais.map(n => `<li>${n}</li>`).join("")}</ul></details>` : ""}
    ${ignorados.length ? `<details class="conf-mais"><summary>Marcados como “o sistema está certo” (${ignorados.length})</summary>
      <div class="conf-cartoes">${ignorados.map(cartao).join("")}</div>
      <button type="button" class="link" id="conf-limpar-ignorados">Voltar a mostrar como pendentes</button></details>` : ""}
    <details class="conf-mais"><summary>Ver detalhes por categoria e ativo</summary>
      <p class="dica">Relatórios usados: ${c.relatorios.map(r => `${esc(r.origem)} (importado em ${fmtData(r.importado_em.slice(0, 10))})`).join(" · ")}.
        ${c.sobrepostos.length ? `${c.sobrepostos.length} ativo(s) aparecem também nos bancos: vale a posição da B3.` : ""}</p>
      <div class="rolagem"><table><tr><th>Categoria</th><th>Relatórios</th><th>Sistema</th><th>Diferença</th></tr>
        ${c.categorias.map(k => `<tr><td>${esc(k.categoria)}</td><td>${brl.format(k.valor_relatorio)}</td>
          <td>${brl.format(k.valor_sistema)}</td><td>${dif(k.diferenca)}</td></tr>`).join("")}</table></div>
      <div class="rolagem" style="margin-top:12px"><table class="tabela-conferencia"><tr><th>Ativo</th><th>Qtd. relatório</th><th>Qtd. sistema</th>
        <th>Valor relatório</th><th>Valor sistema</th><th>Diferença</th><th>Situação</th></tr>
        ${c.itens.map(i => `<tr><td><strong>${esc(i.ticker)}</strong><small class="var-sub">${esc(i.rotulo_classe)} · ${esc(i.origem || "fora dos relatórios")}</small></td>
          <td>${i.qtd_relatorio ? num.format(i.qtd_relatorio) : "—"}</td><td>${i.qtd_sistema ? num.format(i.qtd_sistema) : "—"}</td>
          <td>${brl.format(i.valor_relatorio)}</td><td>${brl.format(i.valor_sistema)}</td><td>${dif(i.diferenca)}</td>
          <td><span class="${SITUACAO_CONF[i.situacao][1]}">${SITUACAO_CONF[i.situacao][0]}</span></td></tr>`).join("")}</table></div>
    </details>`;
}

$("#resultado-conferencia").addEventListener("click", async ev => {
  const ign = ev.target.closest("[data-conf-ignorar]"), ir = ev.target.closest("[data-conf-ir]");
  if (ign) { ignorarConf(conferenciaAtual.itens.find(x => x.ticker === ign.dataset.confIgnorar)); return renderConferencia(); }
  if (ir) return document.querySelector(`nav button[data-tab="${ir.dataset.confIr}"]`).click();
  if (ev.target.id === "conf-limpar-ignorados") {
    try { localStorage.removeItem(`conf-ignorados-${carteiraAtual}`); } catch (e) { /* ignora */ }
    return renderConferencia();
  }
  const exc = ev.target.closest("[data-conf-excluir]"), aj = ev.target.closest("[data-conf-ajustar]");
  if (!exc && !aj) return;
  try {
    if (exc) {
      if (!confirm(`Remover o lançamento repetido de ${exc.dataset.ticker}?`)) return;
      for (const id of exc.dataset.confExcluir.split(",")) await api(`/api/aportes/${id}`, { method: "DELETE" });
      toast(`${exc.dataset.ticker}: lançamento repetido removido.`);
    } else {
      const i = conferenciaAtual.itens.find(x => x.ticker === aj.dataset.confAjustar), q = i.sugestao.quantidade;
      const preco = i.preco_relatorio ?? (i.qtd_sistema ? i.valor_sistema / i.qtd_sistema : 0);
      const txt = q < 0 ? `retirar ${num.format(-q)} de ${i.ticker} pelo preço médio (sem lucro nem prejuízo, fora do IR)`
        : `incluir ${num.format(q)} de ${i.ticker} a ${brl.format(preco)} (preço do relatório)`;
      if (!confirm(`Igualar ao relatório: ${txt}?`)) return;
      await api("/api/importar/b3/confirmar", { method: "POST", body: { ajustes: [{
        ticker: i.ticker, classe: i.classe, data: new Date().toLocaleDateString("sv-SE"),
        acao: q < 0 ? "baixa" : "compra", quantidade: Math.abs(q), preco }] } });
      toast(`${i.ticker} igualado ao relatório.`);
    }
    carregarConferencia();
  } catch (e) { toast(e.message, true); }
});

$("#btn-conferir").addEventListener("click", carregarConferencia);

// ---------------- Aportes ----------------
async function carregarHistoricoImportacoes() {
  try {
    const lista = await api("/api/importacoes");
    $("#historico-importacoes div").innerHTML = lista.length
      ? `<table><tr><th>Arquivo</th><th>Origem</th><th>Tipo</th><th>Importado em</th></tr>${lista.map(i => `<tr><td>${esc(i.nome)}</td>
          <td>${esc(i.origem || "")}</td><td>${esc(ROTULO_ARQ[i.tipo] || i.tipo || "")}</td>
          <td>${fmtData(i.importado_em.slice(0, 10))} ${i.importado_em.slice(11)}</td></tr>`).join("")}</table>`
      : `<p class="dica">Nenhuma importação registrada.</p>`;
  } catch (e) { /* ignora */ }
}

$("#form-zerar").addEventListener("submit", async ev => {
  ev.preventDefault();
  const f = ev.target, d = formDados(f);
  const nome = carteiras.find(c => c.id === carteiraAtual)?.nome || "";
  if (!confirm(`Apagar os dados da carteira "${nome}"? Uma cópia de segurança será feita antes.`)) return;
  try {
    const r = await api(`/api/carteiras/${carteiraAtual}/zerar`, { method: "POST", body: d });
    f.reset();
    $("#zerar-carteira").open = false;
    const total = Object.values(r.removidos).reduce((a, b) => a + b, 0);
    toast(`Carteira zerada (${total} registros removidos). Cópia de segurança: ${r.backup}`);
    recarregarAbaAtual();
  } catch (e) { toast(e.message, true); }
});

async function carregarAportes() {
  carregarEventos();
  carregarConferencia();
  carregarHistoricoImportacoes();
  try {
    const [aportes, ativos] = await Promise.all([api("/api/aportes"), api("/api/ativos")]);
    $("#lista-tickers").innerHTML = ativos.map(a => `<option value="${esc(a.ticker)}">${esc(a.nome)}</option>`).join("");
    $("#tabela-aportes").innerHTML = `<tr><th>Data</th><th>Ativo</th><th>Tipo</th><th>Qtd.</th><th>Preço</th><th>Taxas</th><th>Total</th><th>Obs.</th><th></th></tr>` +
      (aportes.length ? aportes.map(a => `<tr>
        <td>${fmtData(a.data)}</td><td><strong>${esc(a.ticker)}</strong></td>
        <td class="${a.tipo === "compra" ? "pos" : "neg"}">${a.ajuste ? ROTULO_AJUSTE[a.ajuste] || a.ajuste : a.tipo === "compra" ? "Compra" : "Venda"}${a.ajuste ? ` <span class="selo">ajuste</span>` : ""}</td>
        <td>${num.format(a.quantidade)}</td><td>${a.ajuste === "baixa" ? "—" : brl.format(a.preco)}</td><td>${brl.format(a.taxas)}</td>
        <td>${a.ajuste === "baixa" ? "—" : brl.format(a.quantidade * a.preco + (a.tipo === "compra" ? a.taxas : -a.taxas))}</td>
        <td>${esc(a.obs)}</td>
        <td><button class="link requer-edicao" data-remover-aporte="${a.id}">excluir</button></td></tr>`).join("")
        : `<tr><td colspan="9">Nenhum aporte registrado.</td></tr>`);
  } catch (e) { toast(e.message, true); }
}

$("#form-aporte").addEventListener("submit", async ev => {
  ev.preventDefault();
  try {
    await api("/api/aportes", { method: "POST", body: formDados(ev.target) });
    toast("Operação registrada.");
    const data = ev.target.data.value;
    ev.target.reset();
    ev.target.data.value = data;
    carregarAportes();
  } catch (e) { toast(e.message, true); }
});

$("#tabela-aportes").addEventListener("click", async ev => {
  const id = ev.target.dataset.removerAporte;
  if (!id || !confirm("Excluir este aporte?")) return;
  try { await api(`/api/aportes/${id}`, { method: "DELETE" }); toast("Aporte excluído."); carregarAportes(); }
  catch (e) { toast(e.message, true); }
});

// ---------------- Fluxo financeiro ----------------
let fluxoAtual = null;
const isoData = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function periodoFluxo() {
  const f = $("#form-fluxo"), hoje = new Date(), ano = hoje.getFullYear();
  const p = f.periodo.value;
  if (p === "12m") { const i = new Date(hoje); i.setFullYear(ano - 1); i.setDate(i.getDate() + 1); return [isoData(i), isoData(hoje)]; }
  if (p === "ano") return [`${ano}-01-01`, isoData(hoje)];
  if (p === "ano_anterior") return [`${ano - 1}-01-01`, `${ano - 1}-12-31`];
  if (p === "tudo") return ["", isoData(hoje)];
  return [f.inicio.value, f.fim.value || isoData(hoje)];
}

$("#form-fluxo").periodo.addEventListener("change", ev => {
  const [i, f] = periodoFluxo();
  if (ev.target.value !== "personalizado") { $("#form-fluxo").inicio.value = i; $("#form-fluxo").fim.value = f; carregarFluxo(); }
});
$("#form-fluxo").addEventListener("submit", ev => { ev.preventDefault(); carregarFluxo(); });
["inicio", "fim"].forEach(n => $("#form-fluxo")[n].addEventListener("change", () => ($("#form-fluxo").periodo.value = "personalizado")));
$("#filtro-fluxo").addEventListener("change", renderExtratoFluxo);

async function carregarFluxo() {
  const f = $("#form-fluxo");
  let [inicio, fim] = periodoFluxo();
  if (f.periodo.value !== "personalizado") { f.inicio.value = inicio; f.fim.value = fim; }
  try { fluxoAtual = await api(`/api/fluxo?${new URLSearchParams({ inicio, fim })}`); }
  catch (e) { return toast(e.message, true); }
  const t = fluxoAtual.totais;
  $("#cards-fluxo").innerHTML = [
    ["Compras", brl.format(t.compras), ""],
    ["Vendas", brl.format(t.vendas), ""],
    ["Aporte líquido", brl.format(t.aporte_liquido), classeSinal(t.aporte_liquido)],
    ["Proventos recebidos", brl.format(t.proventos), "pos"],
    ["Lucro realizado nas vendas", brl.format(t.lucro_realizado), classeSinal(t.lucro_realizado)],
  ].map(([r, v, c]) => `<div class="card"><div class="rotulo">${r}</div><div class="valor ${c}">${v}</div></div>`).join("") +
    `<p class="dica" style="grid-column:1/-1;margin:0">${t.operacoes} operação(ões) e ${t.recebimentos} recebimento(s) no período.
     Aporte líquido = compras − vendas. O lucro realizado usa o preço médio de cada ativo no momento da venda.</p>`;

  grafico("graf-fluxo", {
    type: "bar",
    data: { labels: fluxoAtual.por_mes.map(m => m.mes), datasets: [
      { label: "Compras", data: fluxoAtual.por_mes.map(m => m.compras), backgroundColor: PALETA[0] },
      { label: "Vendas", data: fluxoAtual.por_mes.map(m => m.vendas), backgroundColor: PALETA[3] },
      { label: "Proventos recebidos", data: fluxoAtual.por_mes.map(m => m.proventos), backgroundColor: PALETA[2] },
    ] },
    options: { interaction: { mode: "index", intersect: false }, scales: { y: { ticks: { callback: v => brl.format(v) } } },
      plugins: { tooltip: { callbacks: { label: x => `${x.dataset.label}: ${brl.format(x.raw)}` } } } },
  });

  $("#tabela-fluxo-ativo").innerHTML = `<tr><th>Ativo</th><th>Compras</th><th>Vendas</th><th>Proventos</th><th>Lucro realizado</th></tr>` +
    (fluxoAtual.por_ativo.length ? fluxoAtual.por_ativo.map(a => `<tr><td><strong>${esc(a.ticker)}</strong></td>
      <td>${a.compras ? brl.format(a.compras) : "—"}</td><td>${a.vendas ? brl.format(a.vendas) : "—"}</td>
      <td class="pos">${a.proventos ? brl.format(a.proventos) : "—"}</td>
      <td class="${classeSinal(a.lucro_realizado)}">${a.vendas ? brl.format(a.lucro_realizado) : "—"}</td></tr>`).join("") +
      `<tr><td><strong>Total</strong></td><td><strong>${brl.format(t.compras)}</strong></td><td><strong>${brl.format(t.vendas)}</strong></td>
       <td class="pos"><strong>${brl.format(t.proventos)}</strong></td><td class="${classeSinal(t.lucro_realizado)}"><strong>${brl.format(t.lucro_realizado)}</strong></td></tr>`
      : `<tr><td colspan="5">Nenhuma movimentação no período.</td></tr>`);
  renderExtratoFluxo();
}

function renderExtratoFluxo() {
  if (!fluxoAtual) return;
  const filtro = $("#filtro-fluxo").value;
  const itens = fluxoAtual.lancamentos.filter(l => !filtro || (filtro === "provento" ? !["compra", "venda"].includes(l.tipo) : l.tipo === filtro));
  const rotulo = t => t === "compra" ? "Compra" : t === "venda" ? "Venda" : nomeTipo(t);
  const cor = t => t === "compra" ? "" : t === "venda" ? "neg" : "pos";
  $("#tabela-fluxo").innerHTML = `<tr><th>Data</th><th>Ativo</th><th>Tipo</th><th>Qtd.</th><th>Preço</th><th>Valor</th><th>Lucro na venda</th><th>Obs.</th></tr>` +
    (itens.length ? itens.slice(0, 500).map(l => `<tr><td>${fmtData(l.data)}</td><td><strong>${esc(l.ticker)}</strong></td>
      <td class="${cor(l.tipo)}">${esc(rotulo(l.tipo))}</td><td>${l.quantidade == null ? "—" : num.format(l.quantidade)}</td>
      <td>${l.preco == null ? "—" : brl.format(l.preco)}</td><td class="${cor(l.tipo)}">${brl.format(l.valor)}</td>
      <td class="${classeSinal(l.lucro)}">${l.lucro == null ? "" : brl.format(l.lucro)}</td><td>${esc(l.obs)}</td></tr>`).join("")
      : `<tr><td colspan="8">Nenhum lançamento.</td></tr>`);
}

// ---------------- Importação B3 ----------------
let previaB3 = null;

let arquivosImport = [];
let fonteImport = "b3";

document.querySelectorAll(".abas-fonte button").forEach(b => b.addEventListener("click", () => {
  fonteImport = b.dataset.fonte;
  document.querySelectorAll(".abas-fonte button").forEach(x => x.classList.toggle("ativo", x === b));
  document.querySelectorAll(".ajuda-fonte").forEach(x => x.classList.toggle("oculto", x.dataset.ajuda !== fonteImport));
  // B3: a Posição é a posição completa. Tesouro: soma ao que existe. Bancos: o usuário escolhe.
  $(".modo-importacao").classList.toggle("oculto", fonteImport !== "banco");
  $("#form-importar-b3").modo.value = fonteImport === "banco" ? "parcial" : "completa";
  arquivosImport = [];
  limparPreviaImport();
  renderArquivosImport();
}));
const tamanhoArquivo = b => b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1).replace(".", ",")} MB`;

function renderArquivosImport() {
  $("#lista-arquivos").innerHTML = arquivosImport.map((f, i) => {
    const ext = (f.name.split(".").pop() || "").toUpperCase().slice(0, 4);
    return `<li><span class="ext ext-${esc(ext.toLowerCase())}">${esc(ext)}</span>
      <span class="nome-arq"><strong title="${esc(f.name)}">${esc(f.name)}</strong><small>${tamanhoArquivo(f.size)}</small></span>
      <button type="button" class="btn-icone" data-remover-arquivo="${i}" title="Remover" aria-label="Remover ${esc(f.name)}">
        <svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></li>`;
  }).join("");
  $("#btn-add-arquivo span").textContent = arquivosImport.length ? "Adicionar mais" : "Adicionar arquivo";
  $("#btn-ler-arquivos").disabled = !arquivosImport.length;
  $("#btn-ler-arquivos").textContent = arquivosImport.length > 1 ? `Ler ${arquivosImport.length} arquivos` : "Ler arquivo";
}

function adicionarArquivos(lista) {
  const chave = f => `${f.name}|${f.size}|${f.lastModified}`;
  const existentes = new Set(arquivosImport.map(chave));
  const aceitos = /\.(xlsx|xls|csv|pdf|htm|html)$/i;
  let recusados = 0;
  for (const f of lista) {
    if (!aceitos.test(f.name)) { recusados++; continue; }
    if (!existentes.has(chave(f))) { arquivosImport.push(f); existentes.add(chave(f)); }
  }
  if (recusados) toast(`${recusados} arquivo(s) ignorado(s): use Excel, CSV ou PDF.`, true);
  limparPreviaImport();
  renderArquivosImport();
}

function limparPreviaImport() {
  previaB3 = null;
  $("#resultado-importar-b3").innerHTML = "";
}

$("#btn-add-arquivo").addEventListener("click", () => $("#input-arquivos").click());
$("#input-arquivos").addEventListener("change", ev => {
  adicionarArquivos([...ev.target.files]);
  ev.target.value = "";  // permite escolher o mesmo arquivo de novo depois de removê-lo
});
$("#lista-arquivos").addEventListener("click", ev => {
  const b = ev.target.closest("[data-remover-arquivo]");
  if (!b) return;
  arquivosImport.splice(Number(b.dataset.removerArquivo), 1);
  limparPreviaImport();
  renderArquivosImport();
});
const zonaArquivos = $("#zona-arquivos");
["dragenter", "dragover"].forEach(t => zonaArquivos.addEventListener(t, ev => { ev.preventDefault(); zonaArquivos.classList.add("arrastando"); }));
["dragleave", "drop"].forEach(t => zonaArquivos.addEventListener(t, () => zonaArquivos.classList.remove("arrastando")));
zonaArquivos.addEventListener("drop", ev => { ev.preventDefault(); adicionarArquivos([...ev.dataTransfer.files]); });
renderArquivosImport();

$("#form-importar-b3").addEventListener("submit", async ev => {
  ev.preventDefault();
  const alvo = $("#resultado-importar-b3");
  if (!arquivosImport.length) return toast("Adicione ao menos um arquivo.", true);
  const fd = new FormData();
  arquivosImport.forEach(f => fd.append("arquivo", f, f.name));
  fd.append("modo", fonteImport === "tesouro" ? "tesouro" : ev.target.modo.value);
  fd.append("fonte", fonteImport);
  alvo.innerHTML = `<p class="dica">Lendo ${arquivosImport.length > 1 ? `${arquivosImport.length} arquivos` : "arquivo"}…</p>`;
  try {
    const r = await fetch("/api/importar/b3/previa", { method: "POST", body: fd,
      headers: { "X-Requested-With": "fetch", "X-Carteira": String(carteiraAtual) } });
    if (r.status === 401) { location.href = "/login"; return; }
    previaB3 = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(previaB3.erro || `Erro ${r.status}`);
  } catch (e) { alvo.innerHTML = ""; return toast(e.message, true); }
  renderPreviaB3();
});

const ROTULO_ARQ = { negociacao: "Negociação", movimentacao: "Movimentação", eventos: "Eventos", posicao: "Posição / relatório", vazio: "sem dados" };

function renderPreviaB3() {
  const p = previaB3, alvo = $("#resultado-importar-b3");
  const marca = (lista, i, item) => `<input type="checkbox" data-lista="${lista}" data-idx="${i}" ${item.ja_registrado ? "disabled" : "checked"}>`;
  const status = item => item.ja_registrado ? `<span class="selo">já lançado</span>` : "novo";
  const conc = p.conciliacao;
  const iniciais = conc ? conc.posicoes_iniciais : [];
  const origemPos = Object.fromEntries((p.posicao || []).map(x => [x.ticker, x.origem]));
  const ajustes = p.ajustes || [], anteriores = p.ajustes_anteriores || [];
  const novos = p.aportes.filter(a => !a.ja_registrado).length + p.proventos.filter(x => !x.ja_registrado).length + iniciais.length + ajustes.length;
  let html = `<div class="resumo-importacao">
      ${p.arquivos.map(a => `<span class="selo">${esc(a.origem || "")} · ${esc(ROTULO_ARQ[a.tipo] || a.tipo)}: ${esc(a.nome)}</span>${
        a.ja_importado ? ` <span class="selo aviso-reimport">já importado em ${fmtData(a.ja_importado.slice(0, 10))}</span>` : ""}`).join(" ")}
      <p class="dica">${p.posicao.length} ativo(s) na posição · ${p.aportes.length} operação(ões) · ${p.proventos.length} provento(s) ·
      ${p.ignorados.length} linha(s) ignorada(s) · <strong>${novos} item(ns) novo(s)</strong></p></div>`;
  if (p.aviso) html += `<div class="aviso" style="margin:10px 0">${esc(p.aviso)}</div>`;
  if (p.modo === "parcial") html += `<p class="dica"><strong>Modo “só uma instituição”:</strong> a posição destes relatórios será <strong>somada</strong> ao que já está no sistema.</p>`;
  if (p.conflitos && p.conflitos.length) html += `<details class="dica" style="margin:8px 0"><summary>${p.conflitos.length} ativo(s) em mais de um relatório: resolvido(s) sem duplicar</summary>
    <ul style="margin:6px 0;padding-left:18px">${p.conflitos.map(c => `<li><strong>${esc(c.ticker)}</strong>: ${esc(c.acao)}: ${esc(c.detalhe)}</li>`).join("")}</ul></details>`;

  if (conc) {
    html += `<h3 style="margin-top:16px">Posição inicial</h3>
      <p class="dica">O que você já tinha antes da primeira operação dos extratos (data de abertura: <strong>${fmtData(conc.data_abertura)}</strong>),
      calculado pela diferença entre a posição informada no relatório e as operações. <strong>Informe o preço médio</strong> de cada ativo
      (está no app da corretora ou na declaração de IR); os preços sugeridos pela cotação são apenas estimativas.</p>`;
    html += iniciais.length ? `<div class="rolagem"><table><tr><th></th><th>Ativo</th><th>Classe</th><th>Qtd. inicial</th><th>Qtd. no relatório</th><th>Preço médio (R$)</th><th>Origem do preço</th></tr>
      ${iniciais.map((x, i) => `<tr><td><input type="checkbox" data-lista="iniciais" data-idx="${i}" checked></td>
        <td><strong>${esc(x.ticker)}</strong><small class="var-sub">${esc(x.motivo || origemPos[x.ticker] || "")}</small></td><td>${esc(CLASSES[x.classe] || x.classe)}</td>
        <td><input type="number" step="any" min="0" class="qtd-inicial" data-idx="${i}" value="${x.quantidade}" style="width:100px">
          ${x.quantidade_estimada ? `<br><small class="neg">estimada pela cotação: confira</small>` : ""}</td><td>${num.format(x.qtd_b3)}</td>
        <td><input type="number" step="any" min="0" class="preco-inicial" data-idx="${i}" value="${x.preco == null ? "" : Number(x.preco.toFixed(4))}" placeholder="obrigatório" style="width:120px"></td>
        <td>${x.preco_origem ? esc(x.preco_origem) : `<span class="neg">informe o preço</span>`}</td></tr>`).join("")}</table></div>`
      : `<p class="dica">As operações dos extratos já explicam toda a posição da B3. Nenhuma posição inicial necessária.</p>`;
    if (conc.divergencias.length) html += `<details class="dica" open style="margin-top:10px"><summary>${conc.divergencias.length} divergência(s) para conferir</summary>
      <div class="rolagem"><table><tr><th>Ativo</th><th>Na B3</th><th>No sistema</th><th>O que verificar</th></tr>
      ${conc.divergencias.map(d => `<tr><td><strong>${esc(d.ticker)}</strong></td><td>${num.format(d.qtd_b3)}</td><td>${num.format(d.qtd_sistema)}</td><td style="white-space:normal">${esc(d.motivo)}</td></tr>`).join("")}</table></div></details>`;
    const mudancas = p.ajustes_ativos.filter(a => a.classe !== a.classe_atual || a.preco_manual != null);
    if (mudancas.length) html += `<label class="check" style="margin-top:10px;display:flex;gap:6px;align-items:center">
      <input type="checkbox" id="aplicar-ajustes" checked> Atualizar classe de ${p.ajustes_ativos.length} ativo(s) e o valor atual de renda fixa, Tesouro e fundos conforme o relatório (${mudancas.length} alteração(ões))</label>`;
  }

  if (ajustes.length) {
    html += `<h3 style="margin-top:16px">Ajustes de quantidade</h3>
      <p class="dica">Ativos cuja quantidade no relatório é diferente da do sistema e que não têm operações nestes arquivos.
      Escolha como registrar cada diferença. Os ajustes ficam marcados: se depois você importar o extrato de negociação
      com as operações reais, o sistema propõe substituí-los.</p>
      ${p.aviso_ajustes ? `<div class="aviso" style="margin:8px 0">${esc(p.aviso_ajustes)}</div>` : ""}
      <div class="rolagem"><table class="tabela-ajustes"><tr><th></th><th>Ativo</th><th>No sistema</th><th>No relatório</th><th>Diferença</th>
        <th>Como registrar</th><th>Data</th><th>Preço (R$)</th></tr>
      ${ajustes.map((a, i) => `<tr data-ajuste="${i}">
        <td><input type="checkbox" data-lista="ajustes" data-idx="${i}" ${a.marcado ? "checked" : ""}></td>
        <td><strong>${esc(a.ticker)}</strong><small class="var-sub">${esc(a.motivo)}</small></td>
        <td>${num.format(a.qtd_sistema)}</td><td>${num.format(a.qtd_relatorio)}</td>
        <td class="${a.diferenca > 0 ? "pos" : "neg"}"><strong>${a.diferenca > 0 ? "+" : "−"}${num.format(Math.abs(a.diferenca))}</strong></td>
        <td><select class="acao-ajuste" data-idx="${i}">${opcoesAjuste(a)}</select><small class="var-sub explica-ajuste"></small></td>
        <td><input type="date" class="data-ajuste" data-idx="${i}" value="${a.data}"></td>
        <td><input type="number" step="any" min="0" class="preco-ajuste" data-idx="${i}" style="width:110px"></td></tr>`).join("")}
      </table></div>`;
  }
  if (anteriores.length) html += `<h3 style="margin-top:16px">Lançamentos a substituir</h3>
    <p class="dica">Ajustes e posições iniciais lançados em importações anteriores, sem a operação real. Os arquivos atuais trazem
    operações desses ativos de antes dessas datas: os itens marcados serão <strong>removidos e substituídos</strong> pelas
    operações reais (e, se preciso, por uma nova posição inicial na data certa).</p>
    <div class="rolagem"><table><tr><th></th><th>Data</th><th>Ativo</th><th>Ajuste</th><th>Qtd.</th></tr>
    ${anteriores.map((a, i) => `<tr><td><input type="checkbox" data-lista="anteriores" data-idx="${i}" checked></td>
      <td>${fmtData(a.data)}</td><td><strong>${esc(a.ticker)}</strong></td><td>${esc(ROTULO_AJUSTE[a.ajuste] || a.ajuste)}</td>
      <td>${num.format(a.quantidade)}</td></tr>`).join("")}</table></div>`;

  if (p.aportes.length) html += `<h3 style="margin-top:16px">Operações</h3><div class="rolagem"><table><tr><th></th><th>Data</th><th>Ativo</th><th>Classe</th><th>Tipo</th><th>Qtd.</th><th>Preço</th><th>Total</th><th>Situação</th></tr>
    ${p.aportes.map((a, i) => `<tr class="${a.ja_registrado ? "desativado" : ""}"><td>${marca("aportes", i, a)}</td><td>${fmtData(a.data)}</td>
      <td><strong>${esc(a.ticker)}</strong></td><td>${esc(CLASSES[a.classe] || a.classe)}</td>
      <td class="${a.tipo === "compra" ? "pos" : "neg"}">${a.tipo === "compra" ? "Compra" : "Venda"}</td>
      <td>${num.format(a.quantidade)}</td><td>${brl.format(a.preco)}</td><td>${brl.format(a.quantidade * a.preco)}</td><td>${status(a)}</td></tr>`).join("")}</table></div>`;
  if (p.proventos.length) html += `<h3 style="margin-top:16px">Proventos</h3><div class="rolagem"><table><tr><th></th><th>Pagamento</th><th>Ativo</th><th>Tipo</th><th>Qtd.</th><th>Valor/cota</th><th>Total</th><th>Situação</th></tr>
    ${p.proventos.map((x, i) => `<tr class="${x.ja_registrado ? "desativado" : ""}"><td>${marca("proventos", i, x)}</td><td>${fmtData(x.data_pagamento)}</td>
      <td><strong>${esc(x.ticker)}</strong></td><td>${esc(nomeTipo(x.tipo))}</td><td>${x.quantidade == null ? "—" : num.format(x.quantidade)}</td>
      <td>${x.valor_unitario == null ? "—" : brl.format(x.valor_unitario)}</td><td class="pos">${brl.format(x.valor_total)}</td><td>${status(x)}</td></tr>`).join("")}</table></div>`;
  const nadaLido = !p.posicao.length && !p.aportes.length && !p.proventos.length;
  if (p.ignorados.length) html += `<details class="dica" style="margin-top:12px" ${nadaLido ? "open" : ""}><summary>${p.ignorados.length} linha(s) não importada(s)${nadaLido ? ": veja abaixo o que foi lido de cada linha" : ""}</summary>
    <div class="rolagem"><table><tr><th>Arquivo</th><th>Linha</th><th>Descrição</th><th>Motivo</th></tr>${p.ignorados.map(g => `<tr><td>${esc(g.arquivo || "")}</td><td>${g.linha}</td><td>${esc(g.descricao)}</td><td>${esc(g.motivo)}</td></tr>`).join("")}</table></div></details>`;
  if (novos || anteriores.length || (conc && p.ajustes_ativos.length)) html += `<div class="acoes-import"><button type="button" class="btn" id="btn-confirmar-b3">Importar e conferir</button>
    <span class="dica">Confira as classes depois em “Ativos e metas” (tickers terminados em 11 podem ser FII, ETF ou unit).</span></div>`;
  alvo.innerHTML = html;
  document.querySelectorAll("#resultado-importar-b3 .acao-ajuste").forEach(atualizarLinhaAjuste);
}

const ROTULO_AJUSTE = { compra: "Compra", bonificacao: "Bonificação", venda: "Venda", baixa: "Baixa sem resultado",
  posicao_inicial: "Posição inicial de importação anterior",
  desdobramento: "Desdobramento", grupamento: "Grupamento" };

function opcoesAjuste(a) {
  const ops = a.diferenca > 0
    ? [["compra", "Compra"], ["bonificacao", "Bonificação"], ...(a.fator ? [["desdobramento", "Desdobramento"]] : [])]
    : [["baixa", "Baixa sem resultado"], ["venda", "Venda"], ...(a.fator ? [["grupamento", "Grupamento"]] : [])];
  return ops.map(([v, r]) => `<option value="${v}" ${v === a.acao ? "selected" : ""}>${r}</option>`).join("");
}

function atualizarLinhaAjuste(sel) {
  const i = Number(sel.dataset.idx), a = previaB3.ajustes[i], acao = sel.value;
  const linha = sel.closest("tr"), preco = linha.querySelector(".preco-ajuste"), txt = linha.querySelector(".explica-ajuste");
  const fatorTxt = a.fator ? num.format(a.fator) : "";
  const textos = {
    compra: "Compra com data aproximada. Informe o preço pago (preço médio da compra).",
    bonificacao: "Ações recebidas sem pagar. Custo por ação informado pela empresa (pode ser 0).",
    desdobramento: `Fator ${fatorTxt}: muda a quantidade e mantém o custo total.`,
    baixa: "Saída sem venda (transferência, ajuste): sai pelo preço médio, sem lucro nem prejuízo e fora do IR.",
    venda: "Venda com data aproximada: gera lucro/prejuízo e entra na apuração do IR. Informe o preço de venda.",
    grupamento: `Fator ${fatorTxt}: muda a quantidade e mantém o custo total.`,
  };
  txt.textContent = textos[acao];
  const semPreco = acao === "desdobramento" || acao === "grupamento" || acao === "baixa";
  preco.disabled = semPreco;
  if (semPreco) preco.value = "";
  else if (!preco.dataset.editado) {
    const sug = acao === "bonificacao" ? 0 : acao === "venda" ? a.cotacao : a.preco_sugerido;
    preco.value = sug == null ? "" : Number(Number(sug).toFixed(4));
  }
  preco.placeholder = semPreco ? "—" : "obrigatório";
}

$("#resultado-importar-b3").addEventListener("change", ev => {
  if (ev.target.classList.contains("acao-ajuste")) atualizarLinhaAjuste(ev.target);
  if (ev.target.classList.contains("preco-ajuste")) ev.target.dataset.editado = "1";
});

$("#resultado-importar-b3").addEventListener("click", async ev => {
  if (ev.target.id !== "btn-confirmar-b3") return;
  const sel = lista => [...document.querySelectorAll(`#resultado-importar-b3 input[data-lista="${lista}"]:checked`)].map(c => Number(c.dataset.idx));
  const iniciais = [];
  for (const i of sel("iniciais")) {
    const x = previaB3.conciliacao.posicoes_iniciais[i];
    const preco = parseFloat(document.querySelector(`.preco-inicial[data-idx="${i}"]`).value);
    const quantidade = parseFloat(document.querySelector(`.qtd-inicial[data-idx="${i}"]`).value);
    if (!(quantidade > 0)) return toast(`Informe a quantidade de ${x.ticker} (ou desmarque a linha).`, true);
    if (!(preco >= 0)) return toast(`Informe o preço médio de ${x.ticker} (ou desmarque a linha).`, true);
    iniciais.push({ data: x.data, ticker: x.ticker, tipo: "compra", quantidade, preco, classe: x.classe, obs: "posição inicial (importação)" });
  }
  const ajustes = [];
  for (const i of sel("ajustes")) {
    const a = previaB3.ajustes[i];
    const acao = document.querySelector(`.acao-ajuste[data-idx="${i}"]`).value;
    const data = document.querySelector(`.data-ajuste[data-idx="${i}"]`).value;
    const precoTxt = document.querySelector(`.preco-ajuste[data-idx="${i}"]`).value;
    if (!data) return toast(`Informe a data do ajuste de ${a.ticker}.`, true);
    let preco = parseFloat(precoTxt);
    if (acao === "baixa") preco = a.cotacao ?? a.preco_medio ?? 0;  // só informativo: a baixa sai pelo preço médio
    else if (acao !== "desdobramento" && acao !== "grupamento" && !(preco >= 0))
      return toast(`Informe o preço do ajuste de ${a.ticker} (ou desmarque a linha).`, true);
    ajustes.push({ ticker: a.ticker, classe: a.classe, data, acao, quantidade: Math.abs(a.diferenca), preco, fator: a.fator });
  }
  const body = {
    ajustes,
    remover_ajustes: sel("anteriores").map(i => previaB3.ajustes_anteriores[i].id),
    aportes: [...iniciais, ...sel("aportes").map(i => previaB3.aportes[i])],
    proventos: sel("proventos").map(i => previaB3.proventos[i]),
    ativos: $("#aplicar-ajustes")?.checked ? previaB3.ajustes_ativos : [],
    arquivos: previaB3.arquivos,
  };
  const temPosicao = (body.arquivos || []).some(a => a.posicao?.length);  // o relatório é guardado para a conferência
  if (!body.aportes.length && !body.proventos.length && !body.ativos.length && !ajustes.length && !body.remover_ajustes.length && !temPosicao)
    return toast("Nenhum item selecionado.", true);
  try {
    const r = await api("/api/importar/b3/confirmar", { method: "POST", body });
    toast(`Importados: ${r.aportes} operação(ões), ${r.proventos} provento(s)${r.ajustes ? `, ${r.ajustes} ajuste(s) de quantidade` : ""}` +
      `${r.ajustes_removidos ? `, ${r.ajustes_removidos} ajuste(s) anterior(es) substituído(s)` : ""}${r.ativos ? `, ${r.ativos} ativo(s) atualizados` : ""}. ` +
      `Cópia de segurança feita antes: ${r.copia_seguranca}.`);
    $("#resultado-importar-b3").innerHTML = "";
    $("#form-importar-b3").reset();
    // confere o patrimônio com os relatórios logo após a importação e leva o usuário às sugestões
    rolarParaConferencia = true;  // carregarAportes (abaixo) refaz a conferência
    arquivosImport = [];
    renderArquivosImport();
    carregarAportes();
    carregarHistoricoImportacoes();
  } catch (e) { toast(e.message, true); }
});

// ---------------- Ativos ----------------
const NOMES_INDEXADOR = { cdi: "% do CDI", selic: "% da Selic", ipca: "IPCA +", pre: "Prefixado", tesouro: "Tesouro (preço oficial)" };
function descreverIndexador(a) {
  const taxa = a.taxa == null ? "" : String(a.taxa).replace(".", ",");
  const txt = a.indexador === "cdi" ? `${taxa}% do CDI` : a.indexador === "selic" ? `${taxa}% da Selic`
    : a.indexador === "ipca" ? `IPCA + ${taxa}%` : a.indexador === "pre" ? `Pré ${taxa}% a.a.` : NOMES_INDEXADOR[a.indexador] || "";
  return txt + (a.isento_ir ? " · isento" : "");
}
function atualizarCamposRF() {
  const f = $("#form-ativo"), rf = f.classe.value === "renda_fixa" || !!f.indexador.value;
  document.querySelectorAll(".campos-rf").forEach(e => e.classList.toggle("oculto", !rf));
  const idx = f.indexador.value;
  f.querySelector(".campo-taxa").classList.toggle("oculto", !idx || idx === "tesouro");
  f.taxa.placeholder = { cdi: "ex.: 110", selic: "ex.: 100", ipca: "ex.: 6,2", pre: "ex.: 12,5" }[idx] || "";
  f.preco_manual.closest("label").classList.toggle("oculto", !!idx);
}
$("#form-ativo").classe.addEventListener("change", atualizarCamposRF);
$("#form-ativo").indexador.addEventListener("change", atualizarCamposRF);
$("#form-ativo").addEventListener("reset", () => setTimeout(atualizarCamposRF));

let ativosCache = [];
async function carregarAtivos() {
  try { ativosCache = await api("/api/ativos"); } catch (e) { return toast(e.message, true); }
  const soma = ativosCache.reduce((s, a) => s + a.meta_pct, 0);
  $("#soma-metas").textContent = `soma das metas: ${pct(soma)}`;
  $("#tabela-ativos").innerHTML = `<tr><th>Ticker</th><th>Nome</th><th>Classe</th><th>Meta</th><th>Meta normalizada</th><th>Preço / cálculo</th><th></th></tr>` +
    (ativosCache.length ? ativosCache.map(a => `<tr>
      <td><strong>${esc(a.ticker)}</strong></td><td>${esc(a.nome)}</td><td>${esc(CLASSES[a.classe] || a.classe)}</td>
      <td>${pct(a.meta_pct)}</td>
      <td><div class="barra" title="${pct(soma ? a.meta_pct / soma * 100 : 0)}"><span style="width:${soma ? a.meta_pct / soma * 100 : 0}%"></span></div></td>
      <td>${a.indexador ? esc(descreverIndexador(a)) : a.preco_manual == null ? "—" : brl.format(a.preco_manual)}</td>
      <td><span class="requer-edicao"><button class="link editar" data-editar="${esc(a.ticker)}">editar</button><button class="link" data-remover-ativo="${esc(a.ticker)}">excluir</button></span></td>
    </tr>`).join("") : `<tr><td colspan="7">Nenhum ativo cadastrado.</td></tr>`);
}

$("#form-ativo").addEventListener("submit", async ev => {
  ev.preventDefault();
  try { await api("/api/ativos", { method: "POST", body: formDados(ev.target) }); toast("Ativo salvo."); ev.target.reset(); carregarAtivos(); }
  catch (e) { toast(e.message, true); }
});

$("#tabela-ativos").addEventListener("click", async ev => {
  const editar = ev.target.dataset.editar, remover = ev.target.dataset.removerAtivo;
  if (editar) {
    const a = ativosCache.find(x => x.ticker === editar), f = $("#form-ativo");
    for (const k of ["ticker", "nome", "classe", "meta_pct", "preco_manual", "indexador", "taxa", "vencimento", "setor"]) f[k].value = a[k] ?? "";
    f.isento_ir.checked = !!a.isento_ir;
    atualizarCamposRF();
    f.scrollIntoView({ behavior: "smooth" });
  } else if (remover && confirm(`Excluir ${remover}?`)) {
    try { await api(`/api/ativos/${encodeURIComponent(remover)}`, { method: "DELETE" }); toast("Ativo excluído."); carregarAtivos(); }
    catch (e) { toast(e.message, true); }
  }
});

// ---------------- Sugestão de aporte ----------------
$("#form-sugestao").addEventListener("submit", async ev => {
  ev.preventDefault();
  const alvo = $("#resultado-sugestao");
  try {
    const s = await api("/api/sugestao", { method: "POST", body: { valor: lerMoeda(ev.target.valor.value) || ev.target.valor.value } });
    alvo.innerHTML = `<div class="cards" style="margin-top:16px">
        <div class="card"><div class="rotulo">Valor do aporte</div><div class="valor">${brl.format(s.valor_aporte)}</div></div>
        <div class="card"><div class="rotulo">Utilizado</div><div class="valor">${brl.format(s.valor_utilizado)}</div></div>
        <div class="card"><div class="rotulo">Sobra</div><div class="valor">${brl.format(s.sobra)}</div></div>
      </div>
      <div class="rolagem"><table><tr><th>Ativo</th><th>Comprar</th><th>Preço</th><th>Valor</th><th>Peso atual</th><th>Peso após</th><th>Meta</th></tr>
      ${s.sugestoes.length ? s.sugestoes.map(x => `<tr><td><strong>${esc(x.ticker)}</strong></td><td>${num.format(x.quantidade)}</td>
        <td>${brl.format(x.preco)}</td><td>${brl.format(x.valor)}</td><td>${pct(x.peso_atual_pct)}</td>
        <td>${pct(x.peso_apos_pct)}</td><td>${pct(x.meta_pct)}</td></tr>`).join("")
        : `<tr><td colspan="7">O valor não é suficiente para comprar nenhuma unidade.</td></tr>`}</table></div>`;
  } catch (e) { alvo.innerHTML = ""; toast(e.message, true); }
});

// ---------------- Análise de mercado ----------------
$("#form-mercado").addEventListener("submit", async ev => {
  ev.preventDefault();
  const d = formDados(ev.target);
  const q = new URLSearchParams({ dias: d.dias, rf: d.rf || 10, atualizar: d.atualizar ? "1" : "0" });
  let r;
  try { r = await api(`/api/mercado/${encodeURIComponent(d.ticker.trim())}?${q}`); }
  catch (e) { $("#resultado-mercado").classList.add("oculto"); return toast(e.message, true); }
  $("#resultado-mercado").classList.remove("oculto");
  const e = r.estatisticas;
  $("#titulo-preco").innerHTML = `${esc(r.ticker)} — preço, médias móveis e bandas de Bollinger <span class="selo">fonte: ${esc(r.fonte)}</span>`;
  $("#cards-mercado").innerHTML = [
    ["Último preço", brl.format(e.preco)],
    ["1 mês", pctFrac(e.retorno_1m), e.retorno_1m],
    ["3 meses", pctFrac(e.retorno_3m), e.retorno_3m],
    ["12 meses", pctFrac(e.retorno_12m), e.retorno_12m],
    ["Volatilidade anual", pctFrac(e.volatilidade)],
    ["Drawdown máximo", pctFrac(e.max_drawdown), e.max_drawdown],
    ["Índice de Sharpe", e.sharpe == null ? "—" : e.sharpe.toFixed(2).replace(".", ","), e.sharpe],
  ].map(([rot, v, s]) => `<div class="card"><div class="rotulo">${rot}</div><div class="valor ${s == null ? "" : classeSinal(s)}">${v}</div></div>`).join("");

  const linha = (label, data, cor, extra = {}) => ({ type: "line", label, data, borderColor: cor, backgroundColor: cor, pointRadius: 0, borderWidth: 1.5, spanGaps: true, ...extra });
  const opcoesTempo = { interaction: { mode: "index", intersect: false }, scales: { x: { ticks: { maxTicksLimit: 10 } } } };
  grafico("graf-preco", {
    data: { labels: r.datas, datasets: [
      linha("Fechamento", r.fechamento, PALETA[0], { borderWidth: 2 }),
      linha("MM20", r.mm20, PALETA[6]),
      linha("MM50", r.mm50, PALETA[1]),
      linha("MM200", r.mm200, PALETA[3]),
      linha("Bollinger sup.", r.bollinger_sup, "rgba(127,127,127,.5)", { borderDash: [4, 4], borderWidth: 1 }),
      linha("Bollinger inf.", r.bollinger_inf, "rgba(127,127,127,.5)", { borderDash: [4, 4], borderWidth: 1 }),
    ] },
    options: { ...opcoesTempo, scales: { ...opcoesTempo.scales, y: { ticks: { callback: v => brl.format(v) } } } },
  });
  grafico("graf-rsi", {
    data: { labels: r.datas, datasets: [
      linha("RSI", r.rsi, PALETA[4]),
      linha("70", r.datas.map(() => 70), "rgba(200,49,47,.5)", { borderDash: [4, 4], borderWidth: 1 }),
      linha("30", r.datas.map(() => 30), "rgba(19,138,75,.5)", { borderDash: [4, 4], borderWidth: 1 }),
    ] },
    options: { ...opcoesTempo, plugins: { legend: { display: false } }, scales: { ...opcoesTempo.scales, y: { min: 0, max: 100 } } },
  });
  grafico("graf-macd", {
    data: { labels: r.datas, datasets: [
      { type: "bar", label: "Histograma", data: r.macd_hist, backgroundColor: r.macd_hist.map(v => v >= 0 ? "rgba(19,138,75,.6)" : "rgba(200,49,47,.6)") },
      linha("MACD", r.macd, PALETA[0]),
      linha("Sinal", r.macd_sinal, PALETA[1]),
    ] },
    options: opcoesTempo,
  });
  carregarFundamentos(r.ticker, d.atualizar);
  $("#lista-sinais").innerHTML = r.sinais.map(s => `<li class="${s.tipo}">${esc(s.texto)}</li>`).join("") || "<li>Histórico insuficiente para gerar leituras.</li>";
});

async function carregarFontes() {
  try {
    const r = await api("/api/fontes");
    $("#tabela-fontes").innerHTML = `<tr><th>#</th><th>Fonte</th><th>Status</th><th>Descrição</th></tr>` +
      (r.demo ? `<tr><td colspan="4">Modo demonstração ativo: todas as cotações são simuladas.</td></tr>` : "") +
      r.fontes.map((f, i) => `<tr><td>${i + 1}</td><td><a href="${esc(f.site || "#")}" target="_blank" rel="noopener">${esc(f.nome)}</a></td>
        <td class="${f.configurada ? "pos" : "neg"}">${f.configurada ? "ativa" : "sem token"}</td><td>${esc(f.descricao || "")}</td></tr>`).join("");
  } catch (e) { toast(e.message, true); }
}
carregarFontes();

// ---------------- Fundamentos ----------------
const compacto = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const dec = v => v == null ? "—" : v.toFixed(2).replace(".", ",");
const FORMATO_FUND = {
  pl: dec, pvp: dec, ev_ebitda: dec, liquidez_corrente: dec, divida_pl: dec,
  lpa: v => v == null ? "—" : brl.format(v), vpa: v => v == null ? "—" : brl.format(v),
  roe: pctFrac, margem_liquida: pctFrac,
  valor_mercado: v => v == null ? "—" : "R$ " + compacto.format(v),
};

async function carregarFundamentos(ticker, atualizar) {
  let f;
  try { f = await api(`/api/fundamentos/${encodeURIComponent(ticker)}?atualizar=${atualizar ? 1 : 0}`); }
  catch (e) { $("#sem-fundamentos").textContent = e.message; return; }
  const ind = f.indicadores || {};
  const cards = [["Dividend yield (12m)", pctFrac(f.dividend_yield)]];
  if (f.indicadores) for (const [k, rot] of f.campos) cards.push([rot, FORMATO_FUND[k](ind[k])]);
  $("#cards-fundamentos").innerHTML = cards.map(([r, v]) => `<div class="card"><div class="rotulo">${esc(r)}</div><div class="valor">${v}</div></div>`).join("");
  const fontes = [f.fonte_indicadores && `indicadores: ${f.fonte_indicadores}`, f.fonte_proventos && `proventos: ${f.fonte_proventos}`].filter(Boolean);
  $("#fonte-fundamentos").textContent = fontes.length ? fontes.join(" · ") : "sem dados";
  $("#sem-fundamentos").textContent = [f.erro_indicadores, f.erro_proventos].filter(Boolean).join(" ");
  grafico("graf-proventos-ano", {
    type: "bar",
    data: { labels: f.proventos_por_ano.map(x => x.ano), datasets: [{ label: "Proventos por ação/cota (por ano da data com)", data: f.proventos_por_ano.map(x => x.valor), backgroundColor: PALETA[2] }] },
    options: { aspectRatio: 4, scales: { y: { ticks: { callback: v => brl.format(v) } } }, plugins: { tooltip: { callbacks: { label: x => brl.format(x.raw) } } } },
  });
}

// ---------------- Proventos ----------------
const nomeTipo = t => TIPOS_PROVENTO[t] || t;
const COR_TIPO = { dividendo: PALETA[0], jcp: PALETA[1], rendimento: PALETA[2], amortizacao: PALETA[4], outro: PALETA[8] };

async function carregarProventos() {
  carregarAgenda();
  let r;
  try { r = await api("/api/proventos"); } catch (e) { return toast(e.message, true); }
  const s = r.resumo;
  $("#cards-proventos").innerHTML = [
    ["Total recebido", brl.format(s.total)],
    ["Últimos 12 meses", brl.format(s.ult_12m)],
    ["Média mensal (12m)", brl.format(s.media_mensal_12m)],
    ["Yield on cost (12m)", pct(s.yoc_pct)],
    ["Dividend yield da carteira", pct(s.dy_pct)],
    ["A receber (lançados)", brl.format(s.a_receber)],
  ].map(([rot, v]) => `<div class="card"><div class="rotulo">${rot}</div><div class="valor">${v}</div></div>`).join("");

  grafico("graf-proventos", {
    type: "bar",
    data: { labels: s.por_mes.map(x => x.mes), datasets: Object.keys(TIPOS_PROVENTO)
      .filter(t => s.por_mes.some(m => m[t] > 0))
      .map(t => ({ label: nomeTipo(t), data: s.por_mes.map(m => m[t]), backgroundColor: COR_TIPO[t], stack: "p" })) },
    options: { scales: { x: { stacked: true }, y: { stacked: true, ticks: { callback: v => brl.format(v) } } },
      plugins: { tooltip: { callbacks: { label: x => `${x.dataset.label}: ${brl.format(x.raw)}` } } } },
  });

  $("#tabela-proventos-ativo").innerHTML = `<tr><th>Ativo</th><th>Total</th><th>12 meses</th><th>Yield on cost</th><th>DY atual</th></tr>` +
    (s.por_ativo.length ? s.por_ativo.map(a => `<tr><td><strong>${esc(a.ticker)}</strong></td><td>${brl.format(a.total)}</td>
      <td>${brl.format(a.ult_12m)}</td><td>${pct(a.yoc_pct)}</td><td>${pct(a.dy_pct)}</td></tr>`).join("")
      : `<tr><td colspan="5">Nenhum provento recebido.</td></tr>`);

  $("#tabela-proventos").innerHTML = `<tr><th>Pagamento</th><th>Ativo</th><th>Tipo</th><th>Data com</th><th>Qtd.</th><th>Valor/cota</th><th>Total</th><th>Obs.</th><th></th></tr>` +
    (r.itens.length ? r.itens.map(p => `<tr><td>${fmtData(p.data_pagamento)}</td><td><strong>${esc(p.ticker)}</strong></td>
      <td>${esc(nomeTipo(p.tipo))}</td><td>${p.data_com ? fmtData(p.data_com) : "—"}</td>
      <td>${p.quantidade == null ? "—" : num.format(p.quantidade)}</td><td>${p.valor_unitario == null ? "—" : brl.format(p.valor_unitario)}</td>
      <td class="pos">${brl.format(p.valor_total)}</td><td>${esc(p.obs)}</td>
      <td><button class="link requer-edicao" data-remover-provento="${p.id}">excluir</button></td></tr>`).join("")
      : `<tr><td colspan="9">Nenhum provento lançado. Use “Buscar proventos da carteira” ou lance manualmente.</td></tr>`);
}

let estimados = [];
$("#btn-estimar").addEventListener("click", async () => {
  const alvo = $("#resultado-estimar");
  alvo.innerHTML = `<p class="dica">Consultando fontes…</p>`;
  let r;
  try { r = await api(`/api/proventos/estimar?atualizar=${$("#estimar-atualizar").checked ? 1 : 0}`); }
  catch (e) { alvo.innerHTML = ""; return toast(e.message, true); }
  const jaLancados = r.itens.filter(i => i.ja_registrado).length;
  estimados = r.itens.filter(i => !i.ja_registrado);
  const falhas = Object.entries(r.falhas).map(([t, m]) => `<li><strong>${esc(t)}</strong>: ${esc(m)}</li>`).join("");
  alvo.innerHTML = (falhas ? `<details class="dica"><summary>Sem dados de proventos para ${Object.keys(r.falhas).length} ativo(s)</summary><ul>${falhas}</ul></details>` : "") +
    (estimados.length ? `<div class="acoes-import requer-edicao">
        <button type="button" id="btn-importar" class="btn">Importar selecionados</button>
        <span class="dica" id="total-selecionado"></span></div>
      <div class="rolagem"><table id="tabela-estimados"><tr><th class="requer-edicao"></th><th>Ativo</th><th>Tipo</th><th>Data com</th><th>Pagamento</th><th>Qtd.</th><th>Valor/cota</th><th>Total</th><th>Status</th><th>Fonte</th></tr>
      ${estimados.map((i, n) => `<tr class="${i.ja_registrado ? "desativado" : ""}">
        <td class="requer-edicao"><input type="checkbox" data-idx="${n}" ${i.ja_registrado ? "disabled" : i.status === "recebido" ? "checked" : ""}></td>
        <td><strong>${esc(i.ticker)}</strong></td><td>${esc(nomeTipo(i.tipo))}</td><td>${fmtData(i.data_com)}</td>
        <td>${fmtData(i.data_pagamento)}${i.pagamento_estimado ? ` <span class="selo">estimada</span>` : ""}</td>
        <td>${num.format(i.quantidade)}</td><td>${brl.format(i.valor_unitario)}</td><td>${brl.format(i.valor_total)}</td>
        <td>${i.ja_registrado ? "já lançado" : i.status === "recebido" ? "recebido" : "a receber"}</td>
        <td>${esc(r.fontes[i.ticker] || "")}</td></tr>`).join("")}</table></div>`
      : `<p class="dica">${jaLancados ? "Todos os proventos encontrados já estão lançados." : "Nenhum provento encontrado no período em que você teve os ativos."}</p>`) +
    (estimados.length && jaLancados ? `<p class="dica">${jaLancados} provento(s) já lançado(s) não exibido(s).</p>` : "");
  atualizarTotalSelecionado();
});

function atualizarTotalSelecionado() {
  const marcados = [...document.querySelectorAll("#tabela-estimados input:checked")].map(c => estimados[c.dataset.idx]);
  const el = $("#total-selecionado");
  if (el) el.textContent = `${marcados.length} selecionado(s): ${brl.format(marcados.reduce((s, i) => s + i.valor_total, 0))}`;
}

$("#resultado-estimar").addEventListener("change", atualizarTotalSelecionado);
$("#resultado-estimar").addEventListener("click", async ev => {
  if (ev.target.id !== "btn-importar") return;
  const itens = [...document.querySelectorAll("#tabela-estimados input:checked")].map(c => estimados[c.dataset.idx]);
  if (!itens.length) return toast("Nenhum provento selecionado.", true);
  try {
    const r = await api("/api/proventos/importar", { method: "POST", body: { itens } });
    toast(`${r.importados} provento(s) importado(s).`);
    $("#resultado-estimar").innerHTML = "";
    carregarProventos();
  } catch (e) { toast(e.message, true); }
});

$("#form-provento").addEventListener("submit", async ev => {
  ev.preventDefault();
  try { await api("/api/proventos", { method: "POST", body: formDados(ev.target) }); toast("Provento salvo."); ev.target.reset(); carregarProventos(); }
  catch (e) { toast(e.message, true); }
});

$("#tabela-proventos").addEventListener("click", async ev => {
  const id = ev.target.dataset.removerProvento;
  if (!id || !confirm("Excluir este provento?")) return;
  try { await api(`/api/proventos/${id}`, { method: "DELETE" }); toast("Provento excluído."); carregarProventos(); }
  catch (e) { toast(e.message, true); }
});

// ---------------- Comparar ----------------
$("#btn-comparar-carteira").addEventListener("click", async () => {
  const ativos = await api("/api/ativos").catch(() => []);
  $("#form-comparar").tickers.value = ativos.filter(a => a.classe !== "renda_fixa").map(a => a.ticker).slice(0, 8).join(", ");
});

$("#form-comparar").addEventListener("submit", async ev => {
  ev.preventDefault();
  const d = formDados(ev.target);
  let r;
  try { r = await api(`/api/comparar?${new URLSearchParams({ tickers: d.tickers, dias: d.dias })}`); }
  catch (e) { $("#resultado-comparar").classList.add("oculto"); return toast(e.message, true); }
  $("#resultado-comparar").classList.remove("oculto");
  if (Object.keys(r.falhas).length) toast("Sem dados para: " + Object.keys(r.falhas).join(", "), true);
  grafico("graf-comparar", {
    type: "line",
    data: { labels: r.datas, datasets: r.tickers.map((t, i) => ({ label: t, data: r.base100[t], borderColor: PALETA[i % PALETA.length], backgroundColor: PALETA[i % PALETA.length], pointRadius: 0, borderWidth: 1.8 })) },
    options: { interaction: { mode: "index", intersect: false }, scales: { x: { ticks: { maxTicksLimit: 10 } } } },
  });
  $("#tabela-comparar").innerHTML = `<tr><th>Ativo</th><th>Retorno</th><th>Volatilidade</th><th>Drawdown máx.</th></tr>` +
    r.tickers.map(t => { const s = r.estatisticas[t]; return `<tr><td><strong>${esc(t)}</strong></td>
      <td class="${classeSinal(s.retorno)}">${pctFrac(s.retorno)}</td><td>${pctFrac(s.volatilidade)}</td>
      <td class="neg">${pctFrac(s.max_drawdown)}</td></tr>`; }).join("");
  $("#tabela-correlacao").innerHTML = `<tr><th></th>${r.tickers.map(t => `<th>${esc(t)}</th>`).join("")}</tr>` +
    r.correlacao.map((linha, i) => `<tr><th>${esc(r.tickers[i])}</th>${linha.map(v => {
      const a = v == null ? 0 : Math.abs(v), cor = v >= 0 ? `rgba(36,87,197,${a * 0.6})` : `rgba(200,49,47,${a * 0.6})`;
      return `<td style="background:${cor}">${v == null ? "—" : v.toFixed(2).replace(".", ",")}</td>`; }).join("")}</tr>`).join("");
});

// ---------------- Carteiras e permissões ----------------
const ROTULO_PERM = p => p.gerenciar && p.editar ? "acesso total" : p.editar ? "controle" : "somente leitura";

function aplicarPermissoes() {
  const p = permissao();
  document.body.classList.toggle("somente-leitura", !p.editar);
  document.body.classList.toggle("admin", !!USUARIO.admin);
  $("#aviso-leitura").classList.toggle("oculto", !carteiraAtual || p.editar);
  $("#aviso-leitura").innerHTML = carteiraAtual === FAMILIA
    ? `<strong>Visão da família:</strong> soma das ${carteiras.length} carteiras às quais você tem acesso. Somente consulta: para alterar dados, selecione uma carteira.`
    : `Você tem acesso <strong>somente de visualização</strong> a esta carteira.`;
  $("#selo-permissao").textContent = carteiraAtual === FAMILIA ? "visão consolidada" : carteiraAtual ? ROTULO_PERM(p) : "";
}

// Conferência da nota lida: itens lidos x itens do cupom e soma dos itens - desconto = total
function conferenciaNota(n) {
  const itens = n.itens || [];
  if (!itens.length) return "";
  const soma = itens.reduce((a, i) => a + (i.valor || 0), 0), desc = n.desconto || 0;
  const qtdOk = !n.qtd_itens_nota || n.qtd_itens_nota === itens.length;
  const totalOk = n.total == null || Math.abs(soma - desc - n.total) < 0.02;
  const ok = qtdOk && totalOk;
  return `<div class="conferencia-nota ${ok ? "ok" : "alerta"}">
    <span class="conf-titulo">${ok ? "✓ Leitura conferida" : "Confira a leitura"}</span>
    <span><b>${itens.length}</b> ${itens.length === 1 ? "item lido" : "itens lidos"}${n.qtd_itens_nota ? ` de <b>${n.qtd_itens_nota}</b> no cupom` : ""}</span>
    <span>soma ${brl.format(soma)}${desc ? ` − desconto ${brl.format(desc)}` : ""} = <b>${brl.format(soma - desc)}</b>${n.total != null ? (totalOk ? " · igual ao total da nota" : ` · total da nota ${brl.format(n.total)}`) : ""}</span>
  </div>`;
}

// Diagnóstico da página da nota fiscal (quando o portal da Sefaz não mostra os itens)
async function mostrarDiagnosticoNota(botao, url, endpoint) {
  const caixa = botao.closest("[data-diag-caixa]")?.querySelector(".diag-nota") || botao.parentElement.querySelector(".diag-nota");
  botao.disabled = true;
  const original = botao.textContent;
  botao.textContent = "Gerando diagnóstico…";
  try {
    const r = await api(endpoint, { method: "POST", body: { texto: url } });
    caixa.innerHTML = `<p class="dica">Copie o texto abaixo e envie para o suporte. Os números estão mascarados (viram 9).</p>
      <textarea readonly rows="10"></textarea><button type="button" class="secundario btn-pequeno">Copiar diagnóstico</button>`;
    const ta = caixa.querySelector("textarea");
    ta.value = r.texto;
    caixa.querySelector("button").addEventListener("click", async () => {
      ta.select();
      try { await navigator.clipboard.writeText(ta.value); } catch { document.execCommand("copy"); }
      toast("Diagnóstico copiado.");
    });
    caixa.classList.remove("oculto");
  } catch (e) { toast(e.message, true); }
  finally { botao.disabled = false; botao.textContent = original; }
}

// Atualização baixada com o programa ainda aberto: telas antigas na memória do servidor e scripts novos no disco
function avisoReiniciar() {
  if (document.getElementById("aviso-reiniciar")) return;
  document.body.insertAdjacentHTML("afterbegin", `<div id="aviso-reiniciar" class="aviso-reiniciar" role="alert">
    <strong>Há uma atualização baixada que ainda não está em uso.</strong>
    <span>Feche o programa (na janela preta, aperte <kbd>Ctrl</kbd>+<kbd>C</kbd>), abra de novo com <code>python app.py</code>
      e recarregue esta página com <kbd>Ctrl</kbd>+<kbd>F5</kbd>.</span></div>`);
}

async function carregarCarteiras(preferida) {
  const r = await api("/api/eu");
  if (r.reiniciar) avisoReiniciar();
  carteiras = r.carteiras;
  let salva = null;
  try { salva = localStorage.getItem("carteira"); salva = salva === FAMILIA ? FAMILIA : Number(salva); }
  catch (e) { /* armazenamento indisponível */ }
  const ids = carteiras.map(c => c.id);
  if (carteiras.length > 1) ids.push(FAMILIA);
  carteiraAtual = [preferida, carteiraAtual, salva].find(id => ids.includes(id)) ?? ids[0] ?? null;
  $("#sel-carteira").innerHTML = (carteiras.length > 1 ? `<option value="${FAMILIA}">Família (todas)</option>` : "") +
    (carteiras.length
      ? carteiras.map(c => `<option value="${c.id}">${esc(c.nome)}${c.sou_dono ? "" : ` (${esc(c.dono_nome || "sem dono")})`}</option>`).join("")
      : `<option value="">Nenhuma carteira disponível</option>`);
  if (carteiraAtual) $("#sel-carteira").value = carteiraAtual;
  aplicarPermissoes();
}

function recarregarAbaAtual() {
  carregarAlertas();
  $("#resultado-sugestao").innerHTML = "";
  $("#resultado-estimar").innerHTML = "";
  $("#resultado-conferencia").innerHTML = "";
  const aba = document.querySelector("nav button.ativo")?.dataset.tab;
  ({ carteira: carregarCarteira, aportes: carregarAportes, ativos: carregarAtivos, proventos: carregarProventos, acessos: carregarAcessos, fluxo: carregarFluxo, rentabilidade: carregarRentabilidade, rendafixa: carregarRendaFixa, impostos: carregarImpostos, diversificacao: carregarDiversificacao, acompanhamento: carregarAcompanhamento }[aba] || window.ABAS_MODULOS?.[aba] || (() => {}))();
}

$("#sel-carteira").addEventListener("change", ev => {
  carteiraAtual = ev.target.value === FAMILIA ? FAMILIA : Number(ev.target.value) || null;
  try { localStorage.setItem("carteira", carteiraAtual); } catch (e) { /* ignora */ }
  aplicarPermissoes();
  recarregarAbaAtual();
});

$("#btn-sair").addEventListener("click", async () => {
  await api("/auth/logout", { method: "POST" }).catch(() => {});
  location.href = "/login";
});

// ---------------- Acessos e conta ----------------
let usuariosCache = [];
let carteiraAcessos = null;

$("#form-nome-familia")?.addEventListener("submit", async ev => {
  ev.preventDefault();
  const f = ev.target;
  try {
    const r = await api("/api/familia", { method: "PUT", body: { nome: f.nome.value } });
    f.nome.value = r.familia;
    window.NOME_FAMILIA = r.familia;
    $("#marca-familia").textContent = r.familia;
    $("#marca-familia").title = r.familia;
    document.dispatchEvent(new CustomEvent("familia-renomeada", { detail: r.familia }));
    toast("Nome da família salvo.");
  } catch (e) { toast(e.message, true); }
});

async function carregarAcessos() {
  await carregarCarteiras();
  carregarBackup();
  const gerenciaveis = carteiras.filter(c => c.permissoes.gerenciar);
  if (USUARIO.admin) {
    try { usuariosCache = await api("/api/usuarios"); } catch (e) { toast(e.message, true); }
    $("#sel-dono").innerHTML = usuariosCache.filter(u => u.ativo)
      .map(u => `<option value="${u.id}" ${u.id === USUARIO.id ? "selected" : ""}>${esc(u.nome)}</option>`).join("");
    $("#lista-emails").innerHTML = usuariosCache.map(u => `<option value="${esc(u.email)}">${esc(u.nome)}</option>`).join("");
    renderUsuarios();
  }
  $("#tabela-carteiras").innerHTML = `<tr><th>Carteira</th><th>Dono</th><th>Seu acesso</th><th></th></tr>` +
    carteiras.map(c => `<tr><td><strong>${esc(c.nome)}</strong></td><td>${esc(c.dono_nome || "—")}</td>
      <td>${c.sou_dono ? "dono" : ROTULO_PERM(c.permissoes)}</td>
      <td>${c.permissoes.gerenciar ? `<button class="link acao" data-acessos="${c.id}">acessos</button><button class="link acao" data-renomear="${c.id}">renomear</button>` : ""}
          <button class="link acao" data-abrir="${c.id}">abrir</button>
          ${c.sou_dono || USUARIO.admin ? `<button class="link" data-excluir-carteira="${c.id}">excluir</button>` : ""}</td></tr>`).join("");
  if (carteiraAcessos && !gerenciaveis.some(c => c.id === carteiraAcessos)) carteiraAcessos = null;
  carteiraAcessos = carteiraAcessos || (permissao().gerenciar ? carteiraAtual : gerenciaveis[0]?.id);
  if (carteiraAcessos) mostrarAcessos(carteiraAcessos); else $("#painel-acessos").classList.add("oculto");
}

async function mostrarAcessos(cid) {
  carteiraAcessos = cid;
  let r;
  try { r = await api(`/api/carteiras/${cid}/acessos`); } catch (e) { return toast(e.message, true); }
  $("#painel-acessos").classList.remove("oculto");
  $("#nome-carteira-acessos").textContent = r.carteira.nome;
  $("#dono-carteira-acessos").textContent = r.dono ? `Dono: ${r.dono.nome} (${r.dono.email}) — acesso total.` : "Carteira sem dono definido.";
  const marca = (a, k) => `<input type="checkbox" class="check-acesso" data-perm="${k}" data-email="${esc(a.email)}" ${a[k] ? "checked" : ""} ${k === "ver" && (a.editar || a.gerenciar) ? "disabled" : ""}>`;
  $("#tabela-acessos").innerHTML = `<tr><th>Usuário</th><th>E-mail</th><th>Visualizar</th><th>Controlar</th><th>Gerenciar acessos</th><th></th></tr>` +
    (r.acessos.length ? r.acessos.map(a => `<tr><td>${esc(a.nome)}</td><td>${esc(a.email)}</td>
      <td>${marca(a, "ver")}</td><td>${marca(a, "editar")}</td><td>${marca(a, "gerenciar")}</td>
      <td><button class="link" data-revogar="${a.usuario_id}">revogar</button></td></tr>`).join("")
      : `<tr><td colspan="6">Ninguém além do dono e dos administradores tem acesso a esta carteira.</td></tr>`);
}

$("#tabela-carteiras").addEventListener("click", async ev => {
  const d = ev.target.dataset;
  if (d.acessos) mostrarAcessos(Number(d.acessos));
  if (d.abrir) {
    $("#sel-carteira").value = d.abrir;
    $("#sel-carteira").dispatchEvent(new Event("change"));
    document.querySelector('nav button[data-tab="carteira"]').click();
  }
  if (d.renomear) {
    const c = carteiras.find(x => x.id === Number(d.renomear));
    const nome = prompt("Novo nome da carteira:", c.nome);
    if (!nome) return;
    try { await api(`/api/carteiras/${c.id}`, { method: "PATCH", body: { nome } }); toast("Carteira renomeada."); carregarAcessos(); }
    catch (e) { toast(e.message, true); }
  }
  if (d.excluirCarteira) {
    const c = carteiras.find(x => x.id === Number(d.excluirCarteira));
    if (!confirm(`Excluir a carteira "${c.nome}"? Só é possível se ela não tiver aportes nem proventos.`)) return;
    try { await api(`/api/carteiras/${c.id}`, { method: "DELETE" }); toast("Carteira excluída."); carregarAcessos(); }
    catch (e) { toast(e.message, true); }
  }
});

$("#tabela-acessos").addEventListener("change", async ev => {
  const email = ev.target.dataset.email;
  if (!email) return;
  const linha = ev.target.closest("tr");
  const valor = k => linha.querySelector(`[data-perm="${k}"]`).checked;
  const body = { email, ver: valor("ver"), editar: valor("editar"), gerenciar: valor("gerenciar") };
  try { await api(`/api/carteiras/${carteiraAcessos}/acessos`, { method: "PUT", body }); toast("Permissões atualizadas."); }
  catch (e) { toast(e.message, true); }
  mostrarAcessos(carteiraAcessos);
});

$("#tabela-acessos").addEventListener("click", async ev => {
  const uid = ev.target.dataset.revogar;
  if (!uid || !confirm("Revogar o acesso deste usuário à carteira?")) return;
  try { await api(`/api/carteiras/${carteiraAcessos}/acessos/${uid}`, { method: "DELETE" }); toast("Acesso revogado."); mostrarAcessos(carteiraAcessos); }
  catch (e) { toast(e.message, true); }
});

$("#form-acesso").addEventListener("submit", async ev => {
  ev.preventDefault();
  const d = formDados(ev.target);
  try {
    await api(`/api/carteiras/${carteiraAcessos}/acessos`, { method: "PUT", body: { email: d.email, ver: true, editar: d.editar, gerenciar: d.gerenciar } });
    toast("Acesso concedido."); ev.target.reset(); mostrarAcessos(carteiraAcessos);
  } catch (e) { toast(e.message, true); }
});

$("#form-carteira").addEventListener("submit", async ev => {
  ev.preventDefault();
  const d = formDados(ev.target);
  try {
    const r = await api("/api/carteiras", { method: "POST", body: { nome: d.nome, dono_id: USUARIO.admin ? Number(d.dono_id) : undefined } });
    toast("Carteira criada."); ev.target.reset(); carteiraAcessos = r.id; carregarAcessos();
  } catch (e) { toast(e.message, true); }
});

function renderUsuarios() {
  $("#tabela-usuarios").innerHTML = `<tr><th>Nome</th><th>E-mail</th><th>Administrador</th><th>Ativo</th><th></th></tr>` +
    usuariosCache.map(u => `<tr><td>${esc(u.nome)}</td><td>${esc(u.email)}</td>
      <td><input type="checkbox" data-usuario="${u.id}" data-campo="admin" ${u.admin ? "checked" : ""}></td>
      <td><input type="checkbox" data-usuario="${u.id}" data-campo="ativo" ${u.ativo ? "checked" : ""} ${u.id === USUARIO.id ? "disabled" : ""}></td>
      <td><button class="link acao" data-redefinir="${u.id}">redefinir senha</button></td></tr>`).join("");
}

$("#tabela-usuarios").addEventListener("change", async ev => {
  const { usuario, campo } = ev.target.dataset;
  if (!usuario) return;
  try { await api(`/api/usuarios/${usuario}`, { method: "PATCH", body: { [campo]: ev.target.checked } }); toast("Usuário atualizado."); }
  catch (e) { toast(e.message, true); }
  carregarAcessos();
});

$("#tabela-usuarios").addEventListener("click", async ev => {
  const uid = ev.target.dataset.redefinir;
  if (!uid) return;
  const senha = prompt("Nova senha provisória (mínimo 8 caracteres):");
  if (!senha) return;
  try { await api(`/api/usuarios/${uid}`, { method: "PATCH", body: { senha } }); toast("Senha redefinida."); }
  catch (e) { toast(e.message, true); }
});

$("#form-usuario").addEventListener("submit", async ev => {
  ev.preventDefault();
  const d = formDados(ev.target);
  try {
    await api("/api/usuarios", { method: "POST", body: { ...d, nome_carteira: `Carteira ${d.nome.trim()}` } });
    toast(d.criar_carteira ? `Usuário e “Carteira ${d.nome.trim()}” criados.` : "Usuário criado.");
    ev.target.reset(); carregarAcessos();
  } catch (e) { toast(e.message, true); }
});

$("#form-senha").addEventListener("submit", async ev => {
  ev.preventDefault();
  try { await api("/api/eu/senha", { method: "POST", body: formDados(ev.target) }); toast("Senha alterada."); ev.target.reset(); }
  catch (e) { toast(e.message, true); }
});

// ---------------- Layout: menu lateral, saudação e avatar ----------------
$("#btn-menu").addEventListener("click", () => document.body.classList.add("menu-aberto"));
$("#sombra-menu").addEventListener("click", () => document.body.classList.remove("menu-aberto"));
document.addEventListener("keydown", ev => { if (ev.key === "Escape") document.body.classList.remove("menu-aberto"); });
(() => {
  const partes = USUARIO.nome.trim().split(/\s+/);
  $("#avatar").textContent = (partes[0][0] + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
  const h = new Date().getHours();
  $("#saudacao").textContent = `${h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}, ${partes[0]}`;
  const data = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("#data-hoje").textContent = data.charAt(0).toUpperCase() + data.slice(1);
})();

// ---------------- Modo privacidade ----------------
function aplicarPrivacidade() {
  document.body.classList.toggle("privado", privado);
  const b = $("#btn-privacidade");
  b.setAttribute("aria-pressed", String(privado));
  b.title = privado ? "Mostrar valores" : "Ocultar valores (modo privacidade)";
}
$("#btn-privacidade").addEventListener("click", () => {
  privado = !privado;
  try { localStorage.setItem("privado", privado ? "1" : "0"); } catch (e) { /* ignora */ }
  aplicarPrivacidade();
  recarregarAbaAtual();
});
aplicarPrivacidade();

// ---------------- Cópia de segurança ----------------
async function carregarBackup() {
  if (!USUARIO.admin) return;
  let r;
  try { r = await api("/api/backup"); } catch (e) { return; }
  $("#pasta-backup").textContent = r.pasta;
  const tam = b => b > 1048576 ? `${(b / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.ceil(b / 1024)} KB`;
  $("#tabela-backup").innerHTML = `<tr><th>Arquivo</th><th>Feita em</th><th>Tamanho</th></tr>` +
    (r.copias.length ? r.copias.slice(0, 10).map(c => `<tr><td>${esc(c.nome)}</td><td>${fmtData(c.modificado.slice(0, 10))} ${c.modificado.slice(11)}</td><td>${tam(c.tamanho)}</td></tr>`).join("")
      : `<tr><td colspan="3">Nenhuma cópia ainda. A primeira é feita ao iniciar o servidor.</td></tr>`);
}
$("#btn-backup-agora").addEventListener("click", async () => {
  try { await api("/api/backup", { method: "POST" }); toast("Cópia de segurança feita."); carregarBackup(); }
  catch (e) { toast(e.message, true); }
});

// ---------------- Início ----------------
$("#form-aporte").data.value = new Date().toISOString().slice(0, 10);
if (document.querySelector(".tela-bloqueio")) {
  // teste vencido ou conta bloqueada: o servidor recusa os dados (402); só a tela de aviso aparece
} else carregarCarteiras().then(() => {
  if (!carteiraAtual) {
    toast("Você ainda não tem acesso a nenhuma carteira. Peça ao administrador.", true);
    document.querySelector('nav button[data-tab="acessos"]').click();
    return;
  }
  (window.ABAS_MODULOS?.inicio || carregarCarteira)();
  carregarAportes();
  carregarAlertas();
}).catch(e => toast(e.message, true));

// Tema mudou pelo botão: redesenha os gráficos com as cores do novo tema.
document.addEventListener("tema-alterado", () => recarregarAbaAtual());

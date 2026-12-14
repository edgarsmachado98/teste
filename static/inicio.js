// Prospera · tela Início, botão "+" (novo lançamento) e barra inferior do celular.
(() => {
  const temPlan = (window.MODULOS || []).includes("planejamento");
  const temCompras = (window.MODULOS || []).includes("compras");
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const ic = d => `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;

  // ---------------------------------------------------------------- navegação
  const irPara = tab => document.querySelector(`nav button[data-tab="${tab}"]`)?.click();
  function focar(sel) {
    const el = document.querySelector(sel);
    if (!el) return;
    const alvo = el.closest(".painel") || el;
    setTimeout(() => {
      alvo.scrollIntoView({ behavior: "smooth", block: "start" });
      const campo = el.querySelector("input:not([type=hidden]):not([type=radio]):not([type=checkbox]), select");
      setTimeout(() => campo?.focus({ preventScroll: true }), 350);
    }, 60);
  }
  function lancar(tipo) {
    irPara("plan-lancamentos");
    document.querySelector(`[data-novo-lanc="${tipo}"]`)?.click();  // abre a gaveta do lançamento já no tipo certo
  }

  const ACOES = [
    temPlan && { id: "despesa", nome: "Despesa", dica: "Conta, compra, gasto do dia", cor: "neg",
      icone: '<path d="M12 5v14M5 12h14" transform="rotate(45 12 12)"/>', fazer: () => lancar("despesa") },
    temPlan && { id: "receita", nome: "Receita", dica: "Salário, extra, reembolso", cor: "pos",
      icone: '<path d="M12 5v14M5 12h14"/>', fazer: () => lancar("receita") },
    temPlan && { id: "nota", nome: "Nota fiscal", dica: "Ler o QR Code do cupom", cor: "",
      icone: '<path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3"/><path d="M8 9h3v3H8zM13 13h3v3h-3zM13 9h3M8 15h2"/>',
      fazer: () => { irPara("plan-lancamentos"); document.querySelector('[data-abrir-gaveta="painel-nfce"]')?.click(); } },
    { id: "compra", nome: "Compra de ativo", dica: "Ação, FII, Tesouro, CDB", cor: "",
      icone: '<path d="M3 17l5-5 4 4 8-8"/><path d="M15 8h5v5"/>', fazer: () => { irPara("aportes"); focar("#form-aporte"); } },
    { id: "provento", nome: "Provento", dica: "Dividendo, JCP, rendimento", cor: "",
      icone: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5h4.5a1.75 1.75 0 0 1 0 3.5h-3a1.75 1.75 0 0 0 0 3.5H15"/>',
      fazer: () => { irPara("proventos"); focar("#form-provento"); } },
    { id: "importar", nome: "Importar", dica: "Extrato da B3 ou do banco", cor: "",
      icone: '<path d="M12 3v12m0 0l-4-4m4 4l4-4"/><path d="M5 21h14"/>', fazer: () => { irPara("aportes"); focar("#form-importar-b3"); } },
    temCompras && { id: "lista", nome: "Lista de compras", dica: "O que falta em casa", cor: "",
      icone: '<path d="M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
      fazer: () => irPara("cmp-lista") },
  ].filter(Boolean);

  window.executarAcao = id => {
    const a = ACOES.find(x => x.id === id);
    if (a) a.fazer();
    return Boolean(a);
  };  // usado pela tela de boas-vindas

  const htmlAcoes = lista => lista.map(a => `<button type="button" class="atalho ${a.cor}" data-acao="${a.id}">
      <span class="atalho-ic">${ic(a.icone)}</span><span><b>${a.nome}</b><small>${a.dica}</small></span></button>`).join("");
  document.querySelector("#novo-opcoes").innerHTML = htmlAcoes(ACOES.filter(a => a.id !== "lista"));

  const dlg = document.querySelector("#dlg-novo");
  document.body.appendChild(dlg);
  document.addEventListener("click", ev => {
    if (ev.target.closest("[data-abrir-novo]")) { dlg.showModal(); return; }
    if (ev.target.closest("[data-fechar-novo]") || ev.target === dlg) { dlg.close(); return; }
    const b = ev.target.closest("[data-acao]");
    if (b) {
      if (dlg.open) dlg.close();
      ACOES.find(a => a.id === b.dataset.acao)?.fazer();
      return;
    }
    const ir = ev.target.closest("[data-inicio-ir]");
    if (ir) irPara(ir.dataset.inicioIr);
  });

  // ---------------------------------------------------------------- barra inferior (celular)
  const GRUPO_BARRA = { dinheiro: "plan-resumo", investimentos: "carteira" };
  document.querySelectorAll(".barra-inferior [data-barra]").forEach(b => b.addEventListener("click", () => {
    if (b.dataset.barra === "menu") { document.body.classList.add("menu-aberto"); return; }
    irPara(b.dataset.barra);
  }));
  document.addEventListener("aba-mudou", ev => {
    const tab = ev.detail;
    const grupo = document.querySelector(`nav button[data-tab="${tab}"]`)?.closest("details.grupo-menu")?.dataset.grupo;
    document.querySelectorAll(".barra-inferior [data-barra]").forEach(b => {
      const alvo = b.dataset.barra;
      b.classList.toggle("ativo", alvo === tab || (grupo && GRUPO_BARRA[grupo] === alvo) || b.dataset.grupoBarra === tab);
    });
  });

  // ---------------------------------------------------------------- tela Início
  const vazio = (texto, acao) => `<p class="inicio-vazio">${texto}${acao || ""}</p>`;
  const dataCurta = s => { const [, m, d] = s.split("-"); return `${d}/${m}`; };

  async function carregarInicio() {
    const hoje = new Date();
    const nome = (window.USUARIO?.nome || "").split(" ")[0];
    const h = hoje.getHours();
    document.querySelector("#inicio-ola").textContent = `${h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"}${nome ? ", " + nome : ""}`;
    document.querySelector("#inicio-mes").textContent =
      `Resumo de ${MESES[hoje.getMonth()]} de ${hoje.getFullYear()}` +
      (carteiraAtual === FAMILIA ? ` · ${window.NOME_FAMILIA || "família toda"}` : "");
    document.querySelector("#inicio-atalhos").innerHTML = htmlAcoes(ACOES);

    const [cart, res] = await Promise.all([
      api("/api/carteira").catch(() => null),
      temPlan ? api("/api/plan/resumo").catch(() => null) : Promise.resolve(null),
    ]);

    // cartões do topo
    const cards = [];
    if (res && !res.vazio) {
      cards.push(["Receitas do mês", `<span class="pos">${brl.format(res.receitas)}</span>`, "plan-lancamentos"]);
      cards.push(["Despesas do mês", `<span class="neg">${brl.format(res.despesas)}</span>`, "plan-lancamentos"]);
      cards.push(["Sobra do mês", `<span class="${res.sobra >= 0 ? "pos" : "neg"}">${brl.format(res.sobra)}</span>`
        + (res.taxa_poupanca != null ? `<small>${pct(res.taxa_poupanca, 0)} da renda foi investida</small>` : ""), "plan-resumo"]);
    }
    let provMes = 0, provReceber = 0, comProv = [];
    if (cart) {
      comProv = cart.ativos.filter(a => a.proventos_mes > 0).sort((a, b) => b.proventos_mes - a.proventos_mes);
      provMes = comProv.reduce((s, a) => s + a.proventos_mes, 0);
      provReceber = comProv.reduce((s, a) => s + (a.proventos_mes_a_receber || 0), 0);
      cards.unshift(["Patrimônio investido", `${brl.format(cart.total_valor)}<small class="${cart.lucro >= 0 ? "pos" : "neg"}">${
        cart.lucro >= 0 ? "+" : ""}${brl.format(cart.lucro)} (${pct(cart.lucro_pct)})</small>`, "carteira"]);
      cards.push(["Proventos do mês", `<span class="pos">${brl.format(provMes)}</span>${
        provReceber > 0 ? `<small>${brl.format(provReceber)} ainda a receber</small>` : ""}`, "proventos"]);
    }
    document.querySelector("#inicio-cards").innerHTML = cards.map(([r, v, tab]) =>
      `<button type="button" class="card card-link" data-inicio-ir="${tab}"><div class="rotulo">${r}</div><div class="valor">${v}</div></button>`).join("");

    // contas a pagar / a receber
    const contas = document.querySelector("#inicio-contas");
    if (!temPlan) {
      contas.innerHTML = `<h3>Investimentos</h3>` + (cart ? `<ul class="inicio-lista">${
        [...cart.ativos].filter(a => a.quantidade > 0).sort((a, b) => b.valor - a.valor).slice(0, 6).map(a =>
          `<li><span><b>${esc(a.ticker)}</b><small>${esc(a.nome || "")}</small></span><strong>${brl.format(a.valor)}</strong></li>`).join("")}</ul>` : "");
    } else if (!res || res.vazio) {
      contas.innerHTML = `<h3>Contas do mês</h3>` + vazio("Ainda não há receitas e despesas lançadas.",
        ` <button type="button" class="link acao" data-acao="despesa">Lançar a primeira despesa</button>`);
    } else {
      const hojeISO = hoje.toISOString().slice(0, 10);
      const pagar = res.a_pagar.slice(0, 6);
      const totalPagar = res.a_pagar.reduce((s, x) => s + x.valor, 0);
      contas.innerHTML = `<div class="cabecalho-painel"><h3>Contas a pagar</h3>
          <button type="button" class="link acao" data-inicio-ir="plan-lancamentos">Ver todas</button></div>` +
        (pagar.length ? `<ul class="inicio-lista">${pagar.map(c => `<li class="${c.data < hojeISO ? "atrasada" : ""}">
            <span><b>${esc(c.descricao || "Sem descrição")}</b><small>${c.data < hojeISO ? "Venceu em " : "Vence "}${dataCurta(c.data)}</small></span>
            <strong>${brl.format(c.valor)}</strong></li>`).join("")}</ul>
          <p class="inicio-total">${res.a_pagar.length} conta${res.a_pagar.length > 1 ? "s" : ""} em aberto · <b>${brl.format(totalPagar)}</b></p>`
          : vazio("Tudo pago neste mês. 🎉"));
    }

    // proventos do mês
    const prov = document.querySelector("#inicio-proventos");
    prov.innerHTML = `<div class="cabecalho-painel"><h3>Proventos deste mês</h3>
        <button type="button" class="link acao" data-inicio-ir="proventos">Ver todos</button></div>` +
      (comProv.length ? `<ul class="inicio-lista">${comProv.slice(0, 6).map(a => `<li>
          <span><b>${esc(a.ticker)}</b><small>${a.proventos_mes_a_receber > 0 ? "a receber" : "recebido"}</small></span>
          <strong class="pos">${brl.format(a.proventos_mes)}</strong></li>`).join("")}</ul>`
        : vazio("Nenhum provento registrado neste mês."));

    // para onde foi o dinheiro
    const gastos = document.querySelector("#inicio-gastos");
    if (res && !res.vazio && res.despesas_por_grupo.length) {
      const top = res.despesas_por_grupo.slice(0, 5);
      gastos.innerHTML = `<div class="cabecalho-painel"><h3>Para onde foi o dinheiro</h3>
          <button type="button" class="link acao" data-inicio-ir="plan-resumo">Detalhes</button></div>
        <div class="inicio-barras">${top.map(g => `<div><span>${esc(g.grupo)}</span><b>${brl.format(g.valor)}</b>
          <i style="--p:${Math.max(2, Math.min(100, g.pct)).toFixed(1)}%"></i></div>`).join("")}</div>`;
    } else if (cart) {
      const cats = [...(cart.categorias || [])].sort((a, b) => b.valor - a.valor).slice(0, 5);
      gastos.innerHTML = `<div class="cabecalho-painel"><h3>Onde está o patrimônio</h3>
          <button type="button" class="link acao" data-inicio-ir="carteira">Detalhes</button></div>
        <div class="inicio-barras">${cats.map(c => `<div><span>${esc(CLASSES[c.classe] || c.nome || c.classe)}</span><b>${brl.format(c.valor)}</b>
          <i style="--p:${cart.total_valor ? (c.valor / cart.total_valor * 100).toFixed(1) : 0}%"></i></div>`).join("")}</div>`;
    } else gastos.innerHTML = "";
  }

  window.ABAS_MODULOS = { ...(window.ABAS_MODULOS || {}), inicio: carregarInicio };
})();

// ---------------------------------------------------------------- atalhos em círculos (celular, estilo Stories)
(() => {
  const caixa = document.querySelector("#stories");
  if (!caixa) return;
  const FAVORITOS = ["plan-resumo", "plan-lancamentos", "plan-cartoes", "carteira", "proventos", "sugestao",
    "plan-objetivos", "cmp-lista", "impostos", "plan-orcamento"];
  const CURTO = { "plan-lancamentos": "Lançamentos", rentabilidade: "Desempenho", diversificacao: "Diversificar",
    acompanhamento: "Acompanhar", "plan-orcamento": "Orçamento" };
  const navBtn = tab => document.querySelector(`nav button[data-tab="${tab}"]`);
  let grupoAtual = null;

  function montar(tab) {
    const grupo = navBtn(tab)?.closest("details.grupo-menu");
    const chave = grupo ? grupo.dataset.grupo : "geral";
    if (chave !== grupoAtual) {
      grupoAtual = chave;
      const botoes = grupo ? [...grupo.querySelectorAll("button[data-tab]")] : FAVORITOS.map(navBtn).filter(Boolean);
      caixa.innerHTML = botoes.map(b => {
        const ic = b.querySelector("svg.icone:not(.seta-nav)")?.outerHTML || "";
        const nome = CURTO[b.dataset.tab] || b.querySelector("span")?.textContent || b.dataset.titulo;
        return `<button type="button" class="story" data-story="${b.dataset.tab}">
          <span class="story-anel"><span class="story-ic">${ic}</span></span><span class="story-nome">${esc(nome)}</span></button>`;
      }).join("") + (grupo ? "" : `<button type="button" class="story story-mais" data-story="menu">
          <span class="story-anel"><span class="story-ic"><svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></span></span><span class="story-nome">Tudo</span></button>`);
      caixa.scrollLeft = 0;
    }
    caixa.classList.toggle("oculto", caixa.children.length < 2);
    caixa.querySelectorAll(".story").forEach(s => s.classList.toggle("ativo", s.dataset.story === tab));
    const ativo = caixa.querySelector(".story.ativo");
    if (ativo) ativo.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }

  caixa.addEventListener("click", ev => {
    const s = ev.target.closest("[data-story]");
    if (!s) return;
    if (s.dataset.story === "menu") { document.body.classList.add("menu-aberto"); return; }
    navBtn(s.dataset.story)?.click();
  });
  document.addEventListener("aba-mudou", ev => montar(ev.detail));
  montar(document.querySelector("nav button[data-tab].ativo")?.dataset.tab || "inicio");
})();

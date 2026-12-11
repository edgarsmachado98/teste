// Prospera · tela de boas-vindas: apresenta os módulos do plano e o primeiro passo de cada um.
// Aparece uma vez por usuário (e logo depois do cadastro); depois, pelo "Conhecer os módulos" do menu.
(() => {
  const dlg = document.querySelector("#dlg-boas-vindas");
  if (!dlg || document.querySelector(".tela-bloqueio")) return;
  const ativos = new Set(window.MODULOS || []);
  const nome = (window.USUARIO?.nome || "").split(" ")[0];
  const chave = `prospera-boas-vindas-${window.USUARIO?.id || ""}`;
  const assin = window.ASSINATURA;

  const MODULOS = [
    { codigo: "investimentos", nome: "Investimentos", classe: "inv",
      resumo: "Patrimônio, rentabilidade, proventos e Imposto de Renda.",
      icone: '<path d="M3 17l5-5 4 4 8-8"/><path d="M15 8h5v5"/>',
      passos: [
        { texto: "Importar posições e negociações da B3", acao: "importar" },
        { texto: "Cadastrar ativos e metas por classe", aba: "ativos" },
        { texto: "Ver a sugestão do próximo aporte", aba: "sugestao" },
      ] },
    { codigo: "planejamento", nome: "Planejamento", classe: "plan",
      resumo: "Receitas e despesas, orçamento, salários, cartões e objetivos.",
      icone: '<rect x="3" y="5" width="18" height="15" rx="2.5"/><path d="M3 10h18M16 15h2"/>',
      passos: [
        { texto: "Cadastrar o salário e as receitas", receitas: true, aba: "plan-salarios" },
        { texto: "Importar a fatura do cartão (PDF ou OFX)", aba: "plan-cartoes" },
        { texto: "Montar o orçamento do mês", aba: "plan-orcamento" },
      ] },
    { codigo: "compras", nome: "Compras", classe: "cmp",
      resumo: "Notas fiscais, histórico de preços e lista pelo menor preço.",
      icone: '<path d="M3 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
      passos: [
        { texto: "Ler uma nota fiscal pelo QR Code", acao: "nota", aba: "cmp-precos" },
        { texto: "Montar a lista de compras", aba: "cmp-lista" },
        { texto: "Ver os preços por mercado", aba: "cmp-precos" },
      ] },
  ];
  const liberado = m => m.codigo === "investimentos" || ativos.has(m.codigo);

  function cartao(m, i) {
    const ok = liberado(m);
    return `<article class="bv-modulo ${m.classe}${ok ? "" : " bloqueado"}">
      <header><span class="bv-ic"><svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${m.icone}</svg></span>
        <div><b>${m.nome}</b><small>${ok ? "incluído no seu plano" : "não incluído no seu plano"}</small></div></header>
      <p>${m.resumo}</p>
      ${ok ? `<ol>${m.passos.map((p, j) => `<li><button type="button" data-bv-passo="${i}.${j}">${p.texto}<span aria-hidden="true">→</span></button></li>`).join("")}</ol>`
           : `<p class="dica">Disponível nos planos ${m.codigo === "planejamento" ? "Família e Família Completo" : "Família Completo"}.</p>`}
    </article>`;
  }

  function montar() {
    const plano = assin ? `Plano ${assin.plano_nome}` : "";
    const teste = assin?.status === "teste" && assin.dias_restantes != null
      ? `<p class="bv-teste">Você está no teste grátis: ${assin.dias_restantes} dia${assin.dias_restantes === 1 ? "" : "s"} com tudo liberado.</p>` : "";
    dlg.innerHTML = `
      <div class="bv-topo">
        <span class="bv-logo" aria-hidden="true"><svg viewBox="0 0 40 40"><rect width="40" height="40" rx="11" fill="#0f7a5a"/><rect x="9" y="22" width="5" height="9" rx="1.5" fill="#bfe6d6"/><rect x="17.5" y="16" width="5" height="15" rx="1.5" fill="#e7f3ee"/><rect x="26" y="10" width="5" height="21" rx="1.5" fill="#d4a640"/><path d="M8 17 L18 11 L24 14 L32 7" stroke="#d4a640" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
        <p class="bv-sobre">Bem-vindo à Prospera${window.NOME_FAMILIA ? ` · ${esc(window.NOME_FAMILIA)}` : ""}${plano ? ` · ${plano}` : ""}</p>
        <h2 id="bv-titulo">${nome ? `Olá, ${esc(nome)}!` : "Olá!"} Vamos organizar o dinheiro da família.</h2>
        <p class="bv-lead">A Prospera é dividida em módulos que usam os mesmos dados. Escolha por onde começar —
          cada passo abre a tela certa. Dá para voltar aqui pelo menu, em <b>Conhecer os módulos</b>.</p>
        ${teste}
      </div>
      <div class="bv-modulos">${MODULOS.map(cartao).join("")}</div>
      <footer class="bv-rodape">
        <a href="/conheca" target="_blank" rel="noopener">Ver a apresentação completa</a>
        <button type="button" class="btn" data-bv-fechar autofocus>Ir para o Início</button>
      </footer>`;
  }

  let porPasso = false;
  function abrir() { porPasso = false; montar(); dlg.showModal(); }
  function fechar() {
    try { localStorage.setItem(chave, "1"); } catch (e) {}
    dlg.close();
  }
  // avisa quem espera a tela fechar (o cadastro guiado das receitas abre em seguida no primeiro acesso)
  dlg.addEventListener("close", () =>
    document.dispatchEvent(new CustomEvent("boas-vindas-fechada", { detail: { passo: porPasso } })));

  dlg.addEventListener("click", ev => {
    if (ev.target === dlg || ev.target.closest("[data-bv-fechar]")) return fechar();
    const b = ev.target.closest("[data-bv-passo]");
    if (!b) return;
    const [i, j] = b.dataset.bvPasso.split(".").map(Number);
    const passo = MODULOS[i].passos[j];
    porPasso = true;
    fechar();
    if (passo.receitas && window.abrirCadastroReceitas) return window.abrirCadastroReceitas(true);
    if (!(passo.acao && window.executarAcao?.(passo.acao))) document.querySelector(`nav button[data-tab="${passo.aba}"]`)?.click();
  });
  dlg.addEventListener("cancel", () => { try { localStorage.setItem(chave, "1"); } catch (e) {} });
  document.addEventListener("click", ev => { if (ev.target.closest("[data-abrir-boas-vindas]")) abrir(); });

  // primeira vez deste usuário, ou logo depois do cadastro
  const params = new URLSearchParams(location.search);
  let visto = false;
  try { visto = localStorage.getItem(chave) === "1"; } catch (e) { visto = true; }
  if (params.has("boas-vindas") || !visto) {
    if (params.has("boas-vindas")) history.replaceState(null, "", location.pathname);
    abrir();
  }
})();

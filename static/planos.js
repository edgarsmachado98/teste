// Prospera · aba Planos: plano atual, comparação e pedido de troca (o dono da plataforma aprova).
(() => {
  const NOME_MODULO = { investimentos: "Investimentos", planejamento: "Planejamento", compras: "Compras" };
  const reais = v => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const data = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "";
  let dados = null;

  function linkContato(c) {
    if (!c) return "";
    const t = esc(c);
    if (c.includes("@")) return `<a href="mailto:${encodeURIComponent(c.trim())}">${t}</a>`;
    const num = c.replace(/\D/g, "");
    if (num.length >= 10) return `<a href="https://wa.me/${num.length <= 11 ? "55" + num : num}" target="_blank" rel="noopener">${t}</a>`;
    return t;
  }

  function situacao(a) {
    if (a.expirado) return `<span class="plt-selo bloqueada">Teste terminou</span>`;
    if (a.status === "bloqueada") return `<span class="plt-selo bloqueada">Suspenso</span>`;
    if (a.status === "teste") return `<span class="plt-selo teste">Teste grátis · ${a.dias_restantes} dia${a.dias_restantes === 1 ? "" : "s"}</span>`;
    return `<span class="plt-selo ativa">Ativo</span>`;
  }

  // plano que a família "tem" para comparar: no teste, nenhum ainda foi escolhido
  const planoAtual = () => (dados.assinatura.status === "ativa" ? dados.plano_contratado : null);

  function blocoPedido() {
    const p = dados.pedido;
    if (!p) return "";
    const nome = dados.planos.find(x => x.codigo === p.plano)?.nome || p.plano;
    return `<div class="planos-pedido" role="status">
      <div><b>Pedido do plano ${esc(nome)} enviado em ${data(p.criado_em)}.</b>
        <span>Assim que o pagamento for confirmado, o plano é liberado${dados.contato ? `. Para combinar o pagamento: ${linkContato(dados.contato)}` : " e você é avisado"}.</span></div>
      ${dados.pode_pedir ? `<button type="button" class="btn secundario btn-pequeno" data-cancelar-pedido>Cancelar pedido</button>` : ""}
    </div>`;
  }

  function cartao(p, compacto) {
    const atual = planoAtual() === p.codigo;
    const pedido = dados.pedido?.plano === p.codigo;
    let botao;
    if (atual) botao = `<button type="button" class="btn secundario" disabled>Seu plano atual</button>`;
    else if (pedido) botao = `<button type="button" class="btn secundario" disabled>Pedido enviado</button>`;
    else if (dados.pode_pedir) botao = `<button type="button" class="btn" data-pedir-plano="${p.codigo}">Escolher este plano</button>`;
    else botao = `<p class="dica">Peça ao administrador da família para trocar o plano.</p>`;
    const preco = p.preco != null
      ? `<div class="plano-preco"><b>${reais(p.preco)}</b><span>/mês</span></div>`
      : `<div class="plano-preco"><b class="consulte">Consulte</b></div>`;
    const recursos = compacto ? `<p class="dica">${esc(p.descricao)}</p>` : p.recursos.map(r => `
      <div class="plano-modulo"><span>${NOME_MODULO[r.modulo]}</span>
        <ul class="ap-lista curta">${r.itens.map(i => `<li>${esc(i)}</li>`).join("")}</ul></div>`).join("") +
      ["planejamento", "compras"].filter(m => !p.modulos.includes(m)).map(m =>
        `<div class="plano-modulo fora"><span>${NOME_MODULO[m]}</span><small>não incluído</small></div>`).join("");
    return `<article class="plano-cartao${p.codigo === "completo" ? " destaque" : ""}${atual ? " atual" : ""}">
      ${p.codigo === "completo" ? `<span class="ap-fita">Mais completo</span>` : ""}
      <h3>${esc(p.nome)}</h3>
      ${preco}
      ${compacto ? "" : `<p class="plano-desc">${esc(p.descricao)}</p>`}
      ${recursos}
      <div class="plano-acao">${botao}</div>
    </article>`;
  }

  function renderAba() {
    const a = dados.assinatura;
    const atual = dados.planos.find(p => p.codigo === planoAtual());
    const texto = a.status === "teste" && !a.expirado
      ? `Durante o teste grátis tudo fica liberado até ${data(a.teste_ate)}. Escolha o plano que continua depois.`
      : a.expirado ? "O teste grátis terminou. Escolha um plano para continuar; seus dados estão guardados."
      : atual ? `Você usa o plano ${atual.nome}: ${atual.descricao.charAt(0).toLowerCase() + atual.descricao.slice(1)}.` : "";
    $("#planos-atual").innerHTML = `<div class="painel planos-topo">
        <div><p class="bv-sobre">Seu plano</p>
          <h2>${esc(atual ? atual.nome : a.status === "teste" ? "Teste grátis" : a.plano_nome)} ${situacao(a)}</h2>
          <p class="dica">${esc(texto)}</p></div>
        ${dados.contato ? `<p class="planos-contato">Dúvidas ou pagamento:<br>${linkContato(dados.contato)}</p>` : ""}
      </div>${blocoPedido()}`;
    $("#planos-cards").innerHTML = dados.planos.map(p => cartao(p, false)).join("");
  }

  function renderBloqueio(alvo, msg = "") {
    alvo.innerHTML = `${blocoPedido()}
      <div class="bloqueio-grade">${dados.planos.map(p => cartao(p, true)).join("")}</div>
      <p class="erro-login" role="alert">${esc(msg)}</p>`;
  }

  async function carregar() {
    try { dados = await api("/api/planos"); } catch (e) { return mostrarErro(e.message); }
    render();
  }
  function render(msg) {
    const bloqueio = document.querySelector("#bloqueio-planos");
    if (bloqueio) renderBloqueio(bloqueio, msg);
    if (document.querySelector("#tab-planos.visivel") || !bloqueio) renderAba();
  }
  function mostrarErro(msg) {
    const bloqueio = document.querySelector("#bloqueio-planos");
    if (bloqueio) bloqueio.querySelector(".erro-login")?.replaceChildren(msg);
    else toast(msg, true);
  }

  document.addEventListener("click", async ev => {
    if (ev.target.closest("[data-ir-planos]")) return document.querySelector('nav button[data-tab="planos"]')?.click();
    const pedir = ev.target.closest("[data-pedir-plano]");
    const cancelar = ev.target.closest("[data-cancelar-pedido]");
    if (!pedir && !cancelar) return;
    (pedir || cancelar).disabled = true;
    try {
      if (pedir) {
        await api("/api/planos/pedido", { method: "POST", body: { plano: pedir.dataset.pedirPlano } });
        toast("Pedido enviado. Assim que o pagamento for confirmado, o plano é liberado.");
      } else {
        await api("/api/planos/pedido", { method: "DELETE" });
        toast("Pedido cancelado.");
      }
      await carregar();
      if (pedir && !document.querySelector("#bloqueio-planos")) window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      (pedir || cancelar).disabled = false;
      mostrarErro(e.message);
    }
  });

  window.ABAS_MODULOS = window.ABAS_MODULOS || {};
  window.ABAS_MODULOS.planos = carregar;
  if (document.querySelector("#bloqueio-planos")) carregar();
})();

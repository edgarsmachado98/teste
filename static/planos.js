// Prospera · aba Planos: plano atual, comparação, assinatura com pagamento automático (Pix com QR Code
// ou cartão, pelo Asaas) e, sem pagamento automático, o pedido de troca que o dono aprova.
(() => {
  const NOME_MODULO = { investimentos: "Investimentos", planejamento: "Planejamento", compras: "Compras" };
  const STATUS_PAG = { PENDING: "Em aberto", OVERDUE: "Vencida", RECEIVED: "Paga", CONFIRMED: "Paga",
    RECEIVED_IN_CASH: "Paga", REFUNDED: "Estornada", DELETED: "Cancelada" };
  const reais = v => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const data = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "";
  const bloqueio = () => document.querySelector("#bloqueio-planos");
  let dados = null;
  let consulta = null;   // intervalo que pergunta se o pagamento caiu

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
    if (a.inadimplente) return `<span class="plt-selo bloqueada">Pausado · mensalidade em aberto</span>`;
    if (a.em_atraso) return `<span class="plt-selo teste">Mensalidade vencida</span>`;
    if (a.status === "bloqueada") return `<span class="plt-selo bloqueada">Suspenso</span>`;
    if (a.status === "teste") return `<span class="plt-selo teste">Teste grátis · ${a.dias_restantes} dia${a.dias_restantes === 1 ? "" : "s"}</span>`;
    return `<span class="plt-selo ativa">Ativo</span>`;
  }

  const planoAtual = () => (dados.assinatura.status === "ativa" ? dados.plano_contratado : null);
  const pagavel = p => dados.automatico && p.preco > 0;

  // ---------------------------------------------------------------- avisos do topo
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

  function blocoMensalidade() {
    const m = dados.em_aberto, a = dados.assinatura;
    if (!m) return "";
    const atraso = a.em_atraso || a.inadimplente;
    const texto = a.inadimplente ? `O uso está pausado. Pague a mensalidade de ${reais(m.valor)} para liberar na hora.`
      : atraso ? `A mensalidade de ${reais(m.valor)} venceu. Pague até ${data(a.pausa_em)} para não pausar o uso.`
      : `Mensalidade de ${reais(m.valor)} ${m.vencimento <= new Date().toISOString().slice(0, 10) ? "para pagar hoje" : `vence em ${data(m.vencimento)}`}.`;
    const botao = m.forma === "PIX"
      ? `<button type="button" class="btn btn-pequeno" data-pagar-pix="${esc(m.id)}">Pagar com Pix</button>`
      : `<a class="btn btn-pequeno" href="${esc(m.fatura_url)}" target="_blank" rel="noopener">Pagar agora</a>`;
    return `<div class="planos-pedido${atraso ? " atraso" : ""}" role="status"><div><b>${esc(texto)}</b>
      <span>${m.forma === "PIX" ? "QR Code ou Pix copia e cola: o plano é liberado assim que o Pix cai." : "Pagamento na página segura do Asaas."}</span></div>
      ${dados.pode_pedir ? botao : ""}</div>`;
  }

  // ---------------------------------------------------------------- cartões dos planos
  function botaoPlano(p) {
    const atual = planoAtual() === p.codigo && (dados.assinatura_gateway?.plano === p.codigo || !dados.automatico || !dados.assinatura_gateway);
    if (atual && !dados.assinatura.em_atraso) return `<button type="button" class="btn secundario" disabled>Seu plano atual</button>`;
    if (!dados.pode_pedir) return `<p class="dica">Peça ao administrador da família para trocar o plano.</p>`;
    if (pagavel(p)) {
      const trocar = dados.assinatura_gateway && dados.assinatura_gateway.plano !== p.codigo;
      if (dados.assinatura_gateway?.plano === p.codigo) return `<button type="button" class="btn secundario" disabled>Seu plano atual</button>`;
      return `<button type="button" class="btn" data-assinar="${p.codigo}">${trocar ? "Mudar para este plano" : "Assinar este plano"}</button>`;
    }
    if (dados.pedido?.plano === p.codigo) return `<button type="button" class="btn secundario" disabled>Pedido enviado</button>`;
    return `<button type="button" class="btn" data-pedir-plano="${p.codigo}">Escolher este plano</button>`;
  }

  function cartao(p, compacto) {
    const preco = p.preco != null
      ? `<div class="plano-preco"><b>${reais(p.preco)}</b><span>/mês</span></div>`
      : `<div class="plano-preco"><b class="consulte">Consulte</b></div>`;
    const recursos = compacto ? `<p class="dica">${esc(p.descricao)}</p>` : p.recursos.map(r => `
      <div class="plano-modulo"><span>${NOME_MODULO[r.modulo]}</span>
        <ul class="ap-lista curta">${r.itens.map(i => `<li>${esc(i)}</li>`).join("")}</ul></div>`).join("") +
      ["planejamento", "compras"].filter(m => !p.modulos.includes(m)).map(m =>
        `<div class="plano-modulo fora"><span>${NOME_MODULO[m]}</span><small>não incluído</small></div>`).join("");
    return `<article class="plano-cartao${p.codigo === "completo" ? " destaque" : ""}${planoAtual() === p.codigo ? " atual" : ""}">
      ${p.codigo === "completo" ? `<span class="ap-fita">Mais completo</span>` : ""}
      <h3>${esc(p.nome)}</h3>
      ${preco}
      ${compacto ? "" : `<p class="plano-desc">${esc(p.descricao)}</p>`}
      ${recursos}
      <div class="plano-acao">${botaoPlano(p)}</div>
    </article>`;
  }

  function blocoAssinatura() {
    const s = dados.assinatura_gateway, a = dados.assinatura;
    const hist = dados.historico || [];
    if (!s && !hist.length) return "";
    const nome = s ? dados.planos.find(p => p.codigo === s.plano)?.nome : "";
    return `<div class="painel planos-assinatura">
      <div class="planos-assin-topo">
        <div><h3>Assinatura</h3>
          ${s ? `<p>${esc(nome)} · ${reais(s.valor)}/mês · ${esc(dados.formas[s.forma] || s.forma)}${a.pago_ate ? ` · pago até <b>${data(a.pago_ate)}</b>` : ""}</p>
            <p class="dica">${s.forma === "PIX" ? "Todo mês chega a cobrança com o QR Code por e-mail; ela também aparece aqui." : "A mensalidade é cobrada no cartão automaticamente."}</p>`
            : `<p class="dica">Sem assinatura ativa${a.pago_ate ? `. O plano vale até ${data(a.pago_ate)}` : ""}.</p>`}</div>
        ${s && dados.pode_pedir ? `<button type="button" class="rc-link" data-cancelar-assinatura>Cancelar assinatura</button>` : ""}
      </div>
      ${hist.length ? `<div class="rolagem"><table class="planos-historico"><thead><tr><th>Vencimento</th><th>Valor</th><th>Forma</th><th>Situação</th><th></th></tr></thead><tbody>
        ${hist.map(h => `<tr><td>${data(h.vencimento)}</td><td>${reais(h.valor)}</td><td>${esc(dados.formas[h.forma] || h.forma || "")}</td>
          <td><span class="plt-selo ${h.pago ? "ativa" : h.status === "OVERDUE" ? "bloqueada" : "teste"}">${STATUS_PAG[h.status] || h.status}</span></td>
          <td>${h.fatura_url ? `<a href="${esc(h.fatura_url)}" target="_blank" rel="noopener">${h.pago ? "Comprovante" : "Fatura"}</a>` : ""}</td></tr>`).join("")}
      </tbody></table></div>` : ""}
    </div>`;
  }

  function renderAba() {
    const a = dados.assinatura;
    const atual = dados.planos.find(p => p.codigo === planoAtual());
    const texto = a.status === "teste" && !a.expirado
      ? `Durante o teste grátis tudo fica liberado até ${data(a.teste_ate)}. Escolha o plano que continua depois${dados.automatico ? " — os dias de teste que sobrarem não se perdem" : ""}.`
      : a.expirado ? "O teste grátis terminou. Escolha um plano para continuar; seus dados estão guardados."
      : atual ? `Você usa o plano ${atual.nome}: ${atual.descricao.charAt(0).toLowerCase() + atual.descricao.slice(1)}.` : "";
    $("#planos-atual").innerHTML = `<div class="painel planos-topo">
        <div><p class="bv-sobre">Seu plano</p>
          <h2>${esc(atual ? atual.nome : a.status === "teste" ? "Teste grátis" : a.plano_nome)} ${situacao(a)}</h2>
          <p class="dica">${esc(texto)}</p></div>
        ${dados.contato ? `<p class="planos-contato">Dúvidas:<br>${linkContato(dados.contato)}</p>` : ""}
      </div>${blocoMensalidade()}${blocoPedido()}`;
    $("#planos-cards").innerHTML = dados.planos.map(p => cartao(p, false)).join("");
    $("#planos-assinatura").innerHTML = blocoAssinatura();
  }

  function renderBloqueio(alvo, msg = "") {
    alvo.innerHTML = `${blocoMensalidade()}${blocoPedido()}
      ${dados.assinatura.inadimplente && dados.em_aberto ? "" : `<div class="bloqueio-grade">${dados.planos.map(p => cartao(p, true)).join("")}</div>`}
      <p class="erro-login" role="alert">${esc(msg)}</p>`;
  }

  async function carregar() {
    try { dados = await api("/api/planos"); } catch (e) { return mostrarErro(e.message); }
    render();
  }
  function render() {
    if (bloqueio()) renderBloqueio(bloqueio());
    if (document.querySelector("#tab-planos.visivel") || !bloqueio()) renderAba();
  }
  function mostrarErro(msg) {
    if (bloqueio()) bloqueio().querySelector(".erro-login")?.replaceChildren(msg);
    else toast(msg, true);
  }

  // ---------------------------------------------------------------- janela de pagamento
  const dlg = document.querySelector("#dlg-pagar");
  let checkout = null;  // { plano, forma }

  function fechar() {
    clearInterval(consulta);
    dlg.close();
  }

  function telaEscolha() {
    const p = dados.planos.find(x => x.codigo === checkout.plano);
    const a = dados.assinatura;
    const trocando = !!dados.assinatura_gateway;
    const nota = a.status === "teste" && !a.expirado && a.dias_restantes > 0
      ? `Os ${a.dias_restantes} dias de teste que faltam continuam valendo: o mês pago começa depois do teste.`
      : trocando ? "O novo valor vale a partir da próxima mensalidade; se já estiver em dia, o plano muda agora."
      : "A primeira mensalidade é cobrada hoje e o plano é liberado assim que o pagamento cair.";
    dlg.innerHTML = `<form class="pg-caixa" data-pg-form autocomplete="off">
      <div class="rc-cabeca"><p class="bv-sobre">${trocando ? "Mudar de plano" : "Assinar"}</p>
        <h2 id="pg-titulo">Plano ${esc(p.nome)} · ${reais(p.preco)}<small>/mês</small></h2>
        <p class="dica">${esc(nota)}</p></div>
      <div class="rc-corpo">
        <fieldset class="pg-formas"><legend>Como você quer pagar?</legend>
          <label class="pg-forma"><input type="radio" name="forma" value="PIX" ${checkout.forma === "PIX" ? "checked" : ""}>
            <span class="pg-forma-ic" aria-hidden="true">${icPix}</span>
            <span><b>Pix</b><small>QR Code ou copia e cola. Todo mês chega a cobrança por e-mail.</small></span></label>
          <label class="pg-forma"><input type="radio" name="forma" value="CREDIT_CARD" ${checkout.forma === "CREDIT_CARD" ? "checked" : ""}>
            <span class="pg-forma-ic" aria-hidden="true">${icCartao}</span>
            <span><b>Cartão de crédito</b><small>Renova sozinho todo mês. O cartão é digitado na página segura do Asaas.</small></span></label>
        </fieldset>
        ${dados.precisa_cpf ? `<label class="pg-cpf">CPF de quem paga <input name="cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" required>
          <small class="dica">Exigido pelo Asaas para emitir a cobrança. A Prospera não guarda o CPF.</small></label>` : ""}
        <p class="erro-login" data-pg-erro role="alert"></p>
      </div>
      <div class="rc-rodape"><button type="button" class="btn secundario" data-pg-fechar>Cancelar</button>
        <button type="submit" class="btn" data-pg-enviar>${checkout.forma === "PIX" ? "Gerar o QR Code do Pix" : "Continuar para o pagamento"}</button></div>
      <p class="pg-seguro">🔒 Pagamento processado pelo Asaas, instituição de pagamento autorizada pelo Banco Central.</p>
    </form>`;
  }

  function telaPix(r) {
    const m = r.pagamento, pix = r.pix;
    dlg.innerHTML = `<div class="pg-caixa">
      <div class="rc-cabeca pg-centro"><p class="bv-sobre">Pagar com Pix</p>
        <h2 id="pg-titulo">${reais(m.valor)}</h2>
        <p class="dica">Abra o app do seu banco, escolha <b>Pix → Ler QR Code</b> e aponte para o código. Ou copie o código abaixo.</p></div>
      <div class="rc-corpo pg-centro">
        <img class="pg-qr" alt="QR Code do Pix" src="data:image/png;base64,${pix.imagem}">
        <div class="pg-copia"><input readonly value="${esc(pix.copia_cola)}" aria-label="Pix copia e cola">
          <button type="button" class="btn" data-pg-copiar>Copiar</button></div>
        <p class="pg-aguardando" data-pg-status><span class="pg-pulso"></span> Aguardando o pagamento… esta tela atualiza sozinha.</p>
      </div>
      <div class="rc-rodape"><span class="dica">${pix.expira ? `Válido até ${data(pix.expira.slice(0, 10))}` : ""}</span>
        <button type="button" class="btn secundario" data-pg-fechar>Pagar depois</button></div>
    </div>`;
    acompanhar(m.id);
  }

  function telaCartao(r) {
    const m = r.pagamento;
    dlg.innerHTML = `<div class="pg-caixa">
      <div class="rc-cabeca pg-centro"><p class="bv-sobre">Cartão de crédito</p>
        <h2 id="pg-titulo">${reais(m.valor)}<small>/mês</small></h2>
        <p class="dica">Abrimos a página segura do Asaas em outra aba para você digitar o cartão. Nos próximos meses a cobrança é automática.</p></div>
      <div class="rc-corpo pg-centro">
        <a class="btn ap-btn-grande" href="${esc(m.fatura_url)}" target="_blank" rel="noopener" data-pg-abrir>Abrir a página de pagamento</a>
        <p class="pg-aguardando" data-pg-status><span class="pg-pulso"></span> Aguardando a confirmação do cartão…</p>
      </div>
      <div class="rc-rodape"><span></span><button type="button" class="btn secundario" data-pg-fechar>Fechar</button></div>
    </div>`;
    window.open(m.fatura_url, "_blank", "noopener");
    acompanhar(m.id);
  }

  function telaPronto(nomePlano) {
    clearInterval(consulta);
    dlg.innerHTML = `<div class="pg-caixa"><div class="rc-cabeca rc-pronto">
        <span class="rc-check" aria-hidden="true">✓</span>
        <h2 id="pg-titulo">Pagamento confirmado!</h2>
        <p class="bv-lead">O plano <b>${esc(nomePlano)}</b> está liberado. Obrigado por usar a Prospera.</p></div>
      <div class="rc-rodape"><span></span><button type="button" class="btn" data-pg-recarregar>Continuar</button></div></div>`;
  }

  function acompanhar(pid) {
    clearInterval(consulta);
    let tentativas = 0;
    consulta = setInterval(async () => {
      if (!dlg.open || ++tentativas > 225) return clearInterval(consulta);  // ~15 min
      try {
        const r = await api(`/api/pagamentos/${encodeURIComponent(pid)}/status`);
        if (r.pagamento.pago) {
          const nome = dados.planos.find(p => p.codigo === (r.pagamento.plano || r.assinatura.plano))?.nome || r.assinatura.plano_nome;
          telaPronto(nome);
        }
      } catch (e) { /* tenta de novo no próximo ciclo */ }
    }, 4000);
  }

  async function abrirPix(pid) {
    try {
      const r = await api(`/api/pagamentos/${encodeURIComponent(pid)}/pix`);
      if (!r.pix) return mostrarErro("Esta cobrança já foi paga ou não é por Pix.");
      telaPix(r);
      if (!dlg.open) dlg.showModal();
    } catch (e) { mostrarErro(e.message); }
  }

  dlg?.addEventListener("submit", async ev => {
    ev.preventDefault();
    const f = ev.target, erroEl = f.querySelector("[data-pg-erro]"), b = f.querySelector("[data-pg-enviar]");
    const forma = f.forma.value;
    const cpf = f.cpf?.value || "";
    if (f.cpf && cpf.replace(/\D/g, "").length !== 11) { erroEl.textContent = "Informe o CPF com 11 números."; return; }
    b.disabled = true;
    b.textContent = forma === "PIX" ? "Gerando o QR Code…" : "Preparando…";
    try {
      const r = await api("/api/pagamentos/assinar", { method: "POST", body: { plano: checkout.plano, forma, cpf } });
      if (r.sem_cobranca) { fechar(); toast(r.mensagem); return carregar(); }
      if (r.pix) telaPix(r); else telaCartao(r);
      carregar();
    } catch (e) {
      erroEl.textContent = e.message;
      b.disabled = false;
      b.textContent = forma === "PIX" ? "Gerar o QR Code do Pix" : "Continuar para o pagamento";
    }
  });

  dlg?.addEventListener("change", ev => {
    if (ev.target.name !== "forma") return;
    checkout.forma = ev.target.value;
    dlg.querySelector("[data-pg-enviar]").textContent = checkout.forma === "PIX" ? "Gerar o QR Code do Pix" : "Continuar para o pagamento";
  });

  dlg?.addEventListener("input", ev => {
    if (ev.target.name !== "cpf") return;
    const d = ev.target.value.replace(/\D/g, "").slice(0, 11);
    ev.target.value = d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  });

  dlg?.addEventListener("click", async ev => {
    if (ev.target === dlg || ev.target.closest("[data-pg-fechar]")) { fechar(); return carregar(); }
    if (ev.target.closest("[data-pg-recarregar]")) return location.reload();
    const copiar = ev.target.closest("[data-pg-copiar]");
    if (copiar) {
      const campo = dlg.querySelector(".pg-copia input");
      try { await navigator.clipboard.writeText(campo.value); } catch (e) { campo.select(); document.execCommand?.("copy"); }
      copiar.textContent = "Copiado!";
      setTimeout(() => { copiar.textContent = "Copiar"; }, 2000);
    }
  });
  dlg?.addEventListener("close", () => clearInterval(consulta));

  const icPix = `<svg viewBox="0 0 24 24" class="icone"><path d="M12 2.5l4.2 4.2-4.2 4.2-4.2-4.2zM12 13.1l4.2 4.2-4.2 4.2-4.2-4.2zM2.5 12l4.2-4.2 4.2 4.2-4.2 4.2zM13.1 12l4.2-4.2 4.2 4.2-4.2 4.2z"/></svg>`;
  const icCartao = `<svg viewBox="0 0 24 24" class="icone"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/></svg>`;

  // ---------------------------------------------------------------- cliques da aba
  document.addEventListener("click", async ev => {
    if (ev.target.closest("[data-ir-planos]")) return document.querySelector('nav button[data-tab="planos"]')?.click();
    const assinar = ev.target.closest("[data-assinar]");
    if (assinar) {
      checkout = { plano: assinar.dataset.assinar, forma: dados.assinatura_gateway?.forma || "PIX" };
      telaEscolha();
      dlg.showModal();
      dlg.querySelector('[name="cpf"]')?.focus();
      return;
    }
    const pix = ev.target.closest("[data-pagar-pix]");
    if (pix) return abrirPix(pix.dataset.pagarPix);
    const cancelarAssin = ev.target.closest("[data-cancelar-assinatura]");
    if (cancelarAssin) {
      const ate = dados.assinatura.pago_ate ? ` O plano continua valendo até ${data(dados.assinatura.pago_ate)}.` : "";
      if (!confirm(`Cancelar a assinatura? Não haverá novas cobranças.${ate}`)) return;
      try { await api("/api/pagamentos/cancelar", { method: "POST" }); toast("Assinatura cancelada."); carregar(); }
      catch (e) { mostrarErro(e.message); }
      return;
    }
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
      if (pedir && !bloqueio()) window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      (pedir || cancelar).disabled = false;
      mostrarErro(e.message);
    }
  });

  window.ABAS_MODULOS = window.ABAS_MODULOS || {};
  window.ABAS_MODULOS.planos = carregar;
  if (bloqueio()) carregar();
})();

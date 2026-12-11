// Painel do dono da plataforma (modo multi-tenant): famílias, planos, teste e cadastro.
(() => {
  let dados = null;
  const STATUS = { teste: "Em teste", ativa: "Ativa", bloqueada: "Bloqueada" };
  const tamanho = b => b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
  const data = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—";

  function situacao(f) {
    const s = f.situacao;
    if (s.inadimplente) return `<span class="plt-selo bloqueada">Pausada · não pagou</span>`;
    if (s.em_atraso) return `<span class="plt-selo teste">Mensalidade vencida</span>`;
    if (s.expirado) return `<span class="plt-selo bloqueada">Teste vencido</span>`;
    if (s.status === "teste") return `<span class="plt-selo teste">Teste · ${s.dias_restantes} dia${s.dias_restantes === 1 ? "" : "s"}</span>`;
    return `<span class="plt-selo ${s.status}">${STATUS[s.status]}</span>`;
  }

  async function carregar() {
    try { dados = await api("/api/plataforma"); } catch (e) { return toast(e.message, true); }
    const fs = dados.familias;
    const conta = st => fs.filter(st).length;
    $("#plt-cards").innerHTML = [
      ["Famílias", fs.length],
      ["Pagantes (ativas)", conta(f => f.status === "ativa")],
      ["Em teste", conta(f => f.status === "teste" && !f.situacao.expirado)],
      ["Teste vencido ou bloqueadas", conta(f => f.situacao.bloqueado)],
      ["Pedidos de plano", (dados.pedidos || []).length],
    ].map(([r, v]) => `<div class="card"><div class="rotulo">${r}</div><div class="valor">${v}</div></div>`).join("");
    const planos = dados.planos.map(p => [p.codigo, p.nome]);
    $("#plt-familias").innerHTML = `<thead><tr><th>Família</th><th>Contato</th><th>Desde</th><th>Situação</th><th>Pago até</th>
      <th>Plano</th><th>Status</th><th>Teste até</th><th>Dados</th><th></th></tr></thead><tbody>` +
      fs.map(f => `<tr data-fid="${f.id}">
        <td><b>${esc(f.nome)}</b><span class="dica"> · ${f.usuarios} usuário${f.usuarios === 1 ? "" : "s"}</span></td>
        <td>${esc(f.email || "—")}</td>
        <td>${data(f.criado_em.slice(0, 10))}</td>
        <td>${situacao(f)}</td>
        <td>${f.pago_ate ? data(f.pago_ate) : f.status === "ativa" ? '<span class="dica">liberado</span>' : "—"}</td>
        <td><select name="plano">${planos.map(([c, n]) => `<option value="${c}" ${c === f.plano ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></td>
        <td><select name="status">${Object.entries(STATUS).map(([c, n]) => `<option value="${c}" ${c === f.status ? "selected" : ""}>${n}</option>`).join("")}</select></td>
        <td><input type="date" name="teste_ate" value="${f.teste_ate || ""}"></td>
        <td>${tamanho(f.tamanho)}</td>
        <td><button type="button" class="btn secundario btn-pequeno" data-plt-salvar>Salvar</button></td>
      </tr>`).join("") + "</tbody>";
    const form = $("#plt-config");
    form.cadastro_aberto.checked = dados.config.cadastro_aberto;
    form.dias_teste.value = dados.config.dias_teste;
    const fp = $("#plt-precos");
    Object.entries(dados.config.precos).forEach(([c, v]) => { if (fp[`preco_${c}`]) fp[`preco_${c}`].value = v == null ? "" : fmtMoeda(v); });
    fp.contato.value = dados.config.contato || "";
    const nomePlano = Object.fromEntries(planos);
    const pags = dados.pagamentos || [];
    const ST = { PENDING: ["teste", "Em aberto"], OVERDUE: ["bloqueada", "Vencida"], RECEIVED: ["ativa", "Paga"],
      CONFIRMED: ["ativa", "Paga"], RECEIVED_IN_CASH: ["ativa", "Paga"], REFUNDED: ["bloqueada", "Estornada"], DELETED: ["", "Cancelada"] };
    $("#plt-auto").innerHTML = dados.automatico
      ? `<span class="plt-selo ativa">Pagamento automático ligado (Asaas)</span> As famílias assinam e pagam sozinhas na aba Planos.`
      : `<span class="plt-selo teste">Pagamento automático desligado</span> Configure o Asaas no .env (veja HOSPEDAGEM.md). Até lá, as famílias enviam pedidos que você aprova.`;
    $("#plt-pagamentos").innerHTML = pags.length ? `<thead><tr><th>Família</th><th>Plano</th><th>Valor</th><th>Forma</th><th>Vencimento</th><th>Pago em</th><th>Situação</th></tr></thead><tbody>` +
      pags.map(p => `<tr><td><b>${esc(p.familia)}</b></td><td>${esc(nomePlano[p.plano] || p.plano || "")}</td>
        <td>${Number(p.valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</td>
        <td>${p.forma === "PIX" ? "Pix" : p.forma === "CREDIT_CARD" ? "Cartão" : esc(p.forma || "")}</td>
        <td>${data(p.vencimento)}</td><td>${p.pago_em ? data(p.pago_em.slice(0, 10)) : "—"}</td>
        <td><span class="plt-selo ${(ST[p.status] || [""])[0]}">${(ST[p.status] || ["", p.status])[1]}</span></td></tr>`).join("") + "</tbody>"
      : `<tbody><tr><td class="dica">Nenhum pagamento ainda.</td></tr></tbody>`;
    const ped = dados.pedidos || [];
    $("#plt-pedidos-painel").hidden = !ped.length;
    $("#plt-pedidos").innerHTML = `<thead><tr><th>Família</th><th>Pediu</th><th>Plano hoje</th><th>Quem pediu</th><th>Quando</th><th></th></tr></thead><tbody>` +
      ped.map(p => `<tr><td><b>${esc(p.familia)}</b></td><td><b>${esc(nomePlano[p.plano] || p.plano)}</b></td>
        <td>${p.status_familia === "teste" ? "Em teste" : esc(nomePlano[p.plano_atual] || p.plano_atual)}</td>
        <td>${esc(p.pedido_por || "—")}</td><td>${data(p.criado_em.slice(0, 10))}</td>
        <td class="plt-acoes"><button type="button" class="btn btn-pequeno" data-plt-pedido="${p.id}" data-acao="aprovar">Aprovar</button>
          <button type="button" class="btn secundario btn-pequeno" data-plt-pedido="${p.id}" data-acao="recusar">Recusar</button></td></tr>`).join("") + "</tbody>";
  }

  document.addEventListener("click", async ev => {
    const pd = ev.target.closest("[data-plt-pedido]");
    if (pd) {
      pd.disabled = true;
      try {
        await api(`/api/plataforma/pedidos/${pd.dataset.pltPedido}`, { method: "POST", body: { acao: pd.dataset.acao } });
        toast(pd.dataset.acao === "aprovar" ? "Plano liberado para a família." : "Pedido recusado.");
        carregar();
      } catch (e) { pd.disabled = false; toast(e.message, true); }
      return;
    }
    const b = ev.target.closest("[data-plt-salvar]");
    if (!b) return;
    const tr = b.closest("tr"), v = n => tr.querySelector(`[name=${n}]`).value;
    try {
      await api(`/api/plataforma/familias/${tr.dataset.fid}`, { method: "PATCH",
        body: { plano: v("plano"), status: v("status"), teste_ate: v("teste_ate") } });
      toast("Família atualizada.");
      carregar();
    } catch (e) { toast(e.message, true); }
  });

  $("#plt-config").addEventListener("submit", async ev => {
    ev.preventDefault();
    const f = ev.target;
    try {
      await api("/api/plataforma/config", { method: "PUT",
        body: { cadastro_aberto: f.cadastro_aberto.checked, dias_teste: Number(f.dias_teste.value) } });
      toast("Configuração salva.");
    } catch (e) { toast(e.message, true); }
  });

  $("#plt-precos").addEventListener("submit", async ev => {
    ev.preventDefault();
    const f = ev.target, precos = {};
    for (const el of f.querySelectorAll("[name^=preco_]")) {
      const v = el.value.trim(), n = lerMoeda(v);
      if (v && isNaN(n)) return toast("Preço inválido.", true);
      precos[el.name.slice(6)] = v ? n : "";
    }
    try {
      await api("/api/plataforma/config", { method: "PUT", body: { precos, contato: f.contato.value } });
      toast("Preços e contato salvos.");
    } catch (e) { toast(e.message, true); }
  });

  window.ABAS_MODULOS = window.ABAS_MODULOS || {};
  window.ABAS_MODULOS.plataforma = carregar;
})();

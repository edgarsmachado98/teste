// Painel do dono da plataforma (modo multi-tenant): famílias, planos, teste e cadastro.
(() => {
  let dados = null;
  const STATUS = { teste: "Em teste", ativa: "Ativa", bloqueada: "Bloqueada" };
  const tamanho = b => b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
  const data = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "—";

  function situacao(f) {
    const s = f.situacao;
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
    ].map(([r, v]) => `<div class="card"><div class="rotulo">${r}</div><div class="valor">${v}</div></div>`).join("");
    const planos = dados.planos.map(p => [p.codigo, p.nome]);
    $("#plt-familias").innerHTML = `<thead><tr><th>Família</th><th>Contato</th><th>Desde</th><th>Situação</th>
      <th>Plano</th><th>Status</th><th>Teste até</th><th>Dados</th><th></th></tr></thead><tbody>` +
      fs.map(f => `<tr data-fid="${f.id}">
        <td><b>${esc(f.nome)}</b><span class="dica"> · ${f.usuarios} usuário${f.usuarios === 1 ? "" : "s"}</span></td>
        <td>${esc(f.email || "—")}</td>
        <td>${data(f.criado_em.slice(0, 10))}</td>
        <td>${situacao(f)}</td>
        <td><select name="plano">${planos.map(([c, n]) => `<option value="${c}" ${c === f.plano ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></td>
        <td><select name="status">${Object.entries(STATUS).map(([c, n]) => `<option value="${c}" ${c === f.status ? "selected" : ""}>${n}</option>`).join("")}</select></td>
        <td><input type="date" name="teste_ate" value="${f.teste_ate || ""}"></td>
        <td>${tamanho(f.tamanho)}</td>
        <td><button type="button" class="btn secundario btn-pequeno" data-plt-salvar>Salvar</button></td>
      </tr>`).join("") + "</tbody>";
    const form = $("#plt-config");
    form.cadastro_aberto.checked = dados.config.cadastro_aberto;
    form.dias_teste.value = dados.config.dias_teste;
  }

  document.addEventListener("click", async ev => {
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

  window.ABAS_MODULOS = window.ABAS_MODULOS || {};
  window.ABAS_MODULOS.plataforma = carregar;
})();

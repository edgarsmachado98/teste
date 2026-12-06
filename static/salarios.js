// Salários: renda fixa de cada pessoa da família e reajustes (módulo Planejamento financeiro).
(() => {
  if (!document.getElementById("tab-plan-salarios")) return;
  let dados = null;
  const dlg = $("#dlg-salario"), form = $("#form-salario");
  document.body.appendChild(dlg);  // abre mesmo com a aba oculta

  const nomeMes = (m, curto) => {
    const t = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1)
      .toLocaleDateString("pt-BR", curto ? { month: "short", year: "numeric" } : { month: "long", year: "numeric" });
    return t.replace(" de ", "/").replace(".", "");
  };
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const iniciais = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0].toUpperCase()).join("");
  const somarMes = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };

  async function carregar() {
    try { dados = await api("/api/plan/salarios"); } catch (e) { return toast(e.message, true); }
    render();
  }

  function render() {
    const total = dados.pessoas.reduce((s, p) => s + p.total, 0);
    $("#sal-total").innerHTML = `<span>Renda fixa da família por mês</span><strong>${brl.format(total)}</strong>`;
    $("#sal-pessoas").innerHTML = dados.pessoas.map(p => `
      <article class="painel sal-pessoa">
        <header>
          <span class="sal-avatar" aria-hidden="true">${esc(iniciais(p.nome))}</span>
          <div><h3>${esc(p.nome)}</h3><small>${p.rendas.length ? `${p.rendas.length} renda${p.rendas.length > 1 ? "s" : ""} fixa${p.rendas.length > 1 ? "s" : ""}` : "sem renda fixa"}</small></div>
          <strong class="sal-soma">${brl.format(p.total)}<small>por mês</small></strong>
        </header>
        ${p.rendas.length ? `<ul class="sal-lista">${p.rendas.map(r => itemRenda(r, p)).join("")}</ul>`
          : `<p class="sal-vazio">Nenhum salário cadastrado para ${esc(p.nome.split(" ")[0])}.</p>`}
        ${p.editar ? `<button type="button" class="secundario btn-pequeno" data-sal-novo="${p.id}">+ Cadastrar salário</button>` : ""}
      </article>`).join("");
  }

  function itemRenda(r, p) {
    // valor deste mês em destaque; se já houver reajuste programado, mostra a partir de quando
    const atual = r.valor_mes ?? r.valor;
    const diferente = Math.abs(atual - r.valor) > 0.004;
    const programado = r.historico.find(h => !h.so_no_mes && h.mes > dados.mes_atual);
    const hist = r.historico.slice(0, 3).map((h, i) => `<li><span>${nomeMes(h.mes, true)}: ${brl.format(h.valor_anterior)} → <b>${brl.format(h.valor)}</b>${h.so_no_mes ? " <em>só nesse mês</em>" : ""}</span>${i === 0 && p.editar
      ? `<button type="button" class="link acao" data-sal-desfazer="${h.id}" title="Volta os meses afetados ao valor anterior">desfazer</button>` : ""}</li>`).join("");
    return `<li class="sal-item">
      <div class="sal-linha">
        <div><strong>${esc(r.descricao)}</strong>
          <small>dia ${r.dia}${r.futura ? ` · começa em ${nomeMes(r.inicio)}` : ""}${r.valor_bruto ? ` · bruto ${brl.format(r.valor_bruto)}` : ""}${r.fim ? ` · até ${nomeMes(r.fim)}` : ""}</small></div>
        <div class="sal-valor"><strong>${brl.format(r.futura ? r.valor : atual)}</strong>${diferente && !r.futura
          ? `<small>${brl.format(r.valor)} ${programado ? `a partir de ${nomeMes(programado.mes, true)}` : "nos próximos meses"}</small>` : ""}</div>
      </div>
      ${hist ? `<ul class="sal-hist">${hist}</ul>` : ""}
      ${p.editar ? `<div class="sal-acoes">
        <button type="button" class="link acao" data-sal-reajustar="${r.id}">Reajustar</button>
        <button type="button" class="link" data-sal-editar="${r.id}">Editar</button>
        <button type="button" class="link" data-sal-encerrar="${r.id}">Encerrar</button>
        <button type="button" class="link perigo" data-sal-excluir="${r.id}">Excluir</button>
      </div>` : ""}
    </li>`;
  }

  function abrir(modo, pessoa, renda) {
    form.reset();
    form.dataset.modo = modo;
    form.classList.toggle("modo-novo", modo === "novo");
    form.rid.value = renda?.id || "";
    form.carteira_id.value = pessoa.id;
    form.mes.value = modo === "novo" ? dados.mes_atual : (renda.inicio > dados.mes_atual ? renda.inicio : dados.mes_atual);
    form.todo_mes.checked = true;
    if (modo === "novo") {
      $("#sal-titulo").textContent = `Cadastrar salário · ${pessoa.nome.split(" ")[0]}`;
      $("#sal-sub").textContent = "Entra em Receitas e despesas todo mês, a partir do mês escolhido.";
      form.descricao.value = "Salário";
      form.dia.value = 5;
      document.querySelector("[data-rotulo-mes]").textContent = "Primeiro mês";
    } else {
      $("#sal-titulo").textContent = `Reajustar · ${renda.descricao}`;
      $("#sal-sub").textContent = `${pessoa.nome} · hoje ${brl.format(renda.valor)} por mês`;
      form.valor.value = fmtMoeda(renda.valor);
      form.valor_bruto.value = renda.valor_bruto ? fmtMoeda(renda.valor_bruto) : "";
      form.mes.min = renda.inicio;
      if (renda.fim) form.mes.max = renda.fim; else form.mes.removeAttribute("max");
      document.querySelector("[data-rotulo-mes]").textContent = "A partir de";
    }
    form._renda = renda || null;
    previa();
    dlg.showModal();
    setTimeout(() => form.valor.select(), 50);
  }

  function previa() {
    const r = form._renda, v = lerMoeda(form.valor.value), m = form.mes.value, el = $("#sal-previa");
    if (!r || isNaN(v) || !m) { el.textContent = ""; return; }
    const dif = v - r.valor, pctTxt = r.valor ? ` (${dif >= 0 ? "+" : ""}${(dif / r.valor * 100).toFixed(1).replace(".", ",")}%)` : "";
    el.innerHTML = form.todo_mes.checked
      ? `De <b>${brl.format(r.valor)}</b> para <b>${brl.format(v)}</b>${pctTxt} a partir de ${nomeMes(m)}. ` +
        `${cap(nomeMes(somarMes(m, 1)))} em diante também ${brl.format(v)}; os meses antes de ${nomeMes(m, true)} não mudam.`
      : `Só ${nomeMes(m)} fica com <b>${brl.format(v)}</b>. ${cap(nomeMes(somarMes(m, 1)))} em diante continua com ${brl.format(r.valor)}.`;
  }
  form.addEventListener("input", previa);
  form.addEventListener("change", previa);

  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    const d = formDados(form);
    if (isNaN(d.valor) || d.valor === "" || d.valor <= 0) return toast("Informe o valor líquido.", true);
    $("#sal-salvar").disabled = true;
    try {
      if (form.dataset.modo === "novo") {
        await api("/api/plan/salarios", { method: "POST", body: { carteira_id: d.carteira_id, descricao: d.descricao,
          valor: d.valor, valor_bruto: d.valor_bruto, dia: d.dia, inicio: d.mes } });
        toast("Salário cadastrado: entra todo mês em Receitas e despesas.");
      } else {
        const r = await api(`/api/plan/salarios/${d.rid}/reajuste`, { method: "POST",
          body: { valor: d.valor, valor_bruto: d.valor_bruto, mes: d.mes, todo_mes: d.todo_mes } });
        toast(r.todo_mes ? `Salário atualizado a partir de ${nomeMes(d.mes)}; a previsão dos próximos meses foi ajustada.`
          : `Valor de ${nomeMes(d.mes)} atualizado.`);
      }
      dlg.close();
      carregar();
    } catch (e) { toast(e.message, true); }
    finally { $("#sal-salvar").disabled = false; }
  });

  // ---- editar, encerrar, excluir e desfazer reajuste ----
  const dlgA = $("#dlg-sal-acao"), formA = $("#form-sal-acao");
  document.body.appendChild(dlgA);
  let acaoAtual = null;

  function acao(tipo, renda, pessoa) {
    acaoAtual = { tipo, renda };
    formA.reset();
    formA.dataset.tipo = tipo;
    const primeiro = pessoa.nome.split(" ")[0];
    const titulos = { editar: `Editar · ${renda.descricao}`, encerrar: `Encerrar · ${renda.descricao}`,
      excluir: `Excluir · ${renda.descricao}` };
    $("#sal-acao-titulo").textContent = titulos[tipo];
    const n = renda.meses_lancados;
    $("#sal-acao-texto").innerHTML = {
      editar: `Corrige o nome e o dia do pagamento. O nome muda em todos os meses; o dia, a partir de ${nomeMes(dados.mes_atual)}. Para mudar o valor, use Reajustar.`,
      encerrar: `${esc(primeiro)} deixou de receber? Os meses até o escolhido ficam como estão (entram na renda); depois dele, ` +
        `o salário sai de Receitas e despesas e da previsão.`,
      excluir: `Apaga <b>${esc(renda.descricao)}</b> de ${esc(primeiro)} e ${n ? `os <b>${n} ${n === 1 ? "mês já lançado" : "meses já lançados"}</b>` : "a previsão"}, ` +
        `inclusive os já recebidos. Use quando foi cadastrado por engano ou em dobro. Se ${esc(primeiro)} só deixou de receber, use <b>Encerrar</b>.`,
    }[tipo];
    formA.descricao.value = renda.descricao;
    formA.dia.value = renda.dia;
    formA.ultimo.value = dados.mes_atual;
    formA.ultimo.min = renda.inicio;
    const btn = $("#sal-acao-ok");
    btn.textContent = { editar: "Salvar", encerrar: "Encerrar", excluir: "Excluir de vez" }[tipo];
    btn.classList.toggle("perigo", tipo === "excluir");
    dlgA.showModal();
  }

  formA.addEventListener("submit", async ev => {
    ev.preventDefault();
    const { tipo, renda } = acaoAtual;
    $("#sal-acao-ok").disabled = true;
    try {
      if (tipo === "editar") {
        await api(`/api/plan/salarios/${renda.id}`, { method: "PUT", body: { descricao: formA.descricao.value, dia: formA.dia.value } });
        toast("Salário atualizado.");
      } else if (tipo === "encerrar") {
        await api(`/api/plan/recorrencias/${renda.id}?ultimo=${formA.ultimo.value}`, { method: "DELETE" });
        toast(`Encerrado: ${renda.descricao} conta até ${nomeMes(formA.ultimo.value)}.`);
      } else {
        const r = await api(`/api/plan/recorrencias/${renda.id}?tudo=1`, { method: "DELETE" });
        toast(`${renda.descricao} excluído${r.removidos ? ` (${r.removidos} ${r.removidos === 1 ? "mês" : "meses"})` : ""}.`);
      }
      dlgA.close();
      carregar();
    } catch (e) { toast(e.message, true); }
    finally { $("#sal-acao-ok").disabled = false; }
  });
  dlgA.addEventListener("click", ev => { if (ev.target.closest("[data-fechar-acao]") || ev.target === dlgA) dlgA.close(); });

  dlg.addEventListener("click", ev => { if (ev.target.closest("[data-fechar-salario]") || ev.target === dlg) dlg.close(); });
  $("#sal-pessoas").addEventListener("click", ev => {
    const novo = ev.target.closest("[data-sal-novo]"), aj = ev.target.closest("[data-sal-reajustar]");
    if (novo) abrir("novo", dados.pessoas.find(p => String(p.id) === novo.dataset.salNovo));
    const outra = ev.target.closest("[data-sal-editar],[data-sal-encerrar],[data-sal-excluir]");
    if (outra) {
      const id = outra.dataset.salEditar || outra.dataset.salEncerrar || outra.dataset.salExcluir;
      const p = dados.pessoas.find(x => x.rendas.some(r => String(r.id) === id));
      const tipo = outra.dataset.salEditar ? "editar" : outra.dataset.salEncerrar ? "encerrar" : "excluir";
      return acao(tipo, p.rendas.find(r => String(r.id) === id), p);
    }
    const desf = ev.target.closest("[data-sal-desfazer]");
    if (desf) {
      if (!confirm("Desfazer este reajuste? Os meses afetados voltam ao valor anterior.")) return;
      api(`/api/plan/salarios/reajustes/${desf.dataset.salDesfazer}`, { method: "DELETE" })
        .then(() => { toast("Reajuste desfeito."); carregar(); }).catch(e => toast(e.message, true));
      return;
    }
    if (aj) {
      const p = dados.pessoas.find(x => x.rendas.some(r => String(r.id) === aj.dataset.salReajustar));
      abrir("reajuste", p, p.rendas.find(r => String(r.id) === aj.dataset.salReajustar));
    }
  });

  window.ABAS_MODULOS = { ...(window.ABAS_MODULOS || {}), "plan-salarios": carregar };
})();

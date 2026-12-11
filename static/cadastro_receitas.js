// Prospera · cadastro guiado das receitas (primeiro acesso). Opcional: a família pode escolher
// cadastrar manualmente na aba Salários, ou deixar para depois.
(() => {
  const dlg = document.querySelector("#dlg-receitas");
  if (!dlg || document.querySelector(".tela-bloqueio")) return;

  const PARENTESCO = { titular: "Titular", conjuge: "Cônjuge", filho: "Filho(a)", pai_mae: "Pai / mãe", outro: "Outro" };
  const OUTROS_TIPOS = [
    ["prolabore", "Pró-labore"], ["freelance", "Trabalho autônomo"], ["aluguel", "Aluguel recebido"],
    ["aposentadoria", "Aposentadoria / pensão"], ["auxilio", "Auxílio / benefício"], ["outra", "Outra"],
  ];
  const NOME_TIPO = Object.fromEntries([["salario", "Salário"], ["adiantamento", "Adiantamento"], ...OUTROS_TIPOS]);
  const moeda = v => (v === "" || v == null || isNaN(v)) ? "" : fmtMoeda(v);
  const reais = v => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const ESCONDER_SESSAO = "prospera-receitas-depois";

  let info = null;   // GET /api/plan/primeiro-acesso
  let st = null;     // estado do assistente

  function novoEstado() {
    return {
      passo: "escolha", atual: 0, inicio: info.mes_atual,
      pessoas: info.pessoas.map(p => ({ id: p.id, nome: p.nome, parentesco: p.parentesco, minha: p.minha,
        marcada: true, salario: { tem: true, valor: "", bruto: "", dia: 5 },
        adiantamento: { tem: false, valor: "", dia: 20 }, outras: [] })),
    };
  }
  const marcadas = () => st.pessoas.filter(p => p.marcada);

  // ---------------------------------------------------------------- telas
  const progresso = etapa => {
    const etapas = ["Quem recebe", "Receitas", "Revisão"];
    return `<ol class="rc-progresso">${etapas.map((e, i) =>
      `<li class="${i < etapa ? "feito" : i === etapa ? "atual" : ""}"><i>${i < etapa ? "✓" : i + 1}</i>${e}</li>`).join("")}</ol>`;
  };

  function telaEscolha() {
    return `
      <div class="rc-cabeca">
        <p class="bv-sobre">Primeiro passo</p>
        <h2 id="rc-titulo">Vamos cadastrar as receitas da família?</h2>
        <p class="bv-lead">Com o salário e as outras receitas cadastradas, a Prospera já mostra quanto sobra no mês,
          divide as contas da família e acompanha o orçamento. Escolha como prefere fazer:</p>
      </div>
      <div class="rc-opcoes">
        <button type="button" class="rc-opcao destaque" data-rc="guiado">
          <span class="rc-fita">Recomendado</span>
          <span class="rc-op-ic">✦</span>
          <b>Cadastro guiado</b>
          <span>Respondemos juntos: quem recebe, quanto e em que dia. Leva uns 2 minutos.</span>
        </button>
        <button type="button" class="rc-opcao" data-rc="manual">
          <span class="rc-op-ic">✎</span>
          <b>Cadastrar manualmente</b>
          <span>Abre a aba Salários para você cadastrar cada receita do seu jeito.</span>
        </button>
      </div>
      <div class="rc-rodape"><button type="button" class="rc-link" data-rc="depois">Agora não</button></div>`;
  }

  function telaPessoas() {
    const lista = st.pessoas.map((p, i) => `
      <label class="rc-pessoa">
        <input type="checkbox" data-rc-marca="${i}" ${p.marcada ? "checked" : ""}>
        <span class="avatar-mini">${esc((p.nome || "?").slice(0, 1).toUpperCase())}</span>
        <span><b>${esc(p.nome)}</b><small>${PARENTESCO[p.parentesco] || ""}${p.minha ? " · você" : ""}${p.novo ? " · novo" : ""}</small></span>
      </label>`).join("");
    const adicionar = info.pode_adicionar ? `
      <form class="rc-add" data-rc-form="add" autocomplete="off">
        <label>Nome <input name="nome" maxlength="60" placeholder="Ex.: Maria" required></label>
        <label>Parentesco <select name="parentesco">${Object.entries(PARENTESCO).filter(([c]) => c !== "titular")
          .map(([c, n]) => `<option value="${c}">${n}</option>`).join("")}</select></label>
        <button type="submit" class="btn secundario">Adicionar pessoa</button>
      </form>` : "";
    return `
      ${progresso(0)}
      <div class="rc-cabeca">
        <h2 id="rc-titulo">Quem recebe renda na família?</h2>
        <p class="bv-lead">Marque quem tem salário ou outra receita que se repete todo mês. Filhos sem renda não precisam entrar.</p>
      </div>
      <div class="rc-corpo">
        <div class="rc-pessoas">${lista}</div>
        ${adicionar}
      </div>
      <div class="rc-rodape">
        <button type="button" class="btn secundario" data-rc="voltar">Voltar</button>
        <button type="button" class="btn" data-rc="proximo">Próximo</button>
      </div>`;
  }

  function linhaOutra(o, j) {
    return `<div class="rc-outra" data-rc-outra="${j}">
      <label>Tipo <select data-campo="tipo">${OUTROS_TIPOS.map(([c, n]) => `<option value="${c}" ${c === o.tipo ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label class="rc-desc">Descrição <input data-campo="descricao" maxlength="120" value="${esc(o.descricao)}" placeholder="${esc(NOME_TIPO[o.tipo])}"></label>
      <label>Valor por mês <span class="campo-moeda"><em>R$</em><input data-campo="valor" data-moeda inputmode="decimal" value="${moeda(o.valor)}" placeholder="0,00"></span></label>
      <label class="rc-dia">Dia <input data-campo="dia" type="number" min="1" max="31" value="${o.dia}"></label>
      <button type="button" class="btn-icone rc-remover" data-rc-remover="${j}" title="Remover" aria-label="Remover">×</button>
    </div>`;
  }

  function telaPessoa() {
    const lista = marcadas(), p = lista[st.atual];
    const s = p.salario, a = p.adiantamento;
    return `
      ${progresso(1)}
      <div class="rc-cabeca">
        <p class="bv-sobre">${lista.length > 1 ? `Pessoa ${st.atual + 1} de ${lista.length}` : "Receitas"}</p>
        <h2 id="rc-titulo">Quanto ${esc(p.minha ? "você recebe" : `${p.nome} recebe`)} por mês?</h2>
      </div>
      <form class="rc-corpo" data-rc-form="pessoa" autocomplete="off">
        <section class="rc-bloco">
          <label class="linha-interruptor"><span><strong>Salário</strong><small>Carteira assinada, servidor, estágio…</small></span>
            <span class="interruptor"><input type="checkbox" data-campo="salario.tem" ${s.tem ? "checked" : ""}><span></span></span></label>
          <div class="rc-campos" ${s.tem ? "" : "hidden"}>
            <label><span>Valor líquido <small class="dica">(o que cai na conta)</small></span> <span class="campo-moeda"><em>R$</em><input data-campo="salario.valor" data-moeda inputmode="decimal" value="${moeda(s.valor)}" placeholder="0,00"></span></label>
            <label><span>Valor bruto <small class="dica">(opcional)</small></span> <span class="campo-moeda"><em>R$</em><input data-campo="salario.bruto" data-moeda inputmode="decimal" value="${moeda(s.bruto)}" placeholder="0,00"></span></label>
            <label class="rc-dia">Dia do pagamento <input data-campo="salario.dia" type="number" min="1" max="31" value="${s.dia}"></label>
          </div>
        </section>
        <section class="rc-bloco">
          <label class="linha-interruptor"><span><strong>Adiantamento (vale)</strong><small>Parte do salário paga no meio do mês</small></span>
            <span class="interruptor"><input type="checkbox" data-campo="adiantamento.tem" ${a.tem ? "checked" : ""}><span></span></span></label>
          <div class="rc-campos" ${a.tem ? "" : "hidden"}>
            <label>Valor <span class="campo-moeda"><em>R$</em><input data-campo="adiantamento.valor" data-moeda inputmode="decimal" value="${moeda(a.valor)}" placeholder="0,00"></span></label>
            <label class="rc-dia">Dia <input data-campo="adiantamento.dia" type="number" min="1" max="31" value="${a.dia}"></label>
            <p class="dica rc-nota">No salário, informe só o que cai no dia do pagamento (sem o adiantamento).</p>
          </div>
        </section>
        <section class="rc-bloco">
          <div class="rc-bloco-topo"><span><strong>Outras receitas fixas</strong><small>Pró-labore, aluguel, pensão, trabalho autônomo…</small></span></div>
          ${p.outras.map(linhaOutra).join("")}
          <button type="button" class="btn secundario btn-pequeno" data-rc="outra">+ Adicionar receita fixa</button>
        </section>
        <p class="erro-login" data-rc-erro role="alert"></p>
      </form>
      <div class="rc-rodape">
        <button type="button" class="btn secundario" data-rc="voltar">Voltar</button>
        <button type="button" class="btn" data-rc="proximo">${st.atual + 1 < lista.length ? "Próxima pessoa" : "Revisar"}</button>
      </div>`;
  }

  function itensDe(p) {
    const itens = [];
    if (p.salario.tem && p.salario.valor > 0)
      itens.push({ tipo: "salario", descricao: "Salário", valor: p.salario.valor, valor_bruto: p.salario.bruto || "", dia: p.salario.dia });
    if (p.adiantamento.tem && p.adiantamento.valor > 0)
      itens.push({ tipo: "adiantamento", descricao: "Adiantamento", valor: p.adiantamento.valor, dia: p.adiantamento.dia });
    p.outras.filter(o => o.valor > 0).forEach(o =>
      itens.push({ tipo: o.tipo, descricao: o.descricao || NOME_TIPO[o.tipo], valor: o.valor, dia: o.dia }));
    return itens;
  }

  function telaRevisao() {
    const grupos = marcadas().map(p => ({ p, itens: itensDe(p) })).filter(g => g.itens.length);
    const total = grupos.reduce((s, g) => s + g.itens.reduce((t, i) => t + i.valor, 0), 0);
    return `
      ${progresso(2)}
      <div class="rc-cabeca">
        <h2 id="rc-titulo">Confira as receitas da família</h2>
        <p class="bv-lead">Elas entram todo mês automaticamente. Para mudar um valor depois, use <b>Reajustar</b> na aba Salários.</p>
      </div>
      <div class="rc-corpo">
        ${grupos.length ? grupos.map(g => `
          <div class="rc-revisao">
            <b>${esc(g.p.nome)}</b>
            ${g.itens.map(i => `<div class="rc-rev-linha"><span>${esc(i.descricao)}<small>todo dia ${i.dia}</small></span><b>${reais(i.valor)}</b></div>`).join("")}
          </div>`).join("") : `<p class="dica">Nenhuma receita informada. Volte e preencha pelo menos um valor.</p>`}
        <div class="rc-total"><span>Renda fixa da família por mês</span><b>${reais(total)}</b></div>
        <label class="rc-inicio">As receitas valem a partir de <input type="month" data-rc-inicio value="${st.inicio}"></label>
        <p class="erro-login" data-rc-erro role="alert"></p>
      </div>
      <div class="rc-rodape">
        <button type="button" class="btn secundario" data-rc="voltar">Voltar</button>
        <button type="button" class="btn" data-rc="salvar" ${grupos.length ? "" : "disabled"}>Salvar receitas</button>
      </div>`;
  }

  function telaPronto(r) {
    return `
      <div class="rc-cabeca rc-pronto">
        <span class="rc-check" aria-hidden="true">✓</span>
        <h2 id="rc-titulo">Receitas cadastradas!</h2>
        <p class="bv-lead">A renda fixa da família é de <b>${reais(r.total_mensal)}</b> por mês
          (${r.criadas} receita${r.criadas === 1 ? "" : "s"}). O próximo passo é ver para onde o dinheiro vai.</p>
      </div>
      <div class="rc-proximos">
        <button type="button" class="rc-opcao" data-rc-ir="plan-orcamento"><b>Montar o orçamento</b><span>Quanto gastar com mercado, casa, lazer…</span></button>
        <button type="button" class="rc-opcao" data-rc-ir="plan-cartoes"><b>Importar a fatura do cartão</b><span>PDF ou OFX do banco</span></button>
        <button type="button" class="rc-opcao" data-rc-ir="plan-salarios"><b>Ver na aba Salários</b><span>Reajustes e histórico de cada pessoa</span></button>
      </div>
      <div class="rc-rodape"><span></span><button type="button" class="btn" data-rc-ir="inicio">Ir para o Início</button></div>`;
  }

  function render(extra) {
    const telas = { escolha: telaEscolha, pessoas: telaPessoas, pessoa: telaPessoa, revisao: telaRevisao, pronto: () => telaPronto(extra) };
    dlg.innerHTML = `<div class="rc-caixa">${telas[st.passo]()}</div>`;
    dlg.querySelector(".rc-caixa").scrollTop = 0;
  }

  // ---------------------------------------------------------------- leitura dos campos
  function lerPessoa() {
    const form = dlg.querySelector('[data-rc-form="pessoa"]');
    if (!form) return;
    const p = marcadas()[st.atual];
    form.querySelectorAll("[data-campo]").forEach(el => {
      if (el.closest("[data-rc-outra]")) return;
      const [grupo, campo] = el.dataset.campo.split(".");
      p[grupo][campo] = el.type === "checkbox" ? el.checked : el.matches("[data-moeda]") ? lerMoeda(el.value) : Number(el.value) || "";
    });
    form.querySelectorAll("[data-rc-outra]").forEach(linha => {
      const o = p.outras[Number(linha.dataset.rcOutra)];
      linha.querySelectorAll("[data-campo]").forEach(el => {
        const c = el.dataset.campo;
        o[c] = c === "valor" ? lerMoeda(el.value) : c === "dia" ? Number(el.value) || 10 : el.value.trim();
      });
    });
  }

  function validarPessoa() {
    const p = marcadas()[st.atual];
    const ruim = v => !(v > 0);
    const dia = d => d >= 1 && d <= 31;
    if (p.salario.tem && ruim(p.salario.valor)) return "Informe o valor líquido do salário (ou desligue “Salário”).";
    if (p.salario.tem && p.salario.bruto && p.salario.bruto < p.salario.valor) return "O bruto deve ser maior ou igual ao líquido.";
    if (p.salario.tem && !dia(p.salario.dia)) return "O dia do pagamento deve ser de 1 a 31.";
    if (p.adiantamento.tem && (ruim(p.adiantamento.valor) || !dia(p.adiantamento.dia))) return "Informe o valor e o dia do adiantamento.";
    if (p.outras.some(o => ruim(o.valor) || !dia(o.dia))) return "Preencha o valor e o dia de cada receita fixa (ou remova a linha).";
    return "";
  }

  // ---------------------------------------------------------------- ações
  async function escolher(estado) {
    try { await api("/api/plan/primeiro-acesso", { method: "PUT", body: { estado } }); } catch (e) { /* não impede */ }
  }

  function ir(aba) {
    dlg.close();
    if (aba !== "inicio") document.querySelector(`nav button[data-tab="${aba}"]`)?.click();
    else document.querySelector('nav button[data-tab="inicio"]')?.click();
  }

  async function salvar() {
    const erroEl = dlg.querySelector("[data-rc-erro]"), botao = dlg.querySelector('[data-rc="salvar"]');
    st.inicio = dlg.querySelector("[data-rc-inicio]").value || info.mes_atual;
    const pessoas = marcadas().map(p => ({
      ...(p.novo ? { novo: { nome: p.nome, parentesco: p.parentesco } } : { carteira_id: p.id }),
      receitas: itensDe(p),
    })).filter(p => p.receitas.length);
    botao.disabled = true;
    try {
      const r = await api("/api/plan/receitas/guiado", { method: "POST", body: { inicio: st.inicio, pessoas } });
      st.passo = "pronto";
      render(r);
      document.dispatchEvent(new CustomEvent("receitas-cadastradas"));
    } catch (e) {
      erroEl.textContent = e.message;
      botao.disabled = false;
    }
  }

  dlg.addEventListener("click", async ev => {
    const b = ev.target.closest("[data-rc], [data-rc-ir], [data-rc-remover]");
    if (!b) return;
    if (b.dataset.rcIr) return ir(b.dataset.rcIr);
    if (b.dataset.rcRemover !== undefined) {
      lerPessoa();
      marcadas()[st.atual].outras.splice(Number(b.dataset.rcRemover), 1);
      return render();
    }
    const acao = b.dataset.rc;
    if (acao === "guiado") { st.passo = "pessoas"; return render(); }
    if (acao === "manual") { await escolher("manual"); return ir("plan-salarios"); }
    if (acao === "depois") {
      try { sessionStorage.setItem(ESCONDER_SESSAO, "1"); } catch (e) {}
      await escolher("depois");
      return dlg.close();
    }
    if (acao === "outra") {
      lerPessoa();
      marcadas()[st.atual].outras.push({ tipo: "prolabore", descricao: "", valor: "", dia: 10 });
      render();
      dlg.querySelector("[data-rc-outra]:last-of-type select")?.focus();
      return;
    }
    if (acao === "salvar") return salvar();
    if (acao === "voltar") {
      if (st.passo === "pessoas") st.passo = "escolha";
      else if (st.passo === "pessoa") { lerPessoa(); if (st.atual > 0) st.atual--; else st.passo = "pessoas"; }
      else if (st.passo === "revisao") { st.passo = "pessoa"; st.atual = marcadas().length - 1; }
      return render();
    }
    if (acao === "proximo") {
      if (st.passo === "pessoas") {
        if (!marcadas().length) return toast("Marque pelo menos uma pessoa.", true);
        st.passo = "pessoa"; st.atual = 0;
      } else if (st.passo === "pessoa") {
        lerPessoa();
        const msg = validarPessoa();
        if (msg) { dlg.querySelector("[data-rc-erro]").textContent = msg; return; }
        if (st.atual + 1 < marcadas().length) st.atual++;
        else st.passo = "revisao";
      }
      return render();
    }
  });

  dlg.addEventListener("change", ev => {
    const el = ev.target;
    if (el.dataset.rcMarca !== undefined) st.pessoas[Number(el.dataset.rcMarca)].marcada = el.checked;
    if (el.dataset.campo?.endsWith(".tem")) el.closest(".rc-bloco").querySelector(".rc-campos").hidden = !el.checked;
    if (el.closest("[data-rc-outra]") && el.dataset.campo === "tipo") {
      el.closest("[data-rc-outra]").querySelector('[data-campo="descricao"]').placeholder = NOME_TIPO[el.value];
    }
  });

  dlg.addEventListener("submit", ev => {
    ev.preventDefault();
    if (ev.target.dataset.rcForm !== "add") return;
    const f = ev.target, nome = f.nome.value.trim();
    if (!nome) return;
    st.pessoas.push({ novo: true, nome, parentesco: f.parentesco.value, marcada: true,
      salario: { tem: true, valor: "", bruto: "", dia: 5 }, adiantamento: { tem: false, valor: "", dia: 20 }, outras: [] });
    render();
  });

  // fechar com Esc (ou clicando fora) vale como "Agora não" até o próximo login
  dlg.addEventListener("close", () => {
    if (st && st.passo !== "pronto") { try { sessionStorage.setItem(ESCONDER_SESSAO, "1"); } catch (e) {} }
  });

  // ---------------------------------------------------------------- abrir
  async function carregar() {
    info = await api("/api/plan/primeiro-acesso");
    return info;
  }

  window.abrirCadastroReceitas = async (direto = true) => {
    try { await carregar(); } catch (e) { return toast(e.message, true); }
    if (!info.pessoas.length) return toast("Você tem acesso somente de visualização.", true);
    st = novoEstado();
    if (direto) st.passo = "pessoas";
    render();
    dlg.showModal();
  };

  // primeiro acesso: oferece quando a família ainda não tem receitas e não escolheu o que fazer
  async function oferecer() {
    try { if (sessionStorage.getItem(ESCONDER_SESSAO)) return; } catch (e) {}
    try { await carregar(); } catch (e) { return; }
    if (info.receitas_fixas > 0 || info.estado === "guiado" || info.estado === "manual" || !info.pessoas.length) return;
    st = novoEstado();
    render();
    dlg.showModal();
  }

  const boasVindas = document.querySelector("#dlg-boas-vindas");
  if (boasVindas?.open) {
    document.addEventListener("boas-vindas-fechada", ev => { if (!ev.detail?.passo) oferecer(); }, { once: true });
  } else {
    setTimeout(oferecer, 600);
  }
  document.addEventListener("click", ev => { if (ev.target.closest("[data-abrir-receitas]")) window.abrirCadastroReceitas(true); });
})();

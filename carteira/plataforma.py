"""Multi-tenant: várias famílias (clientes) no mesmo servidor, cada uma com o próprio banco.

Um banco central (plataforma.db) guarda só o cadastro das famílias, o plano de cada uma e qual
família é dona de cada e-mail de login. Os dados financeiros de cada família ficam num arquivo
separado (familias/fN.db), com o mesmo esquema do sistema de uma família só. Assim um erro de
consulta nunca mostra dados de outra família, e a cópia de segurança, a exportação e a exclusão
de um cliente são feitas por arquivo.

Ligado com PROSPERA_MULTI=1. Sem ele, o sistema funciona como antes (um banco, uma família).
"""
import datetime as dt
import os
import sqlite3

ESQUEMA = """
CREATE TABLE IF NOT EXISTS familias (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    nome       TEXT NOT NULL,
    plano      TEXT NOT NULL DEFAULT 'completo',
    status     TEXT NOT NULL DEFAULT 'teste' CHECK (status IN ('teste', 'ativa', 'bloqueada')),
    teste_ate  TEXT,                      -- AAAA-MM-DD: último dia do período de teste
    arquivo    TEXT NOT NULL UNIQUE,      -- banco da família, relativo à pasta de dados
    criado_em  TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
-- e-mail de login -> família (o mesmo e-mail não pode estar em duas famílias)
CREATE TABLE IF NOT EXISTS contas (
    email      TEXT PRIMARY KEY,
    familia_id INTEGER NOT NULL REFERENCES familias(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS config (
    chave TEXT PRIMARY KEY,
    valor TEXT
);
-- pedido de troca de plano feito pela família (o dono da plataforma aprova ou recusa)
CREATE TABLE IF NOT EXISTS pedidos (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    familia_id  INTEGER NOT NULL REFERENCES familias(id) ON DELETE CASCADE,
    plano       TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aprovado', 'recusado', 'cancelado')),
    pedido_por  TEXT,
    criado_em   TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    resolvido_em TEXT
);
-- assinatura no intermediador de pagamento (Asaas): qual família e qual plano
CREATE TABLE IF NOT EXISTS assinaturas_gateway (
    id          TEXT PRIMARY KEY,               -- sub_...
    familia_id  INTEGER NOT NULL REFERENCES familias(id) ON DELETE CASCADE,
    plano       TEXT NOT NULL,
    forma       TEXT NOT NULL,                  -- PIX | CREDIT_CARD
    valor       REAL NOT NULL,
    ativa       INTEGER NOT NULL DEFAULT 1,
    criado_em   TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
-- cada mensalidade cobrada (espelho do intermediador)
CREATE TABLE IF NOT EXISTS pagamentos (
    id          TEXT PRIMARY KEY,               -- pay_...
    familia_id  INTEGER NOT NULL REFERENCES familias(id) ON DELETE CASCADE,
    assinatura  TEXT,
    plano       TEXT,
    valor       REAL NOT NULL,
    forma       TEXT,
    status      TEXT NOT NULL,                  -- PENDING, RECEIVED, CONFIRMED, OVERDUE, REFUNDED...
    vencimento  TEXT,
    pago_em     TEXT,
    fatura_url  TEXT,
    atualizado_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
-- avisos (webhooks) já processados: o intermediador pode reenviar o mesmo aviso
CREATE TABLE IF NOT EXISTS eventos_gateway (
    id          TEXT PRIMARY KEY,
    recebido_em TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
"""

# colunas acrescentadas depois da primeira versão (bancos antigos ganham na abertura)
COLUNAS_FAMILIAS = {"pago_ate": "TEXT", "cliente_gateway": "TEXT"}
PAGO = ("RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH")


def somar_mes(iso, meses=1):
    """AAAA-MM-DD + n meses (dia 31 vira o último dia do mês)."""
    d = dt.date.fromisoformat(iso)
    m = d.month - 1 + meses
    ano, mes = d.year + m // 12, m % 12 + 1
    import calendar
    return dt.date(ano, mes, min(d.day, calendar.monthrange(ano, mes)[1])).isoformat()


def tolerancia_dias():
    try:
        return max(0, int(os.environ.get("PROSPERA_TOLERANCIA_DIAS", "5")))
    except ValueError:
        return 5

PLANOS = {
    "essencial": {"nome": "Essencial", "modulos": [], "descricao": "Investimentos, proventos e Imposto de Renda"},
    "familia": {"nome": "Família", "modulos": ["planejamento"], "descricao": "Essencial + orçamento, salários, cartões e metas"},
    "completo": {"nome": "Família Completo", "modulos": ["planejamento", "compras"],
                 "descricao": "Família + lista de compras pelo menor preço das notas fiscais"},
}
# o que cada módulo traz (para a aba Planos)
RECURSOS = {
    "investimentos": ["Patrimônio e rentabilidade (CDI, IPCA, Ibovespa)", "Metas por classe e sugestão do próximo aporte",
                      "Proventos e meta de renda mensal", "Renda fixa e Tesouro Direto",
                      "Imposto de Renda: DARF e declaração", "Importação da B3"],
    "planejamento": ["Receitas e despesas da família", "Orçamento por categoria", "Salários e reajustes",
                     "Cartões: fatura em PDF ou OFX", "Objetivos e divisão das contas do casal"],
    "compras": ["Nota fiscal pelo QR Code", "Histórico de preços por mercado", "Lista de compras pelo menor preço",
                "Melhor dia da semana para comprar"],
}
PLANO_TESTE = "completo"  # no período de teste a família experimenta tudo
STATUS = {"teste": "Em teste", "ativa": "Ativa", "bloqueada": "Bloqueada"}
CONFIG_PADRAO = {"cadastro_aberto": "1", "dias_teste": "14", "contato": ""}


class Plataforma:
    def __init__(self, pasta):
        self.pasta = os.path.abspath(pasta)
        os.makedirs(os.path.join(self.pasta, "familias"), exist_ok=True)
        self.path = os.path.join(self.pasta, "plataforma.db")
        with self._abrir() as c:
            c.executescript(ESQUEMA)
            existentes = {r[1] for r in c.execute("PRAGMA table_info(familias)")}
            for col, tipo in COLUNAS_FAMILIAS.items():
                if col not in existentes:
                    c.execute(f"ALTER TABLE familias ADD COLUMN {col} {tipo}")

    def _abrir(self):
        c = sqlite3.connect(self.path, timeout=15)
        c.row_factory = sqlite3.Row
        c.execute("PRAGMA foreign_keys = ON")
        return c

    def _consulta(self, sql, args=()):
        c = self._abrir()
        try:
            return [dict(r) for r in c.execute(sql, args).fetchall()]
        finally:
            c.close()

    def _gravar(self, sql, args=()):
        c = self._abrir()
        try:
            cur = c.execute(sql, args)
            c.commit()
            return cur.lastrowid
        finally:
            c.close()

    # ---------------------------------------------------------------- configuração
    def config(self):
        valores = dict(CONFIG_PADRAO)
        valores.update({r["chave"]: r["valor"] for r in self._consulta("SELECT chave, valor FROM config")})
        precos = {}
        for codigo in PLANOS:
            try:
                precos[codigo] = float(valores.get(f"preco_{codigo}")) if valores.get(f"preco_{codigo}") else None
            except ValueError:
                precos[codigo] = None
        return {"cadastro_aberto": valores["cadastro_aberto"] == "1", "dias_teste": int(valores["dias_teste"] or 14),
                "precos": precos, "contato": valores.get("contato") or ""}

    def salvar_config(self, cadastro_aberto=None, dias_teste=None, precos=None, contato=None):
        if precos is not None:
            for codigo, valor in precos.items():
                if codigo not in PLANOS:
                    continue
                if valor in (None, ""):
                    valor = ""
                else:
                    valor = float(valor)
                    if valor < 0:
                        raise ValueError("Preço inválido.")
                self._gravar("INSERT OR REPLACE INTO config (chave, valor) VALUES (?, ?)", (f"preco_{codigo}", str(valor)))
        if contato is not None:
            self._gravar("INSERT OR REPLACE INTO config (chave, valor) VALUES ('contato', ?)", (str(contato).strip()[:200],))
        if cadastro_aberto is not None:
            self._gravar("INSERT OR REPLACE INTO config (chave, valor) VALUES ('cadastro_aberto', ?)",
                         ("1" if cadastro_aberto else "0",))
        if dias_teste is not None:
            dias = int(dias_teste)
            if not 1 <= dias <= 365:
                raise ValueError("O período de teste deve ter de 1 a 365 dias.")
            self._gravar("INSERT OR REPLACE INTO config (chave, valor) VALUES ('dias_teste', ?)", (str(dias),))

    # ---------------------------------------------------------------- famílias
    def caminho(self, familia):
        return os.path.join(self.pasta, familia["arquivo"])

    def familia(self, fid):
        r = self._consulta("SELECT * FROM familias WHERE id = ?", (fid,))
        return r[0] if r else None

    def familias(self):
        return self._consulta(
            """SELECT f.*, (SELECT COUNT(*) FROM contas c WHERE c.familia_id = f.id) AS usuarios,
                      (SELECT MIN(email) FROM contas c WHERE c.familia_id = f.id) AS email
               FROM familias f ORDER BY f.id""")

    def criar_familia(self, nome, hoje, status="teste", plano=None, arquivo=None, dias_teste=None):
        nome = (nome or "").strip()[:80]
        if not nome:
            raise ValueError("Informe o nome da família.")
        dias = dias_teste if dias_teste is not None else self.config()["dias_teste"]
        teste_ate = (dt.date.fromisoformat(hoje) + dt.timedelta(days=dias)).isoformat() if status == "teste" else None
        c = self._abrir()
        try:
            cur = c.execute("INSERT INTO familias (nome, plano, status, teste_ate, arquivo) VALUES (?, ?, ?, ?, ?)",
                            (nome, plano or PLANO_TESTE, status, teste_ate, arquivo or f"tmp-{os.urandom(6).hex()}"))
            fid = cur.lastrowid
            if not arquivo:
                c.execute("UPDATE familias SET arquivo = ? WHERE id = ?", (os.path.join("familias", f"f{fid}.db"), fid))
            c.commit()
        finally:
            c.close()
        return fid

    def atualizar_familia(self, fid, nome=None, plano=None, status=None, teste_ate=None, pago_ate=False):
        f = self.familia(fid)
        if f is None:
            raise LookupError("Família não encontrada.")
        if plano is not None and plano not in PLANOS:
            raise ValueError("Plano inválido.")
        if status is not None and status not in STATUS:
            raise ValueError("Situação inválida.")
        if teste_ate:
            dt.date.fromisoformat(teste_ate)  # valida
        if pago_ate:
            dt.date.fromisoformat(pago_ate)
        self._gravar("UPDATE familias SET nome = ?, plano = ?, status = ?, teste_ate = ?, pago_ate = ? WHERE id = ?",
                     ((nome or f["nome"]).strip()[:80], plano or f["plano"], status or f["status"],
                      teste_ate if teste_ate is not None else f["teste_ate"],
                      f["pago_ate"] if pago_ate is False else (pago_ate or None), fid))

    def situacao(self, fid, hoje):
        """Plano, módulos liberados e se o uso está bloqueado (teste vencido ou conta bloqueada)."""
        f = self.familia(fid)
        if f is None:
            return None
        expirado = f["status"] == "teste" and bool(f["teste_ate"]) and hoje > f["teste_ate"]
        # assinatura paga pelo intermediador: vale até "pago_ate" + alguns dias de tolerância
        pago_ate = f.get("pago_ate")
        limite = (dt.date.fromisoformat(pago_ate) + dt.timedelta(days=tolerancia_dias())).isoformat() if pago_ate else None
        em_atraso = f["status"] == "ativa" and bool(pago_ate) and hoje > pago_ate
        inadimplente = em_atraso and hoje > limite
        bloqueado = f["status"] == "bloqueada" or expirado or inadimplente
        plano = PLANO_TESTE if f["status"] == "teste" else f["plano"]
        dias = (dt.date.fromisoformat(f["teste_ate"]) - dt.date.fromisoformat(hoje)).days \
            if f["status"] == "teste" and f["teste_ate"] else None
        return {"familia_id": fid, "familia": f["nome"], "status": f["status"], "plano": plano,
                "plano_nome": PLANOS.get(plano, PLANOS["essencial"])["nome"],
                "modulos": [] if bloqueado else list(PLANOS.get(plano, PLANOS["essencial"])["modulos"]),
                "teste_ate": f["teste_ate"], "dias_restantes": dias, "expirado": expirado, "bloqueado": bloqueado,
                "pago_ate": pago_ate, "em_atraso": em_atraso, "inadimplente": inadimplente, "pausa_em": limite}

    # ---------------------------------------------------------------- pedidos de plano
    def pedido_pendente(self, fid):
        r = self._consulta("SELECT * FROM pedidos WHERE familia_id = ? AND status = 'pendente' ORDER BY id DESC LIMIT 1", (fid,))
        return r[0] if r else None

    def pedir_plano(self, fid, plano, email=None):
        """Registra o pedido de troca de plano (um pendente por família: o novo substitui o anterior)."""
        if plano not in PLANOS:
            raise ValueError("Plano inválido.")
        self._gravar("""UPDATE pedidos SET status = 'cancelado', resolvido_em = datetime('now', 'localtime')
                        WHERE familia_id = ? AND status = 'pendente'""", (fid,))
        return self._gravar("INSERT INTO pedidos (familia_id, plano, pedido_por) VALUES (?, ?, ?)", (fid, plano, email))

    def cancelar_pedido(self, fid):
        self._gravar("""UPDATE pedidos SET status = 'cancelado', resolvido_em = datetime('now', 'localtime')
                        WHERE familia_id = ? AND status = 'pendente'""", (fid,))

    def pedidos_pendentes(self):
        return self._consulta("""SELECT p.*, f.nome AS familia, f.plano AS plano_atual, f.status AS status_familia
                                 FROM pedidos p JOIN familias f ON f.id = p.familia_id
                                 WHERE p.status = 'pendente' ORDER BY p.id""")

    def resolver_pedido(self, pid, aprovar):
        """Aprovar libera o plano na hora (família passa a ativa); recusar só encerra o pedido."""
        r = self._consulta("SELECT * FROM pedidos WHERE id = ? AND status = 'pendente'", (pid,))
        if not r:
            raise LookupError("Pedido não encontrado ou já resolvido.")
        p = r[0]
        if aprovar:  # liberação manual: sem data de vencimento (o dono controla)
            self.atualizar_familia(p["familia_id"], plano=p["plano"], status="ativa", pago_ate=None)
        self._gravar("UPDATE pedidos SET status = ?, resolvido_em = datetime('now', 'localtime') WHERE id = ?",
                     ("aprovado" if aprovar else "recusado", pid))
        return p

    # ---------------------------------------------------------------- pagamento automático (intermediador)
    def salvar_cliente_gateway(self, fid, cliente):
        self._gravar("UPDATE familias SET cliente_gateway = ? WHERE id = ?", (cliente, fid))

    def assinatura_ativa(self, fid):
        r = self._consulta("SELECT * FROM assinaturas_gateway WHERE familia_id = ? AND ativa = 1 ORDER BY criado_em DESC LIMIT 1", (fid,))
        return r[0] if r else None

    def registrar_assinatura(self, sid, fid, plano, forma, valor):
        self._gravar("UPDATE assinaturas_gateway SET ativa = 0 WHERE familia_id = ? AND id <> ?", (fid, sid))
        self._gravar("""INSERT INTO assinaturas_gateway (id, familia_id, plano, forma, valor) VALUES (?, ?, ?, ?, ?)
                        ON CONFLICT(id) DO UPDATE SET plano = excluded.plano, forma = excluded.forma,
                        valor = excluded.valor, ativa = 1""", (sid, fid, plano, forma, valor))

    def encerrar_assinatura(self, sid):
        self._gravar("UPDATE assinaturas_gateway SET ativa = 0 WHERE id = ?", (sid,))

    def assinatura(self, sid):
        r = self._consulta("SELECT * FROM assinaturas_gateway WHERE id = ?", (sid,))
        return r[0] if r else None

    def pagamento(self, pid):
        r = self._consulta("SELECT * FROM pagamentos WHERE id = ?", (pid,))
        return r[0] if r else None

    def pagamentos(self, fid=None, limite=30):
        if fid is None:
            return self._consulta("""SELECT p.*, f.nome AS familia FROM pagamentos p JOIN familias f ON f.id = p.familia_id
                                     ORDER BY p.atualizado_em DESC LIMIT ?""", (limite,))
        return self._consulta("SELECT * FROM pagamentos WHERE familia_id = ? ORDER BY vencimento DESC, atualizado_em DESC LIMIT ?",
                              (fid, limite))

    def pagamento_em_aberto(self, fid):
        r = self._consulta("""SELECT * FROM pagamentos WHERE familia_id = ? AND status IN ('PENDING', 'OVERDUE')
                              ORDER BY vencimento LIMIT 1""", (fid,))
        return r[0] if r else None

    def evento_novo(self, eid):
        """True na primeira vez que o aviso chega (e o marca como processado)."""
        if not eid:
            return True
        c = self._abrir()
        try:
            cur = c.execute("INSERT OR IGNORE INTO eventos_gateway (id) VALUES (?)", (eid,))
            c.commit()
            return cur.rowcount == 1
        finally:
            c.close()

    def registrar_pagamento(self, pay, hoje):
        """Atualiza o espelho de uma cobrança do intermediador e, se foi paga, estende o "pago até".

        pay: o objeto "payment" do Asaas. Retorna a família afetada (ou None se a cobrança não é nossa).
        Idempotente: o mesmo pagamento confirmado duas vezes só conta uma vez.
        """
        sid = pay.get("subscription")
        assin = self.assinatura(sid) if sid else None
        anterior = self.pagamento(pay["id"])
        fid = (assin or {}).get("familia_id") or (anterior or {}).get("familia_id")
        if fid is None:
            return None
        plano = (anterior or {}).get("plano") or (assin or {}).get("plano")
        status = pay.get("status") or "PENDING"
        pago_agora = status in PAGO and not (anterior and anterior["status"] in PAGO)
        pago_em = pay.get("clientPaymentDate") or pay.get("paymentDate") or pay.get("confirmedDate") or (hoje if status in PAGO else None)
        self._gravar("""INSERT INTO pagamentos (id, familia_id, assinatura, plano, valor, forma, status, vencimento, pago_em, fatura_url,
                        atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
                        ON CONFLICT(id) DO UPDATE SET status = excluded.status, valor = excluded.valor, forma = excluded.forma,
                        vencimento = excluded.vencimento, pago_em = COALESCE(excluded.pago_em, pagamentos.pago_em),
                        fatura_url = COALESCE(excluded.fatura_url, pagamentos.fatura_url), atualizado_em = excluded.atualizado_em""",
                     (pay["id"], fid, sid, plano, float(pay.get("value") or 0), pay.get("billingType"), status,
                      pay.get("dueDate"), pago_em if status in PAGO else None, pay.get("invoiceUrl")))
        if pago_agora:
            f = self.familia(fid)
            # o período pago começa no vencimento (ou onde o anterior termina; no teste, depois do teste)
            base = max(x for x in (pay.get("dueDate") or hoje, f["pago_ate"] or "",
                                   f["teste_ate"] if f["status"] == "teste" and f["teste_ate"] else "") if x)
            self.atualizar_familia(fid, plano=(assin or {}).get("plano") or plano, status="ativa", pago_ate=somar_mes(base))
        return fid

    # ---------------------------------------------------------------- e-mails de login
    def familia_do_email(self, email):
        r = self._consulta("SELECT familia_id FROM contas WHERE email = ?", ((email or "").strip().lower(),))
        return r[0]["familia_id"] if r else None

    def registrar_email(self, email, fid):
        email = (email or "").strip().lower()
        dono = self.familia_do_email(email)
        if dono is not None and dono != fid:
            raise ValueError("Este e-mail já está em uso.")
        self._gravar("INSERT OR IGNORE INTO contas (email, familia_id) VALUES (?, ?)", (email, fid))

    def remover_email(self, email):
        self._gravar("DELETE FROM contas WHERE email = ?", ((email or "").strip().lower(),))


def migrar_para_multi(plataforma, legado):
    """Na primeira vez em modo multi, o banco de uma família só vira a família 1 (ativa, plano completo)."""
    c = sqlite3.connect(legado)
    c.row_factory = sqlite3.Row
    try:
        tem_usuarios = c.execute("SELECT 1 FROM sqlite_master WHERE name = 'usuarios'").fetchone()
        emails = [r["email"] for r in c.execute("SELECT email, nome FROM usuarios ORDER BY id")] if tem_usuarios else []
        nome = c.execute("SELECT nome FROM usuarios ORDER BY id LIMIT 1").fetchone() if tem_usuarios else None
    finally:
        c.close()
    if not emails:
        return None
    sobrenome = (nome["nome"].split() or ["Principal"])[-1] if nome and nome["nome"] else "Principal"
    arquivo = os.path.relpath(os.path.abspath(legado), plataforma.pasta)
    fid = plataforma.criar_familia(f"Família {sobrenome}", dt.date.today().isoformat(), status="ativa",
                                   plano="completo", arquivo=arquivo)
    for e in emails:
        plataforma.registrar_email(e, fid)
    return fid

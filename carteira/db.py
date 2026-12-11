"""Camada de persistência (SQLite)."""
import contextvars
import os
import sqlite3
import threading

SCHEMA = """
CREATE TABLE IF NOT EXISTS usuarios (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    email      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    nome       TEXT NOT NULL,
    senha_hash TEXT NOT NULL,
    admin      INTEGER NOT NULL DEFAULT 0,
    ativo      INTEGER NOT NULL DEFAULT 1,
    criado_em  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS carteiras (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    nome      TEXT NOT NULL,
    dono_id   INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    criada_em TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Permissões de um usuário sobre uma carteira (o dono e os administradores têm todas).
CREATE TABLE IF NOT EXISTS acessos (
    carteira_id    INTEGER NOT NULL REFERENCES carteiras(id) ON DELETE CASCADE,
    usuario_id     INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    pode_ver       INTEGER NOT NULL DEFAULT 1,
    pode_editar    INTEGER NOT NULL DEFAULT 0,
    pode_gerenciar INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (carteira_id, usuario_id)
);

CREATE TABLE IF NOT EXISTS ativos (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    carteira_id  INTEGER NOT NULL DEFAULT 1 REFERENCES carteiras(id) ON DELETE CASCADE,
    ticker       TEXT NOT NULL,
    nome         TEXT,
    classe       TEXT NOT NULL DEFAULT 'acao',
    meta_pct     REAL NOT NULL DEFAULT 0,
    preco_manual REAL,
    UNIQUE (carteira_id, ticker)
);

CREATE TABLE IF NOT EXISTS aportes (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    carteira_id INTEGER NOT NULL DEFAULT 1 REFERENCES carteiras(id) ON DELETE CASCADE,
    data       TEXT NOT NULL,
    ticker     TEXT NOT NULL,
    tipo       TEXT NOT NULL DEFAULT 'compra' CHECK (tipo IN ('compra', 'venda')),
    quantidade REAL NOT NULL CHECK (quantidade > 0),
    preco      REAL NOT NULL CHECK (preco >= 0),
    taxas      REAL NOT NULL DEFAULT 0,
    obs        TEXT
);

CREATE TABLE IF NOT EXISTS precos (
    ticker     TEXT NOT NULL,
    data       TEXT NOT NULL,
    fechamento REAL NOT NULL,
    fonte      TEXT NOT NULL DEFAULT 'yahoo',
    PRIMARY KEY (ticker, data)
);

CREATE TABLE IF NOT EXISTS proventos (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    carteira_id    INTEGER NOT NULL DEFAULT 1 REFERENCES carteiras(id) ON DELETE CASCADE,
    ticker         TEXT NOT NULL,
    tipo           TEXT NOT NULL DEFAULT 'dividendo'
                   CHECK (tipo IN ('dividendo', 'jcp', 'rendimento', 'amortizacao', 'outro')),
    data_com       TEXT,
    data_pagamento TEXT NOT NULL,
    quantidade     REAL,
    valor_unitario REAL,
    valor_total    REAL NOT NULL CHECK (valor_total >= 0),
    obs            TEXT
);

-- Eventos corporativos: a quantidade é multiplicada por `fator` ao fim da data com, sem alterar o custo.
CREATE TABLE IF NOT EXISTS eventos (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    carteira_id INTEGER NOT NULL REFERENCES carteiras(id) ON DELETE CASCADE,
    ticker      TEXT NOT NULL,
    data        TEXT NOT NULL,
    tipo        TEXT NOT NULL CHECK (tipo IN ('desdobramento', 'grupamento', 'bonificacao', 'outro')),
    fator       REAL NOT NULL CHECK (fator > 0),
    obs         TEXT
);

-- Metas de alocação por categoria (classe); dentro da categoria valem as metas dos ativos.
CREATE TABLE IF NOT EXISTS metas_classe (
    carteira_id INTEGER NOT NULL REFERENCES carteiras(id) ON DELETE CASCADE,
    classe      TEXT NOT NULL,
    meta_pct    REAL NOT NULL CHECK (meta_pct >= 0),
    PRIMARY KEY (carteira_id, classe)
);

-- Lista de acompanhamento (ativos de interesse, com ou sem posição).
CREATE TABLE IF NOT EXISTS acompanhamento (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    carteira_id INTEGER NOT NULL REFERENCES carteiras(id) ON DELETE CASCADE,
    ticker      TEXT NOT NULL,
    obs         TEXT,
    UNIQUE (carteira_id, ticker)
);

-- Alertas de preço (quando a cotação ficar acima/abaixo do valor).
CREATE TABLE IF NOT EXISTS alertas_preco (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    carteira_id INTEGER NOT NULL REFERENCES carteiras(id) ON DELETE CASCADE,
    ticker      TEXT NOT NULL,
    condicao    TEXT NOT NULL CHECK (condicao IN ('acima', 'abaixo')),
    preco       REAL NOT NULL CHECK (preco > 0)
);

-- Alertas já enviados por Telegram (para não repetir).
CREATE TABLE IF NOT EXISTS alertas_enviados (
    chave      TEXT PRIMARY KEY,
    enviado_em TEXT NOT NULL
);

-- Arquivos já importados em cada carteira (para avisar sobre reimportação).
CREATE TABLE IF NOT EXISTS importacoes (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    carteira_id  INTEGER NOT NULL REFERENCES carteiras(id) ON DELETE CASCADE,
    hash         TEXT NOT NULL,
    nome         TEXT NOT NULL,
    origem       TEXT,
    tipo         TEXT,
    importado_em TEXT NOT NULL,
    UNIQUE (carteira_id, hash)
);

-- Cache de respostas das fontes (proventos por ação, fundamentos) em JSON.
-- Fotografia dos relatórios de posição importados (para conferir o patrimônio com eles).
CREATE TABLE IF NOT EXISTS relatorios_posicao (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    carteira_id  INTEGER NOT NULL REFERENCES carteiras(id) ON DELETE CASCADE,
    origem       TEXT NOT NULL,
    nome         TEXT,
    hash         TEXT,
    importado_em TEXT NOT NULL,
    itens        TEXT NOT NULL            -- JSON: [{ticker, classe, quantidade, valor_atual, ...}]
);

CREATE TABLE IF NOT EXISTS cache_dados (
    ticker     TEXT NOT NULL,
    tipo       TEXT NOT NULL,
    atualizado TEXT NOT NULL,
    fonte      TEXT NOT NULL,
    conteudo   TEXT NOT NULL,
    PRIMARY KEY (ticker, tipo)
);

CREATE TABLE IF NOT EXISTS precos_meta (
    ticker      TEXT PRIMARY KEY,
    atualizado  TEXT NOT NULL,
    fonte       TEXT NOT NULL
);

-- Preferências da família (nome da família...)
CREATE TABLE IF NOT EXISTS preferencias (
    chave TEXT PRIMARY KEY,
    valor TEXT
);
"""


INDICES = """
CREATE INDEX IF NOT EXISTS idx_aportes_carteira ON aportes (carteira_id, data);
CREATE INDEX IF NOT EXISTS idx_proventos_carteira ON proventos (carteira_id, data_pagamento);
CREATE INDEX IF NOT EXISTS idx_acessos_usuario ON acessos (usuario_id);
"""


def _colunas(conn, tabela):
    return {r[1] for r in conn.execute(f"PRAGMA table_info({tabela})")}


def migrar(conn):
    """Atualiza bancos criados antes do controle de acesso.

    Os dados existentes passam a pertencer à carteira 1 ("Carteira principal"), sem dono;
    na configuração inicial ela é atribuída ao primeiro administrador.
    """
    precisa = any("carteira_id" not in _colunas(conn, t) for t in ("ativos", "aportes", "proventos"))
    if not precisa:
        return
    conn.execute("PRAGMA foreign_keys = OFF")
    with conn:
        if not conn.execute("SELECT 1 FROM carteiras WHERE id = 1").fetchone():
            conn.execute("INSERT INTO carteiras (id, nome) VALUES (1, 'Carteira principal')")
        if "carteira_id" not in _colunas(conn, "ativos"):
            # ticker deixou de ser único globalmente: recria a tabela.
            conn.execute("ALTER TABLE ativos RENAME TO ativos_antigo")
            conn.execute("""CREATE TABLE ativos (
                id           INTEGER PRIMARY KEY AUTOINCREMENT,
                carteira_id  INTEGER NOT NULL DEFAULT 1 REFERENCES carteiras(id) ON DELETE CASCADE,
                ticker       TEXT NOT NULL,
                nome         TEXT,
                classe       TEXT NOT NULL DEFAULT 'acao',
                meta_pct     REAL NOT NULL DEFAULT 0,
                preco_manual REAL,
                UNIQUE (carteira_id, ticker))""")
            conn.execute("""INSERT INTO ativos (id, carteira_id, ticker, nome, classe, meta_pct, preco_manual)
                            SELECT id, 1, ticker, nome, classe, meta_pct, preco_manual FROM ativos_antigo""")
            conn.execute("DROP TABLE ativos_antigo")
        for tabela in ("aportes", "proventos"):
            if "carteira_id" not in _colunas(conn, tabela):
                conn.execute(f"ALTER TABLE {tabela} ADD COLUMN carteira_id INTEGER NOT NULL DEFAULT 1 "
                             "REFERENCES carteiras(id) ON DELETE CASCADE")
    conn.execute("PRAGMA foreign_keys = ON")


def _abrir(path):
    conn = sqlite3.connect(path, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


# Multi-tenant: família (banco) da requisição ou da tarefa em andamento, e os módulos do plano dela.
FAMILIA = contextvars.ContextVar("familia", default=None)
MODULOS_FAMILIA = contextvars.ContextVar("modulos_familia", default=None)


class Conexao:
    """Uma conexão SQLite por thread.

    O servidor atende requisições em paralelo, e uma conexão sqlite3 não pode ser
    usada por várias threads ao mesmo tempo (as consultas se misturam).

    Com `resolver` (multi-tenant), o arquivo do banco é escolhido a cada uso: o da família da
    requisição atual. Cada família tem o próprio arquivo, então os dados nunca se misturam.
    """

    def __init__(self, path, resolver=None):
        self._path = path
        self._resolver = resolver
        self._local = threading.local()

    @property
    def path(self):
        return self._resolver() if self._resolver else self._path

    def _conn(self):
        path = self.path
        if path is None:
            raise RuntimeError("Nenhuma família selecionada para acessar o banco.")
        conns = getattr(self._local, "conns", None)
        if conns is None:
            conns = self._local.conns = {}
        c = conns.get(path)
        if c is None:
            c = conns[path] = _abrir(path)
        return c

    def execute(self, *a):
        return self._conn().execute(*a)

    def executemany(self, *a):
        return self._conn().executemany(*a)

    def executescript(self, *a):
        return self._conn().executescript(*a)

    def commit(self):
        self._conn().commit()

    def rollback(self):
        c = (getattr(self._local, "conns", None) or {}).get(self.path)
        if c is not None:
            c.rollback()

    def close(self):
        """Fecha as conexões da thread atual (chamado ao fim de cada requisição)."""
        for c in (getattr(self._local, "conns", None) or {}).values():
            c.close()
        self._local.conns = {}


# Colunas acrescentadas depois da criação das tabelas: (tabela, coluna, definição).
COLUNAS_NOVAS = [
    # Renda fixa: como calcular o valor atual do título
    ("ativos", "indexador", "TEXT"),            # cdi | selic | ipca | pre | tesouro | NULL (manual/mercado)
    ("ativos", "taxa", "REAL"),                 # % do CDI/Selic, taxa real (IPCA+) ou taxa prefixada, ao ano
    ("ativos", "vencimento", "TEXT"),
    ("ativos", "isento_ir", "INTEGER NOT NULL DEFAULT 0"),  # LCI, LCA, CRI, CRA, debêntures incentivadas
    ("carteiras", "meta_renda_mensal", "REAL"),  # meta de renda passiva (R$/mês)
    ("ativos", "setor", "TEXT"),
    # Ajuste de posição feito a partir de um relatório (compra | bonificacao | baixa | venda | NULL = operação real)
    ("aportes", "ajuste", "TEXT"),
    ("precos_meta", "atualizado_em", "TEXT"),   # data e hora da última busca de cotações                # setor econômico (preenchido pelas fontes ou manualmente)
]


def adicionar_colunas(conn):
    for tabela, coluna, definicao in COLUNAS_NOVAS:
        if coluna not in _colunas(conn, tabela):
            conn.execute(f"ALTER TABLE {tabela} ADD COLUMN {coluna} {definicao}")


def connect(path=None):
    path = path or os.environ.get("CARTEIRA_DB", "carteira.db")
    inicial = _abrir(path)
    inicial.execute("PRAGMA foreign_keys = OFF")
    inicial.executescript(SCHEMA)
    migrar(inicial)
    adicionar_colunas(inicial)
    inicial.executescript(INDICES)
    inicial.execute("PRAGMA journal_mode = WAL")  # leituras não bloqueiam escritas
    inicial.commit()
    inicial.close()
    return Conexao(path)


def rows(cursor):
    return [dict(r) for r in cursor.fetchall()]

"""Servidor web: gestão de aportes e análise de mercado."""
import bisect
import datetime as dt
import hashlib
import hmac
from collections import defaultdict
import io
import json
from types import SimpleNamespace
import os
import secrets
import time

from flask import Flask, g, jsonify, redirect, render_template, request, send_file, session, url_for



def carregar_env(caminho=".env"):
    """Lê variáveis de um arquivo .env (CHAVE=valor) sem sobrescrever as já definidas."""
    if not os.path.exists(caminho):
        return
    with open(caminho, encoding="utf-8") as f:
        for linha in f:
            linha = linha.strip()
            if not linha or linha.startswith("#") or "=" not in linha:
                continue
            chave, valor = linha.split("=", 1)
            os.environ.setdefault(chave.strip(), valor.strip().strip('"').strip("'"))


carregar_env(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env"))

from carteira import analysis, auth, db, evolucao, impostos, portfolio, providers, rendafixa  # noqa: E402
from carteira.tesouro import Tesouro  # noqa: E402
from carteira import backup, compras_api, conferencia, licenca, notificacoes, planejamento_api  # noqa: E402
from carteira.indices import NOMES as NOMES_INDICES, Indices  # noqa: E402
from carteira.auth import ErroAcesso  # noqa: E402
from carteira.plataforma import PLANOS, RECURSOS, Plataforma, migrar_para_multi, tolerancia_dias  # noqa: E402
from carteira import pagamentos  # noqa: E402
from carteira.importacao import (ErroImportacao, analisar_extrato, conciliar_posicao,  # noqa: E402
                                 marcar_duplicados, mesclar_posicoes)
from carteira.market import Mercado, MarketDataError, agora_brasilia, em_pregao, intervalo_pregao, modo_demo  # noqa: E402


def chave_secreta(db_path):
    """SECRET_KEY do ambiente ou gerada uma vez e guardada ao lado do banco."""
    if os.environ.get("SECRET_KEY"):
        return os.environ["SECRET_KEY"]
    pasta = os.path.dirname(os.path.abspath(db_path or os.environ.get("CARTEIRA_DB", "carteira.db")))
    caminho = os.path.join(pasta, ".secret_key")
    if not os.path.exists(caminho):
        with open(caminho, "w", encoding="utf-8") as f:
            f.write(secrets.token_hex(32))
    with open(caminho, encoding="utf-8") as f:
        return f.read().strip()


def brl(v):
    return "R$ " + f"{v:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")


def fmt_data(iso):
    return f"{iso[8:10]}/{iso[5:7]}/{iso[:4]}"


MAX_TENTATIVAS = 5
LIMITE_CONCENTRACAO = float(os.environ.get("CARTEIRA_LIMITE_ATIVO") or 20)   # % da carteira em um ativo
LIMITE_SETOR = float(os.environ.get("CARTEIRA_LIMITE_SETOR") or 35)         # % da carteira em um setor
LIMITE_DESVIO = float(os.environ.get("CARTEIRA_LIMITE_DESVIO") or 5)        # pontos percentuais fora da meta
BLOQUEIO_SEG = 300


RAIZ = os.path.dirname(os.path.abspath(__file__))


def versao_codigo():
    """Assinatura dos arquivos do sistema (data da última alteração). Muda a cada atualização baixada."""
    maior = 0.0
    for pasta, exts in (("", (".py",)), ("carteira", (".py",)), ("templates", (".html",)), ("static", (".js", ".css"))):
        caminho = os.path.join(RAIZ, pasta)
        try:
            nomes = os.listdir(caminho)
        except OSError:
            continue
        for n in nomes:
            if n.endswith(exts):
                try:
                    maior = max(maior, os.path.getmtime(os.path.join(caminho, n)))
                except OSError:
                    pass
    return str(int(maior))


def em_producao():
    """Hospedado num servidor (Docker/VPS): CARTEIRA_PRODUCAO=1."""
    return os.environ.get("CARTEIRA_PRODUCAO", "").lower() in {"1", "true", "sim"}


def multi_tenant():
    """Várias famílias no mesmo servidor, cada uma com o próprio banco: PROSPERA_MULTI=1."""
    return os.environ.get("PROSPERA_MULTI", "").lower() in {"1", "true", "sim"}


def donos_da_plataforma():
    """E-mails de quem administra a plataforma (vê o painel com todas as famílias)."""
    return {e.strip().lower() for e in os.environ.get("PROSPERA_DONOS", "").replace(";", ",").split(",") if e.strip()}


def create_app(db_path=None, fonte_mercado=None, secret_key=None, fonte_bcb=None, fonte_tesouro=None, multi=None,
               gateway=None):
    app = Flask(__name__)
    versao_inicio = versao_codigo()  # se os arquivos mudarem com o programa aberto, ele avisa para reiniciar
    app.secret_key = secret_key or chave_secreta(db_path)
    app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax",
                      PERMANENT_SESSION_LIFETIME=dt.timedelta(days=14),
                      MAX_CONTENT_LENGTH=10 * 1024 * 1024)  # extratos de até 10 MB
    if em_producao():
        # atrás do proxy com https (Caddy): o IP real do visitante (bloqueio de tentativas de login) e o
        # cookie de sessão só trafega por https
        from werkzeug.middleware.proxy_fix import ProxyFix
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)
        app.config.update(SESSION_COOKIE_SECURE=True)
    multi = multi_tenant() if multi is None else multi
    plataforma = None
    if multi:
        pasta_dados = os.path.dirname(os.path.abspath(db_path or os.environ.get("CARTEIRA_DB", "carteira.db")))
        plataforma = Plataforma(pasta_dados)
        legado = os.path.abspath(db_path or os.environ.get("CARTEIRA_DB", "carteira.db"))
        if not plataforma.familias() and os.path.exists(legado):
            migrar_para_multi(plataforma, legado)
        caminhos = {}

        def banco_da_familia():
            fid = db.FAMILIA.get()
            if fid is None:
                return None
            if fid not in caminhos:
                f = plataforma.familia(fid)
                caminhos[fid] = plataforma.caminho(f) if f else None
            return caminhos[fid]

        for f in plataforma.familias():  # atualiza o esquema do banco de cada família
            db.connect(plataforma.caminho(f))
        conn = db.Conexao(None, banco_da_familia)
    else:
        conn = db.connect(db_path)
    app.config.update(multi=multi, plataforma=plataforma)
    mercado = Mercado(conn, fonte_mercado)
    indices = Indices(conn, mercado, fonte_bcb)
    tesouro = Tesouro(conn, fonte_tesouro)
    app.config["conn"] = conn
    tentativas = {}  # (email, ip) -> [falhas, bloqueado_ate]

    def erro(msg, status=400):
        return jsonify({"erro": msg}), status

    @app.teardown_request
    def fechar_conexao(_exc):
        conn.rollback()  # descarta transações não confirmadas por erro
        conn.close()
        if multi:  # a thread volta ao pool sem família
            db.FAMILIA.set(None)
            db.MODULOS_FAMILIA.set(None)

    @app.errorhandler(413)
    def arquivo_grande(_e):
        return erro("Arquivo muito grande (limite de 10 MB).", 413)

    @app.errorhandler(ErroAcesso)
    def tratar_erro_acesso(e):
        conn.rollback()
        return erro(str(e), e.status)

    # ---------- Autenticação ----------
    ROTAS_PUBLICAS = {"login", "auth_login", "auth_setup", "static", "manifest", "service_worker",
                      "cadastro", "auth_cadastro", "apresentacao", "api_pagamentos_aviso"}
    # com o teste vencido ou a conta bloqueada, só dá para sair, ver a situação e baixar os próprios dados
    LIBERADAS_BLOQUEIO = {"api_eu", "auth_logout", "api_baixar_backup", "api_alterar_senha", "index",
                          "api_plataforma", "api_plataforma_familia", "api_plataforma_config",
                          "api_planos", "api_pedir_plano", "api_cancelar_pedido", "api_plataforma_pedido",
                          "api_assinar", "api_pagamento_pix", "api_pagamento_status", "api_cancelar_assinatura"}

    @app.before_request
    def verificar_sessao():
        # Proteção CSRF: requisições que alteram dados precisam do cabeçalho enviado pelo fetch
        # da própria aplicação (formulários de outros sites não conseguem enviá-lo).
        if request.method not in ("GET", "HEAD", "OPTIONS") and request.endpoint != "api_pagamentos_aviso" and \
                request.headers.get("X-Requested-With") != "fetch":
            return erro("Requisição inválida.", 403)
        g.usuario, g.assinatura = None, None
        uid = session.get("uid")
        if multi:
            fid = session.get("fid")
            g.assinatura = plataforma.situacao(fid, hoje()) if fid else None
            if g.assinatura is None:
                uid = None
            db.FAMILIA.set(fid if g.assinatura else None)
            db.MODULOS_FAMILIA.set(g.assinatura["modulos"] if g.assinatura else [])
        if uid:
            u = auth.obter_usuario(conn, uid)
            if u is not None and u["ativo"]:
                g.usuario = u
            else:
                session.clear()
        if g.usuario is None and request.endpoint not in ROTAS_PUBLICAS:
            if request.path.startswith("/api/"):
                return erro("Faça login para continuar.", 401)
            # no modo multi, quem chega pelo endereço principal conhece a Prospera antes de entrar
            return redirect(url_for("apresentacao" if multi and request.path == "/" else "login"))
        if g.usuario is not None and g.assinatura and g.assinatura["bloqueado"] \
                and request.endpoint not in LIBERADAS_BLOQUEIO and request.endpoint not in ROTAS_PUBLICAS:
            msg = ("O período de teste terminou. Escolha um plano para continuar usando a Prospera; "
                   "seus dados estão guardados." if g.assinatura["expirado"]
                   else "A mensalidade está em aberto. Pague na aba Planos para continuar; seus dados estão guardados."
                   if g.assinatura.get("inadimplente")
                   else "O acesso desta família está suspenso. Fale com o suporte da Prospera.")
            return erro(msg, 402)

    def eh_dono():
        return bool(multi and g.usuario and g.usuario["email"].lower() in donos_da_plataforma())

    def pasta_backup():
        if multi:
            return os.path.join(plataforma.pasta, "backups", f"f{db.FAMILIA.get()}")
        return backup.pasta_padrao(conn.path)

    def exigir_admin():
        if not g.usuario["admin"]:
            raise ErroAcesso("Apenas administradores podem fazer isso.", 403)

    def carteira_atual(permissao="ver"):
        """Carteira indicada pelo cabeçalho X-Carteira, verificando a permissão do usuário."""
        valor = request.headers.get("X-Carteira") or request.args.get("carteira") or ""
        if valor == "todas":
            raise ErroAcesso("Na visão da família os dados são só para consulta. "
                             "Selecione uma carteira para fazer alterações.")
        try:
            cid = int(valor or 0)
        except ValueError:
            cid = 0
        if not cid:
            raise ErroAcesso("Selecione uma carteira.")
        p = auth.permissoes(conn, g.usuario, cid)
        if not p["ver"]:
            raise ErroAcesso("Carteira não encontrada ou sem permissão de acesso.", 404)
        if not p[permissao]:
            msg = {"editar": "Você tem acesso somente de visualização a esta carteira.",
                   "gerenciar": "Você não pode gerenciar os acessos desta carteira."}[permissao]
            raise ErroAcesso(msg, 403)
        return cid

    def carteiras_leitura():
        """Carteiras para consulta: a selecionada, ou todas as visíveis na visão da família."""
        if (request.headers.get("X-Carteira") or request.args.get("carteira")) == "todas":
            ids = [c["id"] for c in auth.carteiras_do_usuario(conn, g.usuario)]
            if not ids:
                raise ErroAcesso("Nenhuma carteira disponível.", 404)
            return ids
        return [carteira_atual()]

    # ---------- Aplicativo instalável (PWA) ----------
    @app.get("/manifest.webmanifest")
    def manifest():
        return jsonify({
            "name": "Prospera · finanças da família", "short_name": "Prospera", "lang": "pt-BR",
            "start_url": "/", "scope": "/", "display": "standalone",
            "background_color": "#0f2a22", "theme_color": "#0f2a22",
            "description": "Orçamento, investimentos e compras da família em um só lugar",
            "icons": [{"src": "/static/icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
                      {"src": "/static/icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
                      {"src": "/static/icons/maskable-512.png", "sizes": "512x512", "type": "image/png",
                       "purpose": "maskable"}],
        }), 200, {"Content-Type": "application/manifest+json"}

    @app.get("/sw.js")
    def service_worker():
        resp = send_file(os.path.join(app.static_folder, "sw.js"), mimetype="text/javascript")
        resp.headers["Cache-Control"] = "no-cache"
        resp.headers["Service-Worker-Allowed"] = "/"
        return resp

    @app.get("/login")
    def login():
        if g.usuario is not None:
            return redirect(url_for("index"))
        if multi:
            return render_template("login.html", configurar=False, demo=modo_demo(), modo="login",
                                   cadastro_aberto=plataforma.config()["cadastro_aberto"])
        return render_template("login.html", configurar=not auth.existe_usuario(conn), demo=modo_demo(), modo="login")

    @app.get("/conheca")
    def apresentacao():
        """Página pública de apresentação: o que a Prospera faz, os módulos e os planos."""
        cfg = plataforma.config() if multi else {"cadastro_aberto": False, "dias_teste": 14}
        return render_template("apresentacao.html", multi=multi, cadastro_aberto=cfg["cadastro_aberto"],
                               dias_teste=cfg["dias_teste"], planos=PLANOS, logado=g.usuario is not None)

    @app.get("/cadastro")
    def cadastro():
        if not multi:
            return redirect(url_for("login"))
        if g.usuario is not None:
            return redirect(url_for("index"))
        cfg = plataforma.config()
        return render_template("login.html", configurar=False, demo=modo_demo(), modo="cadastro",
                               cadastro_aberto=cfg["cadastro_aberto"], dias_teste=cfg["dias_teste"])

    cadastros_por_ip = {}  # ip -> [horários] (limite de contas novas por hora)

    @app.post("/auth/cadastro")
    def auth_cadastro():
        """Família nova se cadastra sozinha e começa o período de teste."""
        if not multi:
            return erro("Cadastro indisponível.", 404)
        if not plataforma.config()["cadastro_aberto"]:
            return erro("O cadastro de novas contas está fechado no momento.", 403)
        agora = time.time()
        recentes = [t for t in cadastros_por_ip.get(request.remote_addr, []) if agora - t < 3600]
        if len(recentes) >= 5:
            return erro("Muitos cadastros a partir desta conexão. Tente de novo mais tarde.", 429)
        d = request.get_json(silent=True) or {}
        email = (d.get("email") or "").strip().lower()
        nome, familia = (d.get("nome") or "").strip(), (d.get("familia") or "").strip()
        if not nome or not familia:
            return erro("Informe seu nome e o nome da família.")
        if len(d.get("senha") or "") < 8:
            return erro("A senha precisa ter pelo menos 8 caracteres.")
        if "@" not in email or "." not in email.split("@")[-1]:
            return erro("Informe um e-mail válido.")
        if plataforma.familia_do_email(email) is not None:
            return erro("Este e-mail já tem conta. Use Entrar.", 409)
        if email in donos_da_plataforma():  # quem administra a plataforma não passa pelo teste
            fid = plataforma.criar_familia(familia, hoje(), status="ativa", plano="completo")
        else:
            fid = plataforma.criar_familia(familia, hoje())
        db.connect(plataforma.caminho(plataforma.familia(fid)))  # cria o banco da família
        db.FAMILIA.set(fid)
        try:
            uid, _ = auth.configuracao_inicial(conn, nome, email, d.get("senha"), f"Carteira {nome.split()[0]}")
            conn.commit()
            plataforma.registrar_email(email, fid)
        except Exception:
            conn.rollback()
            raise
        cadastros_por_ip[request.remote_addr] = recentes + [agora]
        iniciar_sessao(uid, fid)
        return jsonify({"ok": True}), 201

    def iniciar_sessao(uid, fid=None):
        session.clear()
        session.permanent = True
        session["uid"] = uid
        if fid is not None:
            session["fid"] = fid

    @app.post("/auth/login")
    def auth_login():
        d = request.get_json(silent=True) or {}
        email = (d.get("email") or "").strip().lower()
        chave = (email, request.remote_addr)
        falhas, ate = tentativas.get(chave, [0, 0])
        if ate > time.time():
            return erro(f"Muitas tentativas. Aguarde {int(ate - time.time()) // 60 + 1} minuto(s).", 429)
        fid = None
        if multi:  # o e-mail diz em qual família (banco) procurar
            fid = plataforma.familia_do_email(email)
            db.FAMILIA.set(fid)
        u = auth.autenticar(conn, email, d.get("senha")) if (fid is not None or not multi) else None
        if u is None:
            falhas += 1
            tentativas[chave] = [0, time.time() + BLOQUEIO_SEG] if falhas >= MAX_TENTATIVAS else [falhas, 0]
            return erro("E-mail ou senha incorretos.", 401)
        tentativas.pop(chave, None)
        iniciar_sessao(u["id"], fid)
        return jsonify({"ok": True})

    @app.post("/auth/setup")
    def auth_setup():
        if multi:  # famílias novas entram pelo cadastro
            return erro("Use o cadastro para criar uma conta.", 404)
        d = request.get_json(silent=True) or {}
        uid, _ = auth.configuracao_inicial(conn, d.get("nome"), d.get("email"), d.get("senha"),
                                           d.get("nome_carteira"))
        conn.commit()
        iniciar_sessao(uid)
        return jsonify({"ok": True}), 201

    @app.post("/auth/logout")
    def auth_logout():
        session.clear()
        return jsonify({"ok": True})

    # ---------- Nome da família ----------
    def nome_familia():
        """Nome escolhido pela família; sem escolha, "Família <sobrenome do administrador>"."""
        row = conn.execute("SELECT valor FROM preferencias WHERE chave = 'nome_familia'").fetchone()
        if row and row["valor"]:
            return row["valor"]
        if multi and g.get("assinatura"):
            return g.assinatura["familia"]
        adm = conn.execute("SELECT nome FROM usuarios WHERE admin = 1 AND ativo = 1 ORDER BY id LIMIT 1").fetchone()
        partes = (adm["nome"] if adm else "").split()
        return f"Família {partes[-1]}" if partes else "Minha família"

    @app.put("/api/familia")
    def api_nome_familia():
        exigir_admin()
        nome = " ".join(str((request.get_json(silent=True) or {}).get("nome") or "").split())
        if not 2 <= len(nome) <= 60:
            return erro("O nome da família deve ter de 2 a 60 caracteres.")
        conn.execute("INSERT INTO preferencias (chave, valor) VALUES ('nome_familia', ?) "
                     "ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor", (nome,))
        conn.commit()
        if multi:  # o painel da plataforma mostra o mesmo nome
            plataforma.atualizar_familia(db.FAMILIA.get(), nome=nome)
        return jsonify({"ok": True, "familia": nome})

    @app.get("/api/eu")
    def api_eu():
        return jsonify({"usuario": auth.publico(g.usuario), "familia": nome_familia(),
                        "carteiras": auth.carteiras_do_usuario(conn, g.usuario),
                        "modulos": licenca.descrever(),
                        "assinatura": g.assinatura, "dono": eh_dono(),
                        "reiniciar": versao_codigo() != versao_inicio})

    @app.post("/api/eu/senha")
    def api_alterar_senha():
        d = request.get_json(silent=True) or {}
        if auth.autenticar(conn, g.usuario["email"], d.get("atual")) is None:
            return erro("Senha atual incorreta.", 403)
        auth.alterar_senha(conn, g.usuario["id"], d.get("nova"))
        conn.commit()
        return jsonify({"ok": True})

    # ---------- Usuários (administrador) ----------
    @app.get("/api/usuarios")
    def api_usuarios():
        exigir_admin()
        return jsonify(auth.listar_usuarios(conn))

    @app.post("/api/usuarios")
    def api_criar_usuario():
        exigir_admin()
        d = request.get_json(silent=True) or {}
        email = (d.get("email") or "").strip().lower()
        if multi and plataforma.familia_do_email(email) is not None:
            return erro("Este e-mail já está em uso.", 409)
        uid = auth.criar_usuario(conn, d.get("email"), d.get("nome"), d.get("senha"), bool(d.get("admin")))
        if d.get("criar_carteira"):
            auth.criar_carteira(conn, d.get("nome_carteira") or f"Carteira {d.get('nome', '').strip()}", uid)
        conn.commit()
        if multi:
            plataforma.registrar_email(email, db.FAMILIA.get())
        return jsonify({"ok": True, "id": uid}), 201

    @app.patch("/api/usuarios/<int:uid>")
    def api_atualizar_usuario(uid):
        exigir_admin()
        d = request.get_json(silent=True) or {}
        if uid == g.usuario["id"] and d.get("ativo") is False:
            return erro("Você não pode desativar a própria conta.", 409)
        auth.atualizar_usuario(conn, uid, d.get("nome"),
                               None if "admin" not in d else bool(d["admin"]),
                               None if "ativo" not in d else bool(d["ativo"]))
        if d.get("senha"):
            auth.alterar_senha(conn, uid, d["senha"])
        conn.commit()
        return jsonify({"ok": True})

    # ---------- Cópia de segurança (administrador) ----------
    @app.get("/api/backup")
    def api_backup():
        exigir_admin()
        pasta = pasta_backup()
        copias = backup.listar(pasta) + backup.listar(pasta, backup.PREFIXO_IMPORTACAO)
        copias.sort(key=lambda c: c["modificado"], reverse=True)
        return jsonify({"pasta": "backups da família" if multi else pasta, "copias": [{k: c[k] for k in ("nome", "tamanho", "modificado")} for c in copias]})

    @app.post("/api/backup")
    def api_fazer_backup():
        exigir_admin()
        caminho = backup.fazer_backup(conn.path, pasta=pasta_backup())
        return jsonify({"ok": True, "arquivo": os.path.basename(caminho)}), 201

    @app.get("/api/backup/baixar")
    def api_baixar_backup():
        exigir_admin()
        nome = f"carteira-{dt.datetime.now().strftime('%Y-%m-%d-%H%M')}.db"
        caminho = backup.fazer_backup(conn.path, pasta=pasta_backup(), nome=f"download-{nome}")
        try:
            dados = open(caminho, "rb").read()
        finally:
            os.remove(caminho)
        return send_file(io.BytesIO(dados), as_attachment=True, download_name=nome,
                         mimetype="application/vnd.sqlite3")

    # ---------- Carteiras e acessos ----------
    @app.post("/api/carteiras")
    def api_criar_carteira():
        d = request.get_json(silent=True) or {}
        dono = g.usuario["id"]
        if d.get("dono_id") not in (None, "", dono):
            exigir_admin()  # só administradores criam carteiras para outras pessoas
            dono = int(d["dono_id"])
        cid = auth.criar_carteira(conn, d.get("nome"), dono)
        conn.commit()
        return jsonify({"ok": True, "id": cid}), 201

    @app.patch("/api/carteiras/<int:cid>")
    def api_atualizar_carteira(cid):
        d = request.get_json(silent=True) or {}
        if not auth.permissoes(conn, g.usuario, cid)["gerenciar"]:
            raise ErroAcesso("Você não pode alterar esta carteira.", 403)
        mudar_dono = "dono_id" in d
        if mudar_dono:
            exigir_admin()
        auth.renomear_carteira(conn, cid, d.get("nome") or auth.obter_carteira(conn, cid)["nome"],
                               int(d["dono_id"]) if d.get("dono_id") else None, mudar_dono)
        conn.commit()
        return jsonify({"ok": True})

    @app.delete("/api/carteiras/<int:cid>")
    def api_excluir_carteira(cid):
        c = auth.obter_carteira(conn, cid)
        if c is None or not (g.usuario["admin"] or c["dono_id"] == g.usuario["id"]):
            raise ErroAcesso("Só o dono ou um administrador pode excluir a carteira.", 403)
        auth.excluir_carteira(conn, cid)
        conn.commit()
        return jsonify({"ok": True})

    @app.post("/api/carteiras/<int:cid>/zerar")
    def api_zerar_carteira(cid):
        """Apaga os dados lançados/importados da carteira (mantém a carteira, usuários e acessos)."""
        if not g.usuario["admin"]:
            raise ErroAcesso("Apenas administradores podem zerar os dados de uma carteira.", 403)
        c = auth.obter_carteira(conn, cid)
        if c is None:
            raise ErroAcesso("Carteira não encontrada.", 404)
        d = request.get_json(silent=True) or {}
        if (d.get("confirmacao") or "").strip().casefold() != c["nome"].strip().casefold():
            return erro("Digite o nome da carteira exatamente como aparece para confirmar.")
        try:
            copia = backup.antes_de_importar(conn.path, pasta_backup())
        except Exception as e:
            return erro(f"Nada foi apagado: não foi possível fazer a cópia de segurança antes ({e}).", 500)
        tabelas = ["aportes", "proventos", "eventos", "importacoes", "ativos", "relatorios_posicao"]
        if d.get("tudo"):
            tabelas += ["alertas_preco", "acompanhamento", "metas_classe"]
        removidos = {}
        try:
            for t in tabelas:
                removidos[t] = conn.execute(f"DELETE FROM {t} WHERE carteira_id = ?", (cid,)).rowcount
            if d.get("tudo"):
                conn.execute("UPDATE carteiras SET meta_renda_mensal = NULL WHERE id = ?", (cid,))
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        return jsonify({"ok": True, "removidos": removidos, "backup": os.path.basename(copia)})

    def exigir_gerenciar(cid):
        if not auth.permissoes(conn, g.usuario, cid)["gerenciar"]:
            raise ErroAcesso("Você não pode gerenciar os acessos desta carteira.", 403)

    @app.get("/api/carteiras/<int:cid>/acessos")
    def api_acessos(cid):
        exigir_gerenciar(cid)
        c = auth.obter_carteira(conn, cid)
        dono = auth.publico(auth.obter_usuario(conn, c["dono_id"])) if c["dono_id"] else None
        return jsonify({"carteira": {"id": c["id"], "nome": c["nome"]}, "dono": dono,
                        "acessos": auth.listar_acessos(conn, cid)})

    @app.put("/api/carteiras/<int:cid>/acessos")
    def api_definir_acesso(cid):
        exigir_gerenciar(cid)
        d = request.get_json(silent=True) or {}
        auth.definir_acesso(conn, cid, d.get("email"), bool(d.get("ver", True)),
                            bool(d.get("editar")), bool(d.get("gerenciar")))
        conn.commit()
        return jsonify({"ok": True})

    @app.delete("/api/carteiras/<int:cid>/acessos/<int:uid>")
    def api_remover_acesso(cid, uid):
        exigir_gerenciar(cid)
        auth.remover_acesso(conn, cid, uid)
        conn.commit()
        return jsonify({"ok": True})

    # ---------- Dados da carteira ----------
    def filtro_carteiras(cids):
        ids = cids if isinstance(cids, (list, tuple)) else [cids]
        return f"carteira_id IN ({','.join('?' * len(ids))})", list(ids)

    def listar_ativos(cids):
        f, ids = filtro_carteiras(cids)
        return db.rows(conn.execute(f"SELECT * FROM ativos WHERE {f} ORDER BY ticker", ids))

    def listar_aportes(cids):
        f, ids = filtro_carteiras(cids)
        return db.rows(conn.execute(f"SELECT * FROM aportes WHERE {f} ORDER BY data DESC, id DESC", ids))

    def listar_eventos(cids):
        f, ids = filtro_carteiras(cids)
        return db.rows(conn.execute(f"SELECT * FROM eventos WHERE {f} ORDER BY data DESC, id DESC", ids))

    def listar_operacoes(cids):
        """Aportes + eventos corporativos: base de todos os cálculos de posição."""
        return portfolio.com_eventos(listar_aportes(cids), listar_eventos(cids))

    def configs_renda_fixa(ativos):
        cfg = {}
        for a in ativos:
            if (a.get("indexador") or "") in rendafixa.INDEXADORES and a["ticker"] not in cfg:
                cfg[a["ticker"]] = a
        return cfg

    def avaliar_renda_fixa(ativos, aportes, datas):
        """Valor dos títulos com indexador configurado em cada data: ({ticker: {data: resultado}}, erros)."""
        cfg = configs_renda_fixa(ativos)
        por_ticker = {}
        for a in aportes:
            if a["ticker"] in cfg:
                por_ticker.setdefault(a["ticker"], []).append(a)
        if not por_ticker:
            return {}, {}
        hoje_ = hoje()
        inicio = min(a["data"] for lista in por_ticker.values() for a in lista)
        usados = {cfg[t]["indexador"] for t in por_ticker}
        idx, erros = {}, {}
        for nome in ("cdi", "selic"):
            if nome in usados:
                try:
                    idx[nome] = indices.diaria(nome, inicio, hoje_)
                except Exception as e:
                    erros.update({t: f"{nome.upper()} indisponível: {e}" for t in por_ticker if cfg[t]["indexador"] == nome})
        if "ipca" in usados:
            try:
                idx["ipca"] = indices.ipca_mensal(inicio, hoje_)
            except Exception as e:
                erros.update({t: f"IPCA indisponível: {e}" for t in por_ticker if cfg[t]["indexador"] == "ipca"})
        pus = {}
        titulos = {t: (cfg[t].get("nome") or t if not t.upper().startswith("TESOURO") else t, cfg[t].get("vencimento"))
                   for t in por_ticker if cfg[t]["indexador"] == "tesouro"}
        if titulos:
            pus, erros_t, venc_t = tesouro.precos(titulos, demo=modo_demo())
            erros.update(erros_t)
            for t, venc in venc_t.items():  # vencimento oficial do título, se não foi informado
                if venc and not cfg[t].get("vencimento"):
                    cfg[t] = {**cfg[t], "vencimento": venc}
        g.vencimentos_tesouro = {t: cfg[t].get("vencimento") for t in titulos}
        resultado = {}
        for t, lista in por_ticker.items():
            if t in erros:
                continue
            serie_pu = pus.get(t) or []
            datas_pu = [d for d, _ in serie_pu]
            resultado[t] = {}
            for d in datas:
                i = bisect.bisect_right(datas_pu, d) if serie_pu else 0
                pu = serie_pu[i - 1][1] if i else None
                resultado[t][d] = rendafixa.avaliar(cfg[t], lista, d, idx, pu)
        return resultado, erros

    def cotacoes(ativos, aportes, com_series=False):
        """Preço atual (renda fixa pela curva, manual ou de mercado), fonte, fechamento anterior e histórico."""
        manuais = {a["ticker"]: a["preco_manual"] for a in ativos if a["preco_manual"]}
        tickers = {a["ticker"] for a in ativos} | {a["ticker"] for a in aportes}
        precos, fontes, anteriores, series = {}, {}, {}, {}
        hoje_ = hoje()
        datas = [hoje_]
        if com_series and aportes:  # fins de mês desde o primeiro aporte, para a evolução
            primeiro = min(a["data"] for a in aportes)
            fins = (evolucao._fim_do_mes(ano, mes).isoformat() for ano, mes in evolucao.meses_entre(primeiro, hoje_))
            datas = sorted({f for f in fins if f < hoje_} | {hoje_})
        rf, _ = avaliar_renda_fixa(ativos, aportes, datas)
        for t, por_data in rf.items():
            atual = por_data.get(hoje_)
            if not atual or not atual["preco_unitario"]:
                continue
            precos[t] = atual["preco_unitario"]
            fontes[t] = "tesouro" if configs_renda_fixa(ativos)[t]["indexador"] == "tesouro" else "curva"
            if com_series:
                series[t] = [(d, r["preco_unitario"]) for d, r in sorted(por_data.items())
                             if r and r["preco_unitario"]]
        for t in tickers:
            if t in precos:
                continue
            if manuais.get(t):
                precos[t], fontes[t] = float(manuais[t]), "manual"
                continue
            try:
                serie, fonte = mercado.historico(t)
            except MarketDataError:
                continue
            precos[t], fontes[t], series[t] = serie[-1][1], fonte, serie
            if len(serie) >= 2:
                anteriores[t] = serie[-2][1]  # fechamento do pregão anterior, para a variação do dia
        return precos, fontes, anteriores, series

    def metas_classe(cid):
        if isinstance(cid, (list, tuple)):
            if len(cid) != 1:
                return {}  # visão da família: cada carteira tem as suas metas
            cid = cid[0]
        return {r["classe"]: r["meta_pct"] for r in conn.execute(
            "SELECT classe, meta_pct FROM metas_classe WHERE carteira_id = ?", (cid,))}

    def montar_resumo(cid):
        ativos = listar_ativos(cid)
        aportes = listar_operacoes(cid)
        precos, fontes, anteriores, _ = cotacoes(ativos, aportes)
        com_posicao = {t for t, p in portfolio.calcular_posicoes(aportes).items() if p["quantidade"] > 0}
        ativos = portfolio.aplicar_metas_classe(ativos, metas_classe(cid), com_posicao)
        resumo = portfolio.resumo_carteira(ativos, aportes, precos)
        for l in resumo["ativos"]:
            l["fonte_preco"] = fontes.get(l["ticker"])
            ant, atual = anteriores.get(l["ticker"]), precos.get(l["ticker"])
            if ant and atual and l["quantidade"]:
                l["variacao_pct"] = (atual / ant - 1) * 100
                l["variacao_valor"] = l["quantidade"] * (atual - ant)
            else:
                l["variacao_pct"] = l["variacao_valor"] = None
        resumo.update(portfolio.visao_por_categoria(resumo["ativos"]))
        return resumo

    @app.get("/")
    def index():
        return render_template("index.html", classes=portfolio.CLASSES, indexadores=rendafixa.INDEXADORES,
                               tipos_provento=portfolio.TIPOS_PROVENTO, demo=modo_demo(),
                               usuario=auth.publico(g.usuario), modulos=licenca.modulos_ativos(),
                               versao=versao_inicio, dono=eh_dono(), assinatura=g.assinatura,
                               nome_familia=nome_familia(),
                               planos=PLANOS)

    # ---------- Plataforma (multi-tenant): painel do dono ----------
    def exigir_dono():
        if not eh_dono():
            raise ErroAcesso("Página não encontrada.", 404)

    @app.get("/api/plataforma")
    def api_plataforma():
        exigir_dono()
        h = hoje()
        familias = []
        for f in plataforma.familias():
            sit = plataforma.situacao(f["id"], h)
            caminho = plataforma.caminho(f)
            familias.append({**{k: f[k] for k in ("id", "nome", "plano", "status", "teste_ate", "criado_em", "usuarios", "email",
                                                  "pago_ate")},
                             "situacao": sit, "tamanho": os.path.getsize(caminho) if os.path.exists(caminho) else 0})
        return jsonify({"familias": familias, "config": plataforma.config(), "hoje": h,
                        "pedidos": plataforma.pedidos_pendentes(),
                        "pagamentos": plataforma.pagamentos(None, 30), "automatico": pagamento_automatico(),
                        "planos": [{"codigo": c, **p} for c, p in PLANOS.items()]})

    @app.patch("/api/plataforma/familias/<int:fid>")
    def api_plataforma_familia(fid):
        exigir_dono()
        d = request.get_json(silent=True) or {}
        try:
            plataforma.atualizar_familia(fid, nome=d.get("nome"), plano=d.get("plano"), status=d.get("status"),
                                         teste_ate=d.get("teste_ate"))
        except LookupError as e:
            return erro(str(e), 404)
        except ValueError as e:
            return erro(str(e) if "inválid" in str(e) else "Data inválida.")
        return jsonify({"ok": True})

    @app.put("/api/plataforma/config")
    def api_plataforma_config():
        exigir_dono()
        d = request.get_json(silent=True) or {}
        try:
            plataforma.salvar_config(d.get("cadastro_aberto"), d.get("dias_teste"), d.get("precos"), d.get("contato"))
        except (ValueError, TypeError) as e:
            return erro(str(e) if isinstance(e, ValueError) and ("teste" in str(e) or "Preço" in str(e)) else "Valor inválido.")
        return jsonify({"ok": True, "config": plataforma.config()})

    @app.post("/api/plataforma/pedidos/<int:pid>")
    def api_plataforma_pedido(pid):
        exigir_dono()
        acao = (request.get_json(silent=True) or {}).get("acao")
        if acao not in ("aprovar", "recusar"):
            return erro("Ação inválida.")
        try:
            p = plataforma.resolver_pedido(pid, acao == "aprovar")
        except LookupError as e:
            return erro(str(e), 404)
        return jsonify({"ok": True, "familia_id": p["familia_id"], "plano": p["plano"]})

    # ---------- Planos (a família vê o plano atual e pede a troca) ----------
    def exigir_multi():
        if not multi:
            raise ErroAcesso("Página não encontrada.", 404)

    @app.get("/api/planos")
    def api_planos():
        exigir_multi()
        fid = db.FAMILIA.get()
        cfg = plataforma.config()
        f = plataforma.familia(fid)
        planos = []
        for codigo, p in PLANOS.items():
            modulos = ["investimentos", *p["modulos"]]
            planos.append({"codigo": codigo, "nome": p["nome"], "descricao": p["descricao"], "modulos": p["modulos"],
                           "preco": cfg["precos"].get(codigo),
                           "recursos": [{"modulo": m, "itens": RECURSOS[m]} for m in modulos]})
        assin = plataforma.assinatura_ativa(fid)
        aberto = plataforma.pagamento_em_aberto(fid) if assin or plataforma.pagamentos(fid, 1) else None
        return jsonify({"assinatura": g.assinatura, "plano_contratado": f["plano"] if f else None,
                        "planos": planos, "pedido": plataforma.pedido_pendente(fid), "contato": cfg["contato"],
                        "pode_pedir": bool(g.usuario["admin"]), "automatico": pagamento_automatico(),
                        "formas": pagamentos.FORMAS, "precisa_cpf": not (f and f["cliente_gateway"]),
                        "assinatura_gateway": {"plano": assin["plano"], "forma": assin["forma"], "valor": assin["valor"]}
                        if assin else None,
                        "em_aberto": publico_pagamento(aberto) if aberto else None,
                        "historico": [publico_pagamento(p) for p in plataforma.pagamentos(fid, 12)],
                        "tolerancia": tolerancia_dias()})

    # ---------- Pagamento automático (Asaas): Pix com QR Code e cartão ----------
    asaas = pagamentos.Asaas(gateway) if gateway else pagamentos.Asaas()

    def pagamento_automatico():
        return bool(multi and (gateway or pagamentos.configurado()))

    def publico_pagamento(p):
        return {"id": p["id"], "valor": p["valor"], "vencimento": p["vencimento"], "status": p["status"],
                "pago": p["status"] in ("RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"), "forma": p["forma"],
                "pago_em": p["pago_em"], "plano": p["plano"], "fatura_url": p["fatura_url"]}

    def do_pagamento(pid):
        p = plataforma.pagamento(pid)
        if p is None or p["familia_id"] != db.FAMILIA.get():
            raise ErroAcesso("Cobrança não encontrada.", 404)
        return p

    def resposta_cobranca(p):
        out = {"pagamento": publico_pagamento(p)}
        if p["forma"] == "PIX" and p["status"] in ("PENDING", "OVERDUE"):
            out["pix"] = asaas.pix(p["id"])
        return out

    @app.post("/api/pagamentos/assinar")
    def api_assinar():
        """Escolhe (ou troca) o plano pagando pelo Asaas: devolve o QR Code do Pix ou o link do cartão."""
        exigir_multi()
        exigir_admin()
        if not pagamento_automatico():
            return erro("O pagamento automático não está ligado. Use “Escolher este plano”.", 409)
        d = request.get_json(silent=True) or {}
        plano, forma = d.get("plano"), d.get("forma") or "PIX"
        if plano not in PLANOS:
            return erro("Plano inválido.")
        if forma not in pagamentos.FORMAS:
            return erro("Forma de pagamento inválida.")
        preco = plataforma.config()["precos"].get(plano)
        if not preco:
            return erro("Este plano ainda não tem preço. Fale com o suporte da Prospera.", 409)
        fid = db.FAMILIA.get()
        f = plataforma.familia(fid)
        descricao = f"Prospera · plano {PLANOS[plano]['nome']}"
        try:
            cliente = f["cliente_gateway"]
            if not cliente:
                if not pagamentos.cpf_valido(d.get("cpf")):
                    return erro("Informe um CPF válido: o Asaas exige o CPF de quem paga.")
                cliente = asaas.criar_cliente(g.usuario["nome"], d["cpf"], g.usuario["email"], f"familia-{fid}")
                plataforma.salvar_cliente_gateway(fid, cliente)
            assin = plataforma.assinatura_ativa(fid)
            if assin:
                asaas.atualizar_assinatura(assin["id"], forma, preco, descricao)
                sid = assin["id"]
            else:
                sid = asaas.criar_assinatura(cliente, forma, preco, hoje(), descricao, f"familia-{fid}")["id"]
            plataforma.registrar_assinatura(sid, fid, plano, forma, preco)
            if f["status"] == "ativa" and f["pago_ate"] and hoje() <= f["pago_ate"]:
                plataforma.atualizar_familia(fid, plano=plano)  # já está em dia: o plano novo vale agora
            for c in asaas.cobrancas_da_assinatura(sid):
                plataforma.registrar_pagamento(c, hoje())
            plataforma.cancelar_pedido(fid)
            aberto = plataforma.pagamento_em_aberto(fid)
            if aberto is None:
                return jsonify({"ok": True, "sem_cobranca": True,
                                "mensagem": "Plano alterado. O novo valor vale a partir da próxima mensalidade."})
            return jsonify({"ok": True, **resposta_cobranca(aberto)}), 201
        except pagamentos.ErroPagamento as e:
            return erro(str(e), 502)

    @app.get("/api/pagamentos/<pid>/pix")
    def api_pagamento_pix(pid):
        exigir_multi()
        p = do_pagamento(pid)
        try:
            return jsonify(resposta_cobranca(p))
        except pagamentos.ErroPagamento as e:
            return erro(str(e), 502)

    @app.get("/api/pagamentos/<pid>/status")
    def api_pagamento_status(pid):
        """A tela do QR Code pergunta de tempos em tempos se o Pix já caiu."""
        exigir_multi()
        p = do_pagamento(pid)
        if p["status"] not in pagamentos_pagos():
            try:  # o aviso do Asaas pode demorar (ou não estar configurado): confere direto
                plataforma.registrar_pagamento(asaas.cobranca(pid), hoje())
                p = plataforma.pagamento(pid)
            except pagamentos.ErroPagamento:
                pass
        sit = plataforma.situacao(db.FAMILIA.get(), hoje())
        return jsonify({"pagamento": publico_pagamento(p), "assinatura": sit})

    def pagamentos_pagos():
        return ("RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH")

    @app.post("/api/pagamentos/cancelar")
    def api_cancelar_assinatura():
        exigir_multi()
        exigir_admin()
        fid = db.FAMILIA.get()
        assin = plataforma.assinatura_ativa(fid)
        if assin is None:
            return erro("Não há assinatura ativa.", 404)
        try:
            asaas.cancelar_assinatura(assin["id"])
        except pagamentos.ErroPagamento as e:
            return erro(str(e), 502)
        plataforma.encerrar_assinatura(assin["id"])
        return jsonify({"ok": True, "pago_ate": plataforma.familia(fid)["pago_ate"]})

    @app.post("/api/pagamentos/aviso")
    def api_pagamentos_aviso():
        """Webhook do Asaas: cobrança criada, paga, vencida, estornada..."""
        if not multi:
            return erro("Não encontrado.", 404)
        esperado = os.environ.get("ASAAS_WEBHOOK_TOKEN", "")
        recebido = request.headers.get("asaas-access-token", "")
        if not esperado or not hmac.compare_digest(esperado, recebido):
            return erro("Token inválido.", 401)
        d = request.get_json(silent=True) or {}
        evento, pay = d.get("event"), d.get("payment")
        if evento in pagamentos.EVENTOS_PAGAMENTO and isinstance(pay, dict) and pay.get("id"):
            if plataforma.evento_novo(d.get("id")):
                if evento == "PAYMENT_DELETED":
                    pay = {**pay, "status": "DELETED"}
                plataforma.registrar_pagamento(pay, hoje())
        return jsonify({"ok": True})

    @app.post("/api/planos/pedido")
    def api_pedir_plano():
        exigir_multi()
        exigir_admin()
        plano = (request.get_json(silent=True) or {}).get("plano")
        if plano not in PLANOS:
            return erro("Plano inválido.")
        a = g.assinatura
        if a["status"] == "ativa" and a["plano"] == plano:
            return erro("Este já é o seu plano.", 409)
        pid = plataforma.pedir_plano(db.FAMILIA.get(), plano, g.usuario["email"])
        return jsonify({"ok": True, "id": pid}), 201

    @app.delete("/api/planos/pedido")
    def api_cancelar_pedido():
        exigir_multi()
        exigir_admin()
        plataforma.cancelar_pedido(db.FAMILIA.get())
        return jsonify({"ok": True})

    # ---------- Ativos ----------
    @app.get("/api/ativos")
    def api_ativos():
        return jsonify(listar_ativos(carteiras_leitura()))

    @app.post("/api/ativos")
    def api_criar_ativo():
        cid = carteira_atual("editar")
        d = request.get_json(silent=True) or {}
        ticker = (d.get("ticker") or "").upper().strip()
        if not ticker:
            return erro("Ticker é obrigatório.")
        classe = d.get("classe") or "acao"
        if classe not in portfolio.CLASSES:
            return erro("Classe inválida.")
        indexador = (d.get("indexador") or "").lower() or None
        if indexador and indexador not in rendafixa.INDEXADORES:
            return erro("Indexador inválido.")
        try:
            meta = float(d.get("meta_pct") or 0)
            manual = float(d["preco_manual"]) if d.get("preco_manual") not in (None, "") else None
            taxa = float(str(d["taxa"]).replace(",", ".")) if d.get("taxa") not in (None, "") else None
            vencimento = dt.date.fromisoformat(d["vencimento"]).isoformat() if d.get("vencimento") else None
        except (TypeError, ValueError):
            return erro("Meta, preço manual, taxa e vencimento devem ser válidos.")
        if meta < 0:
            return erro("A meta não pode ser negativa.")
        if indexador in ("cdi", "selic", "ipca", "pre") and taxa is None:
            return erro("Informe a taxa contratada (ex.: 110 para 110% do CDI, 6 para IPCA + 6%).")
        conn.execute(
            """INSERT INTO ativos (carteira_id, ticker, nome, classe, meta_pct, preco_manual,
                                  indexador, taxa, vencimento, isento_ir, setor)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(carteira_id, ticker) DO UPDATE SET nome=excluded.nome, classe=excluded.classe,
               meta_pct=excluded.meta_pct, preco_manual=excluded.preco_manual, indexador=excluded.indexador,
               taxa=excluded.taxa, vencimento=excluded.vencimento, isento_ir=excluded.isento_ir,
               setor=excluded.setor""",
            (cid, ticker, d.get("nome") or "", classe, meta, manual, indexador, taxa, vencimento,
             int(bool(d.get("isento_ir"))), (d.get("setor") or "").strip() or None))
        conn.commit()
        return jsonify({"ok": True, "ticker": ticker}), 201

    @app.delete("/api/ativos/<ticker>")
    def api_remover_ativo(ticker):
        cid = carteira_atual("editar")
        ticker = ticker.upper()
        em_uso = conn.execute("SELECT COUNT(*) FROM aportes WHERE carteira_id = ? AND ticker = ?",
                              (cid, ticker)).fetchone()[0]
        if em_uso:
            return erro("Ativo possui aportes registrados; remova-os antes.", 409)
        conn.execute("DELETE FROM ativos WHERE carteira_id = ? AND ticker = ?", (cid, ticker))
        conn.commit()
        return jsonify({"ok": True})

    # ---------- Aportes ----------
    @app.get("/api/aportes")
    def api_aportes():
        return jsonify(listar_aportes(carteiras_leitura()))

    @app.post("/api/aportes")
    def api_criar_aporte():
        cid = carteira_atual("editar")
        d = request.get_json(silent=True) or {}
        ticker = (d.get("ticker") or "").upper().strip()
        tipo = d.get("tipo") or "compra"
        try:
            data = dt.date.fromisoformat(d.get("data") or dt.date.today().isoformat()).isoformat()
            qtd = float(d.get("quantidade"))
            preco = float(d.get("preco"))
            taxas = float(d.get("taxas") or 0)
        except (TypeError, ValueError):
            return erro("Data, quantidade, preço e taxas devem ser válidos.")
        if not ticker or tipo not in ("compra", "venda") or qtd <= 0 or preco < 0 or taxas < 0:
            return erro("Dados do aporte inválidos.")
        aportes = listar_operacoes(cid) + [{"id": 10**12, "data": data, "ticker": ticker, "tipo": tipo,
                                       "quantidade": qtd, "preco": preco, "taxas": taxas}]
        try:
            portfolio.calcular_posicoes(aportes)
        except ValueError as e:
            return erro(str(e))
        if not conn.execute("SELECT 1 FROM ativos WHERE carteira_id = ? AND ticker = ?",
                            (cid, ticker)).fetchone():
            conn.execute("INSERT INTO ativos (carteira_id, ticker, classe) VALUES (?, ?, ?)",
                         (cid, ticker, d.get("classe") or "acao"))
        cur = conn.execute(
            """INSERT INTO aportes (carteira_id, data, ticker, tipo, quantidade, preco, taxas, obs)
               VALUES (?,?,?,?,?,?,?,?)""",
            (cid, data, ticker, tipo, qtd, preco, taxas, d.get("obs") or ""))
        conn.commit()
        return jsonify({"ok": True, "id": cur.lastrowid}), 201

    @app.delete("/api/aportes/<int:aid>")
    def api_remover_aporte(aid):
        cid = carteira_atual("editar")
        restantes = [a for a in listar_operacoes(cid) if a["id"] != aid]
        try:
            portfolio.calcular_posicoes(restantes)
        except ValueError as e:
            return erro("Remover este aporte deixaria uma venda sem posição: " + str(e), 409)
        conn.execute("DELETE FROM aportes WHERE id = ? AND carteira_id = ?", (aid, cid))
        conn.commit()
        return jsonify({"ok": True})

    # ---------- Carteira ----------
    def instituicoes_dos_ativos(cids, linhas):
        """Onde está cada ativo (BB 0,62 · Nubank 0,06), pelos relatórios de posição de cada carteira."""
        partes = {}
        for i in cids:
            relatorios = [{"origem": r["origem"], "nome": r["nome"], "importado_em": r["importado_em"],
                           "itens": json.loads(r["itens"])}
                          for r in conn.execute("SELECT * FROM relatorios_posicao WHERE carteira_id = ?", (i,))]
            if not relatorios:
                continue
            # família: a quantidade de cada carteira vem só das operações dela
            linhas_i = linhas if len(cids) == 1 else montar_resumo([i])["ativos"]
            for t, lista in conferencia.por_instituicao(relatorios, linhas_i).items():
                for p in lista:
                    if p["nome"] == "outras":
                        continue
                    atual = partes.setdefault(t, {}).setdefault(p["nome"], {**p, "quantidade": 0.0})
                    atual["quantidade"] += p["quantidade"]
        por_ticker = {l["ticker"]: l for l in linhas if l["quantidade"] > 0}
        return {t: conferencia.completar_partes(list(v.values()), por_ticker[t])
                for t, v in partes.items() if t in por_ticker}

    @app.get("/api/carteira")
    def api_carteira():
        cid = carteiras_leitura()
        resumo = montar_resumo(cid)
        resumo["evolucao_aportes"] = portfolio.aportes_por_mes(listar_aportes(cid))
        todos_prov = listar_proventos(cid)
        prov = portfolio.resumo_proventos(todos_prov, resumo, hoje())
        por_ativo = {p["ticker"]: p for p in prov["por_ativo"]}
        mes, hoje_ = hoje()[:7], hoje()
        historico = {}
        for p in todos_prov:  # já em ordem do pagamento mais recente
            historico.setdefault(p["ticker"], []).append(p)
        for l in resumo["ativos"]:
            p = por_ativo.get(l["ticker"], {})
            l["proventos_total"] = p.get("total", 0.0)
            l["proventos_12m"] = p.get("ult_12m", 0.0)
            l["yoc_pct"] = p.get("yoc_pct")
            do_ativo = historico.get(l["ticker"], [])
            no_mes = [x for x in do_ativo if x["data_pagamento"][:7] == mes]
            l["proventos_mes"] = sum(x["valor_total"] for x in no_mes)
            l["proventos_mes_a_receber"] = sum(x["valor_total"] for x in no_mes if x["data_pagamento"] > hoje_)
            l["ultimos_proventos"] = [{"data": x["data_pagamento"], "tipo": portfolio.TIPOS_PROVENTO.get(x["tipo"], x["tipo"]),
                                       "valor": x["valor_total"], "quantidade": x.get("quantidade"),
                                       "unitario": x.get("valor_unitario"), "futuro": x["data_pagamento"] > hoje_}
                                      for x in do_ativo[:6]]
        resumo["proventos"] = {k: prov[k] for k in ("total", "ult_12m", "media_mensal_12m", "yoc_pct", "dy_pct")}
        resumo.update(portfolio.visao_por_categoria(resumo["ativos"]))
        tickers_mercado = [l["ticker"] for l in resumo["ativos"] if l.get("fonte_preco") not in (None, "manual", "curva", "tesouro")]
        resumo["cotacoes_em"] = mercado.atualizado_em(tickers_mercado)
        resumo["em_pregao"] = em_pregao()
        resumo["intervalo_minutos"] = intervalo_pregao()
        resumo["instituicoes"] = instituicoes_dos_ativos(cid, resumo["ativos"])
        resumo["por_carteira"] = []
        if len(cid) > 1:  # visão da família: quanto cada carteira representa
            nomes = {c["id"]: c for c in auth.carteiras_do_usuario(conn, g.usuario)}
            for i in cid:
                r = montar_resumo(i)
                resumo["por_carteira"].append({
                    "id": i, "nome": nomes[i]["nome"], "dono": nomes[i]["dono_nome"],
                    "valor": r["total_valor"], "custo": r["total_custo"], "lucro": r["lucro"],
                    "lucro_pct": r["lucro_pct"],
                    "peso_pct": r["total_valor"] / resumo["total_valor"] * 100 if resumo["total_valor"] else 0})
            resumo["por_carteira"].sort(key=lambda x: -x["valor"])
        return jsonify(resumo)

    # ---------- Conferência com os relatórios ----------
    @app.get("/api/conferencia")
    def api_conferencia():
        if (request.headers.get("X-Carteira") or request.args.get("carteira")) == "todas":
            return erro("A conferência é feita por carteira: selecione uma carteira.", 400)
        cid = carteira_atual()
        relatorios = [{"origem": r["origem"], "nome": r["nome"], "importado_em": r["importado_em"],
                       "itens": json.loads(r["itens"])}
                      for r in conn.execute("SELECT * FROM relatorios_posicao WHERE carteira_id = ?", (cid,))]
        if not relatorios:
            return jsonify({"vazio": True})
        resumo = montar_resumo([cid])
        return jsonify(conferencia.conferir(relatorios, resumo["ativos"], portfolio.CLASSES, listar_aportes([cid])))

    # ---------- Renda fixa ----------
    @app.get("/api/renda-fixa")
    def api_renda_fixa():
        cids = carteiras_leitura()
        ativos, aportes = listar_ativos(cids), listar_operacoes(cids)
        hoje_ = hoje()
        posicoes = portfolio.calcular_posicoes(aportes)
        cfg = configs_renda_fixa(ativos)
        rf, erros = avaliar_renda_fixa(ativos, aportes, [hoje_])
        vistos, itens = set(), []
        for a in ativos:
            t = a["ticker"]
            if t in vistos or not (a["classe"] == "renda_fixa" or t in cfg):
                continue
            vistos.add(t)
            p = posicoes.get(t)
            if not p or p["quantidade"] <= 0:
                continue
            c = cfg.get(t, a)
            if getattr(g, "vencimentos_tesouro", {}).get(t) and not c.get("vencimento"):
                c = {**c, "vencimento": g.vencimentos_tesouro[t]}
            r = (rf.get(t) or {}).get(hoje_)
            item = {"ticker": t, "nome": a.get("nome") or "", "indexador": c.get("indexador"),
                    "taxa": c.get("taxa"), "vencimento": c.get("vencimento"), "isento_ir": bool(c.get("isento_ir")),
                    "quantidade": p["quantidade"], "aplicado": p["custo"], "erro": erros.get(t)}
            if r:
                item.update({k: r[k] for k in ("bruto", "ir", "iof", "liquido", "rendimento", "dias_para_vencer",
                                                "vencido")})
                item["fonte"] = "tesouro" if c.get("indexador") == "tesouro" else "curva"
            else:  # sem indexador (ou índice indisponível): preço manual, sem cálculo de impostos
                valor = p["quantidade"] * a["preco_manual"] if a.get("preco_manual") else p["custo"]
                venc = c.get("vencimento")
                item.update({"bruto": valor, "ir": None, "iof": None, "liquido": None,
                             "rendimento": valor - p["custo"], "fonte": "manual" if a.get("preco_manual") else "custo",
                             "dias_para_vencer": (dt.date.fromisoformat(venc) - dt.date.fromisoformat(hoje_)).days
                             if venc else None, "vencido": bool(venc and venc <= hoje_)})
            item["rendimento_pct"] = item["rendimento"] / item["aplicado"] * 100 if item["aplicado"] else None
            itens.append(item)
        itens.sort(key=lambda x: (x["dias_para_vencer"] is None, x["dias_para_vencer"] or 0))
        com_liquido = [i for i in itens if i["liquido"] is not None]
        return jsonify({
            "itens": itens, "indexadores": rendafixa.INDEXADORES,
            "totais": {"aplicado": sum(i["aplicado"] for i in itens), "bruto": sum(i["bruto"] for i in itens),
                       "ir": sum(i["ir"] or 0 for i in itens), "iof": sum(i["iof"] or 0 for i in itens),
                       "liquido": sum(i["liquido"] for i in com_liquido) + sum(i["bruto"] for i in itens
                                                                                if i["liquido"] is None),
                       "sem_configuracao": sum(1 for i in itens if not i["indexador"])},
        })

    # ---------- Atualização das cotações ----------
    def tickers_de_mercado(cids=None):
        """Tickers com cotação de mercado: ativos das carteiras (ou de todas) e listas de acompanhamento."""
        if cids:
            f, ids = filtro_carteiras(cids)
            ativos = conn.execute(f"SELECT ticker, classe, preco_manual, indexador FROM ativos WHERE {f}", ids).fetchall()
            extras = conn.execute(f"SELECT ticker FROM acompanhamento WHERE {f}", ids).fetchall()
        else:
            ativos = conn.execute("SELECT ticker, classe, preco_manual, indexador FROM ativos").fetchall()
            extras = conn.execute("SELECT ticker FROM acompanhamento").fetchall()
        tickers = {a["ticker"] for a in ativos if not a["preco_manual"] and not a["indexador"]
                   and a["classe"] in ("acao", "fii", "etf", "bdr", "cripto", "exterior")}
        return sorted(tickers | {e["ticker"] for e in extras})

    def atualizar_cotacoes(tickers, forcar=False):
        ok, falhas = 0, {}
        for t in tickers:
            try:
                mercado.historico(t, forcar=forcar)
                ok += 1
            except MarketDataError as e:
                falhas[t] = str(e)
        return ok, falhas

    @app.post("/api/cotacoes/atualizar")
    def api_atualizar_cotacoes():
        cids = carteiras_leitura()
        ok, falhas = atualizar_cotacoes(tickers_de_mercado(cids), forcar=True)
        return jsonify({"ok": True, "atualizados": ok, "falhas": falhas,
                        "em": agora_brasilia().isoformat(timespec="minutes")})

    app.config["atualizar_cotacoes"] = lambda: atualizar_cotacoes(tickers_de_mercado())

    # ---------- Evolução e rentabilidade ----------
    @app.get("/api/evolucao")
    def api_evolucao():
        cids = carteiras_leitura()
        aportes = listar_operacoes(cids)
        hoje_ = hoje()
        precos, _, _, series = cotacoes(listar_ativos(cids), aportes, com_series=True)
        ev = evolucao.calcular_evolucao(aportes, listar_proventos(cids), series, precos, hoje_)
        referencias, falhas = {}, {}
        if ev["meses"]:
            inicio = ev["meses"][0]["mes"] + "-01"
            referencias, falhas = indices.series(inicio, hoje_)
        ev["referencias"] = referencias
        ev["nomes_referencias"] = NOMES_INDICES
        ev["falhas_referencias"] = falhas
        ev["resumo"] = evolucao.resumo_periodos(ev["meses"], referencias, hoje_) if ev["meses"] else {}
        return jsonify(ev)

    # ---------- Proventos ----------
    def hoje():
        return dt.date.today().isoformat()

    def listar_proventos(cids):
        f, ids = filtro_carteiras(cids)
        return db.rows(conn.execute(
            f"SELECT * FROM proventos WHERE {f} ORDER BY data_pagamento DESC, id DESC", ids))

    def inserir_provento(cid, d):
        ticker = (d.get("ticker") or "").upper().strip()
        tipo = d.get("tipo") or "dividendo"
        if not ticker or tipo not in portfolio.TIPOS_PROVENTO:
            raise ValueError("Ticker e tipo válidos são obrigatórios.")
        try:
            pagamento = dt.date.fromisoformat(d.get("data_pagamento") or "").isoformat()
            data_com = dt.date.fromisoformat(d["data_com"]).isoformat() if d.get("data_com") else None
            qtd = float(d["quantidade"]) if d.get("quantidade") not in (None, "") else None
            unit = float(d["valor_unitario"]) if d.get("valor_unitario") not in (None, "") else None
            total = float(d["valor_total"]) if d.get("valor_total") not in (None, "") else None
        except (TypeError, ValueError):
            raise ValueError("Datas e valores do provento devem ser válidos.")
        if total is None and qtd is not None and unit is not None:
            total = round(qtd * unit, 2)
        if total is None or total < 0:
            raise ValueError("Informe o valor total (ou quantidade e valor por cota).")
        cur = conn.execute(
            """INSERT INTO proventos (carteira_id, ticker, tipo, data_com, data_pagamento, quantidade,
               valor_unitario, valor_total, obs) VALUES (?,?,?,?,?,?,?,?,?)""",
            (cid, ticker, tipo, data_com, pagamento, qtd, unit, total, d.get("obs") or ""))
        return cur.lastrowid

    @app.get("/api/proventos")
    def api_proventos():
        cid = carteiras_leitura()
        lista = listar_proventos(cid)
        return jsonify({"itens": lista,
                        "resumo": portfolio.resumo_proventos(lista, montar_resumo(cid), hoje())})

    @app.post("/api/proventos")
    def api_criar_provento():
        cid = carteira_atual("editar")
        try:
            pid = inserir_provento(cid, request.get_json(silent=True) or {})
        except ValueError as e:
            return erro(str(e))
        conn.commit()
        return jsonify({"ok": True, "id": pid}), 201

    @app.delete("/api/proventos/<int:pid>")
    def api_remover_provento(pid):
        cid = carteira_atual("editar")
        conn.execute("DELETE FROM proventos WHERE id = ? AND carteira_id = ?", (pid, cid))
        conn.commit()
        return jsonify({"ok": True})

    @app.get("/api/proventos/estimar")
    def api_estimar_proventos():
        """Busca proventos por ação nas fontes e calcula quanto você recebeu/receberá."""
        cid = carteiras_leitura()
        aportes = listar_operacoes(cid)
        forcar = request.args.get("atualizar") == "1"
        por_ticker, fontes, falhas = {}, {}, {}
        for t in sorted({a["ticker"] for a in aportes}):
            try:
                por_ticker[t], fontes[t] = mercado.proventos(t, forcar)
            except MarketDataError as e:
                falhas[t] = str(e)
        itens = portfolio.estimar_proventos(aportes, por_ticker, listar_proventos(cid), hoje())
        return jsonify({"itens": itens, "fontes": fontes, "falhas": falhas})

    @app.post("/api/proventos/importar")
    def api_importar_proventos():
        cid = carteira_atual("editar")
        itens = (request.get_json(silent=True) or {}).get("itens") or []
        try:
            for d in itens:
                inserir_provento(cid, {**d, "obs": d.get("obs") or "importado"})
        except ValueError as e:
            conn.rollback()
            return erro(str(e))
        conn.commit()
        return jsonify({"ok": True, "importados": len(itens)}), 201

    # ---------- Fluxo: compras, vendas e recebidos ----------
    @app.get("/api/fluxo")
    def api_fluxo():
        cid = carteiras_leitura()
        hoje_ = hoje()
        try:
            inicio = dt.date.fromisoformat(request.args.get("inicio") or "0001-01-01").isoformat()
            fim = dt.date.fromisoformat(request.args.get("fim") or hoje_).isoformat()
        except ValueError:
            return erro("Período inválido.")
        if inicio > fim:
            return erro("A data inicial deve ser anterior à final.")
        return jsonify(portfolio.fluxo(listar_operacoes(cid), listar_proventos(cid), inicio, fim, hoje_))

    # ---------- Importação de extratos da B3 ----------
    def preco_em(ticker, data):
        """Fechamento do ativo na data (ou no último pregão antes dela), se houver cotação."""
        try:
            serie, _ = mercado.historico(ticker)
        except MarketDataError:
            return None
        anteriores = [c for d, c in serie if d <= data]
        return anteriores[-1] if anteriores else None

    CAMPOS_FOTO = ("ticker", "classe", "quantidade", "valor_atual", "preco_atual", "preco_medio",
                   "sem_quantidade", "tesouro", "vencimento", "nome")

    def eh_posicao_inicial(a):
        return (a.get("obs") or "").startswith("posição inicial (")

    def propor_ajustes(cid, conc, posicao, existentes, com_ops_novas, estimadas):
        """Diferenças de quantidade entre o relatório e o sistema em ativos sem operações neste extrato.

        Em vez de virar "posição inicial" (na data de abertura) ou só um aviso de divergência, cada
        diferença vira um ajuste na data do relatório, que o usuário confirma e classifica.
        Retira de `conc` os itens transformados em ajuste.
        """
        no_relatorio = {p["ticker"]: p for p in posicao}
        classes = {a["ticker"]: a["classe"] for a in listar_ativos(cid)}
        posicoes = portfolio.calcular_posicoes(existentes)
        data, ajustes = hoje(), []

        def elegivel(ticker, classe):
            return (ticker not in com_ops_novas and ticker not in estimadas
                    and classe in portfolio.CLASSES_INTEIRAS)

        def item(ticker, classe, qtd_rel, qtd_sis, marcado, motivo):
            dif = round(qtd_rel - qtd_sis, 8)
            pos = posicoes.get(ticker) or {}
            fator = qtd_rel / qtd_sis if qtd_sis > 0 and qtd_rel > 0 else None
            p = no_relatorio.get(ticker) or {}
            cotacao = preco_em(ticker, data)
            return {"ticker": ticker, "classe": classe, "qtd_relatorio": qtd_rel, "qtd_sistema": qtd_sis,
                    "diferenca": dif, "data": data, "fator": fator, "marcado": marcado, "motivo": motivo,
                    "preco_medio": pos.get("preco_medio") or 0.0,
                    "preco_sugerido": p.get("preco_medio") if dif > 0 and p.get("preco_medio") else cotacao,
                    "cotacao": cotacao,
                    "acao": "compra" if dif > 0 else "baixa"}

        restantes = []
        for x in conc["posicoes_iniciais"]:
            if elegivel(x["ticker"], x["classe"]):
                qtd_sis = round(x["qtd_b3"] - x["quantidade"], 8)
                ajustes.append(item(x["ticker"], x["classe"], x["qtd_b3"], qtd_sis, True,
                                    "O relatório mostra mais do que o sistema."))
            else:
                restantes.append(x)
        conc["posicoes_iniciais"] = restantes
        restantes = []
        for x in conc["divergencias"]:
            classe = (no_relatorio.get(x["ticker"]) or {}).get("classe") or classes.get(x["ticker"], "outro")
            if elegivel(x["ticker"], classe):
                presente = x["ticker"] in no_relatorio
                ajustes.append(item(x["ticker"], classe, x["qtd_b3"], x["qtd_sistema"], presente,
                                    "O relatório mostra menos do que o sistema." if presente else
                                    "Não aparece no relatório: marque se o ativo saiu da carteira."))
            else:
                restantes.append(x)
        conc["divergencias"] = restantes
        return sorted(ajustes, key=lambda a: a["ticker"])

    @app.post("/api/importar/b3/previa")
    def api_importar_b3_previa():
        """Lê um ou mais extratos (Posição, Negociação, Movimentação, Eventos) e monta a prévia."""
        cid = carteira_atual("editar")
        arquivos = [a for a in request.files.getlist("arquivo") if a and a.filename]
        if not arquivos:
            return erro("Selecione o arquivo do extrato.")
        modo = request.form.get("modo") or "completa"  # completa | parcial (soma ao que já existe)
        previa = {"arquivos": [], "aportes": [], "proventos": [], "ignorados": [], "posicao": [], "modo": modo}
        por_arquivo, vistos = [], set()
        for arq in arquivos:
            conteudo = arq.read()
            digest = hashlib.sha256(conteudo).hexdigest()
            if digest in vistos:
                continue  # o mesmo arquivo selecionado duas vezes
            vistos.add(digest)
            try:
                r = analisar_extrato(conteudo, arq.filename)
            except ErroImportacao as e:
                dica = (" Este formato ainda não é lido: rode o diagnóstico (python diagnostico_importacao.py "
                        "\"caminho do arquivo\") e envie o resultado para o leitor ser ajustado."
                        if request.form.get("fonte") in ("tesouro", "banco") else "")
                return erro(f"{arq.filename}: {e}{dica}")
            anterior = conn.execute("SELECT importado_em FROM importacoes WHERE carteira_id = ? AND hash = ?",
                                    (cid, digest)).fetchone()
            previa["arquivos"].append({"nome": arq.filename, "tipo": r["tipo_arquivo"], "origem": r["origem"],
                                       "hash": digest, "ja_importado": anterior["importado_em"] if anterior else None,
                                       # fotografia da posição do relatório, para a conferência do patrimônio
                                       "posicao": [{k: p.get(k) for k in CAMPOS_FOTO} for p in r["posicao"]]})
            for chave in ("aportes", "proventos"):
                previa[chave].extend({**x, "origem": r["origem"]} for x in r[chave])
            if r["posicao"]:
                por_arquivo.append((arq.filename, r["origem"], r["posicao"]))
            previa["ignorados"].extend({**g, "arquivo": arq.filename} for g in r["ignorados"])
        previa["posicao"], previa["conflitos"] = mesclar_posicoes(por_arquivo)
        tipos = [a["tipo"] for a in previa["arquivos"]]
        if "movimentacao" in tipos and "eventos" in tipos:
            previa["aviso"] = ("Você enviou Movimentação e Eventos: os proventos podem aparecer duas vezes. "
                               "Desmarque os de um dos dois.")
        previa["tipo_arquivo"] = tipos[0] if len(tipos) == 1 else "varios"
        existentes = listar_operacoes(cid)
        marcar_duplicados(previa, listar_aportes(cid), listar_proventos(cid))
        previa["conciliacao"] = None
        estimadas = set()
        for p in previa["posicao"]:
            # Relatórios só com saldo: para ativos de bolsa, estima a quantidade pela cotação atual.
            if p.get("sem_quantidade") and p["classe"] in portfolio.CLASSES_INTEIRAS and p.get("valor_atual"):
                cotacao, _ = mercado.preco_atual(p["ticker"])
                if cotacao and round(p["valor_atual"] / cotacao) >= 1:
                    p["quantidade"] = float(round(p["valor_atual"] / cotacao))
                    p["preco_atual"], p["sem_quantidade"] = cotacao, False
                    estimadas.add(p["ticker"])
        # Tesouro informado só pelo saldo: quantidade de títulos pelo preço oficial do dia
        tesouros = {p["ticker"]: (p["ticker"], p.get("vencimento")) for p in previa["posicao"]
                    if p.get("tesouro") and p.get("sem_quantidade") and p.get("valor_atual")}
        if tesouros:
            pus, _, _ = tesouro.precos(tesouros, demo=modo_demo())
            for p in previa["posicao"]:
                serie_pu = pus.get(p["ticker"])
                if serie_pu:
                    pu = serie_pu[-1][1]
                    p["quantidade"] = round(p["valor_atual"] / pu, 2)
                    p["preco_atual"], p["sem_quantidade"] = pu, False
                    estimadas.add(p["ticker"])
        previa["ajustes"], previa["ajustes_anteriores"] = [], []
        com_ops_novas = {a["ticker"] for a in previa["aportes"] if not a.get("ja_registrado")}
        if com_ops_novas:
            # ajustes feitos antes sem a operação real: as operações deste extrato os substituem
            primeira_nova = {}
            for a in previa["aportes"]:
                if not a.get("ja_registrado"):
                    primeira_nova[a["ticker"]] = min(primeira_nova.get(a["ticker"], a["data"]), a["data"])

            def substituivel(a):
                if a["ticker"] not in com_ops_novas or portfolio.eh_evento(a):
                    return False
                if a.get("ajuste"):
                    return True
                # posição inicial de uma importação anterior, com data depois de operações agora conhecidas
                # (só com a posição atual junto: é ela que permite recalcular a posição inicial correta)
                return bool(previa["posicao"]) and eh_posicao_inicial(a) and primeira_nova[a["ticker"]] < a["data"]

            previa["ajustes_anteriores"] = [
                {**{k: a.get(k) for k in ("id", "data", "ticker", "tipo", "quantidade", "preco")},
                 "ajuste": a.get("ajuste") or "posicao_inicial"}
                for a in existentes if substituivel(a)]
            ids_anteriores = {a["id"] for a in previa["ajustes_anteriores"]}
            existentes = [a for a in existentes if a.get("id") not in ids_anteriores]
        if previa["posicao"]:
            # parcial: o relatório mostra só uma instituição; a posição dele soma ao que já existe
            # tesouro: os extratos do Tesouro Direto são a posição completa só dos títulos públicos
            base = [] if modo == "parcial" else [a for a in existentes if a["ticker"].startswith("TESOURO")] \
                if modo == "tesouro" else existentes
            conc = conciliar_posicao(previa["posicao"], base, previa["aportes"], hoje())
            if modo == "completa" and any(not portfolio.eh_evento(a) for a in existentes):
                previa["ajustes"] = propor_ajustes(cid, conc, previa["posicao"], existentes, com_ops_novas, estimadas)
                ausentes = sum(1 for a in previa["ajustes"] if not a["marcado"])
                if ausentes:
                    previa["aviso_ajustes"] = (
                        f"{ausentes} ativo(s) do sistema não aparecem nestes relatórios. Se eles mostram só uma "
                        "instituição, escolha “Só uma instituição” e leia de novo: no modo atual o sistema entende "
                        "que os relatórios são toda a sua posição.")
            for item in conc["posicoes_iniciais"]:
                item["quantidade_estimada"] = item["ticker"] in estimadas
            for item in conc["posicoes_iniciais"]:
                if item["preco"] is None and item["classe"] in portfolio.CLASSES_INTEIRAS:
                    item["preco"] = preco_em(item["ticker"], item["data"])
                    if item["preco"] is not None:
                        item["preco_origem"] = f"cotação de {item['data']} (estimado)"
            previa["conciliacao"] = conc
            ativos = {a["ticker"]: a for a in listar_ativos(cid)}
            previa["ajustes_ativos"] = [
                {"ticker": p["ticker"], "classe": p["classe"], "nome": p["nome"],
                 "classe_atual": ativos.get(p["ticker"], {}).get("classe"),
                 "indexador": "tesouro" if p.get("tesouro") and not p.get("sem_quantidade")
                 and not p.get("sem_preco_oficial") else None,
                 "vencimento": p.get("vencimento"),
                 # renda fixa, Tesouro, fundos e previdência não têm cotação online: usa o valor do relatório
                 "preco_manual": round(p["preco_atual"], 6)
                 if p["classe"] not in portfolio.CLASSES_INTEIRAS and p["preco_atual"] else None}
                for p in previa["posicao"]]
            # a classe da posição (aba do extrato) é mais confiável que a sugerida pelo ticker
            classes = {p["ticker"]: p["classe"] for p in previa["posicao"]}
            for a in previa["aportes"]:
                a["classe"] = classes.get(a["ticker"], a["classe"])
        return jsonify(previa)

    @app.get("/api/importacoes")
    def api_importacoes():
        f, ids = filtro_carteiras(carteiras_leitura())
        return jsonify(db.rows(conn.execute(
            f"SELECT nome, origem, tipo, importado_em FROM importacoes WHERE {f} ORDER BY importado_em DESC LIMIT 50", ids)))

    @app.post("/api/importar/b3/confirmar")
    def api_importar_b3_confirmar():
        cid = carteira_atual("editar")
        d = request.get_json(silent=True) or {}
        try:  # cópia de segurança do banco antes de gravar a importação
            copia = backup.antes_de_importar(conn.path, pasta_backup())
        except Exception as e:
            return erro(f"Importação cancelada: não foi possível fazer a cópia de segurança antes ({e}).", 500)
        novos_aportes, novos_proventos = d.get("aportes") or [], d.get("proventos") or []
        validos = []
        for a in novos_aportes:
            try:
                item = {"id": 10**12 + len(validos), "data": dt.date.fromisoformat(a["data"]).isoformat(),
                        "ticker": str(a["ticker"]).upper().strip(), "tipo": a.get("tipo", "compra"),
                        "quantidade": float(a["quantidade"]), "preco": float(a["preco"]),
                        "taxas": float(a.get("taxas") or 0), "classe": a.get("classe") or "acao",
                        "obs": a.get("obs") or "importado B3"}
            except (KeyError, TypeError, ValueError):
                return erro("Operação inválida na importação.")
            if item["tipo"] not in ("compra", "venda") or item["quantidade"] <= 0 or not item["ticker"] \
                    or item["classe"] not in portfolio.CLASSES:
                return erro(f"Operação inválida: {item['ticker']} em {item['data']}.")
            validos.append(item)
        # ajustes de posição (diferenças entre o relatório e o sistema, confirmadas pelo usuário)
        novos_eventos = []
        for aj in d.get("ajustes") or []:
            try:
                ticker = str(aj["ticker"]).upper().strip()
                data_aj = dt.date.fromisoformat(aj["data"]).isoformat()
                acao = aj["acao"]
                if acao in ("desdobramento", "grupamento"):
                    fator = float(aj["fator"])
                    if not ticker or fator <= 0:
                        raise ValueError
                    novos_eventos.append({"ticker": ticker, "data": data_aj, "fator": fator,
                                          "tipo": "desdobramento" if fator >= 1 else "grupamento"})
                    continue
                if acao not in portfolio.AJUSTES:
                    raise ValueError
                qtd, preco = abs(float(aj["quantidade"])), float(aj.get("preco") or 0)
                if not ticker or qtd <= 0 or preco < 0:
                    raise ValueError
            except (KeyError, TypeError, ValueError):
                return erro(f"Ajuste inválido: {aj.get('ticker')}. Confira a quantidade, o preço e a data.")
            classe = aj.get("classe") if aj.get("classe") in portfolio.CLASSES else "acao"
            validos.append({"id": 10**12 + len(validos), "data": data_aj, "ticker": ticker,
                            "tipo": "compra" if acao in ("compra", "bonificacao") else "venda",
                            "quantidade": qtd, "preco": preco, "taxas": 0.0, "classe": classe, "ajuste": acao,
                            "obs": f"ajuste de posição pelo relatório: {portfolio.AJUSTES[acao].split(' (')[0].lower()}"})
        remover = {int(i) for i in d.get("remover_ajustes") or [] if str(i).isdigit()}
        if remover:  # só ajustes desta carteira podem ser removidos
            remover &= {r["id"] for r in conn.execute(
                "SELECT id FROM aportes WHERE carteira_id = ? AND (ajuste IS NOT NULL OR obs LIKE 'posição inicial (%')",
                (cid,))}
        base = [a for a in listar_operacoes(cid) if portfolio.eh_evento(a) or a["id"] not in remover]
        try:
            portfolio.calcular_posicoes(base + validos + portfolio.com_eventos([], novos_eventos))
        except ValueError as e:
            return erro(f"{e}. Envie junto o relatório de Posição atual da B3 (o sistema calcula a posição "
                        "inicial que cobre essas vendas) ou importe um período maior, desde a primeira compra.", 409)
        for i in remover:
            conn.execute("DELETE FROM aportes WHERE id = ? AND carteira_id = ?", (i, cid))
        for e in novos_eventos:
            conn.execute("INSERT INTO eventos (carteira_id, ticker, data, tipo, fator, obs) VALUES (?,?,?,?,?,?)",
                         (cid, e["ticker"], e["data"], e["tipo"], e["fator"], "ajuste de posição pelo relatório"))
        for aj in d.get("ativos") or []:
            ticker = str(aj.get("ticker") or "").upper().strip()
            classe = aj.get("classe") if aj.get("classe") in portfolio.CLASSES else None
            if not ticker or not classe:
                continue
            manual = aj.get("preco_manual")
            manual = float(manual) if manual not in (None, "") else None
            indexador = aj.get("indexador") if aj.get("indexador") in rendafixa.INDEXADORES else None
            vencimento = aj.get("vencimento") or None
            conn.execute(
                """INSERT INTO ativos (carteira_id, ticker, nome, classe, preco_manual, indexador, vencimento)
                   VALUES (?, ?, ?, ?, ?, ?, ?)
                   ON CONFLICT(carteira_id, ticker) DO UPDATE SET classe = excluded.classe,
                   nome = CASE WHEN excluded.nome != '' THEN excluded.nome ELSE ativos.nome END,
                   preco_manual = COALESCE(excluded.preco_manual, ativos.preco_manual),
                   indexador = COALESCE(excluded.indexador, ativos.indexador),
                   vencimento = COALESCE(excluded.vencimento, ativos.vencimento)""",
                (cid, ticker, (aj.get("nome") or "")[:80], classe, manual, indexador, vencimento))
        existentes = {r["ticker"] for r in listar_ativos(cid)}
        for a in validos:
            if a["ticker"] not in existentes:
                conn.execute("INSERT INTO ativos (carteira_id, ticker, classe) VALUES (?, ?, ?)",
                             (cid, a["ticker"], a["classe"]))
                existentes.add(a["ticker"])
            conn.execute(
                """INSERT INTO aportes (carteira_id, data, ticker, tipo, quantidade, preco, taxas, obs, ajuste)
                   VALUES (?,?,?,?,?,?,?,?,?)""",
                (cid, a["data"], a["ticker"], a["tipo"], a["quantidade"], a["preco"], a["taxas"], a["obs"],
                 a.get("ajuste")))
        try:
            for p in novos_proventos:
                inserir_provento(cid, {**p, "obs": p.get("obs") or "importado B3"})
        except ValueError as e:
            conn.rollback()
            return erro(str(e))
        agora = dt.datetime.now().isoformat(timespec="minutes")
        for a in d.get("arquivos") or []:
            itens = [{k: p.get(k) for k in CAMPOS_FOTO} for p in a.get("posicao") or []
                     if isinstance(p, dict) and p.get("ticker")]
            if itens and a.get("origem"):
                conn.execute("""INSERT INTO relatorios_posicao (carteira_id, origem, nome, hash, importado_em, itens)
                                VALUES (?, ?, ?, ?, ?, ?)""",
                             (cid, str(a["origem"])[:60], (a.get("nome") or "")[:200], a.get("hash"), agora,
                              json.dumps(itens)))
            if a.get("hash"):
                conn.execute("""INSERT OR IGNORE INTO importacoes (carteira_id, hash, nome, origem, tipo, importado_em)
                                VALUES (?, ?, ?, ?, ?, ?)""",
                             (cid, a["hash"], (a.get("nome") or "")[:200], a.get("origem"), a.get("tipo"), agora))
        conn.commit()
        n_ajustes = sum(1 for a in validos if a.get("ajuste"))
        return jsonify({"ok": True, "copia_seguranca": os.path.basename(copia),
                        "aportes": len(validos) - n_ajustes, "ajustes": n_ajustes + len(novos_eventos),
                        "ajustes_removidos": len(remover), "proventos": len(novos_proventos),
                        "ativos": len(d.get("ativos") or [])}), 201

    # ---------- Eventos corporativos ----------
    @app.get("/api/eventos")
    def api_eventos():
        return jsonify({"itens": listar_eventos(carteiras_leitura()), "tipos": portfolio.TIPOS_EVENTO})

    @app.post("/api/eventos")
    def api_criar_evento():
        cid = carteira_atual("editar")
        d = request.get_json(silent=True) or {}
        ticker = (d.get("ticker") or "").upper().strip()
        tipo = d.get("tipo") or "desdobramento"
        try:
            data = dt.date.fromisoformat(d.get("data") or "").isoformat()
            fator = float(str(d.get("fator")).replace(",", "."))
        except (TypeError, ValueError):
            return erro("Data e fator do evento devem ser válidos.")
        if not ticker or tipo not in portfolio.TIPOS_EVENTO or fator <= 0:
            return erro("Ticker, tipo e fator (maior que zero) são obrigatórios.")
        duplicado = conn.execute("SELECT 1 FROM eventos WHERE carteira_id = ? AND ticker = ? AND data = ? AND tipo = ?",
                                 (cid, ticker, data, tipo)).fetchone()
        if duplicado:
            return erro("Este evento já está registrado.", 409)
        cur = conn.execute("INSERT INTO eventos (carteira_id, ticker, data, tipo, fator, obs) VALUES (?,?,?,?,?,?)",
                           (cid, ticker, data, tipo, fator, d.get("obs") or ""))
        conn.commit()
        return jsonify({"ok": True, "id": cur.lastrowid}), 201

    @app.delete("/api/eventos/<int:eid>")
    def api_remover_evento(eid):
        cid = carteira_atual("editar")
        restantes = portfolio.com_eventos(listar_aportes(cid), [e for e in listar_eventos(cid) if e["id"] != eid])
        try:
            portfolio.calcular_posicoes(restantes)
        except ValueError as e:
            return erro("Remover este evento deixaria uma venda maior que a posição: " + str(e), 409)
        conn.execute("DELETE FROM eventos WHERE id = ? AND carteira_id = ?", (eid, cid))
        conn.commit()
        return jsonify({"ok": True})

    @app.get("/api/eventos/sugeridos")
    def api_eventos_sugeridos():
        """Eventos informados pelas fontes que afetam a carteira e ainda não foram registrados."""
        cid = carteiras_leitura()
        ops, hoje_ = listar_operacoes(cid), hoje()
        registrados = {(e["ticker"], e["data"], e["tipo"]) for e in listar_eventos(cid)}
        primeiro = {}
        for a in ops:
            if a.get("tipo") != "evento":
                primeiro[a["ticker"]] = min(primeiro.get(a["ticker"], a["data"]), a["data"])
        itens, falhas = [], {}
        for t in sorted(primeiro):
            try:
                eventos, fonte = mercado.eventos(t, request.args.get("atualizar") == "1")
            except MarketDataError as e:
                falhas[t] = str(e)
                continue
            for e in eventos:
                if not (primeiro[t] <= e["data_com"] <= hoje_) or (t, e["data_com"], e["tipo"]) in registrados:
                    continue
                qtd = portfolio.quantidade_na_data(ops, t, e["data_com"])
                if qtd <= 0:
                    continue
                itens.append({"ticker": t, "data": e["data_com"], "tipo": e["tipo"], "fator": e["fator"],
                              "descricao": e.get("descricao") or "", "fonte": fonte,
                              "quantidade_antes": qtd, "quantidade_depois": qtd * e["fator"]})
        return jsonify({"itens": sorted(itens, key=lambda x: x["data"], reverse=True), "falhas": falhas})

    # ---------- Agenda e projeção de renda ----------
    @app.get("/api/proventos/agenda")
    def api_agenda():
        cids = carteiras_leitura()
        ops, hoje_ = listar_operacoes(cids), hoje()
        registrados = listar_proventos(cids)
        resumo = montar_resumo(cids)
        fonte_por_ticker, falhas = {}, {}
        for t in sorted({l["ticker"] for l in resumo["ativos"] if l["quantidade"] > 0}):
            try:
                fonte_por_ticker[t], _ = mercado.proventos(t)
            except MarketDataError as e:
                falhas[t] = str(e)
        proj = portfolio.projecao_renda(ops, fonte_por_ticker, registrados, hoje_)
        proj["numero_magico"] = portfolio.numero_magico(resumo["ativos"], fonte_por_ticker, registrados, ops, hoje_)
        metas = [r["meta_renda_mensal"] for r in conn.execute(
            f"SELECT meta_renda_mensal FROM carteiras WHERE id IN ({','.join('?' * len(cids))})", cids)]
        proj["meta_mensal"] = sum(m for m in metas if m) or None
        proj["falhas"] = falhas
        return jsonify(proj)

    @app.put("/api/carteiras/<int:cid>/meta-renda")
    def api_meta_renda(cid):
        if not auth.permissoes(conn, g.usuario, cid)["editar"]:
            raise ErroAcesso("Você não pode alterar esta carteira.", 403)
        d = request.get_json(silent=True) or {}
        try:
            valor = float(d["valor"]) if d.get("valor") not in (None, "") else None
        except (TypeError, ValueError):
            return erro("Valor inválido.")
        conn.execute("UPDATE carteiras SET meta_renda_mensal = ? WHERE id = ?", (valor, cid))
        conn.commit()
        return jsonify({"ok": True})

    # ---------- Imposto de Renda ----------
    @app.get("/api/impostos")
    def api_impostos():
        if (request.headers.get("X-Carteira") or request.args.get("carteira")) == "todas":
            return erro("O Imposto de Renda é calculado por pessoa: selecione a carteira de uma pessoa.", 400)
        cid = carteira_atual()
        hoje_ = hoje()
        try:
            ano = int(request.args.get("ano") or hoje_[:4])
        except ValueError:
            return erro("Ano inválido.")
        ops, ativos, provs = listar_operacoes(cid), listar_ativos(cid), listar_proventos(cid)
        classes = {a["ticker"]: a["classe"] for a in ativos}
        apuracao = impostos.apurar(ops, classes, ate_mes=hoje_[:7])
        meses = [m for m in apuracao if m["mes"].startswith(str(ano))]
        ultimo = meses[-1] if meses else None
        anos = sorted({int(o["data"][:4]) for o in ops} | {int(p["data_pagamento"][:4]) for p in provs}
                      | {int(hoje_[:4])}, reverse=True)
        return jsonify({
            "ano": ano, "anos": anos, "apuracao": meses, "nomes_pools": impostos.NOME_POOL,
            "resumo": {
                "imposto_devido": sum(m["imposto_devido"] for m in meses),
                "darf_total": sum(m["darf"] for m in meses),
                "lucro_isento": sum(m["lucro_isento"] for m in meses),
                "vendas_acoes": sum(m["vendas_acoes"] for m in meses),
                "prejuizo_acumulado": ultimo["prejuizo_acumulado"] if ultimo else {},
                "darfs_pendentes": [{"mes": m["mes"], "valor": m["darf"], "vencimento": m["vencimento"]}
                                    for m in meses if m["darf"] and m["vencimento"] >= hoje_],
            },
            "declaracao": impostos.declaracao(ops, provs, ativos, apuracao, ano),
        })

    # ---------- Metas por categoria e diversificação ----------
    @app.get("/api/metas-classe")
    def api_metas_classe():
        cid = carteira_atual()
        return jsonify({"metas": metas_classe(cid), "classes": portfolio.CLASSES})

    @app.put("/api/metas-classe")
    def api_salvar_metas_classe():
        cid = carteira_atual("editar")
        d = request.get_json(silent=True) or {}
        try:
            metas = {c: float(v) for c, v in (d.get("metas") or {}).items() if v not in (None, "") and c in portfolio.CLASSES}
        except (TypeError, ValueError):
            return erro("As metas devem ser números.")
        if any(v < 0 for v in metas.values()):
            return erro("As metas não podem ser negativas.")
        conn.execute("DELETE FROM metas_classe WHERE carteira_id = ?", (cid,))
        conn.executemany("INSERT INTO metas_classe (carteira_id, classe, meta_pct) VALUES (?, ?, ?)",
                         [(cid, c, v) for c, v in metas.items() if v > 0])
        conn.commit()
        return jsonify({"ok": True, "soma": sum(metas.values())})

    def setor_do_ativo(a):
        if a.get("setor"):
            return a["setor"]
        classe = a.get("classe")
        if classe in ("acao", "bdr"):
            try:
                f, _ = mercado.fundamentos(a["ticker"])
                if f and f.get("setor"):
                    return f["setor"]
            except MarketDataError:
                pass
            return "Setor não informado"
        return {"fii": "Fundos imobiliários", "etf": "ETFs", "renda_fixa": "Renda fixa", "cripto": "Criptoativos",
                "exterior": "Exterior"}.get(classe, "Outros")

    def indexador_do_ativo(a):
        classe, idx, nome = a.get("classe"), (a.get("indexador") or ""), a["ticker"].upper()
        if classe != "renda_fixa":
            return "Renda variável" if classe in ("acao", "fii", "etf", "bdr") else portfolio.CLASSES.get(classe, "Outros")
        if idx in ("cdi", "selic") or "SELIC" in nome:
            return "Pós-fixado (CDI/Selic)"
        if idx == "ipca" or "IPCA" in nome:
            return "Inflação (IPCA+)"
        if idx == "pre" or "PREFIXADO" in nome:
            return "Prefixado"
        return "Renda fixa sem indexador"

    @app.get("/api/diversificacao")
    def api_diversificacao():
        cids = carteiras_leitura()
        resumo = montar_resumo(cids)
        ativos = {a["ticker"]: a for a in listar_ativos(cids)}
        total = resumo["total_valor"] or 0
        setores, indexadores, prazos, concentracao = defaultdict(float), defaultdict(float), defaultdict(float), []
        hoje_d = dt.date.fromisoformat(hoje())
        for l in resumo["ativos"]:
            if l["quantidade"] <= 0:
                continue
            a = {**ativos.get(l["ticker"], {}), "ticker": l["ticker"], "classe": l["classe"]}
            setores[setor_do_ativo(a)] += l["valor"]
            indexadores[indexador_do_ativo(a)] += l["valor"]
            venc = a.get("vencimento")
            if l["classe"] in ("acao", "fii", "etf", "bdr", "cripto") or "TESOURO" in l["ticker"].upper():
                prazo = "Resgate em até 2 dias úteis"
            elif venc:
                anos = (dt.date.fromisoformat(venc) - hoje_d).days / 365
                prazo = "Vence em até 1 ano" if anos <= 1 else "Vence em 1 a 3 anos" if anos <= 3 else "Vence em mais de 3 anos"
            else:
                prazo = "Prazo não informado"
            prazos[prazo] += l["valor"]
            if total and l["valor"] / total * 100 >= LIMITE_CONCENTRACAO:
                concentracao.append({"tipo": "ativo", "nome": l["ticker"], "pct": l["valor"] / total * 100})
        def lista(d):
            return [{"nome": k, "valor": v, "pct": v / total * 100 if total else 0} for k, v in sorted(d.items(), key=lambda x: -x[1])]
        for s_ in lista(setores):
            if s_["pct"] >= LIMITE_SETOR and s_["nome"] not in ("Renda fixa", "Setor não informado"):
                concentracao.append({"tipo": "setor", "nome": s_["nome"], "pct": s_["pct"]})
        metas = metas_classe(cids)
        soma = sum(metas.values())
        categorias = {c["classe"]: c for c in resumo["categorias"]}
        comparacao = [{"classe": c, "rotulo": portfolio.CLASSES[c],
                       "atual_pct": categorias[c]["peso_pct"] if c in categorias else 0.0,
                       "meta_pct": metas.get(c, 0) / soma * 100 if soma else None,
                       "valor": categorias[c]["valor"] if c in categorias else 0.0}
                      for c in portfolio.CLASSES if c in categorias or metas.get(c)]
        return jsonify({"setores": lista(setores), "indexadores": lista(indexadores),
                        "prazos": lista(prazos), "concentracao": concentracao, "metas_classe": metas,
                        "categorias": comparacao, "limites": {"ativo": LIMITE_CONCENTRACAO, "setor": LIMITE_SETOR}})

    # ---------- Lista de acompanhamento ----------
    def analise_ativo(ticker):
        """Cotação, variação do dia, DY, P/L, P/VP, preço-teto (Bazin) e preço justo (Graham)."""
        out = {"ticker": ticker}
        try:
            serie, fonte = mercado.historico(ticker)
            out["preco"], out["fonte"] = serie[-1][1], fonte
            out["variacao_pct"] = (serie[-1][1] / serie[-2][1] - 1) * 100 if len(serie) > 1 and serie[-2][1] else None
        except MarketDataError as e:
            out["erro"] = str(e)
            return out
        try:
            provs, _ = mercado.proventos(ticker)
        except MarketDataError:
            provs = []
        um_ano = (dt.date.today() - dt.timedelta(days=365)).isoformat()
        div12 = sum(float(p["valor"]) for p in provs if um_ano < p["data_com"] <= hoje())
        out["proventos_12m"] = div12
        out["dy_pct"] = div12 / out["preco"] * 100 if out["preco"] else None
        out["preco_teto_bazin"] = div12 / 0.06 if div12 else None  # DY mínimo de 6% ao ano
        try:
            f, _ = mercado.fundamentos(ticker)
        except MarketDataError:
            f = {}
        f = f or {}
        out.update({k: f.get(k) for k in ("pl", "pvp", "lpa", "vpa", "setor")})
        lpa, vpa = f.get("lpa"), f.get("vpa")
        out["preco_justo_graham"] = (22.5 * lpa * vpa) ** 0.5 if lpa and vpa and lpa > 0 and vpa > 0 else None
        for chave, nome in (("preco_teto_bazin", "margem_bazin_pct"), ("preco_justo_graham", "margem_graham_pct")):
            out[nome] = (out[chave] / out["preco"] - 1) * 100 if out.get(chave) and out["preco"] else None
        return out

    @app.get("/api/acompanhamento")
    def api_acompanhamento():
        cids = carteiras_leitura()
        f, ids = filtro_carteiras(cids)
        itens = db.rows(conn.execute(f"SELECT * FROM acompanhamento WHERE {f} ORDER BY ticker", ids))
        alertas = db.rows(conn.execute(f"SELECT * FROM alertas_preco WHERE {f} ORDER BY ticker, preco", ids))
        posicoes = portfolio.calcular_posicoes(listar_operacoes(cids))
        vistos, out = set(), []
        for i in itens:
            if i["ticker"] in vistos:
                continue
            vistos.add(i["ticker"])
            r = analise_ativo(i["ticker"])
            r.update({"id": i["id"], "carteira_id": i["carteira_id"], "obs": i["obs"] or "",
                      "quantidade": (posicoes.get(i["ticker"]) or {}).get("quantidade", 0),
                      "alertas": [a for a in alertas if a["ticker"] == i["ticker"]]})
            out.append(r)
        return jsonify({"itens": out, "alertas_sem_lista": [a for a in alertas if a["ticker"] not in vistos]})

    @app.post("/api/acompanhamento")
    def api_add_acompanhamento():
        cid = carteira_atual("editar")
        d = request.get_json(silent=True) or {}
        ticker = (d.get("ticker") or "").upper().strip()
        if not ticker:
            return erro("Informe o ticker.")
        try:
            mercado.historico(ticker)
        except MarketDataError as e:
            return erro(f"Não encontrei cotações para {ticker}: {e}", 404)
        conn.execute("INSERT OR IGNORE INTO acompanhamento (carteira_id, ticker, obs) VALUES (?, ?, ?)",
                     (cid, ticker, d.get("obs") or ""))
        conn.commit()
        return jsonify({"ok": True}), 201

    @app.delete("/api/acompanhamento/<int:iid>")
    def api_remover_acompanhamento(iid):
        cid = carteira_atual("editar")
        row = conn.execute("SELECT ticker FROM acompanhamento WHERE id = ? AND carteira_id = ?", (iid, cid)).fetchone()
        if row:
            conn.execute("DELETE FROM alertas_preco WHERE carteira_id = ? AND ticker = ?", (cid, row["ticker"]))
            conn.execute("DELETE FROM acompanhamento WHERE id = ?", (iid,))
            conn.commit()
        return jsonify({"ok": True})

    @app.post("/api/alertas-preco")
    def api_add_alerta_preco():
        cid = carteira_atual("editar")
        d = request.get_json(silent=True) or {}
        ticker, condicao = (d.get("ticker") or "").upper().strip(), d.get("condicao")
        try:
            preco = float(str(d.get("preco")).replace(",", "."))
        except (TypeError, ValueError):
            return erro("Preço inválido.")
        if not ticker or condicao not in ("acima", "abaixo") or preco <= 0:
            return erro("Informe ticker, condição (acima/abaixo) e preço.")
        conn.execute("INSERT INTO alertas_preco (carteira_id, ticker, condicao, preco) VALUES (?, ?, ?, ?)",
                     (cid, ticker, condicao, preco))
        conn.commit()
        return jsonify({"ok": True}), 201

    @app.delete("/api/alertas-preco/<int:aid>")
    def api_remover_alerta_preco(aid):
        cid = carteira_atual("editar")
        conn.execute("DELETE FROM alertas_preco WHERE id = ? AND carteira_id = ?", (aid, cid))
        conn.commit()
        return jsonify({"ok": True})

    # ---------- Alertas ----------
    def calcular_alertas(cids):
        """Alertas da carteira (ou das carteiras). nivel: 'alerta' (pede atenção) ou 'info'."""
        hoje_ = hoje()
        hoje_d = dt.date.fromisoformat(hoje_)
        em = lambda dias: (hoje_d + dt.timedelta(days=dias)).isoformat()  # noqa: E731
        out = []

        def add(tipo, nivel, titulo, texto, ref):
            out.append({"tipo": tipo, "nivel": nivel, "titulo": titulo, "texto": texto,
                        "chave": f"{','.join(map(str, cids))}:{tipo}:{ref}"})

        resumo = montar_resumo(cids)
        ops = listar_operacoes(cids)
        for l in resumo["ativos"]:
            if l["quantidade"] <= 0:
                continue
            if l.get("variacao_pct") is not None and l["variacao_pct"] <= -5:
                add("queda", "alerta", f"{l['ticker']} caiu {l['variacao_pct']:.1f}% no dia".replace(".", ","),
                    "Queda forte no último pregão.", f"{l['ticker']}:{hoje_}")
            if l["peso_pct"] >= LIMITE_CONCENTRACAO:
                add("concentracao", "alerta", f"{l['ticker']} é {l['peso_pct']:.0f}% da carteira",
                    f"Acima do limite de {LIMITE_CONCENTRACAO:.0f}% em um único ativo.", l["ticker"])
        for c in resumo.get("categorias", []):
            if c.get("desvio_pct") is not None and abs(c["desvio_pct"]) >= LIMITE_DESVIO and metas_classe(cids):
                acima = c["desvio_pct"] > 0
                add("desvio", "alerta", f"{c['rotulo']} {'acima' if acima else 'abaixo'} da meta",
                    f"Atual {c['peso_pct']:.1f}% x meta {c['meta_pct']:.1f}%. "
                    f"{'Direcione os próximos aportes para outras categorias.' if acima else 'Priorize esta categoria nos próximos aportes.'}"
                    .replace(".", ",", 2), c["classe"])

        f, ids = filtro_carteiras(cids)
        for a in db.rows(conn.execute(f"SELECT * FROM alertas_preco WHERE {f}", ids)):
            try:
                preco = mercado.historico(a["ticker"])[0][-1][1]
            except MarketDataError:
                continue
            if (a["condicao"] == "acima" and preco >= a["preco"]) or (a["condicao"] == "abaixo" and preco <= a["preco"]):
                add("preco", "alerta", f"{a['ticker']} {'subiu acima' if a['condicao'] == 'acima' else 'caiu abaixo'} de {brl(a['preco'])}",
                    f"Cotação atual: {brl(preco)}.", f"{a['id']}:{hoje_}")

        fonte = {}
        for t in {l["ticker"] for l in resumo["ativos"] if l["quantidade"] > 0 and l["classe"] in ("acao", "fii", "etf", "bdr")}:
            try:
                fonte[t], _ = mercado.proventos(t)
            except MarketDataError:
                pass
        for item in portfolio.agenda_proventos(ops, fonte, listar_proventos(cids), hoje_):
            if item["status"] == "anunciado" and item.get("data_com") and item["data_com"] <= em(7):
                add("data_com", "info", f"Data com de {item['ticker']} em {fmt_data(item['data_com'])}",
                    f"Quem tiver o ativo ao fim do dia recebe {brl(item['valor_unitario'])} por ação/cota "
                    f"(pagamento {fmt_data(item['data_pagamento'])}).", f"{item['ticker']}:{item['data_com']}")
            elif item["status"] in ("a_receber", "lancado") and item["data_pagamento"] <= em(7):
                add("pagamento", "info", f"{item['ticker']} paga {brl(item['valor_total'])} em {fmt_data(item['data_pagamento'])}",
                    "Provento a receber nos próximos dias.", f"{item['ticker']}:{item['data_pagamento']}")

        for a in listar_ativos(cids):
            venc = a.get("vencimento") or (getattr(g, "vencimentos_tesouro", {}) or {}).get(a["ticker"])
            if venc and hoje_ <= venc <= em(30) and (portfolio.calcular_posicoes(ops).get(a["ticker"]) or {}).get("quantidade", 0) > 0:
                add("vencimento", "alerta", f"{a['ticker']} vence em {fmt_data(venc)}",
                    "Planeje o reinvestimento do valor.", f"{a['ticker']}:{venc}")

        if len(cids) == 1:
            classes = {a["ticker"]: a["classe"] for a in listar_ativos(cids)}
            for m in impostos.apurar(ops, classes, ate_mes=hoje_[:7]):
                if m["darf"] and hoje_ <= m["vencimento"] <= em(10):
                    add("darf", "alerta", f"DARF de {brl(m['darf'])} vence em {fmt_data(m['vencimento'])}",
                        f"Imposto sobre as vendas de {m['mes'][5:]}/{m['mes'][:4]} (código 6015).", m["mes"])
        for provedor in app.config.get("provedores_alertas", []):  # módulos adicionais
            try:
                out.extend(provedor(cids, hoje_))
            except Exception as e:  # um módulo não derruba os alertas da carteira
                print(f"[alertas] módulo falhou: {e}")
        ordem = {"alerta": 0, "info": 1}
        return sorted(out, key=lambda x: ordem[x["nivel"]])

    @app.get("/api/alertas")
    def api_alertas():
        return jsonify({"itens": calcular_alertas(carteiras_leitura()),
                        "telegram": bool(os.environ.get("TELEGRAM_BOT_TOKEN") and os.environ.get("TELEGRAM_CHAT_ID"))})

    app.config["calcular_alertas"] = calcular_alertas

    @app.post("/api/alertas/teste-telegram")
    def api_teste_telegram():
        exigir_admin()
        try:
            notificacoes.enviar_telegram("✅ Prospera: os alertas por Telegram estão funcionando.")
        except Exception as e:
            return erro(f"Não foi possível enviar: {e}", 502)
        return jsonify({"ok": True})

    # ---------- Fundamentos ----------
    @app.get("/api/fundamentos/<ticker>")
    def api_fundamentos(ticker):
        ticker = ticker.upper()
        forcar = request.args.get("atualizar") == "1"
        out = {"ticker": ticker, "campos": list(providers.CAMPOS_FUNDAMENTOS.items())}
        try:
            out["indicadores"], out["fonte_indicadores"] = mercado.fundamentos(ticker, forcar)
        except MarketDataError as e:
            out["indicadores"], out["erro_indicadores"] = None, str(e)
        try:
            itens, out["fonte_proventos"] = mercado.proventos(ticker, forcar)
        except MarketDataError as e:
            itens, out["erro_proventos"] = [], str(e)
        cid = int(request.headers.get("X-Carteira") or 0) if (request.headers.get("X-Carteira") or "").isdigit() else 0
        if cid and not auth.permissoes(conn, g.usuario, cid)["ver"]:
            cid = 0
        manual = conn.execute("SELECT preco_manual FROM ativos WHERE carteira_id = ? AND ticker = ?",
                              (cid, ticker)).fetchone()
        preco, _ = mercado.preco_atual(ticker, manual["preco_manual"] if manual else None)
        out["preco"] = preco
        out["dividend_yield"] = portfolio.dividend_yield(itens, preco, hoje())
        out["proventos_por_ano"] = portfolio.proventos_por_ano(itens)
        out["proventos"] = sorted(itens, key=lambda x: x["data_com"], reverse=True)[:24]
        return jsonify(out)

    @app.post("/api/sugestao")
    def api_sugestao():
        cid = carteira_atual()
        d = request.get_json(silent=True) or {}
        try:
            valor = float(d.get("valor"))
            return jsonify(portfolio.sugerir_aporte(montar_resumo(cid), valor))
        except (TypeError, ValueError) as e:
            return erro(str(e) if isinstance(e, ValueError) and str(e) else "Valor inválido.")

    # ---------- Mercado ----------
    @app.get("/api/mercado/<ticker>")
    def api_mercado(ticker):
        try:
            rf = float(request.args.get("rf", 10)) / 100
            serie, fonte = mercado.historico(ticker, forcar=request.args.get("atualizar") == "1")
        except ValueError:
            return erro("Taxa livre de risco inválida.")
        except MarketDataError as e:
            return erro(str(e), 502)
        dias = int(request.args.get("dias", 0) or 0)
        datas = [d for d, _ in serie]
        fech = [c for _, c in serie]
        try:
            res = analysis.analisar(datas, fech, rf)
        except ValueError as e:
            return erro(f"{e} A fonte '{fonte}' retornou apenas {len(fech)} cotação(ões).", 422)
        if dias and dias < len(datas):
            for k in ("datas", "fechamento", "mm20", "mm50", "mm200", "bollinger_sup",
                      "bollinger_inf", "rsi", "macd", "macd_sinal", "macd_hist"):
                res[k] = res[k][-dias:]
        res["ticker"] = ticker.upper()
        res["fonte"] = fonte
        return jsonify(res)

    @app.get("/api/fontes")
    def api_fontes():
        return jsonify({"demo": modo_demo(), "fontes": mercado.status_fontes()})

    @app.get("/api/comparar")
    def api_comparar():
        tickers = [t.strip().upper() for t in request.args.get("tickers", "").split(",") if t.strip()]
        if len(tickers) < 2:
            return erro("Informe ao menos dois tickers separados por vírgula.")
        series, falhas = {}, {}
        for t in tickers[:8]:
            try:
                series[t] = dict(mercado.historico(t)[0])
            except MarketDataError as e:
                falhas[t] = str(e)
        if len(series) < 2:
            return erro("Não foi possível obter ao menos dois históricos. " + "; ".join(falhas.values()), 502)
        datas = sorted(set.intersection(*(set(s) for s in series.values())))
        dias = int(request.args.get("dias", 252) or 252)
        datas = datas[-dias:]
        if len(datas) < 3:
            return erro("Históricos sem datas em comum suficientes.")
        precos = {t: [s[d] for d in datas] for t, s in series.items()}
        retornos = {t: analysis.retornos_diarios(p) for t, p in precos.items()}
        nomes = list(precos)
        return jsonify({
            "datas": datas,
            "base100": {t: [v / p[0] * 100 for v in p] for t, p in precos.items()},
            "correlacao": [[analysis.correlacao(retornos[a], retornos[b]) for b in nomes] for a in nomes],
            "tickers": nomes,
            "estatisticas": {t: {"retorno": p[-1] / p[0] - 1,
                                 "volatilidade": analysis.volatilidade_anual(p),
                                 "max_drawdown": analysis.max_drawdown(p)} for t, p in precos.items()},
            "falhas": falhas,
        })

    # ---------- Módulos adicionais (licenciados à parte) ----------
    planejamento_api.registrar(app, SimpleNamespace(
        conn=conn, erro=erro, carteira_atual=carteira_atual, carteiras_leitura=carteiras_leitura,
        listar_aportes=listar_aportes, listar_proventos=listar_proventos, hoje=hoje, ErroAcesso=ErroAcesso,
        carteiras_visiveis=lambda: auth.carteiras_do_usuario(conn, g.usuario),
        eh_admin=lambda: bool(g.usuario and g.usuario["admin"]),
        usuario_id=lambda: g.usuario["id"] if g.usuario else None,
        criar_carteira=lambda nome, dono: auth.criar_carteira(conn, nome, dono),
        valores_ativos=lambda cids: {l["ticker"]: l["valor"] for l in montar_resumo(cids)["ativos"] if l["quantidade"] > 0}))
    compras_api.registrar(app, SimpleNamespace(
        conn=conn, erro=erro, hoje=hoje, ErroAcesso=ErroAcesso,
        carteiras_visiveis=lambda: auth.carteiras_do_usuario(conn, g.usuario),
        usuario_id=lambda: g.usuario["id"] if g.usuario else None))

    return app


def em_cada_familia(app, so_ativas=True):
    """Percorre as famílias (modo multi) apontando o banco para cada uma; no modo simples, uma volta só."""
    plataforma = app.config.get("plataforma")
    if not plataforma:
        yield None
        return
    hoje = dt.date.today().isoformat()
    try:
        for f in plataforma.familias():
            sit = plataforma.situacao(f["id"], hoje)
            if so_ativas and sit["bloqueado"]:
                continue
            db.FAMILIA.set(f["id"])
            db.MODULOS_FAMILIA.set(sit["modulos"])
            try:
                yield f
            finally:
                app.config["conn"].close()
    finally:
        db.FAMILIA.set(None)
        db.MODULOS_FAMILIA.set(None)


def familia_dos_donos(app):
    """Família de quem administra a plataforma: só ela recebe os alertas do Telegram do servidor."""
    plataforma = app.config["plataforma"]
    for email in sorted(donos_da_plataforma()):
        fid = plataforma.familia_do_email(email)
        if fid is not None:
            return fid
    return None


def tarefas_multi(app):
    """Modo multi: cópia diária de cada família (e do cadastro central) e alertas só para a família dona."""
    import threading
    import time
    plataforma = app.config["plataforma"]

    def copias():
        while True:
            try:
                hoje = dt.date.today().isoformat()
                for f in plataforma.familias():
                    pasta = os.path.join(plataforma.pasta, "backups", f"f{f['id']}")
                    if not os.path.exists(os.path.join(pasta, f"{backup.PREFIXO}{hoje}.db")):
                        backup.fazer_backup(plataforma.caminho(f), pasta=pasta)
                pasta = os.path.join(plataforma.pasta, "backups", "plataforma")
                if not os.path.exists(os.path.join(pasta, f"{backup.PREFIXO}{hoje}.db")):
                    backup.fazer_backup(plataforma.path, pasta=pasta)
            except Exception as e:
                print(f"[backup] falhou: {e}")
            time.sleep(3600)

    def alertas():
        time.sleep(30)
        while True:
            try:
                fid = familia_dos_donos(app)
                if fid is not None and notificacoes.configurado():
                    db.FAMILIA.set(fid)
                    notificacoes.verificar_e_enviar(app)
            except Exception as e:
                print(f"[alertas] falhou: {e}")
            finally:
                db.FAMILIA.set(None)
            time.sleep(3600)

    if os.environ.get("CARTEIRA_BACKUP", "1") != "0":
        threading.Thread(target=copias, name="backup-diario", daemon=True).start()
    threading.Thread(target=alertas, name="alertas-telegram", daemon=True).start()


def cotacoes_automaticas(app):
    """Enquanto o servidor estiver no ar, atualiza as cotações durante o pregão (e uma vez após o fechamento)."""
    import threading
    import time

    def laco():
        fechamento_feito = None
        while True:
            try:
                agora = agora_brasilia()
                depois_do_fechamento = agora.hour >= 18 and fechamento_feito != agora.date()
                if em_pregao() or depois_do_fechamento:
                    for _ in em_cada_familia(app):
                        with app.app_context():
                            app.config["atualizar_cotacoes"]()
                            app.config["conn"].close()
                    if depois_do_fechamento and not em_pregao():
                        fechamento_feito = agora.date()
            except Exception as e:  # nunca derruba o servidor
                print(f"[cotacoes] falhou: {e}")
            time.sleep(intervalo_pregao() * 60)

    threading.Thread(target=laco, name="cotacoes", daemon=True).start()


def porta_ocupada(porta):
    import socket
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex(("127.0.0.1", porta)) == 0


def enderecos_de_acesso(porta):
    """Endereços para abrir o app: no próprio computador, na rede de casa e, com o Tailscale, de qualquer lugar."""
    import json as _json
    import socket
    import subprocess
    linhas = [f"  Neste computador:    http://localhost:{porta}"]
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("10.255.255.255", 1))  # não envia nada: só descobre o IP da rede local
            linhas.append(f"  Na rede de casa:     http://{s.getsockname()[0]}:{porta}")
    except OSError:
        pass
    # no Windows o instalador nem sempre põe o tailscale no PATH: tenta também o caminho padrão
    for exe in ("tailscale", r"C:\Program Files\Tailscale\tailscale.exe"):
        try:
            saida = subprocess.run([exe, "status", "--json"], capture_output=True, text=True, timeout=4)
            nome = (_json.loads(saida.stdout).get("Self") or {}).get("DNSName", "").rstrip(".")
        except (OSError, ValueError, subprocess.SubprocessError):
            continue
        if nome:
            linhas.append(f"  Fora de casa:        https://{nome}  (Tailscale ligado no celular; veja TAILSCALE.md)")
        break
    return "\n".join(linhas)


def iniciar_tarefas(aplicacao):
    """Cópia de segurança diária, alertas do Telegram e cotações durante o pregão."""
    if aplicacao.config.get("multi"):
        tarefas_multi(aplicacao)
    else:
        if os.environ.get("CARTEIRA_BACKUP", "1") != "0":
            backup.iniciar_automatico(aplicacao.config["conn"].path)
        notificacoes.iniciar_automatico(aplicacao)
    if os.environ.get("CARTEIRA_ATUALIZACAO_AUTOMATICA", "1") != "0":
        cotacoes_automaticas(aplicacao)


if __name__ == "__main__":
    porta = int(os.environ.get("PORT", 5000))
    if em_producao():
        # servidor (Docker): waitress, um processo só (as tarefas em segundo plano e o SQLite ficam juntos)
        from waitress import serve
        aplicacao = create_app()
        iniciar_tarefas(aplicacao)
        print(f"Prospera no ar (produção) na porta {porta}.", flush=True)
        serve(aplicacao, host="0.0.0.0", port=porta, threads=8)
        raise SystemExit(0)
    if porta_ocupada(porta):
        # no Windows dois servidores podem ficar na mesma porta e o antigo continua respondendo
        print(f"\nJá existe uma Prospera aberta na porta {porta}.\n"
              "Feche a outra janela do programa (Ctrl+C nela) ou finalize o python.exe no Gerenciador de Tarefas,\n"
              "e rode python app.py de novo. Assim a versão nova é a que fica no ar.\n")
        raise SystemExit(1)
    aplicacao = create_app()
    iniciar_tarefas(aplicacao)
    print("\nProspera no ar. Para abrir:\n" + enderecos_de_acesso(porta) + "\n")
    aplicacao.run(host="0.0.0.0", port=porta,
                  debug=os.environ.get("FLASK_DEBUG") == "1")

"""Modo multi-tenant (PROSPERA_MULTI=1): cada família com o próprio banco, cadastro com teste e planos."""
import datetime as dt
import os
import sqlite3

import pytest

from app import create_app
from carteira import db


def sem_rede(*_):
    raise RuntimeError("sem rede nos testes")


@pytest.fixture
def app_multi(tmp_path, monkeypatch):
    monkeypatch.setenv("PROSPERA_DONOS", "dono@prospera.com")
    return create_app(str(tmp_path / "carteira.db"), sem_rede, secret_key="teste", fonte_bcb=sem_rede, multi=True)


def cliente(app):
    c = app.test_client()
    c.environ_base["HTTP_X_REQUESTED_WITH"] = "fetch"
    return c


def cadastrar(app, email, familia="Família Teste", nome="Fulano Teste", senha="senha-forte-1"):
    c = cliente(app)
    r = c.post("/auth/cadastro", json={"familia": familia, "nome": nome, "email": email, "senha": senha})
    assert r.status_code == 201, r.get_json()
    eu = c.get("/api/eu").get_json()
    c.environ_base["HTTP_X_CARTEIRA"] = str(eu["carteiras"][0]["id"])
    return c


def test_familias_nao_veem_dados_uma_da_outra(app_multi):
    a = cadastrar(app_multi, "a@familia.com", "Família A")
    b = cadastrar(app_multi, "b@familia.com", "Família B")
    assert a.post("/api/ativos", json={"ticker": "ITUB4", "classe": "acao", "meta_pct": 100,
                                       "preco_manual": 30}).status_code == 201
    assert a.post("/api/aportes", json={"data": "2025-01-10", "ticker": "ITUB4",
                                        "quantidade": 10, "preco": 30}).status_code == 201
    assert [x["ticker"] for x in a.get("/api/ativos").get_json()] == ["ITUB4"]
    assert b.get("/api/ativos").get_json() == []
    assert b.get("/api/aportes").get_json() == []
    # cada família num arquivo separado
    plat = app_multi.config["plataforma"]
    arquivos = {plat.caminho(f) for f in plat.familias()}
    assert len(arquivos) == 2 and all(os.path.exists(p) for p in arquivos)
    # o mesmo id de carteira de outra família não dá acesso a nada
    assert a.environ_base["HTTP_X_CARTEIRA"] == b.environ_base["HTTP_X_CARTEIRA"]


def test_login_vai_para_a_familia_certa(app_multi):
    cadastrar(app_multi, "a@familia.com", "Família A")
    cadastrar(app_multi, "b@familia.com", "Família B")
    c = cliente(app_multi)
    assert c.post("/auth/login", json={"email": "B@familia.com", "senha": "senha-forte-1"}).status_code == 200
    eu = c.get("/api/eu").get_json()
    assert eu["assinatura"]["familia"] == "Família B"
    assert c.post("/auth/login", json={"email": "ninguem@x.com", "senha": "senha-forte-1"}).status_code == 401


def test_cadastro_valida_e_nao_repete_email(app_multi):
    cadastrar(app_multi, "a@familia.com")
    c = cliente(app_multi)
    r = c.post("/auth/cadastro", json={"familia": "X", "nome": "Y", "email": "a@familia.com", "senha": "senha-forte-1"})
    assert r.status_code == 409
    r = c.post("/auth/cadastro", json={"familia": "X", "nome": "Y", "email": "y@x.com", "senha": "curta"})
    assert r.status_code == 400
    assert c.post("/auth/setup", json={"nome": "Z", "email": "z@x.com", "senha": "senha-forte-1"}).status_code == 404
    # um admin da família A não consegue criar usuário com e-mail de outra família
    cadastrar(app_multi, "b@familia.com", "Família B")
    a = cliente(app_multi)
    a.post("/auth/login", json={"email": "a@familia.com", "senha": "senha-forte-1"})
    r = a.post("/api/usuarios", json={"email": "b@familia.com", "nome": "Intruso", "senha": "senha-forte-1"})
    assert r.status_code == 409
    r = a.post("/api/usuarios", json={"email": "conjuge@familia.com", "nome": "Cônjuge", "senha": "senha-forte-1"})
    assert r.status_code == 201
    c2 = cliente(app_multi)
    assert c2.post("/auth/login", json={"email": "conjuge@familia.com", "senha": "senha-forte-1"}).status_code == 200
    assert c2.get("/api/eu").get_json()["assinatura"]["familia"] == "Família Teste"


def test_teste_gratis_libera_tudo_e_vencido_bloqueia(app_multi):
    c = cadastrar(app_multi, "a@familia.com")
    sit = c.get("/api/eu").get_json()["assinatura"]
    assert sit["status"] == "teste" and sit["dias_restantes"] == 14
    assert set(sit["modulos"]) == {"planejamento", "compras"}
    assert c.get("/api/plan/categorias").status_code == 200
    # o teste venceu
    plat = app_multi.config["plataforma"]
    ontem = (dt.date.today() - dt.timedelta(days=1)).isoformat()
    plat.atualizar_familia(sit["familia_id"], teste_ate=ontem)
    r = c.get("/api/ativos")
    assert r.status_code == 402 and "teste terminou" in r.get_json()["erro"]
    assert c.get("/api/eu").status_code == 200           # ainda vê a situação
    assert c.get("/api/backup/baixar").status_code == 200  # e leva os próprios dados
    assert "Seu período de teste terminou" in c.get("/").get_data(as_text=True)


def test_planos_fixos_liberam_os_modulos(app_multi):
    c = cadastrar(app_multi, "a@familia.com")
    fid = c.get("/api/eu").get_json()["assinatura"]["familia_id"]
    plat = app_multi.config["plataforma"]
    plat.atualizar_familia(fid, plano="essencial", status="ativa")
    assert c.get("/api/ativos").status_code == 200
    assert c.get("/api/plan/categorias").status_code == 403
    assert c.get("/api/compras/lista").status_code == 403
    plat.atualizar_familia(fid, plano="familia")
    assert c.get("/api/plan/categorias").status_code == 200
    assert c.get("/api/compras/lista").status_code == 403
    plat.atualizar_familia(fid, plano="completo")
    assert c.get("/api/compras/lista").status_code == 200
    plat.atualizar_familia(fid, status="bloqueada")
    r = c.get("/api/ativos")
    assert r.status_code == 402 and "suspenso" in r.get_json()["erro"]


def test_painel_so_para_o_dono(app_multi):
    a = cadastrar(app_multi, "a@familia.com")
    assert a.get("/api/plataforma").status_code == 404
    dono = cadastrar(app_multi, "dono@prospera.com", "Família Dona")
    eu = dono.get("/api/eu").get_json()
    assert eu["dono"] is True and eu["assinatura"]["status"] == "ativa"
    p = dono.get("/api/plataforma").get_json()
    assert [f["nome"] for f in p["familias"]] == ["Família Teste", "Família Dona"]
    fid = p["familias"][0]["id"]
    assert dono.patch(f"/api/plataforma/familias/{fid}", json={"plano": "familia", "status": "ativa"}).status_code == 200
    assert a.get("/api/eu").get_json()["assinatura"]["plano"] == "familia"
    assert dono.patch(f"/api/plataforma/familias/{fid}", json={"plano": "ouro"}).status_code == 400
    # cadastro fechado
    assert dono.put("/api/plataforma/config", json={"cadastro_aberto": False, "dias_teste": 30}).status_code == 200
    r = cliente(app_multi).post("/auth/cadastro", json={"familia": "X", "nome": "Y", "email": "y@x.com",
                                                        "senha": "senha-forte-1"})
    assert r.status_code == 403


def test_banco_antigo_vira_a_primeira_familia(tmp_path):
    caminho = str(tmp_path / "carteira.db")
    simples = create_app(caminho, sem_rede, secret_key="teste", fonte_bcb=sem_rede, multi=False)
    c = cliente(simples)
    assert c.post("/auth/setup", json={"nome": "Edgar Machado", "email": "edgar@exemplo.com",
                                       "senha": "senha-forte-1", "nome_carteira": "Carteira Edgar"}).status_code == 201
    simples.config["conn"].close()
    multi = create_app(caminho, sem_rede, secret_key="teste", fonte_bcb=sem_rede, multi=True)
    plat = multi.config["plataforma"]
    [f] = plat.familias()
    assert f["nome"] == "Família Machado" and f["status"] == "ativa" and f["arquivo"] == "carteira.db"
    c = cliente(multi)
    assert c.post("/auth/login", json={"email": "edgar@exemplo.com", "senha": "senha-forte-1"}).status_code == 200
    eu = c.get("/api/eu").get_json()
    assert eu["carteiras"][0]["nome"] == "Carteira Edgar"
    assert eu["assinatura"]["bloqueado"] is False


def test_sem_familia_na_requisicao_nao_abre_banco(app_multi):
    db.FAMILIA.set(None)
    with pytest.raises(RuntimeError):
        app_multi.config["conn"].execute("SELECT 1")


def test_apresentacao_publica(app_multi, tmp_path):
    c = cliente(app_multi)
    r = c.get("/")
    assert r.status_code == 302 and r.headers["Location"].endswith("/conheca")
    pagina = c.get("/conheca").get_data(as_text=True)
    assert "Começar o teste grátis" in pagina and "Família Completo" in pagina and "Compras" in pagina
    # no modo de uma família só, a página existe mas sem cadastro nem planos
    simples = create_app(str(tmp_path / "s.db"), sem_rede, secret_key="teste", fonte_bcb=sem_rede, multi=False)
    s = cliente(simples)
    assert s.get("/").headers["Location"].endswith("/login")
    pagina = s.get("/conheca").get_data(as_text=True)
    assert "teste grátis" not in pagina and 'id="planos"' not in pagina and "Entrar" in pagina


def test_nome_da_familia_no_modo_multi(app_multi):
    a = cadastrar(app_multi, "a@familia.com", "Família Souza")
    assert a.get("/api/eu").get_json()["familia"] == "Família Souza"
    assert a.put("/api/familia", json={"nome": "Família Souza Lima"}).status_code == 200
    plat = app_multi.config["plataforma"]
    assert [f["nome"] for f in plat.familias()] == ["Família Souza Lima"]


def test_aba_planos_pedido_e_aprovacao(app_multi):
    a = cadastrar(app_multi, "a@familia.com", "Família A")
    dono = cadastrar(app_multi, "dono@prospera.com", "Família Dona")
    assert dono.put("/api/plataforma/config", json={"precos": {"essencial": 19.9, "familia": 29.9, "completo": ""},
                                                     "contato": "(51) 99999-0000"}).status_code == 200
    p = a.get("/api/planos").get_json()
    assert [x["codigo"] for x in p["planos"]] == ["essencial", "familia", "completo"]
    assert [x["preco"] for x in p["planos"]] == [19.9, 29.9, None]
    assert p["contato"] == "(51) 99999-0000" and p["pedido"] is None and p["pode_pedir"]
    assert p["planos"][0]["recursos"][0]["modulo"] == "investimentos" and len(p["planos"][2]["recursos"]) == 3
    # pede o plano Família; um novo pedido substitui o anterior
    assert a.post("/api/planos/pedido", json={"plano": "completo"}).status_code == 201
    assert a.post("/api/planos/pedido", json={"plano": "familia"}).status_code == 201
    assert a.get("/api/planos").get_json()["pedido"]["plano"] == "familia"
    pedidos = dono.get("/api/plataforma").get_json()["pedidos"]
    assert len(pedidos) == 1 and pedidos[0]["familia"] == "Família A"
    # só o dono aprova
    assert a.post(f"/api/plataforma/pedidos/{pedidos[0]['id']}", json={"acao": "aprovar"}).status_code == 404
    assert dono.post(f"/api/plataforma/pedidos/{pedidos[0]['id']}", json={"acao": "aprovar"}).status_code == 200
    sit = a.get("/api/eu").get_json()["assinatura"]
    assert sit["status"] == "ativa" and sit["plano"] == "familia" and sit["modulos"] == ["planejamento"]
    assert a.get("/api/planos").get_json()["pedido"] is None
    assert a.post("/api/planos/pedido", json={"plano": "familia"}).status_code == 409  # já é o plano
    assert dono.post(f"/api/plataforma/pedidos/{pedidos[0]['id']}", json={"acao": "aprovar"}).status_code == 404


def test_teste_vencido_ainda_pode_pedir_plano(app_multi):
    import datetime as _dt
    a = cadastrar(app_multi, "a@familia.com")
    assert a.post("/api/usuarios", json={"email": "b@familia.com", "nome": "B", "senha": "senha-forte-1"}).status_code == 201
    fid = a.get("/api/eu").get_json()["assinatura"]["familia_id"]
    app_multi.config["plataforma"].atualizar_familia(fid, teste_ate=(_dt.date.today() - _dt.timedelta(days=1)).isoformat())
    assert a.get("/api/ativos").status_code == 402
    assert a.get("/api/planos").status_code == 200
    assert a.post("/api/planos/pedido", json={"plano": "essencial"}).status_code == 201
    assert a.delete("/api/planos/pedido").status_code == 200
    assert a.get("/api/planos").get_json()["pedido"] is None
    # usuário que não é administrador não pede
    b = cliente(app_multi)
    b.post("/auth/login", json={"email": "b@familia.com", "senha": "senha-forte-1"})
    assert b.post("/api/planos/pedido", json={"plano": "essencial"}).status_code == 403


def test_planos_nao_existe_no_modo_simples(tmp_path):
    from tests.conftest import cliente_logado
    app = create_app(str(tmp_path / "s.db"), sem_rede, secret_key="teste", fonte_bcb=sem_rede, multi=False)
    assert cliente_logado(app).get("/api/planos").status_code == 404

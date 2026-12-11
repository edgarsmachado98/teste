"""Primeiro acesso: cadastro guiado (opcional) do salário e das receitas fixas."""
import pytest

from carteira.market import serie_simulada
from tests.conftest import cliente_logado


@pytest.fixture
def c(novo_app, monkeypatch):
    monkeypatch.delenv("CARTEIRA_DEMO", raising=False)
    monkeypatch.setenv("CARTEIRA_MODULOS", "planejamento")
    return cliente_logado(novo_app(lambda t: serie_simulada(t, dias=300)))


def test_primeiro_acesso_sem_receitas(c):
    info = c.get("/api/plan/primeiro-acesso").get_json()
    assert info["receitas_fixas"] == 0 and info["estado"] is None
    assert len(info["pessoas"]) == 1 and info["pessoas"][0]["minha"] and info["pode_adicionar"]


def test_cadastro_guiado_cria_receitas_e_membro(c):
    info = c.get("/api/plan/primeiro-acesso").get_json()
    eu = info["pessoas"][0]["id"]
    r = c.post("/api/plan/receitas/guiado", json={"inicio": info["mes_atual"], "pessoas": [
        {"carteira_id": eu, "receitas": [
            {"tipo": "salario", "valor": 5100, "valor_bruto": 6500, "dia": 5},
            {"tipo": "adiantamento", "valor": 2000, "dia": 20},
            {"tipo": "aluguel", "descricao": "Aluguel da sala", "valor": 1200, "dia": 10}]},
        {"novo": {"nome": "Maria", "parentesco": "conjuge"}, "receitas": [
            {"tipo": "salario", "valor": 4300, "dia": 1}]},
    ]})
    assert r.status_code == 201, r.get_json()
    assert r.get_json() == {"ok": True, "criadas": 4, "total_mensal": 12600}
    sal = c.get("/api/plan/salarios").get_json()
    por_pessoa = {p["nome"]: p for p in sal["pessoas"]}
    assert por_pessoa["Maria"]["total"] == 4300
    minhas = {x["descricao"]: x for x in por_pessoa[next(n for n in por_pessoa if n != "Maria")]["rendas"]}
    assert minhas["Salário"]["valor_bruto"] == 6500 and minhas["Salário"]["categoria"] == "Salário"
    assert minhas["Adiantamento"]["dia"] == 20 and minhas["Aluguel da sala"]["categoria"] == "Aluguel recebido"
    # o mês atual já tem as receitas lançadas
    ls = c.get(f"/api/plan/lancamentos?mes={info['mes_atual']}&carteira=todas").get_json()["lancamentos"]
    assert sum(l["valor"] for l in ls if l["tipo"] == "receita") == 12600
    depois = c.get("/api/plan/primeiro-acesso").get_json()
    assert depois["estado"] == "guiado" and depois["receitas_fixas"] == 4
    # repetir o cadastro não duplica
    r = c.post("/api/plan/receitas/guiado", json={"pessoas": [{"carteira_id": eu, "receitas": [
        {"tipo": "salario", "valor": 5100, "dia": 5}]}]})
    assert r.get_json()["criadas"] == 0


def test_cadastro_guiado_valida(c):
    eu = c.get("/api/plan/primeiro-acesso").get_json()["pessoas"][0]["id"]
    assert c.post("/api/plan/receitas/guiado", json={"pessoas": []}).status_code == 400
    r = c.post("/api/plan/receitas/guiado", json={"pessoas": [{"carteira_id": eu, "receitas": [
        {"tipo": "salario", "valor": 3000, "valor_bruto": 2000, "dia": 5}]}]})
    assert r.status_code == 400
    r = c.post("/api/plan/receitas/guiado", json={"pessoas": [{"carteira_id": 9999, "receitas": [
        {"tipo": "salario", "valor": 3000, "dia": 5}]}]})
    assert r.status_code == 403
    # nada foi gravado
    assert c.get("/api/plan/primeiro-acesso").get_json()["receitas_fixas"] == 0


def test_escolher_cadastro_manual(c):
    assert c.put("/api/plan/primeiro-acesso", json={"estado": "manual"}).status_code == 200
    assert c.get("/api/plan/primeiro-acesso").get_json()["estado"] == "manual"
    assert c.put("/api/plan/primeiro-acesso", json={"estado": "x"}).status_code == 400

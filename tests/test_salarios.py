import datetime as dt

import pytest

from carteira import planejamento as plan
from carteira.market import serie_simulada
from tests.conftest import cliente_logado


def fonte(t):
    return serie_simulada(t, dias=300)


@pytest.fixture
def c(novo_app, monkeypatch):
    monkeypatch.delenv("CARTEIRA_DEMO", raising=False)
    monkeypatch.setenv("CARTEIRA_MODULOS", "planejamento")
    return cliente_logado(novo_app(fonte))


def valores(c, rid, meses):
    out = {}
    for m in meses:
        ls = c.get(f"/api/plan/lancamentos?mes={m}").get_json()["lancamentos"]
        out[m] = [l["valor"] for l in ls if l.get("recorrencia_id") == rid]
    return out


def test_cadastra_e_reajusta_todo_mes(c):
    hoje = dt.date.today().isoformat()[:7]
    antes, depois, depois2 = plan.somar_meses(hoje, -2), plan.somar_meses(hoje, 1), plan.somar_meses(hoje, 3)
    r = c.post("/api/plan/salarios", json={"valor": 5100, "valor_bruto": 6500, "dia": 5,
                                           "inicio": antes, "descricao": "Salário Moinho"})
    assert r.status_code == 201
    rid = r.get_json()["id"]
    dados = c.get("/api/plan/salarios").get_json()
    renda = dados["pessoas"][0]["rendas"][0]
    assert renda["valor"] == 5100 and renda["categoria"] == "Salário" and dados["pessoas"][0]["total"] == 5100
    # cadastrar de novo o mesmo salário avisa
    assert c.post("/api/plan/salarios", json={"valor": 5100, "dia": 5, "descricao": "Salário Moinho"}).status_code == 409

    r = c.post(f"/api/plan/salarios/{rid}/reajuste", json={"valor": 5400, "valor_bruto": 7000, "mes": hoje})
    assert r.status_code == 200
    v = valores(c, rid, [antes, hoje, depois, depois2])
    assert v == {antes: [5100], hoje: [5400], depois: [5400], depois2: [5400]}  # passado fica; previsão muda
    h = c.get("/api/plan/salarios").get_json()["pessoas"][0]["rendas"][0]["historico"][0]
    assert (h["mes"], h["valor_anterior"], h["valor"], h["so_no_mes"]) == (hoje, 5100, 5400, 0)


def test_reajuste_so_no_mes_e_reajuste_futuro(c):
    hoje = dt.date.today().isoformat()[:7]
    m1, m2, m3 = (plan.somar_meses(hoje, i) for i in (1, 2, 3))
    rid = c.post("/api/plan/salarios", json={"valor": 3000, "dia": 10, "inicio": hoje}).get_json()["id"]
    # só no mês seguinte (ex.: hora extra): os outros meses continuam
    assert c.post(f"/api/plan/salarios/{rid}/reajuste", json={"valor": 3500, "mes": m1, "todo_mes": False}).status_code == 200
    # reajuste a partir de m3: m2 continua com o valor antigo
    assert c.post(f"/api/plan/salarios/{rid}/reajuste", json={"valor": 3300, "mes": m3}).status_code == 200
    assert valores(c, rid, [hoje, m1, m2, m3]) == {hoje: [3000], m1: [3500], m2: [3000], m3: [3300]}
    assert c.post(f"/api/plan/salarios/{rid}/reajuste", json={"valor": 0, "mes": m1}).status_code == 400


def test_editar_encerrar_excluir_e_desfazer(c):
    hoje = dt.date.today().isoformat()[:7]
    antes, m1, m2 = plan.somar_meses(hoje, -2), plan.somar_meses(hoje, 1), plan.somar_meses(hoje, 2)
    rid = c.post("/api/plan/salarios", json={"valor": 3000, "dia": 5, "inicio": antes, "descricao": "Salario"}).get_json()["id"]
    # editar: nome em todos os meses, dia do mês atual em diante
    assert c.put(f"/api/plan/salarios/{rid}", json={"descricao": "Salário Loja", "dia": 20}).status_code == 200
    ls = {m: [l for l in c.get(f"/api/plan/lancamentos?mes={m}").get_json()["lancamentos"] if l.get("recorrencia_id") == rid]
          for m in (antes, hoje)}
    assert ls[antes][0]["descricao"] == "Salário Loja" and ls[antes][0]["data"].endswith("-05")
    assert ls[hoje][0]["data"].endswith("-20")
    # desfazer o último reajuste volta o valor
    c.post(f"/api/plan/salarios/{rid}/reajuste", json={"valor": 3300, "mes": hoje})
    hid = c.get("/api/plan/salarios").get_json()["pessoas"][0]["rendas"][0]["historico"][0]["id"]
    assert c.delete(f"/api/plan/salarios/reajustes/{hid}").status_code == 200
    assert valores(c, rid, [hoje, m1]) == {hoje: [3000], m1: [3000]}
    # encerrar: conta até m1, some de m2 em diante
    assert c.delete(f"/api/plan/recorrencias/{rid}?ultimo={m1}").status_code == 200
    assert valores(c, rid, [hoje, m1, m2]) == {hoje: [3000], m1: [3000], m2: []}
    # excluir: some de tudo, inclusive dos meses passados
    r = c.delete(f"/api/plan/recorrencias/{rid}?tudo=1").get_json()
    assert r["removidos"] >= 3 and valores(c, rid, [antes, hoje]) == {antes: [], hoje: []}
    assert c.get("/api/plan/salarios").get_json()["pessoas"][0]["rendas"] == []

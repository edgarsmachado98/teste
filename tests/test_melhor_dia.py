"""Melhor dia da semana para comprar cada produto, pelo histórico das notas."""
from carteira import compras as cmp


def obs(dia_iso, preco, loja="Atacadão"):
    import datetime as dt
    return {"data": dia_iso, "dia": dt.date.fromisoformat(dia_iso).weekday(), "loja": loja, "loja_id": 1, "unitario": preco, "nome": "x"}


def test_grupo_produto():
    assert cmp.grupo_produto("PICANHA BOVINA KG") == "Carnes"
    assert cmp.grupo_produto("Queijo Mussarela Fatiado") == "Frios e laticínios"
    assert cmp.grupo_produto("BANANA PRATA KG") == "Hortifrúti"
    assert cmp.grupo_produto("Arroz Tio João 5kg") is None


def test_quarta_mais_barata():
    # 2026-11-04 e 11-11 são quartas; 11-07 e 11-14 sábados
    rels = cmp.relativos([obs("2026-11-04", 39.9), obs("2026-11-11", 38.9), obs("2026-11-07", 45.9),
                          obs("2026-11-14", 46.5, "Bom Preço")])
    d = cmp.melhor_dia(rels)
    assert d["nome"] == "quarta" and d["quando"] == "às quartas"
    assert d["economia_pct"] > 10 and d["vezes"] == 2 and d["loja"] == "Atacadão"


def test_sem_padrao():
    assert cmp.melhor_dia(cmp.relativos([obs("2026-11-04", 10), obs("2026-11-11", 10)])) is None  # um dia só
    assert cmp.melhor_dia(cmp.relativos([obs("2026-11-04", 10), obs("2026-11-11", 10.1),
                                         obs("2026-11-07", 10.1), obs("2026-11-14", 10)])) is None  # diferença pequena


def test_produto_novo_usa_padrao_do_grupo():
    hist = {1: [{**obs(d, p), "nome": "Alcatra KG"} for d, p in
                [("2026-11-04", 40), ("2026-11-11", 41), ("2026-11-18", 40), ("2026-11-07", 48), ("2026-11-14", 47), ("2026-11-21", 49)]],
            2: [{**obs("2026-11-07", 30), "nome": "Patinho KG"}]}
    dicas = cmp.dicas_de_dia(hist, {1: "Alcatra KG", 2: "Patinho KG", 3: "Arroz 5kg"})
    assert dicas[1]["base"] == "produto" and dicas[1]["nome"] == "quarta"
    assert dicas[2]["base"] == "grupo" and dicas[2]["grupo"] == "Carnes" and dicas[2]["nome"] == "quarta"
    assert 3 not in dicas
    dias = cmp.melhor_dia_da_lista([{"produto_id": 1, "nome": "Alcatra"}, {"produto_id": 2, "nome": "Patinho"},
                                    {"produto_id": 3, "nome": "Arroz"}], dicas)
    assert dias[0]["nome"] == "quarta" and dias[0]["itens"] == ["Alcatra", "Patinho"]

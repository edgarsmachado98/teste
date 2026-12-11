"""Pagamento automático das mensalidades (Asaas simulado): Pix com QR Code, cartão, aviso e atraso."""
import datetime as dt
import itertools

import pytest

from app import create_app
from carteira import pagamentos
from carteira.plataforma import somar_mes

HOJE = dt.date.today().isoformat()
CPF = "529.982.247-25"  # CPF de exemplo (válido no dígito verificador)


class AsaasFalso:
    """Imita a API do Asaas o suficiente para o fluxo da Prospera."""

    def __init__(self):
        self.seq = itertools.count(1)
        self.clientes, self.assinaturas, self.cobrancas = {}, {}, {}
        self.chamadas = []

    def nova_cobranca(self, sid, venc):
        a = self.assinaturas[sid]
        pid = f"pay_{next(self.seq)}"
        self.cobrancas[pid] = {"id": pid, "subscription": sid, "customer": a["customer"], "value": a["value"],
                               "billingType": a["billingType"], "status": "PENDING", "dueDate": venc,
                               "invoiceUrl": f"https://sandbox.asaas.com/i/{pid}"}
        return self.cobrancas[pid]

    def pagar(self, pid, status="RECEIVED"):
        self.cobrancas[pid]["status"] = status
        self.cobrancas[pid]["paymentDate"] = HOJE
        return self.cobrancas[pid]

    def __call__(self, metodo, caminho, corpo=None):
        self.chamadas.append((metodo, caminho, corpo))
        partes = caminho.strip("/").split("/")
        if metodo == "POST" and caminho == "/customers":
            if not pagamentos.cpf_valido(corpo["cpfCnpj"]):
                raise pagamentos.ErroPagamento("CPF inválido.")
            cid = f"cus_{next(self.seq)}"
            self.clientes[cid] = corpo
            return {"id": cid}
        if metodo == "POST" and caminho == "/subscriptions":
            sid = f"sub_{next(self.seq)}"
            self.assinaturas[sid] = dict(corpo, id=sid, status="ACTIVE")
            self.nova_cobranca(sid, corpo["nextDueDate"])
            return {"id": sid}
        if partes[0] == "subscriptions" and metodo == "PUT":
            self.assinaturas[partes[1]].update({k: corpo[k] for k in ("billingType", "value")})
            for c in self.cobrancas.values():
                if c["subscription"] == partes[1] and c["status"] == "PENDING":
                    c.update(value=corpo["value"], billingType=corpo["billingType"])
            return self.assinaturas[partes[1]]
        if partes[0] == "subscriptions" and metodo == "DELETE":
            self.assinaturas[partes[1]]["status"] = "INACTIVE"
            return {"deleted": True}
        if partes[0] == "subscriptions" and partes[-1] == "payments":
            return {"data": [c for c in self.cobrancas.values() if c["subscription"] == partes[1]]}
        if partes[0] == "payments" and len(partes) == 3 and partes[2] == "pixQrCode":
            return {"encodedImage": "iVBORw0KGgo=", "payload": f"00020126PIX{partes[1]}", "expirationDate": HOJE + " 23:59:59"}
        if partes[0] == "payments" and len(partes) == 2:
            return self.cobrancas[partes[1]]
        raise AssertionError(f"chamada inesperada {metodo} {caminho}")


def sem_rede(*_):
    raise RuntimeError("sem rede")


@pytest.fixture
def ambiente(tmp_path, monkeypatch):
    monkeypatch.setenv("PROSPERA_DONOS", "dono@prospera.com")
    monkeypatch.setenv("ASAAS_WEBHOOK_TOKEN", "segredo-do-webhook")
    falso = AsaasFalso()
    app = create_app(str(tmp_path / "carteira.db"), sem_rede, secret_key="teste", fonte_bcb=sem_rede, multi=True, gateway=falso)
    app.config["plataforma"].salvar_config(precos={"essencial": 19.9, "familia": 29.9, "completo": 39.9})
    return app, falso


def cadastrar(app, email, familia="Família Teste"):
    c = app.test_client()
    c.environ_base["HTTP_X_REQUESTED_WITH"] = "fetch"
    assert c.post("/auth/cadastro", json={"familia": familia, "nome": "Fulano Teste", "email": email,
                                          "senha": "senha-forte-1"}).status_code == 201
    return c


def aviso(app, evento, pay, eid, token="segredo-do-webhook"):
    return app.test_client().post("/api/pagamentos/aviso", json={"id": eid, "event": evento, "payment": pay},
                                  headers={"asaas-access-token": token})


def test_cpf():
    assert pagamentos.cpf_valido(CPF) and not pagamentos.cpf_valido("111.111.111-11")
    assert not pagamentos.cpf_valido("529.982.247-24") and not pagamentos.cpf_valido("123")


def test_assinar_com_pix_mostra_qrcode_e_libera_ao_pagar(ambiente):
    app, asaas = ambiente
    c = cadastrar(app, "a@familia.com")
    info = c.get("/api/planos").get_json()
    assert info["automatico"] and info["precisa_cpf"] and info["em_aberto"] is None
    assert c.post("/api/pagamentos/assinar", json={"plano": "familia", "forma": "PIX", "cpf": "123"}).status_code == 400
    r = c.post("/api/pagamentos/assinar", json={"plano": "familia", "forma": "PIX", "cpf": CPF})
    assert r.status_code == 201, r.get_json()
    d = r.get_json()
    assert d["pix"]["imagem"] and d["pix"]["copia_cola"].startswith("00020126")
    assert d["pagamento"]["valor"] == 29.9 and d["pagamento"]["vencimento"] == HOJE and not d["pagamento"]["pago"]
    [sub] = asaas.assinaturas.values()
    assert sub["billingType"] == "PIX" and sub["cycle"] == "MONTHLY" and sub["value"] == 29.9
    pid = d["pagamento"]["id"]
    # ainda não pagou: continua no teste
    st = c.get(f"/api/pagamentos/{pid}/status").get_json()
    assert not st["pagamento"]["pago"] and st["assinatura"]["status"] == "teste"
    # o Asaas avisa que o Pix caiu
    assert aviso(app, "PAYMENT_RECEIVED", asaas.pagar(pid), "evt_1").status_code == 200
    st = c.get(f"/api/pagamentos/{pid}/status").get_json()
    assert st["pagamento"]["pago"]
    sit = st["assinatura"]
    assert sit["status"] == "ativa" and sit["plano"] == "familia" and sit["modulos"] == ["planejamento"]
    # pagou durante o teste: os dias de teste que sobraram não se perdem
    teste_ate = app.config["plataforma"].familia(sit["familia_id"])["teste_ate"]
    assert sit["pago_ate"] == somar_mes(teste_ate)
    # o mesmo aviso de novo não conta duas vezes
    aviso(app, "PAYMENT_RECEIVED", asaas.cobrancas[pid], "evt_1")
    aviso(app, "PAYMENT_CONFIRMED", asaas.cobrancas[pid], "evt_2")
    assert c.get("/api/eu").get_json()["assinatura"]["pago_ate"] == somar_mes(teste_ate)
    # o CPF não é pedido de novo
    assert c.get("/api/planos").get_json()["precisa_cpf"] is False


def test_status_confere_no_asaas_sem_webhook(ambiente):
    app, asaas = ambiente
    c = cadastrar(app, "a@familia.com")
    pid = c.post("/api/pagamentos/assinar", json={"plano": "completo", "forma": "PIX", "cpf": CPF}).get_json()["pagamento"]["id"]
    asaas.pagar(pid)  # pagou, mas o aviso não chegou
    st = c.get(f"/api/pagamentos/{pid}/status").get_json()
    assert st["pagamento"]["pago"] and st["assinatura"]["status"] == "ativa"


def test_cartao_devolve_link_seguro_do_asaas(ambiente):
    app, asaas = ambiente
    c = cadastrar(app, "a@familia.com")
    d = c.post("/api/pagamentos/assinar", json={"plano": "essencial", "forma": "CREDIT_CARD", "cpf": CPF}).get_json()
    assert "pix" not in d and d["pagamento"]["fatura_url"].startswith("https://")
    assert d["pagamento"]["forma"] == "CREDIT_CARD"


def test_aviso_exige_token(ambiente):
    app, asaas = ambiente
    c = cadastrar(app, "a@familia.com")
    pid = c.post("/api/pagamentos/assinar", json={"plano": "familia", "cpf": CPF}).get_json()["pagamento"]["id"]
    assert aviso(app, "PAYMENT_RECEIVED", asaas.pagar(pid), "evt_x", token="errado").status_code == 401
    assert c.get("/api/eu").get_json()["assinatura"]["status"] == "teste"
    # aviso de cobrança desconhecida é ignorado sem erro
    assert aviso(app, "PAYMENT_RECEIVED", {"id": "pay_999", "subscription": "sub_999", "status": "RECEIVED", "value": 1},
                 "evt_y").status_code == 200


def test_mensalidade_atrasada_pausa_depois_da_tolerancia(ambiente):
    app, asaas = ambiente
    c = cadastrar(app, "a@familia.com")
    pid = c.post("/api/pagamentos/assinar", json={"plano": "familia", "cpf": CPF}).get_json()["pagamento"]["id"]
    aviso(app, "PAYMENT_RECEIVED", asaas.pagar(pid), "evt_1")
    plat = app.config["plataforma"]
    fid = c.get("/api/eu").get_json()["assinatura"]["familia_id"]
    # o mês pago acabou há 2 dias: em atraso, mas ainda usa (tolerância de 5 dias)
    plat.atualizar_familia(fid, pago_ate=(dt.date.today() - dt.timedelta(days=2)).isoformat())
    sit = c.get("/api/eu").get_json()["assinatura"]
    assert sit["em_atraso"] and not sit["bloqueado"]
    assert c.get("/api/plan/categorias").status_code == 200
    # passou da tolerância: pausa, mas dá para ver e pagar a mensalidade
    plat.atualizar_familia(fid, pago_ate=(dt.date.today() - dt.timedelta(days=6)).isoformat())
    r = c.get("/api/plan/categorias")
    assert r.status_code == 402 and "mensalidade" in r.get_json()["erro"]
    [sub] = asaas.assinaturas
    nova = asaas.nova_cobranca(sub, HOJE)
    aviso(app, "PAYMENT_CREATED", nova, "evt_c")
    planos = c.get("/api/planos").get_json()
    assert planos["em_aberto"]["id"] == nova["id"]
    assert c.get(f"/api/pagamentos/{nova['id']}/pix").get_json()["pix"]["copia_cola"]
    aviso(app, "PAYMENT_RECEIVED", asaas.pagar(nova["id"]), "evt_p")
    assert c.get("/api/plan/categorias").status_code == 200
    assert c.get("/api/eu").get_json()["assinatura"]["pago_ate"] == somar_mes(HOJE)


def test_trocar_plano_em_dia_vale_na_hora_e_cancelar(ambiente):
    app, asaas = ambiente
    c = cadastrar(app, "a@familia.com")
    pid = c.post("/api/pagamentos/assinar", json={"plano": "essencial", "cpf": CPF}).get_json()["pagamento"]["id"]
    aviso(app, "PAYMENT_RECEIVED", asaas.pagar(pid), "evt_1")
    r = c.post("/api/pagamentos/assinar", json={"plano": "completo", "forma": "CREDIT_CARD"}).get_json()
    assert r["sem_cobranca"]
    [sub] = asaas.assinaturas.values()
    assert sub["value"] == 39.9 and sub["billingType"] == "CREDIT_CARD"
    assert c.get("/api/eu").get_json()["assinatura"]["plano"] == "completo"
    pago_ate = c.get("/api/eu").get_json()["assinatura"]["pago_ate"]
    assert c.post("/api/pagamentos/cancelar").get_json() == {"ok": True, "pago_ate": pago_ate}
    assert sub["status"] == "INACTIVE"
    info = c.get("/api/planos").get_json()
    assert info["assinatura_gateway"] is None and info["assinatura"]["status"] == "ativa"  # usa até o fim do mês pago


def test_cobranca_de_outra_familia_nao_aparece(ambiente):
    app, asaas = ambiente
    a = cadastrar(app, "a@familia.com", "Família A")
    b = cadastrar(app, "b@familia.com", "Família B")
    pid = a.post("/api/pagamentos/assinar", json={"plano": "familia", "cpf": CPF}).get_json()["pagamento"]["id"]
    assert b.get(f"/api/pagamentos/{pid}/pix").status_code == 404
    assert b.get(f"/api/pagamentos/{pid}/status").status_code == 404


def test_sem_preco_ou_sem_asaas(ambiente, tmp_path, monkeypatch):
    app, _ = ambiente
    app.config["plataforma"].salvar_config(precos={"familia": ""})
    c = cadastrar(app, "a@familia.com")
    assert c.post("/api/pagamentos/assinar", json={"plano": "familia", "cpf": CPF}).status_code == 409
    monkeypatch.delenv("ASAAS_API_KEY", raising=False)
    manual = create_app(str(tmp_path / "m" / "carteira.db"), sem_rede, secret_key="t", fonte_bcb=sem_rede, multi=True)
    m = cadastrar(manual, "m@familia.com")
    assert m.get("/api/planos").get_json()["automatico"] is False
    assert m.post("/api/pagamentos/assinar", json={"plano": "familia", "cpf": CPF}).status_code == 409

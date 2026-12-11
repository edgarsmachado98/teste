"""Pagamento automático das mensalidades pelo Asaas (Pix com QR Code e cartão de crédito).

Fluxo: a família escolhe o plano e a forma de pagamento -> a Prospera cria (ou atualiza) a
assinatura mensal no Asaas -> mostra o QR Code do Pix da primeira cobrança (ou a página segura
do Asaas para o cartão) -> o Asaas avisa a Prospera (webhook) quando o dinheiro cai -> o plano
é liberado e o "pago até" avança um mês. Nos meses seguintes o Asaas gera a cobrança sozinho e
avisa a família; no cartão, cobra automaticamente.

Configuração (variáveis de ambiente, nunca no código):
  ASAAS_API_KEY        chave da API (painel do Asaas -> Integrações)
  ASAAS_URL            padrão: ambiente de testes https://api-sandbox.asaas.com/v3
                       produção: https://api.asaas.com/v3
  ASAAS_WEBHOOK_TOKEN  o mesmo "token de autenticação" cadastrado no webhook do Asaas
  PROSPERA_TOLERANCIA_DIAS  dias depois do vencimento até pausar o uso (padrão 5)
"""
import os
import re

import requests

URL_SANDBOX = "https://api-sandbox.asaas.com/v3"
FORMAS = {"PIX": "Pix", "CREDIT_CARD": "Cartão de crédito"}
EVENTOS_PAGAMENTO = {"PAYMENT_CREATED", "PAYMENT_UPDATED", "PAYMENT_CONFIRMED", "PAYMENT_RECEIVED",
                     "PAYMENT_OVERDUE", "PAYMENT_DELETED", "PAYMENT_RESTORED", "PAYMENT_REFUNDED",
                     "PAYMENT_RECEIVED_IN_CASH_UNDONE", "PAYMENT_CHARGEBACK_REQUESTED"}


class ErroPagamento(Exception):
    pass


def configurado():
    return bool(os.environ.get("ASAAS_API_KEY"))


def cpf_valido(cpf):
    d = re.sub(r"\D", "", cpf or "")
    if len(d) != 11 or d == d[0] * 11:
        return False
    for n in (9, 10):
        soma = sum(int(d[i]) * (n + 1 - i) for i in range(n))
        if (soma * 10 % 11) % 10 != int(d[n]):
            return False
    return True


def http_padrao(metodo, caminho, corpo=None):
    """Chamada à API do Asaas. Lança ErroPagamento com a mensagem do Asaas quando falha."""
    url = os.environ.get("ASAAS_URL", URL_SANDBOX).rstrip("/") + caminho
    cab = {"access_token": os.environ.get("ASAAS_API_KEY", ""), "Content-Type": "application/json",
           "User-Agent": "Prospera"}
    try:
        r = requests.request(metodo, url, json=corpo, headers=cab, timeout=25)
    except requests.RequestException as e:
        raise ErroPagamento("Não foi possível falar com o Asaas agora. Tente de novo em instantes.") from e
    try:
        dados = r.json()
    except ValueError:
        dados = {}
    if r.status_code >= 400:
        erros = dados.get("errors") or []
        msg = "; ".join(e.get("description", "") for e in erros if e.get("description"))
        raise ErroPagamento(msg or f"O Asaas recusou a operação (erro {r.status_code}).")
    return dados


class Asaas:
    def __init__(self, http=None):
        self.http = http or http_padrao

    def criar_cliente(self, nome, cpf, email, referencia):
        return self.http("POST", "/customers", {"name": nome, "cpfCnpj": re.sub(r"\D", "", cpf), "email": email,
                                                "externalReference": referencia,
                                                "notificationDisabled": False})["id"]

    def atualizar_cliente(self, cliente, cpf):
        self.http("PUT", f"/customers/{cliente}", {"cpfCnpj": re.sub(r"\D", "", cpf)})

    def criar_assinatura(self, cliente, forma, valor, vencimento, descricao, referencia):
        return self.http("POST", "/subscriptions", {
            "customer": cliente, "billingType": forma, "value": round(valor, 2), "nextDueDate": vencimento,
            "cycle": "MONTHLY", "description": descricao, "externalReference": referencia})

    def atualizar_assinatura(self, sid, forma, valor, descricao):
        return self.http("PUT", f"/subscriptions/{sid}", {
            "billingType": forma, "value": round(valor, 2), "description": descricao, "updatePendingPayments": True})

    def cancelar_assinatura(self, sid):
        return self.http("DELETE", f"/subscriptions/{sid}")

    def cobrancas_da_assinatura(self, sid):
        return self.http("GET", f"/subscriptions/{sid}/payments").get("data") or []

    def cobranca(self, pid):
        return self.http("GET", f"/payments/{pid}")

    def pix(self, pid):
        d = self.http("GET", f"/payments/{pid}/pixQrCode")
        return {"imagem": d.get("encodedImage"), "copia_cola": d.get("payload"), "expira": d.get("expirationDate")}

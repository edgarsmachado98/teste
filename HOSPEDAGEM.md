# Hospedar a Prospera num servidor

Hoje o sistema roda no seu computador. Hospedado, ele fica num servidor na internet, ligado 24 horas,
com endereço próprio e **https** (cadeado): `https://app.seudominio.com.br`. Abre de qualquer lugar,
sem depender do computador de casa nem do Tailscale.

O que você vai precisar:

| Item | Para quê | Custo aproximado |
|---|---|---|
| **Servidor VPS** Linux (Ubuntu 24.04), 1 vCPU e 1 a 2 GB de memória | onde o sistema roda | grátis (Oracle Cloud) ou a partir de uns US$ 5 por mês |
| **Domínio** (ex.: `prospera-familia.com.br`) | o endereço do site | cerca de R$ 40 por ano no registro.br |

Provedores comuns de VPS: **Oracle Cloud** (tem um plano gratuito, com região em São Paulo),
**Hostinger**, **DigitalOcean**, **Vultr**, **Magalu Cloud**. Prefira um com servidor no Brasil
(o sistema fica mais rápido).

---

## 1. Contratar o servidor

1. No provedor, crie um servidor (às vezes chamado de "instância", "droplet" ou "VPS") com **Ubuntu 24.04**.
2. Escolha entrar com **chave SSH** se o provedor oferecer (mais seguro que senha).
3. Anote o **IP** do servidor (ex.: `203.0.113.10`).
4. Se o provedor tiver um firewall no painel (Oracle chama de "Security List"), libere as portas **22, 80 e 443**.

## 2. Registrar o domínio e apontar para o servidor

1. Registre o domínio em **registro.br** (ou outro registrador).
2. Na configuração de DNS do domínio, crie um registro do tipo **A**:
   - nome: `app` (fica `app.seudominio.com.br`; ou deixe em branco para usar o domínio direto)
   - valor: o **IP** do servidor
3. Espere alguns minutos. Para conferir, no Prompt de Comando do Windows: `ping app.seudominio.com.br`
   deve responder com o IP do servidor.

## 3. Entrar no servidor

No PowerShell do Windows:

```
ssh root@203.0.113.10
```

(troque pelo IP; na Oracle o usuário é `ubuntu` em vez de `root`, e os comandos abaixo levam `sudo` na frente.)

## 4. Preparar o servidor (uma vez só)

```
apt update && apt upgrade -y
curl -fsSL https://get.docker.com | sh
apt install -y git unattended-upgrades
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

Isso instala o Docker, liga as atualizações automáticas de segurança e deixa abertas só as portas
do SSH e do site.

## 5. Baixar o sistema

```
git clone -b claude/relaxed-hawking-lzvb6f https://github.com/edgarsmachado98/teste.git prospera
cd prospera
mkdir dados
```

O repositório é privado: o GitHub pede usuário e senha. Na senha, use um **token** criado em
github.com → Settings → Developer settings → Personal access tokens (permissão de leitura do repositório).

## 6. Levar os seus dados do computador para o servidor

**Antes de ligar o sistema no servidor**, copie o banco do computador. Assim o servidor já começa
com todos os seus lançamentos, usuários e senhas.

1. No computador, **feche o programa** (Ctrl+C na janela preta).
2. No PowerShell, dentro da pasta do sistema no computador:

```
scp carteira.db .secret_key root@203.0.113.10:/root/prospera/dados/
```

(`.secret_key` mantém vocês logados; se não existir, tudo bem, só será preciso entrar de novo.)

> Importante: ligue o servidor só depois de copiar o banco. Com o banco vazio, a primeira pessoa que
> abrir o endereço cria o administrador.

## 7. Configurar e ligar

No servidor:

```
cd /root/prospera
cp .env.exemplo .env
nano .env
```

Troque `DOMINIO=` pelo seu endereço (ex.: `DOMINIO=app.seudominio.com.br`). Se você usa os alertas do
Telegram ou algum token de cotação no computador, copie essas linhas do `.env` do computador para cá.
Salve com Ctrl+O, Enter, e saia com Ctrl+X.

```
chown -R 1000 dados
docker compose up -d --build
```

Na primeira vez demora alguns minutos. Depois abra `https://app.seudominio.com.br` e faça o login
normal. O certificado https é emitido sozinho no primeiro acesso (pode levar até um minuto).

Para ver se está tudo certo: `docker compose logs -f app` (sai com Ctrl+C).

## 8. Depois de hospedar

- **Use só o servidor.** Não rode mais o `python app.py` no computador, senão os dados se dividem
  em dois lugares. No computador, desligue também o acesso do Tailscale: `tailscale serve reset`.
- No celular, abra o endereço novo e use **Adicionar à tela inicial** de novo.

---

## Atualizar o sistema

Quando houver novidade, no servidor:

```
cd /root/prospera
git pull
docker compose up -d --build
```

## Cópias de segurança

- O sistema faz uma cópia por dia em `dados/backups` (no próprio servidor) e guarda 30 dias.
- **Guarde também uma cópia fora do servidor.** Em Acessos e conta → Cópia de segurança, o botão
  **Baixar uma cópia** salva o banco no seu computador. Faça isso toda semana, por exemplo.
- Se o provedor oferecer "snapshots" ou "backups" automáticos do servidor, vale ligar.

## Segurança

- O sistema fica atrás do https, com o login de vocês e bloqueio depois de várias senhas erradas.
- Use senhas fortes no sistema (Acessos e conta → trocar senha).
- Só as portas 22 (SSH), 80 e 443 ficam abertas. Não abra a 5000.
- Prefira entrar no servidor por chave SSH e desligar o login por senha.
- Quer que só os seus aparelhos acessem, como hoje? Instale o Tailscale no servidor
  (`curl -fsSL https://tailscale.com/install.sh | sh`, depois `tailscale up`), feche as portas 80 e 443
  (`ufw delete allow 80 && ufw delete allow 443`) e use o endereço do Tailscale. Fica mais fechado, mas
  cada celular precisa do Tailscale ligado, como hoje.

## Várias famílias (multi-tenant)

O mesmo servidor pode atender outras famílias, cada uma com os próprios dados, num arquivo separado.

1. No `.env`, ligue o modo e diga quem administra a plataforma:
   ```
   PROSPERA_MULTI=1
   PROSPERA_DONOS=seu-email@exemplo.com
   ```
2. `docker compose up -d` de novo. Na primeira vez, o banco que já existe vira a **primeira família**
   (ativa, plano Família Completo), com os mesmos logins e dados. Nada é apagado.
3. A tela de login ganha o link **Criar conta grátis**. Quem se cadastra cria a própria família e
   ganha **14 dias de teste** com tudo liberado. Quando o teste acaba, a família só consegue
   entrar para baixar os próprios dados, até você liberar um plano.
4. Na aba **Plataforma** (só para os e-mails de `PROSPERA_DONOS`) você vê todas as famílias e
   muda o plano, a situação (em teste, ativa, bloqueada) e a data final do teste. Lá também dá para
   fechar o cadastro de novas famílias e mudar os dias de teste.

Planos:

| Plano | Libera |
| --- | --- |
| Essencial | Investimentos, proventos e Imposto de Renda |
| Família | Essencial + orçamento, salários, cartões e metas |
| Família Completo | Família + lista de compras pelo menor preço |

Onde ficam os arquivos, dentro de `dados/`: `plataforma.db` (cadastro das famílias e planos),
`familias/fN.db` (dados de cada família nova), `backups/fN` (cópias diárias de cada família).
Os alertas do Telegram configurados no `.env` só são enviados para a família do administrador.

### Cobrança automática pelo Asaas (Pix e cartão)

Com o Asaas ligado, a família escolhe o plano na aba **Planos**, paga por **Pix** (QR Code ou copia
e cola) ou **cartão de crédito** (digitado na página segura do Asaas) e o plano é liberado sozinho
assim que o pagamento cai. Todo mês o Asaas gera a nova cobrança e manda por e-mail. Se a
mensalidade atrasar, a família vê um aviso; passados os dias de tolerância (5, por padrão), o
acesso fica bloqueado até pagar. Dá para abrir a conta no Asaas como pessoa física (CPF).

1. Crie uma conta de testes em <https://sandbox.asaas.com> e pegue a chave em
   **Integrações > Chaves de API**.
2. No `.env` do servidor (nunca no GitHub):
   ```
   ASAAS_API_KEY=a-chave-que-o-asaas-mostrou
   ASAAS_URL=https://api-sandbox.asaas.com/v3
   ASAAS_WEBHOOK_TOKEN=uma-senha-longa-que-voce-inventa
   ```
3. No Asaas, **Integrações > Webhooks > Adicionar**:
   - URL: `https://seu-dominio/api/pagamentos/aviso`
   - Token de autenticação: o mesmo `ASAAS_WEBHOOK_TOKEN`
   - Versão da API v3, envio **sequencial**, e marque os eventos de **Cobranças**
     (criada, confirmada, recebida, vencida, removida, estornada).
4. `docker compose up -d`. Na aba **Plataforma**, preencha os preços dos planos: só planos com
   preço podem ser assinados. O selo "Pagamento automático ligado (Asaas)" aparece no topo.
5. Teste: entre com uma família de teste, assine um plano por Pix e, no painel do sandbox, abra a
   cobrança e use **Confirmar recebimento**. Em poucos segundos o plano aparece liberado.
6. Tudo certo? Crie a conta de produção em <https://www.asaas.com>, troque `ASAAS_API_KEY` pela
   chave de produção, `ASAAS_URL=https://api.asaas.com/v3`, cadastre o webhook de novo na conta
   de produção e rode `docker compose up -d`.

Os dias de teste que sobram continuam valendo: o primeiro mês pago começa depois do teste. Se a
família cancelar a assinatura, o acesso continua até o fim do mês já pago. A Prospera não guarda
o CPF nem os dados do cartão; eles ficam só no Asaas.

## Se não abrir

| O que acontece | O que fazer |
|---|---|
| O endereço não abre | Confira se o DNS aponta para o IP (`ping`) e se as portas 80 e 443 estão liberadas no painel do provedor e no `ufw`. |
| Erro de certificado | Espere um minuto e recarregue. Veja `docker compose logs caddy`. |
| Abre a tela de "Configuração inicial" | O banco não foi copiado para `dados/`. Pare (`docker compose down`), copie o `carteira.db` (passo 6) e ligue de novo. |
| "Erro ao gravar" ou o sistema não sobe | Rode `chown -R 1000 dados` e `docker compose restart app`. |

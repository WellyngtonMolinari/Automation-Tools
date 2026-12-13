# 🛒 Agent Shopee

Um consultor automatizado para vendedores da Shopee, com coleta de dados, análise de KPIs, recomendações de oportunidade e geração de planos e relatórios.

---

## 📂 Estrutura do Projeto

agent-shopee/ ├── app.py              # Ponto de entrada (FastAPI/CLI) ├── requirements.txt    # Dependências ├── db/ │   ├── schema.sql      # Estrutura inicial do banco │   └── storage.py      # Conexão e utilitários (insert, query) ├── connectors/ │   └── shopee_client.py # Integração com API Shopee ├── jobs/ │   ├── etl_daily.py    # ETL diário (extrair e carregar dados) │   ├── weekly_plan.py  # Gera plano semanal │   └── monthly_report.py # Gera relatório mensal ├── rules/ │   ├── metrics.py      # Cálculo de KPIs │   └── opportunities.py# Regras de decisão ├── report/ │   ├── render.py       # Renderização de relatórios (Markdown/PDF) │   └── templates/      # Templates Jinja2 └── tests/              # Testes unitários

---

## ▶️ Como Rodar o Projeto

### ✅ Pré-requisitos
- Python 3.8+
- pip

---

### ⚙️ Configuração do Ambiente

1. Clone o repositório:
   ```bash
   git clone https://github.com/seu-usuario/agent-shopee.git
   cd agent-shopee

2. Crie e ative um ambiente virtual (recomendado):

python3 -m venv venv
source venv/bin/activate   # Linux/Mac
venv\Scripts\activate      # Windows


3. Instale as dependências:

pip install -r requirements.txt




---

▶️ Executando a Aplicação

🔹 Modo CLI (Linha de Comando)

Rodar o ETL diário (popula o banco com dados mockados):

python -m jobs.etl_daily

Gerar o plano semanal:

python -m jobs.weekly_plan

Gerar o relatório mensal:

python -m jobs.monthly_report


---

🔹 Modo API (FastAPI)

Iniciar o servidor:

uvicorn app:app --host 0.0.0.0 --port 8000 --reload

A API estará disponível em:
👉 http://0.0.0.0:8000
👉 Documentação interativa: http://0.0.0.0:8000/docs


---

📡 Exemplos de Uso da API

GET /

Retorna uma mensagem de boas-vindas.
Exemplo:

curl http://0.0.0.0:8000/

Resposta:

{"message": "Agent Shopee API está funcionando!"}


---

GET /kpis/produtos (Placeholder)

Retorna os KPIs atuais dos produtos.
Exemplo:

curl http://0.0.0.0:8000/kpis/produtos

Resposta (mockada):

{
  "kpis": {
    "conversao": 0.03,
    "roas": 2.0,
    "margem_liquida": 0.25,
    "ctr": 0.02,
    "cobertura_estoque": 15,
    "receita_por_produto": 500.0
  }
}


---

GET /plano/semanal (Placeholder)

Retorna o plano de ação semanal.
Exemplo:

curl http://0.0.0.0:8000/plano/semanal

Resposta (mockada):

{
  "plan": {
    "week_1": [
      "Oferta relâmpago para Produto A",
      "Pausar anúncio para Produto B (ROAS baixo)",
      "Teste de preço para Produto C (tráfego alto, conversão baixa)",
      "Reposição de estoque para Produto B (cobertura < 7 dias)",
      "Considerar bundle com os 2 produtos mais vendidos (ex: Produto A + Produto C)"
    ],
    "week_2": [],
    "week_3": [],
    "week_4": []
  }
}


---

GET /relatorio/mensal (Placeholder)

Retorna o relatório mensal em JSON ou PDF.
Exemplo:

curl http://0.0.0.0:8000/relatorio/mensal

Resposta (mockada em texto):

# Relatório Mensal - 15000.0

## Vendas Totais
Total de vendas no mês: R$ 15000.0

## Top 5 Produtos
- Produto A: R$ 8000.0
- Produto C: R$ 4000.0
- Produto B: R$ 3000.0

## Estoque Crítico
- Produto B: 5 unidades

## ROAS Médio
ROAS médio: 1.8

## Recomendações
- Focar em anúncios para Produto A
- Revisar preço do Produto B


---

🧪 Testes

Rodar os testes unitários:

pytest tests/


---

🤝 Contribuição

Sinta-se à vontade para contribuir!

Seguir boas práticas (PEP8, docstrings).

Incluir testes para novas funcionalidades.

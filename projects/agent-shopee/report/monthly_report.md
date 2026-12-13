
# Relatório Mensal - {{ vendas_totais | round(2) }}

## Vendas Totais

Total de vendas no mês: R$ {{ vendas_totais | round(2) }}

## Top 5 Produtos

{% for produto in top_5_produtos %}
- {{ produto.nome }}: R$ {{ produto.receita | round(2) }}
{% endfor %}

## Estoque Crítico

{% if estoque_critico %}
{% for produto in estoque_critico %}
- {{ produto.nome }}: {{ produto.quantidade }} unidades
{% endfor %}
{% else %}
Nenhum produto em estoque crítico.
{% endif %}

## ROAS Médio

ROAS médio: {{ roas_medio | round(2) }}

## Recomendações

{% for recomendacao in recomendacoes %}
- {{ recomendacao }}
{% endfor %}



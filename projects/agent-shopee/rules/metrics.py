
from db.storage import query_data
import pandas as pd

def calculate_kpis(env: str = "local"):
    # Fetch data from the database
    products_df = pd.DataFrame(query_data("SELECT * FROM dim_produto", env=env))
    orders_df = pd.DataFrame(query_data("SELECT * FROM f_pedidos", env=env))
    ads_df = pd.DataFrame(query_data("SELECT * FROM f_ads", env=env))
    stock_df = pd.DataFrame(query_data("SELECT * FROM f_estoque", env=env))

    kpis = {}

    # Conversão = pedidos ÷ cliques
    total_pedidos = orders_df["quantidade"].sum() if not orders_df.empty else 0
    total_cliques = ads_df["cliques"].sum() if not ads_df.empty else 0
    kpis["conversao"] = total_pedidos / total_cliques if total_cliques > 0 else 0

    # ROAS = receita ÷ gasto em anúncios
    total_receita = orders_df["receita"].sum() if not orders_df.empty else 0
    total_gasto_ads = ads_df["gasto"].sum() if not ads_df.empty else 0
    kpis["roas"] = total_receita / total_gasto_ads if total_gasto_ads > 0 else 0

    # Margem líquida (simplificada: (preço - custo) / preço)
    if not products_df.empty:
        products_df["margem_bruta"] = (products_df["preco"] - products_df["custo"]) / products_df["preco"]
        kpis["margem_liquida"] = products_df["margem_bruta"].mean() # Simplified average
    else:
        kpis["margem_liquida"] = 0

    # CTR = cliques ÷ impressões
    total_impressoes = ads_df["impressoes"].sum() if not ads_df.empty else 0
    kpis["ctr"] = total_cliques / total_impressoes if total_impressoes > 0 else 0

    # Cobertura de estoque (dias até ruptura) - Placeholder, requires more complex logic
    # For now, a simplified mock value
    kpis["cobertura_estoque"] = 15 # Mock value

    # Receita por produto
    receita_por_produto = orders_df.groupby("produto_id")["receita"].sum().to_dict() if not orders_df.empty else {}
    kpis["receita_por_produto"] = receita_por_produto

    return kpis



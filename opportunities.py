
from db.storage import query_data
import pandas as pd

def recommend_opportunities(kpis: dict, products_df: pd.DataFrame):
    recommendations = []

    # Oferta relâmpago → giro alto, estoque saudável e boa margem
    # Assuming 'giro_alto' is high revenue per product, 'estoque_saudavel' is high stock coverage, 'boa_margem' is high net margin
    for product_id, receita in kpis.get("receita_por_produto", {}).items():
        product_name = products_df[products_df["id"] == product_id]["nome"].iloc[0] if not products_df[products_df["id"] == product_id].empty else f"Produto ID {product_id}"
        margem_liquida = products_df[products_df["id"] == product_id]["margem_bruta"].iloc[0] if not products_df[products_df["id"] == product_id].empty else 0
        
        # Simplified conditions for demonstration
        if receita > 100 and kpis.get("cobertura_estoque", 0) > 7 and margem_liquida > 0.2:
            recommendations.append(f"Oferta relâmpago para {product_name}")

    # Pausar anúncio → ROAS baixo
    if kpis.get("roas", 0) < 1.0:
        recommendations.append("Pausar anúncio (ROAS baixo)")

    # Teste de preço → tráfego alto e conversão baixa
    if kpis.get("ctr", 0) > 0.02 and kpis.get("conversao", 0) < 0.02:
        recommendations.append("Teste de preço (tráfego alto, conversão baixa)")

    # Reposição de estoque → cobertura < 7 dias
    if kpis.get("cobertura_estoque", 0) < 7:
        recommendations.append("Reposição de estoque (cobertura < 7 dias)")

    # Bundle → combinar os 2 produtos mais vendidos
    # This would require more complex logic to identify top 2 products dynamically
    # For now, a placeholder recommendation
    if kpis.get("receita_por_produto"):
        sorted_products = sorted(kpis["receita_por_produto"].items(), key=lambda item: item[1], reverse=True)
        if len(sorted_products) >= 2:
            prod1_id = sorted_products[0][0]
            prod2_id = sorted_products[1][0]
            prod1_name = products_df[products_df["id"] == prod1_id]["nome"].iloc[0] if not products_df[products_df["id"] == prod1_id].empty else f"Produto ID {prod1_id}"
            prod2_name = products_df[products_df["id"] == prod2_id]["nome"].iloc[0] if not products_df[products_df["id"] == prod2_id].empty else f"Produto ID {prod2_id}"
            recommendations.append(f"Considerar bundle com os 2 produtos mais vendidos: {prod1_name} + {prod2_name}")

    return recommendations



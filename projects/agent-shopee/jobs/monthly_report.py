
from db.storage import query_data
from report.render import render_report, generate_pdf_report
from rules.metrics import calculate_kpis
import pandas as pd

def generate_monthly_report(env: str = "local", output_pdf_path: str = None):
    print(f"Generating monthly report for {env} environment...")
    
    kpis = calculate_kpis(env)
    
    # Fetch data for report generation
    products_df = pd.DataFrame(query_data("SELECT * FROM dim_produto", env=env))
    orders_df = pd.DataFrame(query_data("SELECT * FROM f_pedidos", env=env))
    stock_df = pd.DataFrame(query_data("SELECT * FROM f_estoque", env=env))

    # Consolidar vendas totais
    vendas_totais = orders_df["receita"].sum() if not orders_df.empty else 0

    # Top 5 produtos
    top_5_produtos_raw = orders_df.groupby("produto_id")["receita"].sum().nlargest(5).reset_index()
    top_5_produtos = []
    for index, row in top_5_produtos_raw.iterrows():
        product_name = products_df[products_df["id"] == row["produto_id"]]["nome"].iloc[0] if not products_df[products_df["id"] == row["produto_id"]].empty else f"Produto ID {row['produto_id']}"
        top_5_produtos.append({"nome": product_name, "receita": row["receita"]})

    # Estoque crítico (simplificado: quantidade < 10)
    estoque_critico_raw = stock_df[stock_df["quantidade"] < 10]
    estoque_critico = []
    for index, row in estoque_critico_raw.iterrows():
        product_name = products_df[products_df["id"] == row["produto_id"]]["nome"].iloc[0] if not products_df[products_df["id"] == row["produto_id"]].empty else f"Produto ID {row['produto_id']}"
        estoque_critico.append({"nome": product_name, "quantidade": row["quantidade"]})

    # ROAS médio
    roas_medio = kpis.get("roas", 0)

    # Recomendações
    from rules.opportunities import recommend_opportunities
    recommendations = recommend_opportunities(kpis, products_df)

    report_data = {
        "vendas_totais": vendas_totais,
        "top_5_produtos": top_5_produtos,
        "estoque_critico": estoque_critico,
        "roas_medio": roas_medio,
        "recomendacoes": recommendations
    }

    report_content = render_report("monthly_report.md", report_data)
    
    if output_pdf_path:
        generate_pdf_report(report_content, output_pdf_path)
        return f"Relatório PDF gerado em: {output_pdf_path}"
    else:
        return report_content

if __name__ == "__main__":
    report = generate_monthly_report(output_pdf_path="monthly_report.pdf")
    print(report)



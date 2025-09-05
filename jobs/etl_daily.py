
from connectors.shopee_client import ShopeeClient
from db.storage import insert_data, init_db
import pandas as pd

def run_etl_daily(env: str = "local"):
    print(f"Running daily ETL for {env} environment...")
    init_db(env)
    shopee_client = ShopeeClient()

    # Products
    products_df = shopee_client.get_products()
    for index, row in products_df.iterrows():
        insert_data("dim_produto", row.to_dict(), env)

    # Orders
    orders_df = shopee_client.get_orders()
    for index, row in orders_df.iterrows():
        insert_data("f_pedidos", row.to_dict(), env)

    # Ads Performance
    ads_df = shopee_client.get_ads_performance()
    for index, row in ads_df.iterrows():
        insert_data("f_ads", row.to_dict(), env)

    # Stock
    stock_df = shopee_client.get_stock()
    for index, row in stock_df.iterrows():
        insert_data("f_estoque", row.to_dict(), env)

    # Coupons
    coupons_df = shopee_client.get_coupons()
    for index, row in coupons_df.iterrows():
        insert_data("f_cupons", row.to_dict(), env)

    print("Daily ETL finished.")

if __name__ == "__main__":
    run_etl_daily()



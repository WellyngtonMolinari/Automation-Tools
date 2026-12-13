
import pandas as pd

class ShopeeClient:
    def __init__(self, api_key: str = "mock_api_key", secret_key: str = "mock_secret_key"):
        self.api_key = api_key
        self.secret_key = secret_key

    def get_products(self):
        # Mock data for demonstration
        data = {
            "id": [1, 2, 3],
            "nome": ["Produto A", "Produto B", "Produto C"],
            "preco": [100.0, 50.0, 200.0],
            "custo": [40.0, 20.0, 80.0],
            "categoria": ["Eletrônicos", "Vestuário", "Eletrônicos"]
        }
        return pd.DataFrame(data)

    def get_orders(self):
        # Mock data for demonstration
        data = {
            "id": [101, 102, 103, 104],
            "produto_id": [1, 2, 1, 3],
            "quantidade": [2, 1, 1, 3],
            "receita": [200.0, 50.0, 100.0, 600.0],
            "desconto": [0.0, 0.0, 10.0, 0.0],
            "data_pedido": ["2024-08-01", "2024-08-01", "2024-08-02", "2024-08-03"]
        }
        return pd.DataFrame(data)

    def get_ads_performance(self):
        # Mock data for demonstration
        data = {
            "id": [201, 202, 203],
            "produto_id": [1, 2, 3],
            "impressoes": [1000, 500, 2000],
            "cliques": [50, 10, 100],
            "gasto": [10.0, 2.0, 20.0],
            "data_anuncio": ["2024-08-01", "2024-08-01", "2024-08-02"]
        }
        return pd.DataFrame(data)

    def get_stock(self):
        # Mock data for demonstration
        data = {
            "id": [301, 302, 303],
            "produto_id": [1, 2, 3],
            "quantidade": [50, 100, 20],
            "data_atualizacao": ["2024-08-03", "2024-08-03", "2024-08-03"]
        }
        return pd.DataFrame(data)

    def get_coupons(self):
        # Mock data for demonstration
        data = {
            "id": [401, 402],
            "cupom_nome": ["CUPOM10", "FRETEGRATIS"],
            "desconto": [10.0, 5.0],
            "data_uso": ["2024-08-01", "2024-08-02"]
        }
        return pd.DataFrame(data)

    def read_csv_export(self, file_path: str):
        # Placeholder for reading CSV
        return pd.read_csv(file_path)



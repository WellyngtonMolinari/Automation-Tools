
from db.storage import query_data
from rules.opportunities import recommend_opportunities
from rules.metrics import calculate_kpis
import pandas as pd

def generate_weekly_plan(env: str = "local"):
    print(f"Generating weekly plan for {env} environment...")
    
    kpis = calculate_kpis(env)
    products_df = pd.DataFrame(query_data("SELECT * FROM dim_produto", env=env))

    recommendations = recommend_opportunities(kpis, products_df)

    plan = {
        "week_1": recommendations,
        "week_2": [],
        "week_3": [],
        "week_4": []
    }
    print("Weekly plan generated.")
    return plan

if __name__ == "__main__":
    plan = generate_weekly_plan()
    print(plan)



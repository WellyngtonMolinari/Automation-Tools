
from fastapi import FastAPI, Response
from jobs.etl_daily import run_etl_daily
from jobs.weekly_plan import generate_weekly_plan
from jobs.monthly_report import generate_monthly_report
from rules.metrics import calculate_kpis
from db.storage import query_data, init_db
import os

app = FastAPI()

@app.on_event("startup")
async def startup_event():
    init_db("local") # Initialize SQLite for local testing

@app.get("/")
async def root():
    return {"message": "Agent Shopee API está funcionando!"}

@app.get("/kpis/produtos")
async def get_product_kpis():
    kpis = calculate_kpis("local")
    return {"kpis": kpis}

@app.get("/plano/semanal")
async def get_weekly_plan():
    plan = generate_weekly_plan("local")
    return {"plan": plan}

@app.get("/relatorio/mensal")
async def get_monthly_report(format: str = "json"):
    if format == "pdf":
        pdf_path = "./monthly_report.pdf"
        generate_monthly_report("local", output_pdf_path=pdf_path)
        with open(pdf_path, "rb") as f:
            pdf_content = f.read()
        os.remove(pdf_path) # Clean up generated PDF
        return Response(content=pdf_content, media_type="application/pdf")
    else:
        report_content = generate_monthly_report("local")
        return report_content

@app.post("/etl/run_daily")
async def run_daily_etl_endpoint():
    run_etl_daily("local")
    return {"message": "ETL diário executado com sucesso!"}

# Placeholder para CLI
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)




import sqlite3
import os
from sqlalchemy import create_engine, text

DATABASE_URL_SQLITE = "sqlite:///./test.db"
DATABASE_URL_POSTGRES = os.getenv("DATABASE_URL_POSTGRES", "postgresql://user:password@host:port/dbname")

def get_engine(env: str = "local"):
    if env == "production":
        return create_engine(DATABASE_URL_POSTGRES)
    else:
        return create_engine(DATABASE_URL_SQLITE)

def init_db(env: str = "local"):
    engine = get_engine(env)
    with engine.connect() as connection:
        with open(os.path.join(os.path.dirname(__file__), 'schema.sql'), 'r') as f:
            schema = f.read()
        # Split SQL statements and execute them one by one
        for statement in schema.split(';')[:-1]: # Exclude the last empty string after splitting
            if statement.strip(): # Ensure statement is not empty
                connection.execute(text(statement))
        connection.commit()

def insert_data(table_name: str, data: dict, env: str = "local"):
    engine = get_engine(env)
    with engine.connect() as connection:
        columns = ", ".join(data.keys())
        placeholders = ", ".join([":" + key for key in data.keys()])
        query = text(f"INSERT INTO {table_name} ({columns}) VALUES ({placeholders})")
        connection.execute(query, data)
        connection.commit()

def query_data(query_str: str, params: dict = None, env: str = "local"):
    engine = get_engine(env)
    with engine.connect() as connection:
        result = connection.execute(text(query_str), params if params else {})
        return result.fetchall()




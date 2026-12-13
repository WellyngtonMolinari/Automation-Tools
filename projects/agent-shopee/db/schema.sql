
CREATE TABLE IF NOT EXISTS dim_produto (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    preco REAL NOT NULL,
    custo REAL NOT NULL,
    categoria TEXT
);

CREATE TABLE IF NOT EXISTS f_pedidos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    produto_id INTEGER,
    quantidade INTEGER NOT NULL,
    receita REAL NOT NULL,
    desconto REAL,
    data_pedido TEXT NOT NULL,
    FOREIGN KEY (produto_id) REFERENCES dim_produto(id)
);

CREATE TABLE IF NOT EXISTS f_ads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    produto_id INTEGER,
    impressoes INTEGER NOT NULL,
    cliques INTEGER NOT NULL,
    gasto REAL NOT NULL,
    data_anuncio TEXT NOT NULL,
    FOREIGN KEY (produto_id) REFERENCES dim_produto(id)
);

CREATE TABLE IF NOT EXISTS f_estoque (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    produto_id INTEGER,
    quantidade INTEGER NOT NULL,
    data_atualizacao TEXT NOT NULL,
    FOREIGN KEY (produto_id) REFERENCES dim_produto(id)
);

CREATE TABLE IF NOT EXISTS f_cupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    cupom_nome TEXT NOT NULL,
    desconto REAL NOT NULL,
    data_uso TEXT NOT NULL
);



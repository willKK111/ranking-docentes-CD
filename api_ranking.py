from pathlib import Path
from typing import Optional

import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

BASE_DIR = Path(__file__).parent
BASE_CSV = BASE_DIR / "base_curada_ranking_docentes.csv"
FRONTEND_DIR = BASE_DIR / "frontend"

app = FastAPI(
    title="API Ranking de Docentes",
    description="API REST para consulta da base curada de ranking dos docentes (docência, pesquisa e extensão).",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def carregar_base() -> pd.DataFrame:
    df = pd.read_csv(BASE_CSV, sep=";", encoding="utf-8-sig")
    return df


df_ranking = carregar_base()
app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")


@app.get("/", include_in_schema=False)
def pagina_inicial():
    return FileResponse(FRONTEND_DIR / "index.html")


@app.get("/api")
def raiz():
    return {
        "mensagem": "API do Ranking de Docentes ativa",
        "total_docentes": int(len(df_ranking)),
        "documentacao": "/docs",
    }


@app.get("/docentes")
def listar_docentes(
    nome: Optional[str] = Query(None, description="Busca parcial pelo nome do docente"),
    lotacao: Optional[str] = Query(None, description="Busca parcial pela lotação/departamento"),
    formacao: Optional[str] = Query(None, description="Filtro exato por formação (ex: DOUTORADO)"),
    nota_minima: Optional[float] = Query(None, ge=0, le=10, description="Nota final mínima"),
    limit: int = Query(20, ge=1, le=500, description="Quantidade de registros por página"),
    offset: int = Query(0, ge=0, description="Deslocamento para paginação"),
):
    df = df_ranking

    if nome:
        df = df[df["nome"].str.contains(nome, case=False, na=False)]
    if lotacao:
        df = df[df["lotacao"].str.contains(lotacao, case=False, na=False)]
    if formacao:
        df = df[df["formacao"].str.upper() == formacao.strip().upper()]
    if nota_minima is not None:
        df = df[df["nota_final"] >= nota_minima]

    total = int(len(df))
    pagina = df.iloc[offset : offset + limit].fillna("")

    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "dados": pagina.to_dict(orient="records"),
    }


@app.get("/docentes/top")
def top_docentes(limit: int = Query(10, ge=1, le=100, description="Quantidade de docentes no Top N")):
    top = df_ranking.head(limit).fillna("")
    return {
        "limit": limit,
        "dados": top.to_dict(orient="records"),
    }


@app.get("/docentes/{siape}")
def buscar_por_siape(siape: int):
    resultado = df_ranking[df_ranking["siape"] == siape]
    if resultado.empty:
        raise HTTPException(status_code=404, detail=f"Docente com SIAPE {siape} não encontrado.")
    return resultado.fillna("").iloc[0].to_dict()


@app.get("/estatisticas")
def estatisticas():
    return {
        "total_docentes": int(len(df_ranking)),
        "media_nota_final": round(float(df_ranking["nota_final"].mean()), 4),
        "mediana_nota_final": round(float(df_ranking["nota_final"].median()), 4),
        "maior_nota_final": round(float(df_ranking["nota_final"].max()), 4),
        "menor_nota_final": round(float(df_ranking["nota_final"].min()), 4),
        "media_docencia": round(float(df_ranking["nota_docencia"].mean()), 4),
        "total_lotacoes": int(df_ranking["lotacao"].nunique()),
        "lotacoes": sorted(df_ranking["lotacao"].dropna().unique().tolist()),
    }

# Observatório Docente — Pipeline de Dados, API e Ranking 2025

Projeto desenvolvido para a disciplina de **Fundamentos em Ciência de Dados** com o objetivo de consolidar, limpar e cruzar bases institucionais de docentes, avaliação da docência, projetos de pesquisa e atividades de extensão, gerando uma base curada, um ranking ponderado e uma aplicação web (API REST + Frontend) para consulta dos resultados.

---

## 📁 Estrutura do Projeto

```text
ranking/
├── preparacao_e_ranking_docentes.ipynb   # Pipeline ETL, engenharia de features e cálculo do ranking
├── base_curada_ranking_docentes.csv      # Base final tratada e ranqueada (2.259 docentes)
├── api_ranking.py                        # API REST em FastAPI que serve os dados e o frontend
├── requirements.txt                      # Dependências Python (fastapi, uvicorn, pandas)
├── frontend/                             # Interface web (HTML, CSS e JavaScript puro)
│   ├── index.html
│   ├── app.js
│   └── styles.css
├── docentes(1).csv                       # Base bruta: cadastro de docentes
├── avaliacaodocencia(1).csv              # Base bruta: avaliações de docência por turma
├── projetos-de-pesquisa (1).csv          # Base bruta: projetos de pesquisa
└── atividades-extensao.csv               # Base bruta: atividades de extensão
```

---

## 🔄 O que foi feito (Pipeline de Dados)

Todo o processamento está documentado e implementado no notebook [`preparacao_e_ranking_docentes.ipynb`](preparacao_e_ranking_docentes.ipynb):

### 1. Limpeza e Padronização
- **Normalização de nomes**: remoção de espaços extras e padronização em maiúsculas (`nome_norm`) para permitir a junção entre as bases.
- **Cadastro de docentes (`docentes(1).csv`)**: tratamento de duplo vínculo (5 nomes duplicados com `siape` distintos), ordenando por `admissao` e mantendo o vínculo mais recente.
- **Pesquisa (`projetos-de-pesquisa (1).csv`)**: remoção da coluna vazia `Unnamed: 20`, filtro por `situacao == "FINALIZADO"` e deduplicação por `id_projeto_pesquisa`.
- **Extensão (`atividades-extensao.csv`)**: deduplicação por `id_atividade` (eliminando repetições por município/localidade) e filtro por `tipo_atividade == "PROJETO"` e `situacao == "CONCLUÍDA"`.

### 2. Engenharia de Features (Escala `0–10`)
- **Docência (Peso 5 • 50%)**:
  - Recorte exclusivo do ano de **2025** (`2025.1` e `2025.2`), considerando apenas turmas com **no mínimo 5 discentes** (`qtd_discentes >= 5`).
  - Nota da turma: média entre `postura_profissional_media` e `atuacao_profissional_media`.
  - Nota do docente: média ponderada pela quantidade de discentes (`qtd_discentes`) em suas turmas.
- **Pesquisa (Peso 4 • 40%)**:
  - Contagem de projetos finalizados únicos por coordenador, convertida para escala `0–10` por faixas (teto em `≥ 20` projetos).
- **Extensão (Peso 1 • 10%)**:
  - Contagem de projetos de extensão concluídos únicos por coordenador, convertida para escala `0–10` por faixas (teto em `≥ 30` projetos).

#### Tabela de Pontuação por Faixas

| Nota (`0–10`) | Pesquisa (teto `≥ 20`) | Extensão (teto `≥ 30`) |
| :---: | :---: | :---: |
| **0** | 0 projetos | 0 projetos |
| **4** | 1 a 2 projetos | 1 a 2 projetos |
| **6** | 3 a 5 projetos | 3 a 5 projetos |
| **8** | 6 a 10 projetos | 6 a 14 projetos |
| **9** | 11 a 19 projetos | 15 a 29 projetos |
| **10** | 20 ou mais projetos | 30 ou mais projetos |

### 3. Junção, Cálculo da Nota Final e Ranking
- Junção (`left join`) a partir da tabela de docentes por `nome_norm`, preenchendo com `0` docentes sem projetos concluídos.
- Inclusão no ranking apenas de docentes com avaliação de docência em 2025 (`nota_docencia` não nula), evitando nota zero artificial para docentes sem turmas elegíveis.
- Cálculo da nota final ponderada (arredondada para 4 casas decimais):

$$\text{nota\_final} = \frac{(\text{nota\_docencia} \times 5) + (\text{nota\_pesquisa} \times 4) + (\text{nota\_extensao} \times 1)}{10}$$

- **Critérios de desempate** (ordem decrescente): `nota_final` → `nota_docencia` → `pesquisas_concluidas` → `extensoes_concluidas` → `total_discentes_avaliados`.
- Exportação da base final para [`base_curada_ranking_docentes.csv`](base_curada_ranking_docentes.csv) (separador `;`, encoding `utf-8-sig`, 18 colunas e 2.259 docentes).

---

## 🌐 API REST (`api_ranking.py`)

Desenvolvida com **FastAPI** e **Pandas**, carregando a base curada e expondo os seguintes endpoints:

| Método | Rota | Descrição |
| :---: | :--- | :--- |
| `GET` | `/` | Serve a interface web (`frontend/index.html`) |
| `GET` | `/api` | Status da API e total de docentes carregados |
| `GET` | `/docentes` | Listagem paginada (`limit`, `offset`) com filtros por `nome`, `lotacao`, `formacao` e `nota_minima` |
| `GET` | `/docentes/top` | Retorna os Top N docentes do ranking (`limit`, padrão `10`) |
| `GET` | `/docentes/{siape}` | Retorna os dados completos de um docente pelo número SIAPE |
| `GET` | `/estatisticas` | Métricas gerais (total de docentes, média, mediana, maior e menor nota, média de docência e lista de lotações) |
| `GET` | `/docs` | Documentação interativa Swagger UI gerada automaticamente |

---

## 🖥️ Interface Web (`frontend/`)

Dashboard interativo (**Observatório Docente • Ranking 2025**) construído com HTML, CSS e JavaScript puro, consumindo a API:

- **Painel lateral com KPIs**: total de docentes avaliados, média geral, maior nota final e total de departamentos.
- **Aba Ranking & Busca**:
  - Busca em tempo real por nome do docente.
  - Filtros por lotação/departamento e formação acadêmica.
  - Tabela paginada (20 registros por página) com destaque para o Top 3.
  - Modal de detalhamento completo ao clicar em qualquer docente.
- **Aba Metodologia**: resumo visual da fórmula ponderada, pilares, tabela de faixas e regras de desempate.

---

## 🚀 Como Executar Localmente

### 1. Instalar dependências
No diretório do projeto, ative seu ambiente virtual (se houver) e instale os pacotes necessários:

```bash
pip install -r requirements.txt
```

### 2. (Opcional) Regenerar a base curada
Caso queira reprocessar as bases brutas CSV, execute todas as células do notebook [`preparacao_e_ranking_docentes.ipynb`](preparacao_e_ranking_docentes.ipynb), que gerará novamente o arquivo `base_curada_ranking_docentes.csv`.

### 3. Iniciar a aplicação (API + Frontend)
```bash
uvicorn api_ranking:app --reload
```

Depois, acesse no navegador:
- **Aplicação Web:** http://127.0.0.1:8000
- **Documentação da API (Swagger):** http://127.0.0.1:8000/docs

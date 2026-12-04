const isLocalLiveServer =
  (window.location.hostname === "127.0.0.1" ||
    window.location.hostname === "localhost") &&
  window.location.port !== "8000";

const API_BASE =
  window.location.protocol === "file:" || isLocalLiveServer
    ? "http://127.0.0.1:8000"
    : "";

const PAGE_SIZE = 20;
let currentOffset = 0;
let currentTotal = 0;
let searchTimer = null;

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function fmt(num, digits = 2) {
  return Number(num).toLocaleString("pt-BR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

// Alternar abas (Ranking vs Metodologia)
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document
      .querySelectorAll(".tab-btn")
      .forEach((b) => b.classList.remove("active"));
    document
      .querySelectorAll(".tab-panel")
      .forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

async function carregarEstatisticas() {
  try {
    const resp = await fetch(`${API_BASE}/estatisticas`);
    const data = await resp.json();

    document.getElementById("kpi-total").textContent =
      data.total_docentes.toLocaleString("pt-BR");
    document.getElementById("kpi-media").textContent = fmt(
      data.media_nota_final,
      2,
    );
    document.getElementById("kpi-max").textContent = fmt(
      data.maior_nota_final,
      2,
    );
    document.getElementById("kpi-lotacoes").textContent =
      data.total_lotacoes.toLocaleString("pt-BR");

    const selectLotacao = document.getElementById("filtro-lotacao");
    data.lotacoes.forEach((lot) => {
      const opt = document.createElement("option");
      opt.value = lot;
      opt.textContent = lot;
      selectLotacao.appendChild(opt);
    });
  } catch (err) {
    console.error("Erro ao carregar estatísticas:", err);
  }
}

async function carregarDocentes() {
  const nome = document.getElementById("busca-nome").value.trim();
  const lotacao = document.getElementById("filtro-lotacao").value;
  const formacao = document.getElementById("filtro-formacao").value;

  const params = new URLSearchParams({
    limit: PAGE_SIZE,
    offset: currentOffset,
  });
  if (nome) params.set("nome", nome);
  if (lotacao) params.set("lotacao", lotacao);
  if (formacao) params.set("formacao", formacao);

  const tbody = document.getElementById("tabela-corpo");
  tbody.innerHTML =
    '<tr><td colspan="7" class="empty-state">Buscando docentes...</td></tr>';

  try {
    const resp = await fetch(`${API_BASE}/docentes?${params.toString()}`);
    const data = await resp.json();
    currentTotal = data.total;

    atualizarPaginacao();

    if (!data.dados.length) {
      tbody.innerHTML =
        '<tr><td colspan="7" class="empty-state">Nenhum docente encontrado para os filtros aplicados.</td></tr>';
      return;
    }

    tbody.innerHTML = data.dados
      .map((d) => {
        const rankClass =
          d.posicao_ranking === 1
            ? "top1"
            : d.posicao_ranking === 2
              ? "top2"
              : d.posicao_ranking === 3
                ? "top3"
                : "";

        return `
          <tr class="clickable" data-siape="${esc(d.siape)}">
            <td><span class="badge-rank ${rankClass}">#${esc(d.posicao_ranking)}</span></td>
            <td>
              <div class="docente-nome">${esc(d.nome)}</div>
              <div class="docente-sub">${esc(d.formacao)} • SIAPE ${esc(d.siape)}</div>
            </td>
            <td>${esc(d.lotacao)}</td>
            <td class="num">
              <strong>${fmt(d.nota_docencia, 2)}</strong>
              <br>
              <span class="sub-metric">${esc(d.qtd_turmas_avaliadas)} turmas • ${esc(d.total_discentes_avaliados)} alunos</span>
            </td>
            <td class="num">
              <strong>${fmt(d.nota_pesquisa, 1)}</strong>
              <br>
              <span class="sub-metric">${esc(d.pesquisas_concluidas)} proj.</span>
            </td>
            <td class="num">
              <strong>${fmt(d.nota_extensao, 1)}</strong>
              <br>
              <span class="sub-metric">${esc(d.extensoes_concluidas)} proj.</span>
            </td>
            <td class="num"><span class="score-pill">${fmt(d.nota_final, 2)}</span></td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll("tr.clickable").forEach((row) => {
      row.addEventListener("click", () => abrirDetalhes(row.dataset.siape));
    });
  } catch (err) {
    console.error("Erro ao carregar docentes:", err);
    tbody.innerHTML =
      '<tr><td colspan="7" class="empty-state">Erro ao conectar na API. Verifique se o servidor FastAPI está rodando.</td></tr>';
  }
}

function atualizarPaginacao() {
  const inicio = currentTotal === 0 ? 0 : currentOffset + 1;
  const fim = Math.min(currentOffset + PAGE_SIZE, currentTotal);
  const paginaAtual = Math.floor(currentOffset / PAGE_SIZE) + 1;
  const totalPaginas = Math.max(1, Math.ceil(currentTotal / PAGE_SIZE));

  document.getElementById("resultado-info").textContent =
    `Exibindo ${inicio}–${fim} de ${currentTotal.toLocaleString("pt-BR")} docentes`;
  document.getElementById("pagina-info").textContent =
    `Página ${paginaAtual} de ${totalPaginas}`;

  document.getElementById("btn-anterior").disabled = currentOffset === 0;
  document.getElementById("btn-proximo").disabled =
    currentOffset + PAGE_SIZE >= currentTotal;
}

async function abrirDetalhes(siape) {
  try {
    const resp = await fetch(`${API_BASE}/docentes/${siape}`);
    if (!resp.ok) return;
    const d = await resp.json();

    document.getElementById("modal-posicao").textContent =
      `#${d.posicao_ranking}`;
    document.getElementById("modal-nome").textContent = d.nome;
    document.getElementById("modal-lotacao").textContent =
      `${d.lotacao} • ${d.categoria}`;

    document.getElementById("modal-conteudo").innerHTML = `
      <div class="detail-grid">
        <div class="detail-item"><span>Nota Final: </span><strong>${fmt(d.nota_final, 4)}</strong></div>
        <div class="detail-item"><span>SIAPE / Formação: </span><strong>${esc(d.siape)} • ${esc(d.formacao)}</strong></div>
        <div class="detail-item"><span>Nota Docência (Peso 5) :</span><strong>${fmt(d.nota_docencia, 4)}</strong></div>
        <div class="detail-item"><span>Postura / Atuação (2025): </span><strong>${fmt(d.media_postura, 2)} / ${fmt(d.media_atuacao, 2)}</strong></div>
        <div class="detail-item"><span>Turmas / Discentes (2025): </span><strong>${esc(d.qtd_turmas_avaliadas)} turmas • ${esc(d.total_discentes_avaliados)} alunos</strong></div>
        <div class="detail-item"><span>Pesquisa Concluída (Peso 4): </span><strong>${esc(d.pesquisas_concluidas)} proj. → Nota ${fmt(d.nota_pesquisa, 1)}</strong></div>
        <div class="detail-item"><span>Extensão Concluída (Peso 1): </span><strong>${esc(d.extensoes_concluidas)} proj. → Nota ${fmt(d.nota_extensao, 1)}</strong></div>
        <div class="detail-item"><span>Classe Funcional: </span><strong>${esc(d.classe_funcional)}</strong></div>
      </div>
    `;

    document.getElementById("modal-overlay").classList.remove("hidden");
  } catch (err) {
    console.error("Erro ao carregar detalhes:", err);
  }
}

// Eventos dos filtros e paginação
document.getElementById("busca-nome").addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    currentOffset = 0;
    carregarDocentes();
  }, 250);
});

document.getElementById("filtro-lotacao").addEventListener("change", () => {
  currentOffset = 0;
  carregarDocentes();
});

document.getElementById("filtro-formacao").addEventListener("change", () => {
  currentOffset = 0;
  carregarDocentes();
});

document.getElementById("btn-limpar").addEventListener("click", () => {
  document.getElementById("busca-nome").value = "";
  document.getElementById("filtro-lotacao").value = "";
  document.getElementById("filtro-formacao").value = "";
  currentOffset = 0;
  carregarDocentes();
});

document.getElementById("btn-anterior").addEventListener("click", () => {
  if (currentOffset >= PAGE_SIZE) {
    currentOffset -= PAGE_SIZE;
    carregarDocentes();
  }
});

document.getElementById("btn-proximo").addEventListener("click", () => {
  if (currentOffset + PAGE_SIZE < currentTotal) {
    currentOffset += PAGE_SIZE;
    carregarDocentes();
  }
});

document.getElementById("modal-fechar").addEventListener("click", () => {
  document.getElementById("modal-overlay").classList.add("hidden");
});

document.getElementById("modal-overlay").addEventListener("click", (e) => {
  if (e.target.id === "modal-overlay") {
    document.getElementById("modal-overlay").classList.add("hidden");
  }
});

// Inicialização
carregarEstatisticas();
carregarDocentes();

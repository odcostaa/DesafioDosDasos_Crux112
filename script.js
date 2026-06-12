/* ============================================================
   Painel de Entregas — lógica (dados, filtros, render)
   Regra de negócio: entrega atrasada quando dias_reais > prazo_dias
   ============================================================ */

// --- Dados de amostra (fixos) ---
const ENTREGAS = [
  { id_entrega: 301, transportadora: "RotaMax",  regiao: "Sudeste",      prazo_dias: 3, dias_reais: 7  },
  { id_entrega: 302, transportadora: "ViaCargo", regiao: "Sul",          prazo_dias: 5, dias_reais: 5  },
  { id_entrega: 303, transportadora: "FlashLog", regiao: "Nordeste",     prazo_dias: 4, dias_reais: 9  },
  { id_entrega: 304, transportadora: "RotaMax",  regiao: "Norte",        prazo_dias: 6, dias_reais: 4  },
  { id_entrega: 305, transportadora: "ViaCargo", regiao: "Centro-Oeste", prazo_dias: 2, dias_reais: 6  },
  { id_entrega: 306, transportadora: "FlashLog", regiao: "Sul",          prazo_dias: 5, dias_reais: 12 },
  { id_entrega: 307, transportadora: "RotaMax",  regiao: "Sul",          prazo_dias: 6, dias_reais: 9  },
  { id_entrega: 308, transportadora: "ViaCargo", regiao: "Sudeste",      prazo_dias: 3, dias_reais: 4  },
  { id_entrega: 309, transportadora: "FlashLog", regiao: "Norte",        prazo_dias: 5, dias_reais: 5  },
  { id_entrega: 310, transportadora: "ViaCargo", regiao: "Nordeste",     prazo_dias: 4, dias_reais: 8  },
];

// Enriquecer com atraso e situação
const DADOS = ENTREGAS.map(function (e) {
  const atraso = e.dias_reais - e.prazo_dias;
  return Object.assign({}, e, {
    atraso: atraso,
    atrasada: e.dias_reais > e.prazo_dias,
    situacao: e.dias_reais > e.prazo_dias ? "Atrasada" : "No prazo",
  });
});

// Estado dos filtros e ordenação
const estado = {
  transportadora: "todas",
  regiao: "todas",
  situacao: "todas",
  sortKey: "atraso",
  sortDir: "desc",
};

// --- Helpers ---
function unico(campo) {
  return Array.from(new Set(DADOS.map(function (d) { return d[campo]; }))).sort();
}

function aplicarFiltros() {
  return DADOS.filter(function (d) {
    if (estado.transportadora !== "todas" && d.transportadora !== estado.transportadora) return false;
    if (estado.regiao !== "todas" && d.regiao !== estado.regiao) return false;
    if (estado.situacao === "atrasada" && !d.atrasada) return false;
    if (estado.situacao === "no-prazo" && d.atrasada) return false;
    return true;
  });
}

// ============================================================
//  RENDERIZAÇÃO
// ============================================================

function renderKpis(dados) {
  const total = dados.length;
  const atrasadas = dados.filter(function (d) { return d.atrasada; }).length;
  const noPrazo = total - atrasadas;
  const taxa = total ? Math.round((atrasadas / total) * 100) : 0;

  const kpis = [
    { label: "Total de entregas", value: total, foot: "registros no filtro atual", danger: false },
    { label: "No prazo", value: noPrazo, foot: "entregas dentro do prazo", danger: false },
    { label: "Atrasadas", value: atrasadas, foot: "dias reais > prazo dias", danger: atrasadas > 0 },
    { label: "Taxa de atraso", value: taxa + "%", foot: "do total filtrado", danger: taxa >= 50 },
  ];

  document.getElementById("kpis").innerHTML = kpis.map(function (k) {
    return (
      '<div class="kpi">' +
        '<div class="kpi-label">' + k.label + "</div>" +
        '<div class="kpi-value' + (k.danger ? " danger" : "") + '">' + k.value + "</div>" +
        '<div class="kpi-foot">' + k.foot + "</div>" +
      "</div>"
    );
  }).join("");
}

function renderAlertas(dados) {
  const cont = document.getElementById("alertas");
  const alertas = [];

  const atrasadas = dados.filter(function (d) { return d.atrasada; });
  if (atrasadas.length === 0) {
    cont.innerHTML = '<div class="alert">Nenhuma entrega atrasada no filtro atual.</div>';
    return;
  }

  // Entrega(s) mais crítica(s) — pode haver empate no maior atraso
  const maxAtraso = Math.max.apply(null, atrasadas.map(function (d) { return d.atraso; }));
  const piores = atrasadas.filter(function (d) { return d.atraso === maxAtraso; });
  const piorTxt = piores.map(function (d) {
    return "#" + d.id_entrega + " (" + d.transportadora + ")";
  }).join(", ");
  alertas.push({
    tipo: "critical",
    html: (piores.length > 1 ? "Entregas mais críticas (empate): " : "Entrega mais crítica: ") +
          "<strong>" + piorTxt + "</strong> com <strong>+" + maxAtraso + " dias</strong> de atraso.",
  });

  // Transportadora(s) com mais atrasos — pode haver empate
  const porTransp = {};
  atrasadas.forEach(function (d) { porTransp[d.transportadora] = (porTransp[d.transportadora] || 0) + 1; });
  const maxTransp = Math.max.apply(null, Object.keys(porTransp).map(function (k) { return porTransp[k]; }));
  const piorTransp = Object.keys(porTransp).filter(function (k) { return porTransp[k] === maxTransp; }).sort();
  alertas.push({
    tipo: "warn",
    html: (piorTransp.length > 1 ? "Transportadoras com mais atrasos (empate): " : "Transportadora com mais atrasos: ") +
          "<strong>" + piorTransp.join(", ") + "</strong> (" + maxTransp + " cada).",
  });

  // Região(ões) mais afetada(s) — pode haver empate
  const porReg = {};
  atrasadas.forEach(function (d) { porReg[d.regiao] = (porReg[d.regiao] || 0) + 1; });
  const maxReg = Math.max.apply(null, Object.keys(porReg).map(function (k) { return porReg[k]; }));
  const piorReg = Object.keys(porReg).filter(function (k) { return porReg[k] === maxReg; }).sort();
  alertas.push({
    tipo: "warn",
    html: (piorReg.length > 1 ? "Regiões mais afetadas (empate): " : "Região mais afetada: ") +
          "<strong>" + piorReg.join(", ") + "</strong> (" + maxReg + " cada).",
  });

  cont.innerHTML = alertas.map(function (a) {
    return '<div class="alert alert-' + a.tipo + '">' + a.html + "</div>";
  }).join("");
}

function renderChartTransportadora(dados) {
  const grupos = {};
  dados.forEach(function (d) {
    if (!grupos[d.transportadora]) grupos[d.transportadora] = { ok: 0, late: 0, total: 0 };
    grupos[d.transportadora].total++;
    if (d.atrasada) grupos[d.transportadora].late++;
    else grupos[d.transportadora].ok++;
  });

  const nomes = Object.keys(grupos).sort();
  const cont = document.getElementById("chart-transportadora");

  if (nomes.length === 0) {
    cont.innerHTML = '<p class="panel-sub">Sem dados para o filtro atual.</p>';
    return;
  }

  cont.innerHTML = nomes.map(function (nome) {
    const g = grupos[nome];
    const okPct = g.total ? (g.ok / g.total) * 100 : 0;
    const latePct = g.total ? (g.late / g.total) * 100 : 0;
    const segOk = g.ok > 0
      ? '<div class="stack-seg ok" style="width:' + okPct + '%" title="No prazo: ' + g.ok + '">' + g.ok + "</div>"
      : "";
    const segLate = g.late > 0
      ? '<div class="stack-seg late" style="width:' + latePct + '%" title="Atrasadas: ' + g.late + '">' + g.late + "</div>"
      : "";
    return (
      '<div class="stack-row">' +
        '<div class="stack-name">' + nome + "</div>" +
        '<div class="stack-bar">' + segOk + segLate + "</div>" +
      "</div>"
    );
  }).join("");
}

function renderChartRegiao(dados) {
  const grupos = {};
  dados.forEach(function (d) {
    if (!grupos[d.regiao]) grupos[d.regiao] = 0;
    if (d.atrasada) grupos[d.regiao]++;
  });

  const nomes = Object.keys(grupos).sort(function (a, b) { return grupos[b] - grupos[a]; });
  const max = nomes.length ? Math.max.apply(null, nomes.map(function (n) { return grupos[n]; })) : 0;
  const cont = document.getElementById("chart-regiao");

  if (nomes.length === 0) {
    cont.innerHTML = '<p class="panel-sub">Sem dados para o filtro atual.</p>';
    return;
  }

  cont.innerHTML = nomes.map(function (nome) {
    const val = grupos[nome];
    const pct = max ? (val / max) * 100 : 0;
    return (
      '<div class="bar-row">' +
        '<div class="bar-name">' + nome + "</div>" +
        '<div class="bar-track"><div class="bar-fill' + (val === 0 ? " zero" : "") +
          '" style="width:' + (val === 0 ? 0 : pct) + '%"></div></div>' +
        '<div class="bar-val">' + val + "</div>" +
      "</div>"
    );
  }).join("");
}

function renderRanking(dados) {
  const atrasadas = dados.filter(function (d) { return d.atrasada; })
    .sort(function (a, b) { return b.atraso - a.atraso; });
  const cont = document.getElementById("ranking");

  if (atrasadas.length === 0) {
    cont.innerHTML = '<p class="panel-sub">Nenhum problema operacional no filtro atual.</p>';
    return;
  }

  cont.innerHTML = atrasadas.map(function (d, i) {
    return (
      '<div class="rank-row">' +
        '<div class="rank-pos">' + (i + 1) + "</div>" +
        '<div class="rank-info">' +
          '<div class="rank-title">#' + d.id_entrega + " &middot; " + d.transportadora + "</div>" +
          '<div class="rank-meta">' + d.regiao + " &middot; prazo " + d.prazo_dias +
            "d, real " + d.dias_reais + "d</div>" +
        "</div>" +
        '<div class="rank-delay"><span class="delay-num">+' + d.atraso + "d</span></div>" +
      "</div>"
    );
  }).join("");
}

function renderTabela(dados) {
  const ordenado = dados.slice().sort(function (a, b) {
    let va = a[estado.sortKey];
    let vb = b[estado.sortKey];
    if (typeof va === "string") { va = va.toLowerCase(); vb = vb.toLowerCase(); }
    if (va < vb) return estado.sortDir === "asc" ? -1 : 1;
    if (va > vb) return estado.sortDir === "asc" ? 1 : -1;
    return 0;
  });

  const body = document.getElementById("tabela-body");
  body.innerHTML = ordenado.map(function (d) {
    const tag = d.atrasada
      ? '<span class="tag tag-late">Atrasada</span>'
      : '<span class="tag tag-ok">No prazo</span>';
    const delayCell = d.atraso > 0
      ? '<span class="cell-delay-pos">+' + d.atraso + "</span>"
      : '<span class="cell-delay-zero">' + d.atraso + "</span>";
    return (
      '<tr class="' + (d.atrasada ? "is-late" : "") + '">' +
        "<td>" + d.id_entrega + "</td>" +
        "<td>" + d.transportadora + "</td>" +
        "<td>" + d.regiao + "</td>" +
        '<td class="num">' + d.prazo_dias + "</td>" +
        '<td class="num">' + d.dias_reais + "</td>" +
        '<td class="num">' + delayCell + "</td>" +
        "<td>" + tag + "</td>" +
      "</tr>"
    );
  }).join("");

  document.getElementById("tabela-contagem").textContent =
    ordenado.length + " de " + DADOS.length + " entregas";
}

// ============================================================
//  RENDER GERAL + EVENTOS
// ============================================================

function renderTudo() {
  const dados = aplicarFiltros();
  renderKpis(dados);
  renderAlertas(dados);
  renderChartTransportadora(dados);
  renderChartRegiao(dados);
  renderRanking(dados);
  renderTabela(dados);
}

function popularFiltros() {
  const selT = document.getElementById("f-transportadora");
  const selR = document.getElementById("f-regiao");

  selT.innerHTML = '<option value="todas">Todas</option>' +
    unico("transportadora").map(function (t) { return '<option value="' + t + '">' + t + "</option>"; }).join("");
  selR.innerHTML = '<option value="todas">Todas</option>' +
    unico("regiao").map(function (r) { return '<option value="' + r + '">' + r + "</option>"; }).join("");
}

function ligarEventos() {
  document.getElementById("f-transportadora").addEventListener("change", function (e) {
    estado.transportadora = e.target.value; renderTudo();
  });
  document.getElementById("f-regiao").addEventListener("change", function (e) {
    estado.regiao = e.target.value; renderTudo();
  });
  document.getElementById("f-situacao").addEventListener("change", function (e) {
    estado.situacao = e.target.value; renderTudo();
  });
  document.getElementById("f-limpar").addEventListener("click", function () {
    estado.transportadora = "todas";
    estado.regiao = "todas";
    estado.situacao = "todas";
    estado.sortKey = "atraso";
    estado.sortDir = "desc";
    document.getElementById("f-transportadora").value = "todas";
    document.getElementById("f-regiao").value = "todas";
    document.getElementById("f-situacao").value = "todas";
    document.getElementById("f-ordenar").value = "atraso-desc";
    renderTudo();
  });

  document.getElementById("f-ordenar").addEventListener("change", function (e) {
    const partes = e.target.value.split("-");
    estado.sortKey = partes[0];
    estado.sortDir = partes[1];
    renderTabela(aplicarFiltros());
  });
}

// Inicialização
popularFiltros();
ligarEventos();
renderTudo();

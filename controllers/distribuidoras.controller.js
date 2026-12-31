import metadata from '../package.json' with { type: 'json' };
import bandeiras, { announcedFlags } from '../data/bandeiras.js';
import { flagForMonth, effectiveFlagHistory } from '../domain/flagModel.js';
import { isCurrent, saoPauloDate, estimateEnergy } from '../domain/tariffModel.js';
import { SOURCE } from '../domain/aneelSource.js';

export const listarDistribuidoras = (req, res) => {
  res.json({ sucesso: true, dados: res.locals.residentialSnapshot.rows });
};

export const buscarDistribuidora = (req, res) => {
  const { slug } = req.params;
  const dist = (res.locals.residentialSnapshot.rows).find(d => d.slug === slug);

  if (!dist) {
    return res.status(404).json({ sucesso: false, erro: 'Distribuidora não encontrada' });
  }

  res.json({ sucesso: true, dados: dist });
};

export const projetarConsumo = (req, res) => {
  const { consumo_kwh, distribuidora_slug } = req.body || {};

  if (consumo_kwh === undefined || consumo_kwh === null || distribuidora_slug === undefined || distribuidora_slug === null) {
    return res.status(400).json({ sucesso: false, erro: 'Os campos consumo_kwh e distribuidora_slug são obrigatórios.' });
  }

  if (typeof consumo_kwh !== 'number' || !Number.isFinite(consumo_kwh) || consumo_kwh <= 0) {
    return res.status(400).json({ sucesso: false, erro: 'O campo consumo_kwh deve ser um número positivo.' });
  }

  if (typeof distribuidora_slug !== 'string' || distribuidora_slug.trim() === '') {
    return res.status(400).json({ sucesso: false, erro: 'O campo distribuidora_slug deve ser uma string não vazia.' });
  }

  const dist = (res.locals.residentialSnapshot.rows).find(
    d => d.slug === distribuidora_slug.toLowerCase()
  );

  if (!dist) {
    return res.status(404).json({ sucesso: false, erro: 'Distribuidora não encontrada com o slug informado.' });
  }

  const mesAtual = saoPauloDate().slice(0, 7);
  const bandeira = flagForMonth(bandeiras, announcedFlags, mesAtual);
  if (!bandeira) return res.status(503).json({ sucesso: false, erro: 'Bandeira tarifária indisponível para o mês atual.' });

  if (!isCurrent(dist)) return res.status(503).json({ sucesso: false, erro: 'Tarifa vigente indisponível.' });
  const estimate = estimateEnergy(dist, consumo_kwh, bandeira);
  if (!estimate) return res.status(503).json({ sucesso: false, erro: 'Componentes tarifários indisponíveis.' });
  res.json({
    sucesso: true,
    dados: {
      distribuidora: dist.distribuidora,
      consumo_kwh,
      bandeira: bandeira.tipo,
      adicional_bandeira: bandeira.valor_adicional_kwh,
      ...estimate
    }
  });
};

// Report the actual configured CSV source, without probing availability or triggering a refresh.
export const obterCSVdaANEEL = (req, res) => {
  res.json({ sucesso: true, dados: { url: SOURCE } });
};

export const listarDistribuidorasCache = (req, res) => {
  const unicas = [...new Set((res.locals.residentialSnapshot.rows).map(d => d.distribuidora))];
  res.json({ sucesso: true, dados: unicas.sort() });
};

export const listarSlugsDistribuidoras = (req, res) => {
  const slugs = (res.locals.residentialSnapshot.rows).map(d => d.slug);
  res.json({ sucesso: true, dados: slugs.sort() });
};

export const buscarDistribuidorasPorNome = (req, res) => {
  const termo = typeof req.query.nome === 'string' ? req.query.nome.toLowerCase() : '';

  if (!termo) {
    return res.status(400).json({ sucesso: false, erro: 'Informe o parâmetro ?nome=' });
  }

  const resultados = (res.locals.residentialSnapshot.rows).filter(d =>
    d.distribuidora.toLowerCase().includes(termo)
  );

  if (!resultados.length) {
    return res.status(404).json({ sucesso: false, erro: 'Nenhuma distribuidora encontrada com esse nome.' });
  }

  res.json({ sucesso: true, dados: resultados });
};

export const obterBandeiraAtual = (req, res) => {
  const mesAtual = saoPauloDate().slice(0, 7);
  const bandeira = flagForMonth(bandeiras, announcedFlags, mesAtual);
  if (!bandeira) return res.status(503).json({ sucesso: false, erro: 'Bandeira tarifária indisponível para o mês atual.' });

  res.json({ sucesso: true, dados: bandeira });
};


export const listarHistoricoBandeiras = (req, res) => {
  res.json({ sucesso: true, dados: effectiveFlagHistory(bandeiras, announcedFlags, saoPauloDate().slice(0, 7)) });
};

export const statusDistribuidoras = (req, res) => {
    res.json({ sucesso: true, dados: { status: 'ok', versao: metadata.version } });
};

export const listarSelecionaveis = (req, res) => {
    const lista = (res.locals.residentialSnapshot.rows).map(d => ({
        nome: d.distribuidora,
        slug: d.slug
    }));
    res.json({ sucesso: true, dados: lista.sort((a, b) => a.nome.localeCompare(b.nome)) });
};

export const listarPorEstado = (req, res) => {
    const uf = req.params.uf.toUpperCase();

    const resultado = (res.locals.residentialSnapshot.rows).filter(d => Array.isArray(d.estados) ? d.estados.includes(uf) : d.estado?.toUpperCase() === uf);
    if (!resultado.length) {
        return res.status(404).json({ sucesso: false, erro: 'Nenhuma distribuidora encontrada para esse estado.' });
    }

    res.json({ sucesso: true, dados: resultado });
};

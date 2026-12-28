import bandeiras, { announcedFlags } from '../data/bandeiras.js';
import { flagForMonth, effectiveFlagHistory } from '../services/flagModel.js';
import { isCurrent, saoPauloDate, estimateEnergy } from '../services/tariffModel.js';
import { lerDistribuidorasCSVDireto, obterDistribuidorasCSV } from '../services/aneelService.js';

export const listarDistribuidoras = (req, res) => {
  res.json({ sucesso: true, dados: global.cachedDistribuidoras || [] });
};

export const buscarDistribuidora = (req, res) => {
  const { slug } = req.params;
  const dist = (global.cachedDistribuidoras || []).find(d => d.slug === slug);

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

  const dist = (global.cachedDistribuidoras || []).find(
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

export const obterCSVdaANEEL = async (req, res) => {
  try {
    const url = await obterDistribuidorasCSV();
    res.json({ sucesso: true, dados: { url } });
  } catch (error) {
    res.status(500).json({ sucesso: false, erro: 'Erro ao obter CSV da ANEEL' });
  }
};

export const listarDistribuidorasDinamico = async (req, res) => {
  try {
    const csvUrl = await obterDistribuidorasCSV();
    const dados = await lerDistribuidorasCSVDireto(csvUrl);

    const resultado = dados.map((linha) => ({
      distribuidora: linha.SigAgente,
      cnpj: linha.NumCNPJDistribuidora,
      classe: linha.DscClasse,
      modalidade: linha.DscModalidadeTarifaria,
      subgrupo: linha.DscSubGrupo,
      tarifa_energia_kwh: linha.VlrTE ? parseFloat(linha.VlrTE.replace(',', '.')) / 1000 : null,
      tarifa_uso_kwh: linha.VlrTUSD ? parseFloat(linha.VlrTUSD.replace(',', '.')) / 1000 : null,
      inicio_vigencia: linha.DatInicioVigencia,
      fim_vigencia: linha.DatFimVigencia
    }));

    res.json({ sucesso: true, dados: resultado });
  } catch (error) {
    res.status(500).json({ sucesso: false, erro: 'Erro ao buscar dados da ANEEL', detalhe: error.message });
  }
};

export const listarDistribuidorasCache = (req, res) => {
  const unicas = [...new Set((global.cachedDistribuidoras || []).map(d => d.distribuidora))];
  res.json({ sucesso: true, dados: unicas.sort() });
};

export const listarSlugsDistribuidoras = (req, res) => {
  const slugs = (global.cachedDistribuidoras || []).map(d => d.slug);
  res.json({ sucesso: true, dados: slugs.sort() });
};

export const buscarDistribuidorasPorNome = (req, res) => {
  const termo = typeof req.query.nome === 'string' ? req.query.nome.toLowerCase() : '';

  if (!termo) {
    return res.status(400).json({ sucesso: false, erro: 'Informe o parâmetro ?nome=' });
  }

  const resultados = (global.cachedDistribuidoras || []).filter(d =>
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

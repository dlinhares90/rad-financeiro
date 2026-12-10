import {
  STAGES,
  diasParaPrazo,
  formatBRL,
  prazoProximo,
  prazoVencido,
  situacaoPrazo,
  stageName,
  type Conta,
} from "./mock-data";

/**
 * Assistente do Fluxo de Contas. O protótipo não tem back-end, então as perguntas
 * são reconhecidas por palavras-chave e respondidas com os dados do store — o
 * mesmo que o Kanban mostra. Trocar por um modelo de linguagem depois só exige
 * manter a assinatura de `responder`.
 */

export type Resposta = {
  texto: string;
  /** Contas citadas na resposta; o chat as mostra como atalhos para o detalhe. */
  contas?: Conta[];
};

export const SUGESTOES = [
  "Qual a soma das contas associadas a mim?",
  "Quais tipos de conta eu mais atuo?",
  "Quais contas estão próximas de vencer?",
  "Tenho contas vencidas?",
  "Em que etapa estão minhas contas?",
  "Quais são minhas contas de maior valor?",
];

type Contexto = {
  contas: Conta[];
  usuario: string;
  /** Administrador sem contas próprias responde sobre a esteira inteira. */
  podeVerTodas: boolean;
};

const normalizar = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const soma = (lista: Conta[]) => lista.reduce((s, c) => s + c.valor, 0);

/** Agrupa e ordena do maior para o menor volume. */
function ranking(lista: Conta[], chave: (c: Conta) => string) {
  const mapa = new Map<string, { qtd: number; valor: number }>();
  for (const c of lista) {
    const k = chave(c);
    const atual = mapa.get(k) ?? { qtd: 0, valor: 0 };
    mapa.set(k, { qtd: atual.qtd + 1, valor: atual.valor + c.valor });
  }
  return [...mapa.entries()]
    .map(([nome, v]) => ({ nome, ...v }))
    .sort((a, b) => b.qtd - a.qtd || b.valor - a.valor);
}

const linhasRanking = (titulo: string, itens: ReturnType<typeof ranking>, limite = 3) =>
  [
    titulo,
    ...itens
      .slice(0, limite)
      .map((i) => `• ${i.nome}: ${plural(i.qtd, "conta", "contas")} (${formatBRL(i.valor)})`),
  ].join("\n");

export function responder(pergunta: string, ctx: Contexto): Resposta {
  const q = normalizar(pergunta);
  const minhas = ctx.contas.filter((c) => c.assistente === ctx.usuario);
  const usarTodas = minhas.length === 0 && ctx.podeVerTodas;
  // Etapa citada na pergunta recorta as contas. Testa o nome curto mais longo
  // primeiro, senão "administrativa final" casaria com "administrativa".
  const etapa = [...STAGES]
    .sort((a, b) => b.curto.length - a.curto.length)
    .find((s) => q.includes(normalizar(s.curto)));
  const doUsuario = usarTodas ? ctx.contas : minhas;
  const base = etapa ? doUsuario.filter((c) => c.stage === etapa.id) : doUsuario;
  const sujeito = usarTodas ? "a esteira" : "você";
  const aviso =
    (usarTodas
      ? "Você não tem contas vinculadas, então considerei todas as contas da esteira.\n\n"
      : "") + (etapa ? `Considerando só a etapa ${etapa.nome}.\n\n` : "");

  // Conta citada pelo número: responde mesmo que não seja do usuário.
  const numero = q.match(/ct[\s-]?(\d{4,})/);
  if (numero) {
    const conta = ctx.contas.find((c) => c.id === `CT-${numero[1]}`);
    if (!conta) return { texto: `Não encontrei a conta CT-${numero[1]}.` };
    return {
      texto: [
        `${conta.id} — ${conta.tipo}`,
        `Paciente: ${conta.paciente}`,
        ...(conta.medico ? [`Médico: ${conta.medico} (${conta.crm ?? "CRM não informado"})`] : []),
        `${conta.hospital} · ${conta.convenio}`,
        `Valor: ${formatBRL(conta.valor)}`,
        `Etapa: ${stageName(conta.stage)}`,
        `Prazo: ${conta.prazo} (${situacaoPrazo(conta)})`,
        `Responsável: ${conta.assistente}`,
      ].join("\n"),
      contas: [conta],
    };
  }

  if (doUsuario.length === 0) {
    return {
      texto:
        "Não há contas vinculadas a você no momento. Um gestor pode vincular contas pelo Fluxo de Contas.",
    };
  }
  if (base.length === 0 && etapa) {
    return { texto: `Nenhuma conta ${usarTodas ? "da esteira" : "sua"} em ${etapa.nome}.` };
  }

  if (/vencid|atrasad|passou do prazo|passaram do prazo|fora do prazo/.test(q)) {
    const vencidas = base.filter(prazoVencido).sort((a, b) => diasParaPrazo(a) - diasParaPrazo(b));
    if (vencidas.length === 0) {
      return { texto: `${aviso}Nenhuma conta vencida. Todas estão dentro do prazo.` };
    }
    return {
      texto: `${aviso}${plural(vencidas.length, "conta vencida", "contas vencidas")}, somando ${formatBRL(soma(vencidas))}. A mais atrasada está ${situacaoPrazo(vencidas[0]!)}.`,
      contas: vencidas,
    };
  }

  if (/venc|prazo|proxim|urgent|priorit/.test(q)) {
    const proximas = base.filter(prazoProximo).sort((a, b) => diasParaPrazo(a) - diasParaPrazo(b));
    const vencidas = base.filter(prazoVencido).length;
    const extra = vencidas
      ? `\n\nAtenção: ${plural(vencidas, "conta já está vencida", "contas já estão vencidas")}.`
      : "";
    if (proximas.length === 0) {
      return { texto: `${aviso}Nenhuma conta vence nos próximos 3 dias.${extra}` };
    }
    return {
      texto: `${aviso}${plural(proximas.length, "conta vence", "contas vencem")} em até 3 dias, somando ${formatBRL(soma(proximas))}.${extra}`,
      contas: proximas,
    };
  }

  if (/honorario/.test(q)) {
    const honorarios = base.filter((c) => c.tipo === "Honorários médicos");
    if (honorarios.length === 0) {
      return { texto: `${aviso}Não há contas de honorários médicos com ${sujeito}.` };
    }
    return {
      texto: `${aviso}${plural(honorarios.length, "conta", "contas")} de honorários médicos, somando ${formatBRL(soma(honorarios))}.`,
      contas: honorarios,
    };
  }

  if (/tipo|convenio|hospita|mais atuo|mais trabalho|mais atend|perfil/.test(q)) {
    return {
      texto: [
        aviso.trim(),
        linhasRanking(
          "Por tipo de conta:",
          ranking(base, (c) => c.tipo),
        ),
        linhasRanking(
          "Convênios mais frequentes:",
          ranking(base, (c) => c.convenio),
        ),
        linhasRanking(
          "Hospitais mais frequentes:",
          ranking(base, (c) => c.hospital),
        ),
      ]
        .filter(Boolean)
        .join("\n\n"),
    };
  }

  if (/maior|mais car|mais alt|alto valor/.test(q)) {
    const top = [...base].sort((a, b) => b.valor - a.valor).slice(0, 3);
    return {
      texto: `${aviso}As ${plural(top.length, "conta", "contas")} de maior valor:`,
      contas: top,
    };
  }

  if (/soma|total|valor|quanto/.test(q)) {
    const porEtapa = STAGES.map((s) => base.filter((c) => c.stage === s.id))
      .map((lista, i) => ({ nome: STAGES[i]!.nome, lista }))
      .filter((e) => e.lista.length > 0)
      .map((e) => `• ${e.nome}: ${formatBRL(soma(e.lista))}`);
    return {
      texto: [
        `${aviso}${usarTodas ? "A esteira tem" : "Você tem"} ${plural(base.length, "conta", "contas")} somando ${formatBRL(soma(base))}.`,
        "",
        "Por etapa:",
        ...porEtapa,
      ].join("\n"),
    };
  }

  // Só citou a etapa ("contas na auditoria médica"): lista o que está nela.
  if (etapa && !/problema|pendenc|alerta|erro/.test(q)) {
    return {
      texto: `${plural(base.length, "conta", "contas")} ${usarTodas ? "da esteira" : "suas"} em ${etapa.nome}, somando ${formatBRL(soma(base))}.`,
      contas: base,
    };
  }

  if (/etapa|onde|status|fila|quantas|andamento/.test(q)) {
    const linhas = STAGES.map((s) => `• ${s.nome}: ${base.filter((c) => c.stage === s.id).length}`);
    return {
      texto: [`${aviso}${plural(base.length, "conta", "contas")} na esteira:`, ...linhas].join(
        "\n",
      ),
    };
  }

  if (/problema|pendenc|alerta|erro/.test(q)) {
    const comProblema = base.filter((c) => c.alerta || c.problemas.some((p) => !p.resolvido));
    if (comProblema.length === 0) {
      return { texto: `${aviso}Nenhuma conta com problema em aberto.` };
    }
    return {
      texto: `${aviso}${plural(comProblema.length, "conta tem", "contas têm")} problema ou alerta em aberto:`,
      contas: comProblema,
    };
  }

  if (/^(oi|ola|bom dia|boa tarde|boa noite|ajuda|help)\b/.test(q)) {
    return {
      texto:
        "Posso responder sobre as suas contas: soma de valores, tipos e convênios em que você mais atua, prazos próximos ou vencidos, etapas, contas de maior valor e problemas em aberto. Também posso detalhar uma conta pelo número (ex.: CT-10241).",
    };
  }

  return {
    texto:
      "Não entendi a pergunta. Tente perguntar sobre soma das contas, tipos de conta, prazos, vencidas, etapas, maior valor, honorários médicos ou o número de uma conta (ex.: CT-10241).",
  };
}

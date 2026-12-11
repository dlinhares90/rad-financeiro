/**
 * Pós-faturamento e repasse médico (mock).
 *
 * Modela o que acontece depois que a conta sai da esteira de auditoria, no espírito
 * do FFAG legado do HMV (HMV.Personalizados.FFAG): retorno do convênio com glosa,
 * recurso, demonstrativo do médico, NF do prestador e geração do contas a pagar.
 * Fontes reais quando virar sistema: DBAHMV.GLOSA_POS / GLOSA_PRE, DEMONST_MEDICO,
 * views V_DEMONS_* e o pacote DBAHMV.PKG_HMV_FFAG.
 */
import { HOJE, formatarData, SEDE, RESTINGA } from "./mock-data";

export type EtapaPosId = "enviada" | "retorno" | "recurso" | "repasse" | "paga";

export const ETAPAS_POS: { id: EtapaPosId; nome: string; curto: string; dot: string }[] = [
  { id: "enviada", nome: "Enviada ao convênio", curto: "Enviada", dot: "var(--stage-1)" },
  { id: "retorno", nome: "Retorno com glosa", curto: "Glosada", dot: "var(--stage-3)" },
  { id: "recurso", nome: "Em recurso", curto: "Recurso", dot: "var(--stage-4)" },
  { id: "repasse", nome: "Repasse ao médico", curto: "Repasse", dot: "var(--stage-2)" },
  { id: "paga", nome: "Paga", curto: "Paga", dot: "var(--stage-5)" },
];

/** Motivos de glosa mais comuns (nomenclatura próxima à tabela de glosas TISS). */
export const MOTIVOS_GLOSA = [
  "Procedimento sem autorização prévia",
  "Material/OPME não autorizado",
  "Cobrança em duplicidade",
  "Diária excedente ao autorizado",
  "Valor acima do contratado",
  "Ausência de registro no prontuário",
] as const;

export type SituacaoGlosa = "a-tratar" | "em-recurso" | "aceita" | "revertida";

export type ContaPos = {
  id: string;
  paciente: string;
  convenio: string;
  unidade: string;
  valorApresentado: number;
  valorGlosado: number;
  valorRecuperado: number;
  motivoGlosa?: string | undefined;
  situacaoGlosa?: SituacaoGlosa | undefined;
  etapa: EtapaPosId;
  dataEnvio: string;
  /** Data-limite para recorrer da glosa (contratual, em geral 30 dias do retorno). */
  prazoRecurso?: string | undefined;
  medico: string;
};

/** Produção de um médico no período: base do demonstrativo e do repasse. */
export type Repasse = {
  medico: string;
  crm: string;
  especialidade: string;
  /** Pessoa física (RPA) ou jurídica (NF de serviço). */
  tipoPrestador: "PJ" | "PF";
  contas: number;
  producao: number;
  glosaDescontada: number;
  percentualImposto: number;
  nf?: string | undefined;
  dataEmissaoNf?: string | undefined;
  conPag?: number | undefined;
  pago: boolean;
};

const dia = (n: number) => formatarData(new Date(HOJE.getTime() + n * 86400000));

const MEDICOS: Omit<Repasse, "contas" | "producao" | "glosaDescontada">[] = [
  {
    medico: "Dr. Fernando Azevedo",
    crm: "CRM-RS 28.417",
    especialidade: "Cardiologia",
    tipoPrestador: "PJ",
    percentualImposto: 11.33,
    nf: "4.812",
    dataEmissaoNf: dia(-6),
    conPag: 918334,
    pago: true,
  },
  {
    medico: "Dra. Mariana Kessler",
    crm: "CRM-RS 31.902",
    especialidade: "Ortopedia",
    tipoPrestador: "PJ",
    percentualImposto: 11.33,
    nf: "1.207",
    dataEmissaoNf: dia(-3),
    pago: false,
  },
  {
    medico: "Dr. Paulo Henrique Viegas",
    crm: "CRM-RS 24.118",
    especialidade: "Cirurgia geral",
    tipoPrestador: "PJ",
    percentualImposto: 11.33,
    pago: false,
  },
  {
    medico: "Dra. Beatriz Lanzarini",
    crm: "CRM-RS 35.640",
    especialidade: "Oncologia",
    tipoPrestador: "PF",
    percentualImposto: 27.5,
    nf: "RPA 2026/118",
    pago: false,
  },
  {
    medico: "Dr. Ricardo Brandão",
    crm: "CRM-RS 19.775",
    especialidade: "Anestesiologia",
    tipoPrestador: "PJ",
    percentualImposto: 11.33,
    nf: "9.033",
    dataEmissaoNf: dia(-1),
    pago: false,
  },
  {
    medico: "Dra. Luciana Ferraz",
    crm: "CRM-RS 29.311",
    especialidade: "Obstetrícia",
    tipoPrestador: "PJ",
    percentualImposto: 11.33,
    nf: "655",
    dataEmissaoNf: dia(-9),
    conPag: 918341,
    pago: false,
  },
  {
    medico: "Dr. André Motta",
    crm: "CRM-RS 33.084",
    especialidade: "Neurologia",
    tipoPrestador: "PJ",
    percentualImposto: 11.33,
    pago: false,
  },
];

const PACIENTES = [
  "Lúcia Andrade",
  "Roberto Pires",
  "Sandra Kuhn",
  "Marcos Vieira",
  "Teresa Dalla Rosa",
  "Fábio Lemos",
  "Clarice Bastos",
  "Henrique Moser",
  "Patrícia Goulart",
  "Renan Siqueira",
  "Alice Fontoura",
  "Gustavo Rech",
  "Mirela Ávila",
  "Jonas Petry",
  "Nádia Correa",
  "Otto Schmitt",
  "Raquel Viana",
  "Diego Tessari",
  "Elisa Borba",
  "Caio Menegotto",
  "Vera Scherer",
  "Bruno Taborda",
  "Ivana Lopes",
  "Sérgio Zanini",
];

const CONVENIOS_POS = [
  "Unimed",
  "Bradesco Saúde",
  "CASSI",
  "Sul América",
  "Unimed",
  "Cabergs",
  "Amil",
  "Unimed",
  "Saúde Caixa",
  "SUS",
];

// Distribuição pelas etapas: muita conta aguardando retorno, poucas pagas no recorte.
const ROTEIRO: EtapaPosId[] = [
  "enviada",
  "enviada",
  "enviada",
  "enviada",
  "enviada",
  "enviada",
  "enviada",
  "retorno",
  "retorno",
  "retorno",
  "retorno",
  "retorno",
  "recurso",
  "recurso",
  "recurso",
  "repasse",
  "repasse",
  "repasse",
  "repasse",
  "repasse",
  "paga",
  "paga",
  "paga",
  "paga",
];

export const CONTAS_POS: ContaPos[] = ROTEIRO.map((etapa, i) => {
  const seq = 9801 + i;
  const convenio = CONVENIOS_POS[i % CONVENIOS_POS.length]!;
  const valorApresentado = 7400 + ((seq * 2741) % 38000);
  const temGlosa = etapa === "retorno" || etapa === "recurso" || i % 3 === 0;
  const pctGlosa = temGlosa && etapa !== "enviada" ? 0.04 + ((seq * 7) % 9) / 100 : 0;
  const valorGlosado = Math.round(valorApresentado * pctGlosa);
  const situacaoGlosa: SituacaoGlosa | undefined =
    valorGlosado === 0
      ? undefined
      : etapa === "retorno"
        ? "a-tratar"
        : etapa === "recurso"
          ? "em-recurso"
          : i % 2 === 0
            ? "revertida"
            : "aceita";
  const valorRecuperado = situacaoGlosa === "revertida" ? Math.round(valorGlosado * 0.7) : 0;
  const diasEnvio = etapa === "enviada" ? -(3 + (i % 20)) : -(25 + i * 2);
  // Prazo de recurso conta do retorno; alguns já perto de expirar para gerar prioridade.
  const prazoRecurso =
    situacaoGlosa === "a-tratar" || situacaoGlosa === "em-recurso"
      ? dia([2, 9, -1, 5, 14, 3, 21, 1][i % 8]!)
      : undefined;
  return {
    id: `CT-${seq}`,
    paciente: PACIENTES[i % PACIENTES.length]!,
    convenio,
    unidade: convenio === "SUS" ? RESTINGA : SEDE,
    valorApresentado,
    valorGlosado,
    valorRecuperado,
    motivoGlosa: valorGlosado > 0 ? MOTIVOS_GLOSA[(seq * 5) % MOTIVOS_GLOSA.length] : undefined,
    situacaoGlosa,
    etapa,
    dataEnvio: dia(diasEnvio),
    prazoRecurso,
    medico: MEDICOS[i % MEDICOS.length]!.medico,
  };
});

/** Demonstrativo do mês: produção, glosa descontada e situação do pagamento de cada médico. */
export const REPASSES: Repasse[] = MEDICOS.map((m, i) => {
  const contas = CONTAS_POS.filter((c) => c.medico === m.medico);
  // Honorário ≈ 18% do valor da conta; a glosa do procedimento do médico desconta do repasse.
  const producao = Math.round(
    contas.reduce((s, c) => s + c.valorApresentado * 0.18, 0) + 4200 * (i + 1),
  );
  const glosaDescontada = Math.round(
    contas.reduce((s, c) => s + (c.situacaoGlosa === "aceita" ? c.valorGlosado * 0.18 : 0), 0),
  );
  return { ...m, contas: contas.length + 6 + i * 3, producao, glosaDescontada };
});

export const liquidoRepasse = (r: Repasse) =>
  Math.round((r.producao - r.glosaDescontada) * (1 - r.percentualImposto / 100));

export type SituacaoRepasse = "pago" | "con-pag" | "pronto" | "bloqueado";

/**
 * Validações do "Gerar Pagamento" do FFAG: sem NF, sem data de emissão ou sem valor,
 * o débito no contas a pagar não é gerado. Devolve o motivo do bloqueio.
 */
export function bloqueioRepasse(r: Repasse): string | undefined {
  if (liquidoRepasse(r) <= 0) return "Sem valor a pagar";
  if (!r.nf) return r.tipoPrestador === "PF" ? "Sem RPA informado" : "Sem NF do prestador";
  if (!r.dataEmissaoNf) return "NF sem data de emissão";
  return undefined;
}

export const situacaoRepasse = (r: Repasse): SituacaoRepasse =>
  r.pago ? "pago" : r.conPag ? "con-pag" : bloqueioRepasse(r) ? "bloqueado" : "pronto";

export const ROTULO_SITUACAO_REPASSE: Record<SituacaoRepasse, string> = {
  pago: "Pago",
  "con-pag": "Contas a pagar gerado",
  pronto: "Pronto para gerar débito",
  bloqueado: "Bloqueado",
};

export const diasAte = (dataBR: string) => {
  const [d, m, a] = dataBR.split("/").map(Number);
  return Math.round((new Date(a!, m! - 1, d!).getTime() - HOJE.getTime()) / 86400000);
};

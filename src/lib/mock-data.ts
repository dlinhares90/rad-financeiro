export type StageId =
  | "entrada-conta"
  | "auditoria-administrativa"
  | "auditoria-medica"
  | "auditoria-tecnica"
  | "auditoria-administrativa-final";

export const STAGES: { id: StageId; nome: string; curto: string; dot: string }[] = [
  { id: "entrada-conta", nome: "Entrada da Conta", curto: "Entrada", dot: "var(--stage-1)" },
  {
    id: "auditoria-administrativa",
    nome: "Auditoria Administrativa",
    curto: "Administrativa",
    dot: "var(--stage-2)",
  },
  { id: "auditoria-medica", nome: "Auditoria Médica", curto: "Médica", dot: "var(--stage-3)" },
  { id: "auditoria-tecnica", nome: "Auditoria Técnica", curto: "Técnica", dot: "var(--stage-4)" },
  {
    id: "auditoria-administrativa-final",
    nome: "Auditoria Administrativa Final",
    curto: "Administrativa Final",
    dot: "var(--stage-5)",
  },
];

export const stageIndex = (id: StageId) => STAGES.findIndex((s) => s.id === id);
export const stageName = (id: StageId) => STAGES.find((s) => s.id === id)?.nome ?? id;

export type Movimentacao = {
  etapa: string;
  usuario: string;
  data: string;
  justificativa?: string | undefined;
};

export type Problema = {
  id: string;
  categoria: string;
  descricao: string;
  anexo?: string | undefined;
  resolvido: boolean;
  data: string;
};

export type TipoConta = "Conta hospitalar" | "Honorários médicos";

export type Conta = {
  id: string;
  tipo: TipoConta;
  /** Só em honorários médicos: profissional cobrado e registro no conselho. */
  medico?: string | undefined;
  crm?: string | undefined;
  paciente: string;
  hospital: string;
  convenio: string;
  /** Só em SUS e Unimed (ver CATEGORIAS_CONVENIO). */
  categoria?: string | undefined;
  valor: number;
  itens: number;
  /** Data-limite da conta (DD/MM/AAAA). Dela saem vencimento e prioridade. */
  prazo: string;
  alerta?: string | undefined;
  stage: StageId;
  consideracoes: string;
  historico: Movimentacao[];
  problemas: Problema[];
  /** Documentos anexados à conta (nomes de arquivo mockados). */
  anexos: string[];
  atendimento: string;
  internacao: string;
  assistente: string;
  guia: string;
  senha: string;
  matricula: string;
  notaFiscal: string;
};

type CamposFaturamento = "guia" | "senha" | "matricula" | "notaFiscal";

/** Unidades do HMV que faturam contas (MULTI_EMPRESAS). */
export const SEDE = "Hospital Moinhos de Vento";
export const RESTINGA = "Hospital Restinga e Extremo Sul";
export const HOSPITAIS = [SEDE, "Instituto da Mama", "Moinhos Shopping", RESTINGA];

/**
 * Unidade estável da conta: o SUS só é atendido na Restinga, e os convênios
 * concentram-se na sede (como no volume real: ~3.700 internações/mês na sede).
 */
export const unidadeDe = (seq: number, convenio: string) =>
  convenio === "SUS"
    ? RESTINGA
    : seq % 6 === 4
      ? "Instituto da Mama"
      : seq % 6 === 5
        ? "Moinhos Shopping"
        : SEDE;

/** Convênios de maior volume no HMV (internações dos últimos 3 meses, INST_SML). */
export const CONVENIOS = [
  "Unimed",
  "Particular",
  "Bradesco Saúde",
  "CASSI",
  "Saúde Moinhos",
  "Sul América",
  "Cabergs",
  "Saúde Caixa",
  "Amil",
  "SUS",
];

/** Convênios que se dividem em categorias; os demais não têm categoria. */
export const CATEGORIAS_CONVENIO: Record<string, string[]> = {
  SUS: ["Média", "Alta", "FAEC"],
  Unimed: ["POA", "Federação", "Intercâmbio"],
};

export const categoriasDe = (convenio: string) => CATEGORIAS_CONVENIO[convenio] ?? [];

/** Categoria estável derivada do número da conta, para o mock não mudar a cada carga. */
const categoriaPadrao = (seq: number, convenio: string) => {
  const lista = categoriasDe(convenio);
  return lista.length > 0 ? lista[(seq + Math.floor(seq / 10)) % lista.length] : undefined;
};

const h = (etapa: string, usuario: string, data: string, justificativa?: string): Movimentacao => ({
  etapa,
  usuario,
  data,
  justificativa,
});

// O seed foi escrito com a última movimentação em 18/08/2026. Para o protótipo não
// envelhecer, todas as datas são deslocadas para que essa referência caia hoje.
const REFERENCIA_SEED = new Date(2026, 7, 18);
const inicioDoDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export const HOJE = inicioDoDia(new Date());

const DESLOCAMENTO_DIAS = Math.round((HOJE.getTime() - REFERENCIA_SEED.getTime()) / 86400000);

const pad = (n: number) => String(n).padStart(2, "0");

export const formatarData = (d: Date) =>
  `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

/** Desloca qualquer DD/MM/AAAA do texto para a linha do tempo atual. */
const deslocarDatas = (texto: string) =>
  texto.replace(/(\d{2})\/(\d{2})\/(\d{4})/g, (_m, d: string, m: string, a: string) => {
    const dt = new Date(Number(a), Number(m) - 1, Number(d));
    dt.setDate(dt.getDate() + DESLOCAMENTO_DIAS);
    return formatarData(dt);
  });

export const parseDataBR = (texto: string): Date => {
  const [dia, mes, resto] = texto.split("/");
  const [ano, hora] = (resto ?? "").split(" ");
  const [hh, mm] = (hora ?? "00:00").split(":");
  return new Date(Number(ano), Number(mes) - 1, Number(dia), Number(hh), Number(mm));
};

/** Data de entrada da conta na esteira: a primeira movimentação registrada. */
export const dataEntrada = (c: Conta) => parseDataBR(c.historico[0]?.data ?? formatarData(HOJE));

/**
 * Dados de faturamento mockados, derivados do número da conta para serem estáveis.
 * Particular não passa por operadora, então não tem guia, senha nem matrícula;
 * no SUS a matrícula é o Cartão Nacional de Saúde (15 dígitos).
 */
function dadosFaturamento(seq: number, convenio: string): Pick<Conta, CamposFaturamento> {
  const n = (mult: number, mod: number, digitos: number) =>
    String((seq * mult) % mod).padStart(digitos, "0");
  const notaFiscal = `${n(37, 1000, 3)}.${n(173, 1000, 3)}`;

  if (convenio === "Particular") {
    return { guia: "—", senha: "—", matricula: "—", notaFiscal };
  }

  const blocos = `${n(7919, 10000, 4)} ${n(104729, 10000, 4)} ${n(1299709, 10000, 4)}`;
  return {
    guia: n(48271, 1000000000, 9),
    senha: n(69621, 100000000, 8),
    matricula:
      convenio === "SUS" ? `7${n(31, 100, 2)} ${blocos}` : `${n(15485863, 10000, 4)} ${blocos}`,
    notaFiscal,
  };
}

// Contas hospitalares são a maioria, então o seed só declara o tipo quando é outro.
// Anexos também têm padrão (prontuário e guia); o seed só declara quando falta algo.
type SeedConta = Omit<Conta, CamposFaturamento | "tipo" | "anexos"> &
  Partial<Pick<Conta, "tipo" | "anexos">>;

const SEED_CONTAS: SeedConta[] = [
  {
    id: "CT-10241",
    anexos: [],
    paciente: "Maria Aparecida Costa",
    hospital: SEDE,
    convenio: "Unimed",
    valor: 15800,
    itens: 3,
    prazo: "20/08/2026",
    alerta: "Sem CID",
    stage: "entrada-conta",
    consideracoes: "",
    atendimento: "ATD-889201",
    internacao: "12/08/2026 - 18/08/2026",
    assistente: "Carla Menezes",
    historico: [h("Entrada da Conta", "Recepção - Ana Paula", "18/08/2026 09:14")],
    problemas: [
      {
        id: "P-1",
        categoria: "Documentação",
        descricao: "Prontuário sem CID principal informado.",
        resolvido: false,
        data: "18/08/2026 10:02",
      },
    ],
  },
  {
    id: "CT-10242",
    paciente: "João Ribeiro Alves",
    hospital: SEDE,
    convenio: "CASSI",
    valor: 8400,
    itens: 2,
    prazo: "27/08/2026",
    stage: "entrada-conta",
    consideracoes: "",
    atendimento: "ATD-889244",
    internacao: "14/08/2026 - 17/08/2026",
    assistente: "Carla Menezes",
    historico: [h("Entrada da Conta", "Recepção - Ana Paula", "17/08/2026 15:40")],
    problemas: [],
  },
  {
    id: "CT-10243",
    anexos: [],
    paciente: "Helena Duarte Lima",
    hospital: SEDE,
    convenio: "Bradesco Saúde",
    valor: 6300,
    itens: 1,
    prazo: "30/08/2026",
    stage: "entrada-conta",
    consideracoes: "",
    atendimento: "ATD-889310",
    internacao: "16/08/2026 - 17/08/2026",
    assistente: "Rafael Tavares",
    historico: [h("Entrada da Conta", "Recepção - Ana Paula", "17/08/2026 08:05")],
    problemas: [],
  },
  {
    id: "CT-10251",
    paciente: "Antônio Silva Neto",
    hospital: SEDE,
    convenio: "Cabergs",
    valor: 22500,
    itens: 5,
    prazo: "22/08/2026",
    alerta: "Item avulso",
    stage: "auditoria-administrativa",
    consideracoes: "Verificar lançamento de material OPME.",
    atendimento: "ATD-887012",
    internacao: "05/08/2026 - 13/08/2026",
    assistente: "Rafael Tavares",
    historico: [
      h("Entrada da Conta", "Recepção - Ana Paula", "13/08/2026 11:20"),
      h("Auditoria Administrativa", "Rafael Tavares", "14/08/2026 09:33"),
    ],
    problemas: [
      {
        id: "P-2",
        categoria: "Lançamento",
        descricao: "Item avulso sem vínculo com procedimento.",
        resolvido: false,
        data: "14/08/2026 10:10",
      },
    ],
  },
  {
    id: "CT-10252",
    paciente: "Beatriz Almeida Rocha",
    hospital: SEDE,
    convenio: "Sul América",
    valor: 11200,
    itens: 2,
    prazo: "25/08/2026",
    stage: "auditoria-administrativa",
    consideracoes: "",
    atendimento: "ATD-887520",
    internacao: "09/08/2026 - 12/08/2026",
    assistente: "Carla Menezes",
    historico: [
      h("Entrada da Conta", "Recepção - Ana Paula", "12/08/2026 16:00"),
      h("Auditoria Administrativa", "Carla Menezes", "13/08/2026 08:45"),
    ],
    problemas: [],
  },
  {
    id: "CT-10253",
    paciente: "Sérgio Baptista Moraes",
    hospital: SEDE,
    convenio: "SUS",
    valor: 4980,
    itens: 4,
    prazo: "17/08/2026",
    stage: "auditoria-administrativa",
    consideracoes: "",
    atendimento: "ATD-887601",
    internacao: "10/08/2026 - 11/08/2026",
    assistente: "Rafael Tavares",
    historico: [
      h("Entrada da Conta", "Recepção - Bruno Lima", "11/08/2026 12:00"),
      h("Auditoria Administrativa", "Rafael Tavares", "12/08/2026 09:10"),
    ],
    problemas: [],
  },
  {
    id: "CT-10261",
    paciente: "Luciana Santos Prado",
    hospital: SEDE,
    convenio: "Particular",
    valor: 9100,
    itens: 4,
    prazo: "21/08/2026",
    alerta: "Regra incorreta",
    stage: "auditoria-medica",
    consideracoes: "Regra de pacote divergente da tabela vigente.",
    atendimento: "ATD-886400",
    internacao: "02/08/2026 - 08/08/2026",
    assistente: "Débora Nunes",
    historico: [
      h("Entrada da Conta", "Recepção - Ana Paula", "08/08/2026 10:00"),
      h("Auditoria Administrativa", "Carla Menezes", "09/08/2026 14:22"),
      h("Auditoria Médica", "Débora Nunes", "10/08/2026 08:30"),
    ],
    problemas: [
      {
        id: "P-3",
        categoria: "Regra de convênio",
        descricao: "Pacote aplicado fora da regra contratual.",
        resolvido: false,
        data: "10/08/2026 09:00",
      },
    ],
  },
  {
    id: "CT-10262",
    paciente: "Fernando Oliveira Braga",
    hospital: SEDE,
    convenio: "Unimed",
    valor: 18700,
    itens: 6,
    prazo: "17/08/2026",
    stage: "auditoria-medica",
    consideracoes: "",
    atendimento: "ATD-886711",
    internacao: "03/08/2026 - 09/08/2026",
    assistente: "Débora Nunes",
    historico: [
      h("Entrada da Conta", "Recepção - Bruno Lima", "09/08/2026 09:00"),
      h("Auditoria Administrativa", "Rafael Tavares", "10/08/2026 11:12"),
      h("Auditoria Médica", "Débora Nunes", "11/08/2026 07:55"),
    ],
    problemas: [],
  },
  {
    id: "CT-10263",
    paciente: "Marta Ferreira Gomes",
    hospital: SEDE,
    convenio: "CASSI",
    valor: 13450,
    itens: 3,
    prazo: "15/08/2026",
    stage: "auditoria-medica",
    consideracoes: "",
    atendimento: "ATD-886790",
    internacao: "04/08/2026 - 07/08/2026",
    assistente: "Carla Menezes",
    historico: [
      h("Entrada da Conta", "Recepção - Ana Paula", "07/08/2026 13:30"),
      h("Auditoria Administrativa", "Carla Menezes", "08/08/2026 09:00"),
      h("Auditoria Médica", "Débora Nunes", "09/08/2026 16:40"),
    ],
    problemas: [],
  },
  {
    id: "CT-10271",
    paciente: "Cláudia Nogueira Santos",
    hospital: SEDE,
    convenio: "Bradesco Saúde",
    valor: 8750,
    itens: 2,
    prazo: "14/08/2026",
    alerta: "Contestação",
    stage: "auditoria-tecnica",
    consideracoes: "Convênio contestou diária de UTI.",
    atendimento: "ATD-885112",
    internacao: "28/07/2026 - 05/08/2026",
    assistente: "Paulo Vianna",
    historico: [
      h("Entrada da Conta", "Recepção - Ana Paula", "05/08/2026 10:20"),
      h("Auditoria Administrativa", "Carla Menezes", "06/08/2026 08:10"),
      h("Auditoria Médica", "Débora Nunes", "07/08/2026 10:00"),
      h("Auditoria Técnica", "Paulo Vianna", "08/08/2026 09:45"),
      h(
        "Auditoria",
        "Paulo Vianna",
        "09/08/2026 15:00",
        "Devolvida para reanálise da diária de UTI contestada pelo convênio.",
      ),
      h("Auditoria Técnica", "Débora Nunes", "11/08/2026 08:20"),
    ],
    problemas: [
      {
        id: "P-4",
        categoria: "Glosa",
        descricao: "Contestação de diária de UTI pelo convênio Cabergs.",
        resolvido: false,
        data: "09/08/2026 15:05",
      },
    ],
  },
  {
    id: "CT-10272",
    anexos: [],
    paciente: "Ricardo Ferreira Pinto",
    hospital: SEDE,
    convenio: "Cabergs",
    valor: 42100,
    itens: 8,
    prazo: "23/08/2026",
    stage: "auditoria-tecnica",
    consideracoes: "",
    atendimento: "ATD-885330",
    internacao: "22/07/2026 - 04/08/2026",
    assistente: "Paulo Vianna",
    historico: [
      h("Entrada da Conta", "Recepção - Bruno Lima", "04/08/2026 09:00"),
      h("Auditoria Administrativa", "Rafael Tavares", "05/08/2026 10:30"),
      h("Auditoria Médica", "Débora Nunes", "06/08/2026 14:00"),
      h("Auditoria Técnica", "Paulo Vianna", "07/08/2026 09:15"),
    ],
    problemas: [],
  },
  {
    id: "CT-10273",
    paciente: "Isabel Cristina Moura",
    hospital: SEDE,
    convenio: "Sul América",
    valor: 7320,
    itens: 3,
    prazo: "20/08/2026",
    alerta: "Sem CID",
    stage: "auditoria-tecnica",
    consideracoes: "",
    atendimento: "ATD-885402",
    internacao: "30/07/2026 - 02/08/2026",
    assistente: "Paulo Vianna",
    historico: [
      h("Entrada da Conta", "Recepção - Ana Paula", "02/08/2026 11:00"),
      h("Auditoria Administrativa", "Carla Menezes", "03/08/2026 09:20"),
      h("Auditoria Médica", "Débora Nunes", "04/08/2026 13:10"),
      h("Auditoria Técnica", "Paulo Vianna", "05/08/2026 08:40"),
    ],
    problemas: [],
  },
  {
    id: "CT-10281",
    paciente: "Eduardo Silva Camargo",
    hospital: SEDE,
    convenio: "SUS",
    valor: 12500,
    itens: 3,
    prazo: "29/08/2026",
    stage: "auditoria-administrativa-final",
    consideracoes: "Conta conferida e liberada.",
    atendimento: "ATD-884001",
    internacao: "20/07/2026 - 26/07/2026",
    assistente: "Simone Barros",
    historico: [
      h("Entrada da Conta", "Recepção - Ana Paula", "26/07/2026 09:00"),
      h("Auditoria Administrativa", "Carla Menezes", "27/07/2026 09:00"),
      h("Auditoria Médica", "Débora Nunes", "28/07/2026 09:00"),
      h("Auditoria Técnica", "Paulo Vianna", "29/07/2026 09:00"),
      h("Auditoria Administrativa Final", "Simone Barros", "30/07/2026 09:00"),
    ],
    problemas: [],
  },
  {
    id: "CT-10282",
    paciente: "Vera Lúcia Batista",
    hospital: SEDE,
    convenio: "Particular",
    valor: 6300,
    itens: 1,
    prazo: "16/08/2026",
    stage: "auditoria-administrativa-final",
    consideracoes: "",
    atendimento: "ATD-884120",
    internacao: "21/07/2026 - 23/07/2026",
    assistente: "Simone Barros",
    historico: [
      h("Entrada da Conta", "Recepção - Bruno Lima", "23/07/2026 10:00"),
      h("Auditoria Administrativa", "Rafael Tavares", "24/07/2026 10:00"),
      h("Auditoria Médica", "Débora Nunes", "25/07/2026 10:00"),
      h("Auditoria Técnica", "Paulo Vianna", "26/07/2026 10:00"),
      h("Auditoria Administrativa Final", "Simone Barros", "27/07/2026 10:00"),
    ],
    problemas: [],
  },
  {
    id: "CT-10283",
    paciente: "Gustavo Henrique Dias",
    hospital: SEDE,
    convenio: "Unimed",
    valor: 3980,
    itens: 2,
    prazo: "28/08/2026",
    stage: "auditoria-administrativa-final",
    consideracoes: "",
    atendimento: "ATD-884260",
    internacao: "18/07/2026 - 19/07/2026",
    assistente: "Simone Barros",
    historico: [
      h("Entrada da Conta", "Recepção - Ana Paula", "19/07/2026 14:00"),
      h("Auditoria Administrativa", "Carla Menezes", "20/07/2026 14:00"),
      h("Auditoria Médica", "Débora Nunes", "21/07/2026 14:00"),
      h("Auditoria Técnica", "Paulo Vianna", "22/07/2026 14:00"),
      h("Auditoria Administrativa Final", "Simone Barros", "23/07/2026 14:00"),
    ],
    problemas: [],
  },
  {
    id: "CT-10291",
    tipo: "Honorários médicos",
    medico: "Dr. Fernando Azevedo",
    crm: "CRM-RS 28.417",
    paciente: "Ricardo Monteiro Lopes",
    hospital: SEDE,
    convenio: "Unimed",
    valor: 4850,
    itens: 3,
    prazo: "25/08/2026",
    stage: "auditoria-medica",
    consideracoes: "Honorários de cirurgia cardíaca: cirurgião, auxiliar e anestesista.",
    atendimento: "ATD-887310",
    internacao: "08/08/2026 - 13/08/2026",
    assistente: "Carla Menezes",
    historico: [
      h("Entrada da Conta", "Recepção - Ana Paula", "13/08/2026 16:20"),
      h("Auditoria Administrativa", "Carla Menezes", "14/08/2026 10:05"),
      h("Auditoria Médica", "Débora Nunes", "15/08/2026 09:40"),
    ],
    problemas: [],
  },
  {
    id: "CT-10292",
    anexos: [],
    tipo: "Honorários médicos",
    medico: "Dra. Mariana Kessler",
    crm: "CRM-RS 31.902",
    paciente: "Lúcia Helena Prado",
    hospital: SEDE,
    convenio: "Bradesco Saúde",
    valor: 7320,
    itens: 4,
    prazo: "20/08/2026",
    alerta: "Sem laudo",
    stage: "auditoria-administrativa",
    consideracoes: "",
    atendimento: "ATD-888452",
    internacao: "10/08/2026 - 15/08/2026",
    assistente: "Rafael Tavares",
    historico: [
      h("Entrada da Conta", "Recepção - Bruno Lima", "15/08/2026 11:30"),
      h("Auditoria Administrativa", "Rafael Tavares", "16/08/2026 08:50"),
    ],
    problemas: [],
  },
];

/** Usuário de testes (nome fictício), com carteira carregada de contas vencidas. */
export const USUARIO_TESTE = "Rodrigo Bastos";

/**
 * Carteira do usuário de testes: 12 contas, 9 já vencidas, para demonstrar
 * filtros, alertas e o dashboard com atraso. As datas são relativas a hoje.
 */
function gerarContasTeste(): Conta[] {
  const dia = (n: number) => formatarData(new Date(HOJE.getTime() + n * 86400000));
  const pacientes = [
    "Antônio Carlos Rezende",
    "Denise Moura Teixeira",
    "Gilberto Sampaio",
    "Ivone Castilhos",
    "Jorge Luiz Bento",
    "Kátia Regina Nunes",
    "Leandro Fagundes",
    "Marta Silveira Costa",
    "Nilton Becker",
    "Olga Pereira Ramos",
    "Renato Azambuja",
    "Sônia Mara Lemos",
  ];
  // [dias até o prazo, etapa (índice), alerta, tipo/médico, sem anexo]
  const roteiro: [number, number, string | undefined, string | undefined, boolean][] = [
    [-12, 1, "Sem CID", undefined, true],
    [-9, 2, undefined, "Dr. Paulo Henrique Viegas", false],
    [-7, 1, "Item avulso", undefined, false],
    [-6, 3, undefined, undefined, true],
    [-5, 2, "Contestação", undefined, false],
    [-4, 0, undefined, undefined, true],
    [-3, 1, undefined, "Dra. Beatriz Lanzarini", false],
    [-2, 2, "Regra incorreta", undefined, false],
    [-1, 0, undefined, undefined, false],
    [0, 1, undefined, undefined, true],
    [2, 2, undefined, undefined, false],
    [6, 0, undefined, undefined, false],
  ];

  return roteiro.map(([diasPrazo, etapa, alerta, medico, semAnexo], i) => {
    const seq = 10301 + i;
    const id = `CT-${seq}`;
    const convenio = CONVENIOS[i % CONVENIOS.length]!;
    // Entrou na esteira 10 dias antes do prazo e andou uma etapa por dia.
    const entrada = diasPrazo - 10;
    return {
      id,
      tipo: medico ? "Honorários médicos" : "Conta hospitalar",
      ...(medico ? { medico, crm: `CRM-RS ${20000 + ((seq * 37) % 9000)}` } : {}),
      paciente: pacientes[i]!,
      hospital: unidadeDe(seq, convenio),
      convenio,
      categoria: categoriaPadrao(seq, convenio),
      ...dadosFaturamento(seq, convenio),
      valor: medico ? 3200 + ((seq * 911) % 6000) : 6800 + ((seq * 1733) % 26000),
      itens: 1 + (seq % 7),
      prazo: dia(diasPrazo),
      ...(alerta ? { alerta } : {}),
      stage: STAGES[etapa]!.id,
      consideracoes: "",
      atendimento: `ATD-${886000 + i * 17}`,
      internacao: `${dia(entrada - 5)} - ${dia(entrada)}`,
      assistente: USUARIO_TESTE,
      historico: STAGES.slice(0, etapa + 1).map((s, k) =>
        h(s.nome, k === 0 ? "Recepção - Ana Paula" : USUARIO_TESTE, `${dia(entrada + k)} 09:00`),
      ),
      problemas: [],
      anexos: semAnexo ? [] : [`prontuario-${id}.pdf`, `guia-${id}.pdf`],
    };
  });
}

export const CONTAS_INICIAIS: Conta[] = [
  ...SEED_CONTAS.map((c) => ({
    tipo: "Conta hospitalar" as const,
    anexos: [`prontuario-${c.id}.pdf`, `guia-${c.id}.pdf`],
    ...c,
    hospital: unidadeDe(Number(c.id.slice(3)), c.convenio),
    ...dadosFaturamento(Number(c.id.slice(3)), c.convenio),
    categoria: categoriaPadrao(Number(c.id.slice(3)), c.convenio),
    internacao: deslocarDatas(c.internacao),
    prazo: deslocarDatas(c.prazo),
    historico: c.historico.map((mov) => ({ ...mov, data: deslocarDatas(mov.data) })),
  })),
  ...gerarContasTeste(),
];

export type Setor = {
  id: string;
  nome: string;
  etapas: StageId[];
};

export const SETORES_INICIAIS: Setor[] = [
  { id: "s1", nome: "Recepção", etapas: ["entrada-conta"] },
  {
    id: "s2",
    nome: "Revisão Administrativa",
    etapas: ["entrada-conta", "auditoria-administrativa"],
  },
  { id: "s3", nome: "Auditoria", etapas: ["auditoria-administrativa", "auditoria-medica"] },
  { id: "s4", nome: "Autorização", etapas: ["auditoria-medica", "auditoria-tecnica"] },
  {
    id: "s5",
    nome: "Faturamento",
    etapas: ["auditoria-tecnica", "auditoria-administrativa-final"],
  },
  {
    id: "s6",
    nome: "Administração",
    etapas: [
      "entrada-conta",
      "auditoria-administrativa",
      "auditoria-medica",
      "auditoria-tecnica",
      "auditoria-administrativa-final",
    ],
  },
];

export type Perfil = "Administrador" | "Gestor" | "Assistente";

export type Usuario = {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  setorId: string;
  ativo: boolean;
};

export const USUARIOS_INICIAIS: Usuario[] = [
  {
    id: "u1",
    nome: "Adriana Duarte",
    email: "adriana.duarte@hmv.org.br",
    perfil: "Administrador",
    setorId: "s6",
    ativo: true,
  },
  {
    id: "u2",
    nome: "Carla Menezes",
    email: "carla.menezes@hmv.org.br",
    perfil: "Assistente",
    setorId: "s2",
    ativo: true,
  },
  {
    id: "u3",
    nome: "Débora Nunes",
    email: "debora.nunes@hmv.org.br",
    perfil: "Gestor",
    setorId: "s3",
    ativo: true,
  },
  {
    id: "u4",
    nome: "Paulo Vianna",
    email: "paulo.vianna@hmv.org.br",
    perfil: "Assistente",
    setorId: "s4",
    ativo: true,
  },
  {
    id: "u5",
    nome: "Simone Barros",
    email: "simone.barros@hmv.org.br",
    perfil: "Gestor",
    setorId: "s5",
    ativo: true,
  },
  {
    id: "u6",
    nome: "Bruno Lima",
    email: "bruno.lima@hmv.org.br",
    perfil: "Assistente",
    setorId: "s1",
    ativo: false,
  },
  {
    id: "u7",
    nome: USUARIO_TESTE,
    email: "rodrigo.bastos@hmv.org.br",
    perfil: "Assistente",
    // Auditoria atua em Administrativa e Médica, onde está a maior parte da carteira.
    setorId: "s3",
    ativo: true,
  },
];

export const PRODUTIVIDADE = [
  { assistente: "Carla Menezes", contas: 268, valor: 5788400, tempoMedio: "1h 12min" },
  { assistente: "Rafael Tavares", contas: 231, valor: 4989600, tempoMedio: "1h 34min" },
  { assistente: "Débora Nunes", contas: 204, valor: 4406400, tempoMedio: "2h 05min" },
  { assistente: "Paulo Vianna", contas: 162, valor: 3499200, tempoMedio: "2h 41min" },
  { assistente: "Simone Barros", contas: 295, valor: 6372000, tempoMedio: "0h 58min" },
];

/** ~R$ 80 mi/mês de contas de internação (INST_SML, jun–out/2026). */
export const META_DIARIA = 2700000;

/**
 * Série de faturamento diário terminando hoje. O valor depende apenas da distância
 * até hoje, então um mesmo dia mantém o valor ao trocar o período selecionado.
 */
export function gerarFaturamentoDiario(dias: number) {
  return Array.from({ length: dias }, (_, i) => {
    const atras = dias - 1 - i;
    const d = new Date(HOJE.getTime() - atras * 86400000);
    return {
      dia: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`,
      valor: Math.round(2550000 + Math.sin(atras / 2.4) * 760000 + Math.cos(atras / 7) * 340000),
      meta: META_DIARIA,
    };
  });
}

export const META_MES = 3700;
export const FATURADAS_MES = 1160;

/** Antecedência, em dias, a partir da qual uma conta no prazo já é tratada como prioritária. */
export const DIAS_PRAZO_PROXIMO = 3;

/** Dias até o prazo: 0 = vence hoje, negativo = vencida há N dias. */
export const diasParaPrazo = (c: Conta) =>
  Math.round((inicioDoDia(parseDataBR(c.prazo)).getTime() - HOJE.getTime()) / 86400000);

export const prazoVencido = (c: Conta) => diasParaPrazo(c) < 0;

/** Ainda no prazo, mas vence em até DIAS_PRAZO_PROXIMO dias (inclui hoje). */
export const prazoProximo = (c: Conta) => {
  const d = diasParaPrazo(c);
  return d >= 0 && d <= DIAS_PRAZO_PROXIMO;
};

/** Vermelho = vencida; amarelo = vence em até DIAS_PRAZO_PROXIMO dias. */
export type NivelPrazo = "vencido" | "proximo" | "ok";

/**
 * Pendência mostrada no card (a linha com ponto vermelho): o alerta da conta ou,
 * sem ele, a categoria do primeiro problema registrado e ainda não resolvido.
 */
/** "SUS · Alta" quando há categoria; senão só o convênio. */
export const rotuloConvenio = (c: Conta) =>
  c.categoria ? `${c.convenio} · ${c.categoria}` : c.convenio;

export const pendenciaConta = (c: Conta): string | undefined =>
  c.alerta ?? c.problemas.find((p) => !p.resolvido)?.categoria;

export const nivelPrazo = (c: Conta): NivelPrazo =>
  prazoVencido(c) ? "vencido" : prazoProximo(c) ? "proximo" : "ok";

/** Vencida ou perto de vencer: recebe o destaque de prioridade no Kanban. */
export const prazoCritico = (c: Conta) => diasParaPrazo(c) <= DIAS_PRAZO_PROXIMO;

const plural = (n: number) => `${n} ${n === 1 ? "dia" : "dias"}`;

/** Situação do prazo em texto: "vencida há 2 dias", "vence hoje", "faltam 5 dias". */
export const situacaoPrazo = (c: Conta) => {
  const d = diasParaPrazo(c);
  if (d < 0) return `vencida há ${plural(-d)}`;
  if (d === 0) return "vence hoje";
  return `${d === 1 ? "falta" : "faltam"} ${plural(d)}`;
};

/** Rótulo curto para o card: prazo DD/MM e a situação. */
export const rotuloPrazo = (c: Conta) => {
  const d = diasParaPrazo(c);
  if (d < 0) return `Vencida há ${plural(-d)}`;
  if (d === 0) return "Vence hoje";
  return `Prazo: ${c.prazo.slice(0, 5)} (${plural(d)})`;
};

export const formatBRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2 });

const PACIENTES_NOVOS = [
  "Heloísa Bianchi",
  "Otávio Nogueira",
  "Larissa Fontes",
  "Vinícius Amaral",
  "Beatriz Camargo",
  "Eduardo Pillar",
];

/**
 * Cria uma conta nova já na primeira etapa, vinculada a um responsável.
 * Usado pela distribuição automática sugerida no Kanban.
 */
export function gerarConta(seq: number, responsavel: string): Conta {
  const prazo = new Date(HOJE.getTime() + (3 + (seq % 5)) * 86400000);
  const convenio = CONVENIOS[seq % CONVENIOS.length]!;
  return {
    id: `CT-${seq}`,
    tipo: "Conta hospitalar",
    // Chega da distribuição sem documentos; a regra "sem anexo" passa a avisar.
    anexos: [],
    paciente: PACIENTES_NOVOS[seq % PACIENTES_NOVOS.length]!,
    hospital: unidadeDe(seq, convenio),
    convenio,
    categoria: categoriaPadrao(seq, convenio),
    ...dadosFaturamento(seq, convenio),
    valor: 8400 + ((seq * 1373) % 21000),
    itens: 2 + (seq % 6),
    prazo: formatarData(prazo),
    stage: "entrada-conta",
    consideracoes: "",
    atendimento: `ATD-${890000 + seq}`,
    internacao: `${formatarData(HOJE)} - ${formatarData(new Date(HOJE.getTime() + 6 * 86400000))}`,
    assistente: responsavel,
    historico: [
      h("Entrada da Conta", "IA · Distribuição automática", `${formatarData(HOJE)} 08:00`),
    ],
    problemas: [],
  };
}

/**
 * Glosa e prazo de pagamento por convênio (simulados, ordem de grandeza de mercado).
 * glosa = % do valor apresentado glosado na 1ª análise; recuperado = % revertido em recurso.
 */
export const INDICADORES_CONVENIO: Record<
  string,
  { glosa: number; recuperado: number; prazoEnvio: number }
> = {
  Unimed: { glosa: 4.8, recuperado: 61, prazoEnvio: 10 },
  Particular: { glosa: 0.6, recuperado: 90, prazoEnvio: 5 },
  "Bradesco Saúde": { glosa: 6.2, recuperado: 54, prazoEnvio: 15 },
  CASSI: { glosa: 3.9, recuperado: 66, prazoEnvio: 20 },
  "Saúde Moinhos": { glosa: 2.1, recuperado: 78, prazoEnvio: 10 },
  "Sul América": { glosa: 5.5, recuperado: 58, prazoEnvio: 15 },
  Cabergs: { glosa: 4.1, recuperado: 63, prazoEnvio: 20 },
  "Saúde Caixa": { glosa: 3.4, recuperado: 70, prazoEnvio: 20 },
  Amil: { glosa: 7.3, recuperado: 49, prazoEnvio: 15 },
  SUS: { glosa: 8.9, recuperado: 35, prazoEnvio: 30 },
};

/** Meta institucional de dias entre a alta e o envio da conta ao convênio. */
export const META_DIAS_ALTA_ENVIO = 10;

/** Data da alta: fim do período de internação ("DD/MM/AAAA - DD/MM/AAAA"). */
export const dataAlta = (c: Conta) => parseDataBR(c.internacao.split(" - ")[1] ?? c.internacao);

/** Data da última movimentação: desde quando a conta está na etapa atual. */
export const dataUltimaMov = (c: Conta) =>
  parseDataBR(c.historico[c.historico.length - 1]?.data ?? formatarData(HOJE));

export const diasDesde = (d: Date) =>
  Math.max(0, Math.round((HOJE.getTime() - inicioDoDia(d).getTime()) / 86400000));

/** "R$ 1,2 mi", "R$ 840 mil", "R$ 950": valor compacto para KPIs e tabelas densas. */
export const formatBRLCompacto = (v: number) => {
  if (Math.abs(v) >= 1e6)
    return `R$ ${(v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (Math.abs(v) >= 1e3)
    return `R$ ${(v / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`;
  return formatBRL(v);
};

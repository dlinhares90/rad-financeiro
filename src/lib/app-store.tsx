import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { REGRAS_INICIAIS, avaliarRegra, type RegraAlerta } from "./alertas";
import {
  CONTAS_INICIAIS,
  SETORES_INICIAIS,
  USUARIOS_INICIAIS,
  STAGES,
  gerarConta,
  stageName,
  type Conta,
  type Problema,
  type Setor,
  type StageId,
  type Usuario,
} from "./mock-data";

export type Notificacao = {
  id: string;
  titulo: string;
  descricao: string;
  data: string;
  lida: boolean;
  /** Destinatário; sem ele a notificação aparece para todos. */
  usuarioId?: string | undefined;
  /** Conta a abrir quando a notificação é clicada. */
  contaId?: string | undefined;
};

type Store = {
  contas: Conta[];
  setores: Setor[];
  usuarios: Usuario[];
  usuarioAtual: Usuario;
  setUsuarioAtual: (id: string) => void;
  /** Notificações visíveis para o usuário atual. */
  notificacoes: Notificacao[];
  marcarNotificacoesLidas: () => void;
  regras: RegraAlerta[];
  /** Gestão de Alertas é exclusiva do Administrador. */
  podeGerirAlertas: boolean;
  salvarRegra: (r: RegraAlerta) => void;
  removerRegra: (id: string) => void;
  anexarDocumento: (contaId: string, nome: string) => void;
  /** Conta exibida no diálogo de detalhe, que fica no AppShell e abre de qualquer tela. */
  contaAberta: Conta | null;
  abrirConta: (contaId: string | null) => void;
  moverConta: (contaId: string, destino: StageId, justificativa?: string) => void;
  atualizarConsideracoes: (contaId: string, texto: string) => void;
  registrarProblema: (contaId: string, p: Omit<Problema, "id" | "data" | "resolvido">) => void;
  setUsuarios: (u: Usuario[]) => void;
  setSetores: (s: Setor[]) => void;
  podeAtuar: (etapa: StageId) => boolean;
  podeVerTodas: boolean;
  podeVincular: boolean;
  vincularResponsavel: (contaIds: string | string[], responsavel: string) => void;
  vincularNovasContas: (responsavel: string, quantidade: number) => Conta[];
};

const Ctx = createContext<Store | null>(null);

const agora = () =>
  new Date().toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [contas, setContas] = useState<Conta[]>(CONTAS_INICIAIS);
  const [setores, setSetores] = useState<Setor[]>(SETORES_INICIAIS);
  const [usuarios, setUsuarios] = useState<Usuario[]>(USUARIOS_INICIAIS);
  const [usuarioAtualId, setUsuarioAtualId] = useState("u1");
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([
    {
      id: "n0",
      titulo: "Problema registrado — CT-10271",
      descricao: "Contestação de diária de UTI pelo convênio Cabergs.",
      data: "09/08/2026 15:05",
      lida: false,
      contaId: "CT-10271",
    },
    {
      id: "n1",
      titulo: "Conta devolvida — CT-10261",
      descricao: "Regra de pacote divergente da tabela vigente.",
      data: "10/08/2026 09:00",
      lida: false,
      contaId: "CT-10261",
    },
  ]);

  const [regras, setRegras] = useState<RegraAlerta[]>(REGRAS_INICIAIS);
  const [contaAbertaId, setContaAbertaId] = useState<string | null>(null);
  // Disparos já notificados: cada um vai para o sino uma vez só.
  const notificados = useRef(new Set<string>());

  const usuarioAtual = usuarios.find((u) => u.id === usuarioAtualId) ?? usuarios[0]!;

  // Reavalia as regras a cada mudança nas contas ou nas regras. Disparos novos
  // (conta que chegou no prazo, regra recém-criada) viram notificação do dono.
  useEffect(() => {
    const novas: Notificacao[] = [];
    for (const regra of regras) {
      if (!regra.ativa) continue;
      // Toda regra vale para todos: cada usuário ativo recebe o que é das contas
      // dele; administradores, que definem as regras, recebem a esteira inteira.
      for (const dest of usuarios.filter((u) => u.ativo)) {
        const responsavel = dest.perfil === "Administrador" ? undefined : dest.nome;
        for (const d of avaliarRegra(regra, contas, responsavel)) {
          const chave = `${dest.id}|${d.chave}`;
          if (notificados.current.has(chave)) continue;
          notificados.current.add(chave);
          novas.push({
            id: `A-${chave}`,
            titulo: d.titulo,
            descricao: `${regra.nome} · ${d.descricao}`,
            data: agora(),
            lida: false,
            usuarioId: dest.id,
            // Disparo da soma por convênio junta várias contas: não abre uma só.
            contaId: d.contas.length === 1 ? d.contas[0]!.id : undefined,
          });
        }
      }
    }
    if (novas.length > 0) setNotificacoes((prev) => [...novas, ...prev]);
  }, [contas, regras, usuarios]);

  const value = useMemo<Store>(() => {
    const setorAtual = setores.find((s) => s.id === usuarioAtual.setorId);
    const podeAtuar = (etapa: StageId) => !!setorAtual?.etapas.includes(etapa);
    // Administrador, ou setor que cobre todas as etapas, enxerga o quadro inteiro
    // sem o recorte por assistente.
    const podeVerTodas =
      usuarioAtual.perfil === "Administrador" || STAGES.every((s) => podeAtuar(s.id));
    const podeGerirAlertas = usuarioAtual.perfil === "Administrador";
    // Administrador e Gestor podem definir quem conduz a conta.
    const podeVincular =
      usuarioAtual.perfil === "Administrador" || usuarioAtual.perfil === "Gestor";

    return {
      contas,
      setores,
      usuarios,
      usuarioAtual,
      notificacoes: notificacoes.filter((n) => !n.usuarioId || n.usuarioId === usuarioAtual.id),
      regras,
      podeGerirAlertas,
      // Lida do store, e não copiada, para refletir vínculo e problemas sem reabrir.
      contaAberta: contas.find((c) => c.id === contaAbertaId) ?? null,
      abrirConta: setContaAbertaId,
      salvarRegra: (r) => {
        // Proteção além da tela: regras só mudam pelas mãos do Administrador.
        if (!podeGerirAlertas) return;
        setRegras((prev) =>
          r.id && prev.some((x) => x.id === r.id)
            ? prev.map((x) => (x.id === r.id ? r : x))
            : [...prev, { ...r, id: r.id || `r-${Math.random().toString(36).slice(2, 8)}` }],
        );
      },
      removerRegra: (id) => {
        if (!podeGerirAlertas) return;
        setRegras((prev) => prev.filter((r) => r.id !== id));
      },
      anexarDocumento: (contaId, nome) =>
        setContas((prev) =>
          prev.map((c) => (c.id === contaId ? { ...c, anexos: [...c.anexos, nome] } : c)),
        ),
      podeAtuar,
      podeVerTodas,
      podeVincular,
      vincularResponsavel: (contaIds, responsavel) => {
        const ids = new Set(Array.isArray(contaIds) ? contaIds : [contaIds]);
        setContas((prev) =>
          prev.map((c) => (ids.has(c.id) ? { ...c, assistente: responsavel } : c)),
        );
      },
      setUsuarios,
      setSetores,
      setUsuarioAtual: setUsuarioAtualId,
      marcarNotificacoesLidas: () =>
        setNotificacoes((prev) =>
          prev.map((n) =>
            !n.usuarioId || n.usuarioId === usuarioAtual.id ? { ...n, lida: true } : n,
          ),
        ),
      moverConta: (contaId, destino, justificativa) =>
        setContas((prev) =>
          prev.map((c) =>
            c.id === contaId
              ? {
                  ...c,
                  stage: destino,
                  historico: [
                    ...c.historico,
                    {
                      etapa: stageName(destino),
                      usuario: usuarioAtual.nome,
                      data: agora(),
                      ...(justificativa ? { justificativa } : {}),
                    },
                  ],
                }
              : c,
          ),
        ),
      vincularNovasContas: (responsavel, quantidade) => {
        const ultimo = contas.reduce((max, c) => Math.max(max, Number(c.id.slice(3)) || 0), 10240);
        const novas = Array.from({ length: quantidade }, (_, i) =>
          gerarConta(ultimo + i + 1, responsavel),
        );
        setContas((prev) => [...prev, ...novas]);
        return novas;
      },
      atualizarConsideracoes: (contaId, texto) =>
        setContas((prev) =>
          prev.map((c) => (c.id === contaId ? { ...c, consideracoes: texto } : c)),
        ),
      registrarProblema: (contaId, p) => {
        const data = agora();
        const id = `P-${Math.random().toString(36).slice(2, 7)}`;
        setContas((prev) =>
          prev.map((c) =>
            c.id === contaId
              ? {
                  ...c,
                  problemas: [...c.problemas, { ...p, id, data, resolvido: false }],
                  anexos: p.anexo ? [...c.anexos, p.anexo] : c.anexos,
                }
              : c,
          ),
        );
        setNotificacoes((prev) => [
          {
            id,
            titulo: `Problema registrado — ${contaId}`,
            descricao: `${p.categoria}: ${p.descricao}`,
            data,
            lida: false,
            contaId,
          },
          ...prev,
        ]);
      },
    };
  }, [contas, setores, usuarios, usuarioAtual, notificacoes, regras, contaAbertaId]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAppStore precisa estar dentro de AppStoreProvider");
  return ctx;
}
